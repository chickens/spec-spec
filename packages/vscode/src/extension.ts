/** The Spec Spec extension for VS Code. It connects the editor to `language.ts`, which does the work. */
import { readFile, stat } from "node:fs/promises";
import { basename, dirname, join, sep } from "node:path";
import * as vscode from "vscode";
import * as language from "./language.ts";
import * as preview from "./preview.ts";

/** How long after the last change to a file its spec is checked again, in milliseconds. */
const DELAY = 250;
const SOURCE = "spec-spec";
const FORMAT = "spec-spec.format";
const GO = "spec-spec.goToRow";
const TIDY = "spec-spec.updateFile";
const NEW_ROW = "spec-spec.newRow";
/** The context that the Enter key is bound on: the cursor is at the end of a row of a table with IDs, or on a row with nothing filled in. */
const AT_ROW = "spec-spec.atRow";
/** How long after the last change the anchors, the References list and the link definitions of a file are brought up to date, in milliseconds. */
const TIDY_DELAY = 700;
const OPEN = "spec-spec.open";
const OPEN_SOURCE = "spec-spec.openSource";
const ADD_ROW = "spec-spec.addRow";
const REFRESH = "spec-spec.refreshTree";
const NEW_MODULE = "spec-spec.newModule";
const NEW_FOLDER = "spec-spec.newFolder";
const RENAME_KEY = "spec-spec.renameKey";
const RENAME_ID = "spec-spec.renameId";
const TREE = "spec-spec.tree";
/** The view that lists the files beside a spec that cite nothing. */
const FILES = "spec-spec.files";
/** How long after git moves to another commit the specs are compared with their revision again, in milliseconds. */
const COMPARE_DELAY = 300;
/** The kind of data that an item dragged from the tree carries. */
const DRAGGED = "application/vnd.spec-spec.items";
const DROP_KIND = vscode.DocumentDropOrPasteEditKind.Text.append("spec-spec");
/** The icon of each kind of item in the tree. */
const ICONS: Record<language.Node["kind"], string> = {
  spec: "book",
  module: "markdown",
  section: "list-tree",
  term: "symbol-key",
  requirement: "pass",
  question: "question",
  reference: "references",
  citation: "code",
};
const ADD: Record<string, "requirement" | "term" | "question"> = {
  "spec-spec.addRequirement": "requirement",
  "spec-spec.addTerm": "term",
  "spec-spec.addQuestion": "question",
};

const MARKDOWN: vscode.DocumentSelector = { language: "markdown", scheme: "file" };
/** IDs are cited in code and tests too, so pointing at one works in every file. */
const EVERY_FILE: vscode.DocumentSelector = { scheme: "file" };
/** Every file, and ahead of the editor's own Markdown features in a Markdown file. */
const EVERY_FILE_FIRST: vscode.DocumentSelector = [{ language: "markdown", scheme: "file" }, { scheme: "file" }];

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

  /**
   * Goes to a place. A place in a file of a spec is shown in the Markdown preview, at the row it is in or below, unless the setting `spec-spec.open` or the caller asks for the Markdown itself.
   * A place in code is shown in the editor.
   */
  const open = async (place: language.Place, source = false): Promise<void> => {
    const root = rootOf(place.file);
    const spec = root ? loaded.get(root)?.spec : null;
    const preview = !source && vscode.workspace.getConfiguration("spec-spec").get("open", "preview") === "preview";
    if (preview && spec && language.moduleAt(spec, place.file)) {
      // The preview scrolls to the anchor that the link names, which is the anchor of the row.
      await vscode.commands.executeCommand("markdown.showPreview", vscode.Uri.file(place.file).with({ fragment: language.anchorAt(spec, place) }));
    } else {
      await vscode.window.showTextDocument(vscode.Uri.file(place.file), { selection: rangeOf(place), preserveFocus: !source });
    }
  };

  /** The words with the shape of an ID in each file outside the specs, by the path of the file. The tree and Find References show the ones that name a row. */
  const mentions = new Map<string, language.Mention[]>();
  const treeChanged = new vscode.EventEmitter<void>();
  let drawing: ReturnType<typeof setTimeout> | undefined;
  /** Draws the tree again, once for changes that come together. */
  const redraw = (): void => {
    clearTimeout(drawing);
    drawing = setTimeout(() => {
      // Beside the title of the view: the name of the spec, or how many specs the workspace has.
      const specs = [...loaded.values()];
      tree.description = specs.length === 1 ? specs[0]!.spec?.index.title || undefined : specs.length > 1 ? `${specs.length} specs` : undefined;
      // Beside the title of the second view: how many of the files beside the specs cite nothing.
      const lists = silent();
      const none = lists.reduce((sum, list) => sum + list.files.length, 0);
      const of = lists.reduce((sum, list) => sum + list.of, 0);
      files.description = of === 0 ? undefined : `${none} of ${of}`;
      treeChanged.fire();
    }, 100);
  };

  const within = (file: string, dir: string): boolean => file === dir || file.startsWith(dir + sep);
  /** The files outside the specs that were read as text. The ones among them that name no row are listed as citing nothing. */
  const read = new Set<string>();
  /** Whether a file is searched for citations: not Markdown, and not in a directory that the CLI's `coverage` skips too. */
  const searched = (file: string): boolean => {
    const names = vscode.workspace.asRelativePath(file, false).split(/[\\/]/);
    return !file.endsWith(".md") && !names.some((name) => name.startsWith(".") || name === "node_modules" || name === "dist");
  };
  /** Reads one file for words with the shape of an ID. */
  const search = async (file: string): Promise<void> => {
    mentions.delete(file);
    read.delete(file);
    if (!searched(file)) return;
    try {
      const stats = await stat(file);
      if (!stats.isFile() || stats.size > 1_000_000) return;
      const text = await readFile(file, "utf8");
      // A file that is not text cites nothing, and is not listed as a file that cites nothing either.
      if (text.includes("\0")) return;
      read.add(file);
      const found = language.idsIn(text);
      if (found.length > 0) mentions.set(file, found);
    } catch {
      // A file that is gone or cannot be read cites nothing.
    }
  };
  let searches = 0;
  /** Reads every file of the workspace for citations. */
  const searchAll = async (): Promise<void> => {
    const mine = ++searches;
    const exclude = vscode.workspace.getConfiguration("spec-spec").get("citations.exclude", "");
    const files = (await vscode.workspace.findFiles("**/*", exclude || null, 50_000)).filter((uri) => uri.scheme === "file").map((uri) => uri.fsPath);
    if (mine !== searches) return;
    mentions.clear();
    read.clear();
    for (let at = 0; at < files.length && mine === searches; at += 32) await Promise.all(files.slice(at, at + 32).map(search));
    redraw();
  };
  /** Whether a file belongs with a spec: it sits beside the spec, outside every spec folder. */
  const beside = (file: string, root: string): boolean => rootOf(file) === root && ![...loaded.keys()].some((folder) => within(file, folder));
  /** The citations that belong with a spec: those in the files that sit beside it, outside every spec folder. */
  const citationsOf = (root: string): language.Citation[] => [...mentions].flatMap(([file, found]) => (beside(file, root) ? found.map((mention) => ({ ...mention, file })) : []));

  /** The rows that each spec had at the revision it is compared with, by its folder. Null for a spec that cannot be compared. */
  const baselines = new Map<string, language.Baseline | null>();
  /** Reads from git the rows that a spec had at the revision that the setting `spec-spec.compareWith` names. */
  const compare = (root: string): void => {
    const revision = vscode.workspace.getConfiguration("spec-spec").get("compareWith", "HEAD").trim();
    watch(root);
    const found = revision === "" ? null : language.baseline(root, revision);
    baselines.set(root, typeof found === "string" ? null : found);
    // A revision that the person chose and that cannot be read is said once. With the setting as it comes, a folder that git has no commit of is simply not compared.
    if (typeof found === "string" && revision !== "HEAD" && !told.has(`${root}\n${revision}\n${found}`)) {
      told.add(`${root}\n${revision}\n${found}`);
      void vscode.window.showWarningMessage(`Spec Spec: the spec is not compared with ${revision}, the revision that the setting spec-spec.compareWith names: ${found}`);
    }
    redraw();
  };
  /** The failures to compare that were said already. */
  const told = new Set<string>();
  /** The directories of git outside the workspace folders that are watched, each with its watcher. */
  const watched = new Map<string, { dispose(): unknown }[]>();
  /**
   * Watches the repository that holds a spec when git keeps it outside the workspace folders: above the folder that is open, or apart from it for a worktree.
   * The watcher of the workspace sees a `.git` directory inside a workspace folder.
   */
  const watch = (root: string): void => {
    const dir = language.gitDirectoryOf(root);
    if (!dir || watched.has(dir) || vscode.workspace.getWorkspaceFolder(vscode.Uri.file(dir))) return;
    const moved = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(dir), "{HEAD,logs/HEAD}"));
    watched.set(dir, [moved, moved.onDidCreate(compareSoon), moved.onDidChange(compareSoon)]);
  };
  let comparing: ReturnType<typeof setTimeout> | undefined;
  /** Compares every spec again, once for changes that come together. */
  const compareSoon = (): void => {
    clearTimeout(comparing);
    comparing = setTimeout(() => [...loaded.keys()].forEach(compare), COMPARE_DELAY);
  };

  /** The files that cite nothing, for each spec that has some. */
  const silent = (): { result: language.Loaded; base: string; files: language.Silent[]; of: number }[] =>
    [...loaded.values()]
      .sort((a, b) => a.root.localeCompare(b.root))
      .flatMap((result) => {
        if (!result.spec) return [];
        const base = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(result.root))?.uri.fsPath ?? dirname(result.root);
        const all = [...read].filter((file) => beside(file, result.root));
        return [{ result, base, files: language.citeNothing(result.spec, all, citationsOf(result.root), base), of: all.length }];
      });

  /** A place as a link to its file, with the line and the character in the fragment, as the editor reads them from a link that is dragged: `L3,5`. */
  const placeUri = (place: language.Place): vscode.Uri => vscode.Uri.file(place.file).with({ fragment: `L${place.line + 1},${place.start + 1}` });

  /** The tree: each spec of the workspace, or the modules of the spec when there is one. */
  const outlines = (): language.Node[] => {
    const specs = [...loaded.values()]
      .sort((a, b) => a.root.localeCompare(b.root))
      .map((result) => language.outline(result, citationsOf(result.root), vscode.workspace.getWorkspaceFolder(vscode.Uri.file(result.root))?.uri.fsPath ?? dirname(result.root), baselines.get(result.root)));
    return specs.length === 1 && specs[0]!.children.length > 0 ? specs[0]!.children : specs;
  };
  const tree = vscode.window.createTreeView<language.Node>(TREE, {
    showCollapseAll: true,
    canSelectMany: true,
    // An item can be dragged into a file, where `provideDocumentDropEdits` below writes it, and a row can be dragged to another place in the tree.
    dragAndDropController: {
      dragMimeTypes: [DRAGGED, "text/uri-list"],
      dropMimeTypes: [DRAGGED],
      // A row that is dropped on another row of its kind takes its place in the table, and one dropped on a section goes to the end of the table there.
      async handleDrop(target, data) {
        const text = await data.get(DRAGGED)?.asString();
        const root = target?.place ? rootOf(target.place.file) : null;
        if (!text || !target || !root) return;
        const ids = (JSON.parse(text) as language.Dragged[]).flatMap((item) => (item.row !== null && ["term", "requirement", "question"].includes(item.kind) ? [item.row] : []));
        const spec = ids.length > 0 ? refresh(root).spec : null;
        if (!spec) return;
        const moved = language.moveRows(spec, ids, target.row !== undefined ? { row: target.row } : { rows: language.rowsUnder(target) });
        if (typeof moved === "string") void vscode.window.showInformationMessage(`Spec Spec: ${moved}`);
        else if (moved && (await apply([moved]))) refresh(root);
      },
      handleDrag(nodes, data) {
        data.set(DRAGGED, new vscode.DataTransferItem(JSON.stringify(nodes.map(language.dragged))));
        // Dropped on the editor area, an item opens its file at its line.
        const places = nodes.flatMap((node) => (node.place ? [placeUri(node.place).toString()] : []));
        data.set("text/uri-list", new vscode.DataTransferItem([...new Set(places)].join("\r\n")));
      },
    },
    treeDataProvider: {
      onDidChangeTreeData: treeChanged.event,
      getChildren: (node) => (node ? node.children : outlines()),
      getTreeItem(node) {
        const state = node.children.length === 0 ? vscode.TreeItemCollapsibleState.None : node.kind === "spec" ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed;
        const item = new vscode.TreeItem(node.label, state);
        item.id = node.id;
        item.description = node.description;
        item.tooltip = node.tooltip;
        // An item of a built spec has another name for the menus, so that it is offered nothing that changes the spec.
        item.contextValue = node.fixed && node.kind !== "citation" ? `${node.kind}.built` : node.kind;
        // A requirement that no code cites has an empty circle in the colour of a warning, and so does each item above it, up to the spec.
        // One that the code marks as not met has a struck circle, and so does each item above it that has nothing uncited.
        // One that code cites but no test does has a half circle, and so does each item above it that has nothing uncited or not met.
        // An item whose requirements are all cited, by a test where the spec has tests that cite rows, has a green tick.
        // Under a row, a place that marks it as not met has the struck circle, and a mark with no reason has a warning.
        item.iconPath =
          node.cited === false
            ? new vscode.ThemeIcon("circle-outline", new vscode.ThemeColor("list.warningForeground"))
            : node.met === false
              ? new vscode.ThemeIcon("circle-slash", new vscode.ThemeColor("list.warningForeground"))
              : node.tested === false
                ? new vscode.ThemeIcon("color-mode", new vscode.ThemeColor("charts.blue"))
                : node.cited
                  ? new vscode.ThemeIcon("pass", new vscode.ThemeColor("testing.iconPassed"))
                  : new vscode.ThemeIcon(node.problem ? "warning" : node.mark === "not met" ? "circle-slash" : node.test ? "beaker" : ICONS[node.kind]);
        if (node.place) {
          item.command = { command: OPEN, title: "Open", arguments: [node.place] };
          // With its file, an item is dragged as the file is from the Explorer, so that a chat attaches the file.
          // The line in the fragment is taken off again when the item is dragged. It keeps the editor from marking the item with the changes and the problems of the file.
          item.resourceUri = placeUri(node.place);
        }
        return item;
      },
    },
  });

  /** An item of the second view: a file that cites nothing, or a spec that has such files when the workspace has several specs. */
  type FileItem = { file: string; label: string } | { name: string; root: string; files: language.Silent[] };
  /** The second view: the files beside each spec that cite nothing. Selecting one opens it. */
  const files = vscode.window.createTreeView<FileItem>(FILES, {
    treeDataProvider: {
      onDidChangeTreeData: treeChanged.event,
      getChildren(item) {
        if (item) return "files" in item ? item.files : [];
        const lists = silent();
        return lists.length === 1 ? lists[0]!.files : lists.filter((list) => list.files.length > 0).map((list) => ({ name: list.result.spec?.index.title || basename(list.result.root), root: list.result.root, files: list.files }));
      },
      getTreeItem(item) {
        if ("files" in item) {
          const group = new vscode.TreeItem(item.name, vscode.TreeItemCollapsibleState.Expanded);
          group.id = `spec:${item.root}`;
          group.description = `${item.files.length} ${item.files.length === 1 ? "file" : "files"}`;
          return group;
        }
        const entry = new vscode.TreeItem(item.label, vscode.TreeItemCollapsibleState.None);
        entry.id = item.file;
        entry.tooltip = `${item.label} cites no row of the spec`;
        entry.iconPath = new vscode.ThemeIcon("file");
        entry.resourceUri = vscode.Uri.file(item.file);
        entry.command = { command: "vscode.open", title: "Open", arguments: [vscode.Uri.file(item.file)] };
        return entry;
      },
    },
  });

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
    // A spec that is read for the first time is compared with its revision in git, once the editor is free.
    if (!baselines.has(root)) {
      baselines.set(root, null);
      compareSoon();
    }
    showStatus();
    redraw();
    return result;
  };

  /** Stops showing a spec whose index is gone. */
  const forget = (root: string): void => {
    clearTimeout(timers.get(root));
    timers.delete(root);
    stale.delete(root);
    loaded.delete(root);
    baselines.delete(root);
    for (const file of shown.get(root) ?? []) diagnostics.delete(vscode.Uri.file(file));
    shown.delete(root);
    redraw();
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

  /**
   * Makes changes to files, and with them a new file. Each changed file that had no unsaved changes is saved,
   * so that a file that is not open in an editor does not stay changed where the author cannot see it.
   */
  const apply = async (files: readonly language.FileChanges[], created?: { file: string; text: string }): Promise<boolean> => {
    const edit = new vscode.WorkspaceEdit();
    if (created) edit.createFile(vscode.Uri.file(created.file), { contents: new TextEncoder().encode(created.text) });
    const saved: vscode.TextDocument[] = [];
    for (const { file, changes } of files) {
      const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
      if (!document.isDirty) saved.push(document);
      edit.set(document.uri, changes.map(editOf));
    }
    if (!(await vscode.workspace.applyEdit(edit))) {
      void vscode.window.showErrorMessage("Spec Spec: the change could not be made.");
      return false;
    }
    for (const document of saved) await document.save();
    return true;
  };

  /** The spec that an item of the tree is in, read again, with the module of the item when it is in one. */
  const specOf = (node: language.Node | undefined) => {
    const file = node?.place?.file;
    const root = (file ? rootOf(file) : null) ?? activeRoot();
    const spec = root ? refresh(root).spec : null;
    const module = spec && file ? language.moduleAt(spec, file) : null;
    return root && spec ? { root, spec, module: module && !module.isIndex ? module : null } : null;
  };

  /** Tells the author why a spec cannot be changed, when it cannot. A spec that was read from a built file is read only. */
  const refused = (spec: { built: boolean }): boolean => {
    if (!spec.built) return false;
    void vscode.window.showInformationMessage(`Spec Spec: ${language.BUILT}`);
    return true;
  };

  /** Gives rows new IDs in the spec and in the code and tests that cite them. */
  const rename = async (root: string, renamed: Map<string, string>, from: string, to: string): Promise<void> => {
    const files = language.renameChanges(root, unsaved(), citationsOf(root), renamed);
    if (!(await apply(files))) return;
    refresh(root);
    void vscode.window.showInformationMessage(`Spec Spec: renamed ${from} to ${to} in ${files.length} ${files.length === 1 ? "file" : "files"}.`);
  };

  /** Changes the key of a module, and with it every ID of the module, wherever it is written. */
  const renameKey = async (node?: language.Node): Promise<void> => {
    const found = specOf(node);
    if (found && refused(found.spec)) return;
    if (!found?.module || found.module.key === "") {
      void vscode.window.showInformationMessage("Spec Spec: pick a module with rows to rename its key. A module has a key once it has a row.");
      return;
    }
    const { root, spec, module } = found;
    const key = await vscode.window.showInputBox({
      title: `Rename the key ${module.key}`,
      prompt: "The new key of the module. Each ID of the module is changed where it is declared, referenced and cited.",
      value: module.key,
      validateInput: (value) => language.keyProblem(spec, value, module.key),
    });
    if (key && key !== module.key && !language.keyProblem(spec, key, module.key)) await rename(root, language.withKey(spec, module.key, key), module.key, key);
  };

  /** Changes the ID of a row wherever it is written. */
  const renameId = async (node?: language.Node): Promise<void> => {
    const found = specOf(node);
    const id = node?.row;
    if (!found || !id || !language.rowOf(found.spec, id) || refused(found.spec)) return;
    const { root, spec } = found;
    const name = await vscode.window.showInputBox({
      title: `Rename ${id}`,
      prompt: "The new ID of the row. It is changed where it is declared, referenced and cited.",
      value: id,
      valueSelection: [id.indexOf("-") + 1, id.length],
      validateInput: (value) => language.idProblem(spec, value, id),
    });
    if (name && name !== id && !language.idProblem(spec, name, id)) await rename(root, new Map([[id, name]]), id, name);
  };

  /** Makes a module beside the module of an item of the tree, or at the top of the spec folder, lists it in the index and opens it. With `folder`, the module goes in a new folder. */
  const create = async (node: language.Node | undefined, folder: boolean): Promise<void> => {
    const found = specOf(node);
    if (!found) {
      void vscode.window.showInformationMessage("Spec Spec: there is no spec here to add a module to. Open a file of the spec first.");
      return;
    }
    if (refused(found.spec)) return;
    const { root, spec, module } = found;
    let dir = module ? dirname(module.file) : root;
    if (folder) {
      const name = await vscode.window.showInputBox({
        title: "New folder in the spec",
        prompt: "The name of the folder. A folder of a spec holds modules, so the next step asks for its first module.",
        validateInput: (value) => (value === "" || /^[A-Za-z0-9][\w.-]*$/.test(value) ? null : "A name of letters, digits, hyphens, underscores and dots"),
      });
      if (!name) return;
      dir = join(dir, name);
    }
    const problem = (title: string) => {
      const made = language.newModule(spec, title.trim(), dir, module?.file ?? null);
      return typeof made === "string" ? made : null;
    };
    const title = await vscode.window.showInputBox({
      title: folder ? `New module in ${basename(dir)}` : "New module",
      prompt: "The title of the module, such as Payments. Its file is named after it, and it is added to the contents of SPEC.md.",
      validateInput: (value) => (value.trim() === "" ? null : problem(value)),
    });
    const made = title?.trim() ? language.newModule(spec, title.trim(), dir, module?.file ?? null) : null;
    if (!made) return;
    if (typeof made === "string") {
      void vscode.window.showInformationMessage(`Spec Spec: ${made}`);
      return;
    }
    if (!(await apply([made.index], made))) return;
    refresh(root);
    await vscode.window.showTextDocument(vscode.Uri.file(made.file), { selection: rangeOf(made.select) });
  };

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
    if (refused(spec)) return;
    const changes = language.formatAll(spec);
    if (changes.length === 0) {
      void vscode.window.showInformationMessage("Spec Spec: the spec is already formatted.");
      return;
    }
    const edit = new vscode.WorkspaceEdit();
    for (const file of changes) edit.set(vscode.Uri.file(file.file), file.changes.map(editOf));
    if (!(await vscode.workspace.applyEdit(edit))) {
      void vscode.window.showErrorMessage("Spec Spec: the spec could not be formatted.");
      return;
    }
    for (const { file } of changes) await (await vscode.workspace.openTextDocument(vscode.Uri.file(file))).save();
    refresh(root);
    void vscode.window.showInformationMessage(`Spec Spec: formatted ${changes.length} ${changes.length === 1 ? "file" : "files"}.`);
  };

  const linesOf = (document: vscode.TextDocument): string[] => document.getText().split(/\r?\n/);
  const isSpecFile = (document: vscode.TextDocument): boolean => document.uri.scheme === "file" && document.languageId === "markdown";
  /** When the parts that can be derived are written: as the author types, when the file is saved, or never. */
  const updating = (): string => vscode.workspace.getConfiguration("spec-spec").get("update", "asYouType");

  /**
   * Brings the anchors, the list under References and the link definitions of the file in an editor up to date, without waiting for it to be saved.
   * The line that the cursor is on is left alone until the cursor leaves it, so that what is being typed does not move.
   */
  const tidy = async (editor: vscode.TextEditor | undefined): Promise<void> => {
    if (!editor || !isSpecFile(editor.document)) return;
    const spec = specFor(editor.document);
    if (!spec) return;
    const busy = new Set(editor.selections.map((selection) => selection.active.line));
    const changes = language.formatChanges(spec, editor.document.uri.fsPath).filter((change) => {
      for (const line of busy) if ((change.from.line <= line && line < change.to.line) || (change.from.line === line && change.to.line === line)) return false;
      return true;
    });
    if (changes.length === 0) return;
    // The change joins the author's last change, so that one undo takes back both.
    await editor.edit((builder) => changes.forEach((change) => builder.replace(editOf(change).range, change.text)), { undoStopBefore: false, undoStopAfter: false });
  };

  /** The files that the author has changed in this session. Only these are brought up to date as the cursor moves. */
  const edited = new Set<string>();
  let tidying: ReturnType<typeof setTimeout> | undefined;
  const tidySoon = (): void => {
    clearTimeout(tidying);
    if (updating() !== "asYouType") return;
    tidying = setTimeout(() => void tidy(vscode.window.activeTextEditor), TIDY_DELAY);
  };

  /** Says whether the Enter key adds a row where the cursor is. */
  const setAtRow = (editor: vscode.TextEditor | undefined): void => {
    let atRow = false;
    if (editor && isSpecFile(editor.document) && editor.selections.length === 1 && rootOf(editor.document.uri.fsPath)) {
      const { active } = editor.selection;
      const lines = linesOf(editor.document);
      // The spec as last read is enough here: only the key of the module is used.
      const spec = language.tableAt(lines, active.line) ? (loaded.get(rootOf(editor.document.uri.fsPath)!)?.spec ?? specFor(editor.document)) : null;
      const row = spec ? language.nextRow(spec, editor.document.uri.fsPath, lines, active.line) : null;
      atRow = row !== null && (row.untouched || (editor.selection.isEmpty && lines[active.line]!.slice(active.character).trim() === ""));
    }
    void vscode.commands.executeCommand("setContext", AT_ROW, atRow);
  };

  /** The Enter key in a table with IDs: starts the next row, or ends the table when the row has nothing filled in. */
  const newRow = async (): Promise<void> => {
    const editor = vscode.window.activeTextEditor;
    const spec = editor && specFor(editor.document);
    const line = editor?.selection.active.line ?? 0;
    const lines = editor ? linesOf(editor.document) : [];
    const row = editor && spec ? language.nextRow(spec, editor.document.uri.fsPath, lines, line) : null;
    if (!editor || !row) {
      await vscode.commands.executeCommand("type", { text: "\n" });
      return;
    }
    const whole = new vscode.Range(line, 0, line, lines[line]!.length);
    if (row.untouched) await editor.edit((builder) => builder.replace(whole, ""));
    else await editor.insertSnippet(new vscode.SnippetString(`\n${row.snippet}`), whole.end);
  };

  /** Adds a row of one kind to the table of that kind in the section of the cursor, or starts such a table at the cursor. */
  const add = async (kind: "requirement" | "term" | "question"): Promise<void> => {
    const editor = vscode.window.activeTextEditor;
    const spec = editor && isSpecFile(editor.document) ? specFor(editor.document) : null;
    if (spec && refused(spec)) return;
    const place = editor && spec ? language.addition(spec, editor.document.uri.fsPath, linesOf(editor.document), editor.selection.active.line, kind) : null;
    if (!editor || !place) {
      void vscode.window.showInformationMessage("Spec Spec: open a module of a spec to add a row to it. The index, SPEC.md, has no rows.");
      return;
    }
    await editor.insertSnippet(new vscode.SnippetString(place.snippet), new vscode.Position(place.line, place.character));
  };

  /**
   * Adds a row from an item of the tree, with its ID and its cells ready to type over: after the last row of the table that a row is in,
   * or of the last table in a section or a module.
   */
  const addRow = async (node?: language.Node): Promise<void> => {
    if (node?.fixed && refused({ built: true })) return;
    const last = node ? language.lastRow(node) : null;
    if (!last?.place) {
      void vscode.window.showInformationMessage("Spec Spec: there is no table here to add a row to. Open the module and type | on an empty line to start one.");
      return;
    }
    const editor = await vscode.window.showTextDocument(vscode.Uri.file(last.place.file), { selection: rangeOf(last.place) });
    const spec = specFor(editor.document);
    const place = spec ? language.addition(spec, last.place.file, linesOf(editor.document), last.place.line, last.kind as "requirement" | "term" | "question") : null;
    if (place) await editor.insertSnippet(new vscode.SnippetString(place.snippet), new vscode.Position(place.line, place.character));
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
    if (picked) await open(picked.place);
  };

  const watcher = vscode.workspace.createFileSystemWatcher("**/*.md");
  /** The files that can cite a row change too. */
  const code = vscode.workspace.createFileSystemWatcher("**/*");
  const written = (uri: vscode.Uri): void => {
    if (uri.scheme !== "file" || !searched(uri.fsPath)) return;
    // A file that the setting leaves out of the search is left out when it is written too.
    const exclude = vscode.workspace.getConfiguration("spec-spec").get("citations.exclude", "");
    if (exclude && language.matchesGlob(exclude, vscode.workspace.asRelativePath(uri.fsPath, false).split(/[\\/]/).join("/"))) return;
    void search(uri.fsPath).then(redraw);
  };
  /** git writes these files when it moves to another commit: after a commit, a checkout, a merge or a reset. The revision that a spec is compared with can name another commit then. */
  const moved = vscode.workspace.createFileSystemWatcher("**/.git/{HEAD,logs/HEAD}");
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
    code,
    code.onDidCreate(written),
    code.onDidChange(written),
    code.onDidDelete((uri) => {
      // A directory that is deleted takes its files with it.
      for (const file of [...mentions.keys()]) if (within(file, uri.fsPath)) mentions.delete(file);
      for (const file of [...read]) if (within(file, uri.fsPath)) read.delete(file);
      redraw();
    }),
    moved,
    moved.onDidCreate(compareSoon),
    moved.onDidChange(compareSoon),
    { dispose: () => watched.forEach((list) => list.forEach((item) => item.dispose())) },
    tree,
    files,
    treeChanged,
    { dispose: () => clearTimeout(drawing) },
    { dispose: () => clearTimeout(comparing) },
    vscode.commands.registerCommand(OPEN, (place: language.Place) => open(place)),
    // The button on an item of the tree goes to the Markdown itself.
    vscode.commands.registerCommand(ADD_ROW, addRow),
    vscode.commands.registerCommand(OPEN_SOURCE, (node?: language.Node) => (node?.place ? open(node.place, true) : undefined)),
    vscode.commands.registerCommand(NEW_MODULE, (node?: language.Node) => create(node, false)),
    vscode.commands.registerCommand(NEW_FOLDER, (node?: language.Node) => create(node, true)),
    vscode.commands.registerCommand(RENAME_KEY, renameKey),
    vscode.commands.registerCommand(RENAME_ID, renameId),
    vscode.commands.registerCommand(REFRESH, () => {
      for (const root of loaded.keys()) schedule(root);
      compareSoon();
      return searchAll();
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("spec-spec.citations")) void searchAll();
      if (event.affectsConfiguration("spec-spec.compareWith")) compareSoon();
    }),
    vscode.workspace.onDidOpenTextDocument(onMarkdown),
    vscode.workspace.onDidChangeTextDocument((event) => {
      onMarkdown(event.document);
      for (const editor of vscode.window.visibleTextEditors) if (editor.document === event.document) decorate(editor);
      if (event.document !== vscode.window.activeTextEditor?.document || !isSpecFile(event.document) || event.contentChanges.length === 0) return;
      setAtRow(vscode.window.activeTextEditor);
      // After an undo or a redo the file is left as the author put it.
      if (event.reason !== undefined) return clearTimeout(tidying);
      edited.add(event.document.uri.fsPath);
      tidySoon();
    }),
    vscode.window.onDidChangeTextEditorSelection((event) => {
      setAtRow(event.textEditor);
      if (event.textEditor === vscode.window.activeTextEditor && edited.has(event.textEditor.document.uri.fsPath)) tidySoon();
    }),
    vscode.workspace.onWillSaveTextDocument((event) => {
      if (updating() === "never" || !isSpecFile(event.document)) return;
      const spec = specFor(event.document);
      if (spec) event.waitUntil(Promise.resolve(language.formatChanges(spec, event.document.uri.fsPath).map(editOf)));
    }),
    { dispose: () => clearTimeout(tidying) },
    vscode.commands.registerCommand(TIDY, () => tidy(vscode.window.activeTextEditor)),
    vscode.commands.registerCommand(NEW_ROW, newRow),
    ...Object.entries(ADD).map(([command, kind]) => vscode.commands.registerCommand(command, () => add(kind))),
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
        const row = at && spec ? language.describe(spec, at.id, baselines.get(rootOf(document.uri.fsPath) ?? "")) : null;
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
        const cited = citationsOf(rootOf(document.uri.fsPath) ?? "").filter((citation) => citation.id === at.id);
        return [...(declared ? [declared] : []), ...language.referencesTo(spec, at.id), ...cited].map(locationOf);
      },
    }),

    // Rename Symbol on an ID, in the spec or in code, gives the row a new ID wherever it is written.
    vscode.languages.registerRenameProvider(EVERY_FILE_FIRST, {
      prepareRename(document, position) {
        const at = idAt(document, position);
        const spec = at && specFor(document);
        if (!at || !spec || !language.rowOf(spec, at.id)) throw new Error("Spec Spec renames the ID of a row of the spec.");
        if (spec.built) throw new Error(language.BUILT);
        return at.range;
      },
      provideRenameEdits(document, position, name) {
        const at = idAt(document, position);
        const root = rootOf(document.uri.fsPath);
        const spec = at && specFor(document);
        if (!at || !root || !spec || spec.built || !language.rowOf(spec, at.id)) return undefined;
        const problem = language.idProblem(spec, name, at.id);
        if (problem) throw new Error(problem);
        const edit = new vscode.WorkspaceEdit();
        for (const { file, changes } of language.renameChanges(root, unsaved(), citationsOf(root), new Map([[at.id, name]]))) edit.set(vscode.Uri.file(file), changes.map(editOf));
        return edit;
      },
    }),

    vscode.languages.registerCompletionItemProvider(
      MARKDOWN,
      {
        provideCompletionItems(document, position) {
          const spec = specFor(document);
          const file = document.uri.fsPath;
          if (!spec || spec.built || !language.moduleAt(spec, file)) return undefined;
          const lines = linesOf(document);
          const update = { command: TIDY, title: "Update the References list and the link definitions" };

          // A component: a table, its next row, a Scope, or a section that the standard names.
          const scaffolds = language.scaffoldsAt(spec, file, lines, position.line, position.character);
          if (scaffolds.length > 0) {
            const range = new vscode.Range(position.line, 0, position.line, position.character);
            return scaffolds.map((scaffold, order) => {
              const item = new vscode.CompletionItem(scaffold.label, vscode.CompletionItemKind.Snippet);
              item.detail = scaffold.detail;
              item.insertText = new vscode.SnippetString(scaffold.snippet);
              item.filterText = scaffold.filter;
              item.range = range;
              item.sortText = String(order);
              if (scaffold.format) item.command = update;
              return item;
            });
          }

          // A reference: after `[`, or after a key of the spec and a hyphen. Not where a row names its own ID.
          const at = language.completionAt(lines[position.line] ?? "", position.character, language.keysOf(spec));
          if (!at || (!at.bracketed && language.inIdCell(lines, position.line, position.character))) return undefined;
          const range = new vscode.Range(position.line, at.start, position.line, at.end);
          return language.candidates(spec, file).map((candidate) => {
            const item = new vscode.CompletionItem(candidate.id, vscode.CompletionItemKind.Reference);
            item.detail = candidate.detail;
            item.documentation = new vscode.MarkdownString(candidate.text);
            item.insertText = language.referenceText(candidate.id, at);
            item.filterText = candidate.id;
            item.range = range;
            // The rows of the module that is being edited come first.
            item.sortText = `${candidate.local ? 0 : 1}${candidate.id}`;
            // Once the reference is written, its link definition and its place in the References list are written too.
            item.command = update;
            return item;
          });
        },
      },
      "[",
      "-",
      "|",
      "#",
    ),

    // An item of the tree that is dropped into a file of a spec is written as a reference, and into any other file as a citation.
    vscode.languages.registerDocumentDropEditProvider(EVERY_FILE, {
      async provideDocumentDropEdits(document, position, data) {
        const text = await data.get(DRAGGED)?.asString();
        if (!text) return undefined;
        const spec = specFor(document);
        const inSpec = spec && language.moduleAt(spec, document.uri.fsPath) ? spec : null;
        const written = language.dropText(inSpec, JSON.parse(text) as language.Dragged[], { file: document.uri.fsPath, languageId: document.languageId, line: document.lineAt(position.line).text });
        if (written === null) return undefined;
        // An item of the tree carries its file too, which the editor would write as a path or as a link. Those give way to an edit of the kind text.
        const edit = new vscode.DocumentDropEdit(written, inSpec ? "Insert a reference" : "Insert the ID", DROP_KIND);
        const root = rootOf(document.uri.fsPath);
        if (inSpec && root) {
          // The link definition of the row and its place in the list under References are written with the reference, as one change.
          const changes = language.changesAfterInsert(root, unsaved(), document.uri.fsPath, document.getText(), { line: position.line, character: position.character }, written);
          if (changes.length > 0) {
            edit.additionalEdit = new vscode.WorkspaceEdit();
            edit.additionalEdit.set(document.uri, changes.map(editOf));
          }
        }
        return edit;
      },
    }, { dropMimeTypes: [DRAGGED], providedDropEditKinds: [DROP_KIND] }),

    vscode.languages.registerDocumentFormattingEditProvider(MARKDOWN, {
      provideDocumentFormattingEdits(document) {
        const spec = specFor(document);
        return spec ? language.formatChanges(spec, document.uri.fsPath).map(editOf) : [];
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
  void searchAll();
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
