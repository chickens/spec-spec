/** The Spec Spec extension for VS Code. It connects the editor to `language.ts`, which does the work. */
import { basename, dirname, join } from "node:path";
import * as vscode from "vscode";
import * as language from "./language.ts";
import * as preview from "./preview.ts";

/** How long after the last change to a file its spec is checked again, in milliseconds. */
const DELAY = 250;
const SOURCE = "spec-spec";
const FORMAT = "spec-spec.format";
const GO = "spec-spec.goToRow";

const MARKDOWN: vscode.DocumentSelector = { language: "markdown", scheme: "file" };
/** IDs are cited in code and tests too, so pointing at one works in every file. */
const EVERY_FILE: vscode.DocumentSelector = { scheme: "file" };

export function activate(context: vscode.ExtensionContext): { extendMarkdownIt<T extends preview.Renderer>(renderer: T): T } {
  const diagnostics = vscode.languages.createDiagnosticCollection(SOURCE);
  /** Each spec as last read, by its folder. */
  const loaded = new Map<string, language.Loaded>();
  /** The specs with a file that changed since they were read. */
  const stale = new Set<string>();
  /** The files that each spec has problems shown for. */
  const shown = new Map<string, string[]>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  /** The spec folder for the files of each directory. */
  const roots = new Map<string, string | null>();

  const rootOf = (file: string): string | null => {
    const dir = dirname(file);
    if (!roots.has(dir)) roots.set(dir, language.rootOf(file));
    return roots.get(dir) ?? null;
  };

  /** The Markdown files that are open with changes that are not on disk. */
  const unsaved = (): Map<string, string> =>
    new Map(vscode.workspace.textDocuments.filter((document) => document.uri.scheme === "file" && document.isDirty && document.languageId === "markdown").map((document) => [document.uri.fsPath, document.getText()]));

  /** The spec of the file in the active editor, or the first one read when that file has none. */
  const activeRoot = (): string | undefined => {
    const document = vscode.window.activeTextEditor?.document;
    return (document && document.uri.scheme === "file" ? rootOf(document.uri.fsPath) : null) ?? [...loaded.keys()][0];
  };

  /** The status bar says how many rows and open questions the spec of the active file has. */
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  status.command = GO;
  const showStatus = (): void => {
    const document = vscode.window.activeTextEditor?.document;
    const root = document && document.uri.scheme === "file" ? rootOf(document.uri.fsPath) : null;
    const result = root ? loaded.get(root) : undefined;
    if (!root || !result) {
      status.hide();
      if (root) schedule(root);
      return;
    }
    status.text = `$(${result.problems.length > 0 ? "error" : "checklist"}) Spec: ${language.summary(result)}`;
    status.tooltip = `Spec Spec: the spec in ${root}. Select to go to a row.`;
    status.show();
  };

  /** The anchors of IDs are shown faintly, so that a row reads as its ID and its text. */
  const faint = vscode.window.createTextEditorDecorationType({ opacity: "0.35" });
  const decorate = (editor: vscode.TextEditor): void => {
    const { document } = editor;
    if (document.uri.scheme !== "file" || document.languageId !== "markdown") return;
    editor.setDecorations(faint, language.anchorSpans(document.getText().split(/\r?\n/)).map(rangeOf));
  };

  const rangeOf = (span: language.Span): vscode.Range => new vscode.Range(span.line, span.start, span.line, span.end);
  const locationOf = (place: language.Place): vscode.Location => new vscode.Location(vscode.Uri.file(place.file), rangeOf(place));

  /** Reads a spec again and shows its problems. */
  const refresh = (root: string): language.Loaded => {
    clearTimeout(timers.get(root));
    timers.delete(root);
    stale.delete(root);
    const result = language.load(root, unsaved());
    loaded.set(root, result);
    const byFile = new Map<string, vscode.Diagnostic[]>();
    for (const problem of result.problems) {
      const diagnostic = new vscode.Diagnostic(rangeOf(problem), problem.message, vscode.DiagnosticSeverity.Error);
      diagnostic.source = SOURCE;
      diagnostic.code = problem.rule;
      byFile.set(problem.file, [...(byFile.get(problem.file) ?? []), diagnostic]);
    }
    for (const file of shown.get(root) ?? []) if (!byFile.has(file)) diagnostics.delete(vscode.Uri.file(file));
    for (const [file, list] of byFile) diagnostics.set(vscode.Uri.file(file), list);
    shown.set(root, [...byFile.keys()]);
    showStatus();
    return result;
  };

  /** Stops showing a spec whose index is gone. */
  const forget = (root: string): void => {
    clearTimeout(timers.get(root));
    timers.delete(root);
    stale.delete(root);
    loaded.delete(root);
    for (const file of shown.get(root) ?? []) diagnostics.delete(vscode.Uri.file(file));
    shown.delete(root);
  };

  const schedule = (root: string): void => {
    stale.add(root);
    clearTimeout(timers.get(root));
    timers.set(root, setTimeout(() => refresh(root), DELAY));
  };

  /** Called for every Markdown file that was opened, changed, saved, closed, created or deleted. */
  const touched = (file: string): void => {
    if (basename(file) === "SPEC.md") {
      // An index that appears or goes away changes which spec the files around it belong to.
      roots.clear();
      for (const root of [...loaded.keys()]) if (language.rootOf(join(root, "SPEC.md")) !== root) forget(root);
    }
    const root = rootOf(file);
    if (root) schedule(root);
  };

  /** The spec that a document belongs to or sits beside, read again if anything changed since. */
  const specFor = (document: vscode.TextDocument) => {
    if (document.uri.scheme !== "file") return null;
    const root = rootOf(document.uri.fsPath);
    if (!root) return null;
    const cached = loaded.get(root);
    return (cached && !stale.has(root) ? cached : refresh(root)).spec;
  };

  const idAt = (document: vscode.TextDocument, position: vscode.Position) => {
    const found = language.idAt(document.lineAt(position.line).text, position.character);
    return found ? { id: found.id, range: new vscode.Range(position.line, found.start, position.line, found.end) } : null;
  };

  const editOf = (change: language.Change): vscode.TextEdit =>
    vscode.TextEdit.replace(new vscode.Range(change.from.line, change.from.character, change.to.line, change.to.character), change.text);

  /** Formats every file of the spec that the active editor belongs to, and saves the files it changed. */
  const format = async (): Promise<void> => {
    const root = activeRoot();
    if (!root) {
      void vscode.window.showInformationMessage("Spec Spec: there is no spec to format. Open a file of the spec first.");
      return;
    }
    const { spec, problems } = refresh(root);
    if (!spec) {
      void vscode.window.showErrorMessage(`Spec Spec: ${problems[0]?.message ?? "the spec cannot be read"}`);
      return;
    }
    const changes = language.formatChanges(spec);
    if (changes.length === 0) {
      void vscode.window.showInformationMessage("Spec Spec: the spec is already formatted.");
      return;
    }
    const edit = new vscode.WorkspaceEdit();
    for (const { file, change } of changes) edit.set(vscode.Uri.file(file), [editOf(change)]);
    if (!(await vscode.workspace.applyEdit(edit))) {
      void vscode.window.showErrorMessage("Spec Spec: the spec could not be formatted.");
      return;
    }
    for (const { file } of changes) await (await vscode.workspace.openTextDocument(vscode.Uri.file(file))).save();
    refresh(root);
    void vscode.window.showInformationMessage(`Spec Spec: formatted ${changes.length} ${changes.length === 1 ? "file" : "files"}.`);
  };

  /** Shows a list of every row of the spec, and goes to the one that is picked. */
  const go = async (): Promise<void> => {
    const root = activeRoot();
    const spec = root ? refresh(root).spec : null;
    if (!spec) {
      void vscode.window.showInformationMessage("Spec Spec: there is no spec here. Open a file of the spec first.");
      return;
    }
    const items = language.entries(spec).map((entry) => ({ label: entry.id, description: entry.text, detail: entry.detail, place: entry.place }));
    const picked = await vscode.window.showQuickPick(items, { placeHolder: "Type an ID or some words of a row", matchOnDescription: true, matchOnDetail: true });
    if (picked) await vscode.window.showTextDocument(vscode.Uri.file(picked.place.file), { selection: rangeOf(picked.place) });
  };

  const watcher = vscode.workspace.createFileSystemWatcher("**/*.md");
  const onMarkdown = (document: vscode.TextDocument): void => {
    if (document.uri.scheme === "file" && document.languageId === "markdown") touched(document.uri.fsPath);
  };

  context.subscriptions.push(
    diagnostics,
    watcher,
    { dispose: () => timers.forEach((timer) => clearTimeout(timer)) },
    watcher.onDidCreate((uri) => touched(uri.fsPath)),
    watcher.onDidChange((uri) => touched(uri.fsPath)),
    watcher.onDidDelete((uri) => touched(uri.fsPath)),
    vscode.workspace.onDidOpenTextDocument(onMarkdown),
    vscode.workspace.onDidChangeTextDocument((event) => {
      onMarkdown(event.document);
      for (const editor of vscode.window.visibleTextEditors) if (editor.document === event.document) decorate(editor);
    }),
    vscode.window.onDidChangeVisibleTextEditors((editors) => editors.forEach(decorate)),
    vscode.window.onDidChangeActiveTextEditor(showStatus),
    status,
    faint,
    vscode.commands.registerCommand(GO, go),

    // Go to Symbol in Workspace finds a row by its ID or by words of its text.
    vscode.languages.registerWorkspaceSymbolProvider({
      provideWorkspaceSymbols(query) {
        const words = query.toLowerCase();
        return [...loaded.values()].flatMap((result) =>
          (result.spec ? language.entries(result.spec) : [])
            .filter((entry) => entry.id.toLowerCase().includes(words) || entry.text.toLowerCase().includes(words))
            .map((entry) => new vscode.SymbolInformation(entry.id, vscode.SymbolKind.Key, entry.detail, locationOf(entry.place))),
        );
      },
    }),
    vscode.workspace.onDidSaveTextDocument(onMarkdown),
    vscode.workspace.onDidCloseTextDocument(onMarkdown),
    vscode.commands.registerCommand(FORMAT, format),

    vscode.languages.registerHoverProvider(EVERY_FILE, {
      provideHover(document, position) {
        const at = idAt(document, position);
        const spec = at && specFor(document);
        const row = at && spec ? language.describe(spec, at.id) : null;
        if (!at || !row) return undefined;
        const text = new vscode.MarkdownString(row.markdown);
        text.baseUri = vscode.Uri.file(join(row.dir, "index.md"));
        return new vscode.Hover(text, at.range);
      },
    }),

    vscode.languages.registerDefinitionProvider(EVERY_FILE, {
      provideDefinition(document, position) {
        const at = idAt(document, position);
        const spec = at && specFor(document);
        const place = at && spec ? language.declaration(spec, at.id) : null;
        return place ? locationOf(place) : undefined;
      },
    }),

    vscode.languages.registerReferenceProvider(EVERY_FILE, {
      provideReferences(document, position, options) {
        const at = idAt(document, position);
        const spec = at && specFor(document);
        if (!at || !spec) return undefined;
        const declared = options.includeDeclaration ? language.declaration(spec, at.id) : null;
        return [...(declared ? [declared] : []), ...language.referencesTo(spec, at.id)].map(locationOf);
      },
    }),

    vscode.languages.registerCompletionItemProvider(
      MARKDOWN,
      {
        provideCompletionItems(document, position) {
          const spec = specFor(document);
          const file = document.uri.fsPath;
          const at = language.completionAt(document.lineAt(position.line).text, position.character);
          if (!spec || !at || !language.moduleAt(spec, file)) return undefined;
          const range = new vscode.Range(position.line, at.start, position.line, at.end);
          return language.candidates(spec, file).map((candidate) => {
            const item = new vscode.CompletionItem(candidate.id, vscode.CompletionItemKind.Reference);
            item.detail = candidate.detail;
            item.documentation = new vscode.MarkdownString(candidate.text);
            item.range = range;
            // The rows of the module that is being edited come first.
            item.sortText = `${candidate.local ? 0 : 1}${candidate.id}`;
            return item;
          });
        },
      },
      "[",
    ),

    vscode.languages.registerDocumentFormattingEditProvider(MARKDOWN, {
      provideDocumentFormattingEdits(document) {
        const spec = specFor(document);
        const change = spec ? language.formatChange(spec, document.uri.fsPath) : null;
        return change ? [editOf(change)] : [];
      },
    }),

    vscode.languages.registerCodeActionsProvider(
      MARKDOWN,
      {
        provideCodeActions(_document, _range, actions) {
          const fixable = actions.diagnostics.filter((diagnostic) => diagnostic.source === SOURCE && typeof diagnostic.code === "string" && language.FORMAT_FIXES.has(diagnostic.code));
          if (fixable.length === 0) return [];
          const action = new vscode.CodeAction("Format the spec: write anchors, References lists and link definitions", vscode.CodeActionKind.QuickFix);
          action.command = { command: FORMAT, title: "Format the spec" };
          action.diagnostics = fixable;
          action.isPreferred = true;
          return [action];
        },
      },
      { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] },
    ),
  );

  // Check every spec in the workspace at the start, so that problems show for files that are not open.
  void vscode.workspace.findFiles("**/SPEC.md", "**/node_modules/**").then((indexes) => {
    for (const index of indexes) touched(index.fsPath);
  });
  for (const document of vscode.workspace.textDocuments) onMarkdown(document);
  vscode.window.visibleTextEditors.forEach(decorate);

  return {
    /** Called by VS Code to add to its Markdown preview. A reference shows the row from whichever spec in the workspace declares the ID. */
    extendMarkdownIt: (renderer) =>
      preview.extend(renderer, (id) => {
        for (const { spec } of loaded.values()) {
          const found = spec && language.rowOf(spec, id);
          if (found) return language.rowText(found.row);
        }
        return null;
      }),
  };
}

export function deactivate(): void {}
