// Runs the built extension against a stand-in for the editor's API. This checks how the extension uses the API, not the editor itself.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { test } from "node:test";
import { buildSpec, loadSpec } from "../../spec-spec/src/index.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

class Position {
  line: number;
  character: number;
  constructor(line: number, character: number) {
    this.line = line;
    this.character = character;
  }
}
class Range {
  start: Position;
  end: Position;
  constructor(startLine: number, startCharacter: number, endLine: number, endCharacter: number) {
    this.start = new Position(startLine, startCharacter);
    this.end = new Position(endLine, endCharacter);
  }
}
class Holder {
  [key: string]: Any;
  constructor(...values: Any[]) {
    this.values = values;
  }
}
class Uri {
  scheme = "file";
  fsPath: string;
  fragment = "";
  constructor(fsPath: string) {
    this.fsPath = fsPath;
  }
  with(change: { fragment: string }) {
    return Object.assign(new Uri(this.fsPath), change);
  }
  toString() {
    return `file://${this.fsPath}${this.fragment ? `#${this.fragment}` : ""}`;
  }
}
const uri = (fsPath: string) => new Uri(fsPath);

/** A document as the editor gives it to an extension. */
const documentOf = (path: string, text: string, isDirty = true, languageId = "markdown") => ({
  uri: uri(path),
  languageId,
  isDirty,
  getText: () => text,
  lineAt: (line: number) => ({ text: text.split("\n")[line] ?? "" }),
  save: async () => true,
});

const root = join(realpathSync(mkdtempSync(join(tmpdir(), "spec-spec-extension-"))), "project");
const spec = join(root, "spec");
mkdirSync(join(root, "src"), { recursive: true });
cpSync(join(import.meta.dirname, "../../../examples/hop/spec"), spec, { recursive: true });
const read = (path: string): string => readFileSync(join(spec, path), "utf8");
// Code beside the spec: a test that cites two rows, one of them twice, and files that are not searched.
writeFileSync(join(root, "src", "links.test.ts"), '// LINKS-slug-unique\ntest("LINKS-slug-unique: a slug is given once", () => {});\n\ntest("LINKS-slug-length", () => {});\n// UTF-8 and LINKS-no-such-row are not rows\n');
mkdirSync(join(root, "node_modules", "other"), { recursive: true });
writeFileSync(join(root, "node_modules", "other", "index.js"), "// LINKS-never-deleted\n");
writeFileSync(join(root, "NOTES.md"), "LINKS-never-deleted is described here.\n");
/** Every file under a directory. */
const filesUnder = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)]));

const providers: Record<string, Any> = {};
const listeners: Record<string, ((value: Any) => void)[]> = {};
const commands: Record<string, () => Promise<void>> = {};
const shown = new Map<string, Any[]>();
const messages: string[] = [];
/** The directories of git that the extension watches, each with the files it watches there. */
const watchedGit: string[] = [];
const documents: Any[] = [];
const on = (name: string) => (listener: (value: Any) => void) => {
  (listeners[name] ??= []).push(listener);
  return { dispose() {} };
};
const provider = (name: string) => (_selector: Any, value: Any) => {
  providers[name] = value;
  return { dispose() {} };
};
const say = (message: string) => void messages.push(message);
const status = { text: "", tooltip: "", command: "", visible: false, show: () => void (status.visible = true), hide: () => void (status.visible = false), dispose() {} };
const editors: Any[] = [];
const opened: Any[] = [];
/** The snippets that the extension wrote into a file that it opened. */
const inserted: { file: string; text: string; at: Position }[] = [];
/** What is typed into the next boxes that ask for a value, and the boxes that were shown. */
const answers: string[] = [];
const asked: Any[] = [];
/** The label of the item that the next list picks. */
let pick = "";
/** The value of the setting `spec-spec.update`. */
let update = "onSave";
/** The other settings that a test has given a value. */
const settings: Record<string, unknown> = {};
/** The previews that the extension opened. */
const previews: Uri[] = [];
const contexts: Record<string, unknown> = {};
/** The tree that the extension made, and how many times it asked for it to be drawn again. */
let tree: Any;
let drag: Any;
/** The view that holds the tree, as the editor gives it to the extension. */
const view: Any = { dispose() {} };
/** The second view and its list: the files that cite nothing. */
const filesView: Any = { dispose() {} };
let fileList: Any;
let drawn = 0;
const typed: string[] = [];

/** A text with edits made to it, the last in the text first, so that the places of the others stay right. */
function applyTo(before: string, edits: { range: Range; newText: string }[]): string {
  const lines = before.split("\n");
  const offset = (at: Position) => lines.slice(0, at.line).reduce((sum, line) => sum + line.length + 1, 0) + at.character;
  const ordered = [...edits].sort((a, b) => offset(b.range.start) - offset(a.range.start));
  return ordered.reduce((text, edit) => text.slice(0, offset(edit.range.start)) + edit.newText + text.slice(offset(edit.range.end)), before);
}

const vscode = {
  Position,
  Range,
  Uri: { file: uri },
  RelativePattern: class {
    base: Any;
    pattern: string;
    constructor(base: Any, pattern: string) {
      this.base = base;
      this.pattern = pattern;
    }
  },
  DiagnosticSeverity: { Error: 0 },
  StatusBarAlignment: { Right: 2 },
  SymbolKind: { Key: 19 },
  SymbolInformation: Holder,
  CompletionItemKind: { Reference: 17, Snippet: 14 },
  SnippetString: Holder,
  CodeActionKind: { QuickFix: "quickfix" },
  TreeItemCollapsibleState: { None: 0, Collapsed: 1, Expanded: 2 },
  TreeItem: Holder,
  DataTransferItem: class {
    value: string;
    constructor(value: string) {
      this.value = value;
    }
    asString = async () => this.value;
  },
  DocumentDropEdit: Holder,
  DocumentDropOrPasteEditKind: { Text: { append: (name: string) => `text.${name}` } },
  ThemeIcon: Holder,
  ThemeColor: Holder,
  EventEmitter: class {
    event = () => ({ dispose() {} });
    fire = () => void drawn++;
    dispose() {}
  },
  Diagnostic: class {
    range: Range;
    message: string;
    code?: string;
    source?: string;
    constructor(range: Range, message: string) {
      this.range = range;
      this.message = message;
    }
  },
  Location: class {
    uri: Any;
    range: Range;
    constructor(at: Any, range: Range) {
      this.uri = at;
      this.range = range;
    }
  },
  TextEdit: { replace: (range: Range, newText: string) => ({ range, newText }) },
  MarkdownString: Holder,
  Hover: Holder,
  CompletionItem: Holder,
  CodeAction: Holder,
  WorkspaceEdit: class {
    edits = new Map<string, Any[]>();
    created: { path: string; contents: Uint8Array }[] = [];
    set(at: Any, edits: Any[]) {
      this.edits.set(at.fsPath, edits);
    }
    createFile(at: Any, options: Any) {
      this.created.push({ path: at.fsPath, contents: options.contents });
    }
  },
  languages: {
    createDiagnosticCollection: () => ({ set: (at: Any, list: Any[]) => shown.set(at.fsPath, list), delete: (at: Any) => shown.delete(at.fsPath), dispose() {} }),
    registerHoverProvider: provider("hover"),
    registerDefinitionProvider: provider("definition"),
    registerReferenceProvider: provider("references"),
    registerCompletionItemProvider: provider("completion"),
    registerDocumentFormattingEditProvider: provider("formatting"),
    registerDocumentDropEditProvider: provider("drop"),
    registerCodeActionsProvider: provider("actions"),
    registerRenameProvider: provider("rename"),
    registerWorkspaceSymbolProvider: (value: Any) => provider("symbols")(null, value),
  },
  commands: {
    registerCommand: (name: string, run: () => Promise<void>) => ((commands[name] = run), { dispose() {} }),
    executeCommand: async (name: string, ...rest: Any[]) => {
      if (name === "setContext") contexts[rest[0]] = rest[1];
      if (name === "type") typed.push(rest[0].text);
      if (name === "markdown.showPreview") previews.push(rest[0]);
    },
  },
  window: {
    activeTextEditor: undefined as Any,
    visibleTextEditors: editors,
    showInformationMessage: say,
    showWarningMessage: say,
    showErrorMessage: say,
    createStatusBarItem: () => status,
    createTreeView: (id: string, options: Any) => {
      if (id === "spec-spec.files") return (fileList = options.treeDataProvider), filesView;
      return (tree = options.treeDataProvider), (drag = options.dragAndDropController), view;
    },
    createTextEditorDecorationType: (style: Any) => ({ style, dispose() {} }),
    onDidChangeVisibleTextEditors: on("editors"),
    onDidChangeActiveTextEditor: on("active"),
    onDidChangeTextEditorSelection: on("selection"),
    showQuickPick: async (items: Any[]) => items.find((item) => item.label === pick),
    // Gives the next answer, unless the box says that it cannot be accepted.
    showInputBox: async (options: Any) => {
      asked.push(options);
      const value = answers.shift();
      const problem = value === undefined ? null : options.validateInput?.(value);
      if (problem) messages.push(problem);
      return problem ? undefined : value;
    },
    // Gives an editor on the file, which records the snippets that the extension writes with it.
    showTextDocument: async (at: Any, options: Any) => {
      opened.push({ at, options });
      const document = documentOf(at.fsPath, existsSync(at.fsPath) ? readFileSync(at.fsPath, "utf8") : "", false);
      return { document, insertSnippet: async (snippet: Any, place: Position) => void inserted.push({ file: at.fsPath, text: snippet.values[0], at: place }) };
    },
  },
  workspace: {
    textDocuments: documents,
    findFiles: async (pattern: string) => (pattern === "**/SPEC.md" ? [uri(join(spec, "SPEC.md"))] : filesUnder(root).map(uri)),
    createFileSystemWatcher: (pattern: Any) => {
      // The watcher of a repository is given the directory of git and the files in it to watch.
      if (typeof pattern !== "string") watchedGit.push(`${pattern.base.fsPath}: ${pattern.pattern}`);
      const of = pattern === "**/*.md" ? "" : typeof pattern !== "string" || pattern.includes(".git") ? "Git" : "Code";
      return { onDidCreate: on(`created${of}`), onDidChange: on(`written${of}`), onDidDelete: on(`deleted${of}`), dispose() {} };
    },
    asRelativePath: (path: string) => relative(root, path),
    getWorkspaceFolder: (of: Any) => (of.fsPath === root || of.fsPath.startsWith(root + sep) ? { uri: uri(root) } : undefined),
    onDidChangeConfiguration: on("configuration"),
    onDidOpenTextDocument: on("opened"),
    onDidChangeTextDocument: on("changed"),
    onDidSaveTextDocument: on("saved"),
    onDidCloseTextDocument: on("closed"),
    onWillSaveTextDocument: on("saving"),
    getConfiguration: () => ({ get: (name: string, otherwise: Any) => (name === "update" ? update : (settings[name] ?? otherwise)) }),
    // Makes each edit in the file on disk, as the editor does once the document is saved.
    applyEdit: async (edit: Any) => {
      for (const { path, contents } of edit.created) {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, contents);
      }
      for (const [path, edits] of edit.edits as Map<string, Any[]>) {
        writeFileSync(path, applyTo(readFileSync(path, "utf8"), edits));
      }
      return true;
    },
    openTextDocument: async (at: Any) => documentOf(at.fsPath, readFileSync(at.fsPath, "utf8"), false),
  },
};

const require = createRequire(import.meta.url);
const loader = require("node:module");
const load = loader._load;
loader._load = (request: string, ...rest: Any[]) => (request === "vscode" ? vscode : load(request, ...rest));
const extension = require("../dist/extension.cjs");

/** Puts a document in the editor with changes that are not saved, and waits for the check that follows. */
async function edit(path: string, text: string): Promise<Any> {
  const document = documentOf(join(spec, path), text);
  const at = documents.findIndex((open) => open.uri.fsPath === document.uri.fsPath);
  if (at >= 0) documents.splice(at, 1);
  documents.push(document);
  for (const listener of listeners.changed!) listener({ document });
  await wait(400);
  return document;
}

/**
 * An editor on a file of the spec with changes that are not saved, with the cursor at a place in a line, or at the end of the line.
 * Edits that the extension makes are made in its text.
 */
function editorOf(path: string, text: string, line: number, character = Infinity): Any {
  const show = (now: string, reason?: number) => {
    editor.document = documentOf(join(spec, path), now);
    const at = documents.findIndex((open) => open.uri.fsPath === editor.document.uri.fsPath);
    if (at >= 0) documents.splice(at, 1);
    documents.push(editor.document);
    for (const listener of listeners.changed!) listener({ document: editor.document, contentChanges: [{}], reason });
  };
  const start = { active: new Position(0, 0), isEmpty: true };
  const editor: Any = {
    selection: start,
    selections: [start],
    snippets: [] as Any[],
    options: [] as Any[],
    setDecorations() {},
    text: () => editor.document.getText(),
    lineOf: (words: string) => editor.text().split("\n").findIndex((candidate: string) => candidate.includes(words)),
    place(at: number, column = Infinity) {
      const active = new Position(at, Math.min(column, editor.text().split("\n")[at].length));
      editor.selection = { active, isEmpty: true };
      editor.selections = [editor.selection];
      for (const listener of listeners.selection!) listener({ textEditor: editor });
    },
    type: (now: string, reason?: number) => show(now, reason),
    edit: async (build: Any, options: Any) => {
      const edits: Any[] = [];
      build({ replace: (range: Range, newText: string) => edits.push({ range, newText }) });
      editor.options.push(options);
      show(applyTo(editor.text(), edits));
      return true;
    },
    insertSnippet: async (snippet: Any, at: Position) => void editor.snippets.push({ text: snippet.values[0], at }),
  };
  vscode.window.activeTextEditor = editor;
  show(text);
  editor.place(line, character);
  return editor;
}

const subscriptions: { dispose(): void }[] = [];
const api = extension.activate({ subscriptions });

test("the spec in the workspace is checked when the extension starts", async () => {
  await wait(400);
  assert.equal(shown.size, 0);
});

test("a change that is not saved shows a problem, and putting it right removes the problem", async () => {
  const path = join(spec, "links.md");
  await edit("links.md", read("links.md").replace("A link is never deleted |", "A link is never deleted ([LINKS-no-such-row]) |"));
  const [problem] = shown.get(path)!;
  assert.equal(shown.get(path)!.length, 1);
  assert.equal(problem.code, "FORM-reference-exists");
  assert.equal(problem.source, "spec-spec");
  assert.equal(problem.range.end.character - problem.range.start.character, "LINKS-no-such-row".length);
  await edit("links.md", read("links.md"));
  assert.equal(shown.has(path), false);
});

test("pointing at an ID in a code file shows its row, and leads to where it is declared and referenced", () => {
  const code = documentOf(join(root, "src", "links.test.ts"), 'test("LINKS-slug-unique: a slug is given once", () => {});', false, "typescript");
  const at = new Position(0, 12);
  const hover = providers.hover.provideHover(code, at);
  assert.match(hover.values[0].values[0], /A slug, once given to a link, is never given to another/);
  assert.deepEqual(hover.values[1], new Range(0, 6, 0, 23));

  const declared = providers.definition.provideDefinition(code, at);
  assert.equal(declared.uri.fsPath, join(spec, "links.md"));
  assert.equal(read("links.md").split("\n")[declared.range.start.line]!.slice(declared.range.start.character, declared.range.end.character), "LINKS-slug-unique");

  const places = providers.references.provideReferences(code, at, { includeDeclaration: true });
  assert.deepEqual([...new Set(places.map((place: Any) => place.uri.fsPath))], [join(spec, "links.md"), join(spec, "manage/api.md"), join(root, "src", "links.test.ts")]);
  assert.equal(providers.hover.provideHover(code, new Position(0, 2)), undefined);
});

test("IDs are completed in a file of the spec, with the rows of that file first", async () => {
  const document = await edit("links.md", `${read("links.md")}\nSee [LIN\n`);
  const line = document.getText().split("\n").length - 2;
  const items = providers.completion.provideCompletionItems(document, new Position(line, 8));
  const item = (id: string) => items.find((candidate: Any) => candidate.values[0] === id);
  assert.equal(items.length, loadSpec(spec).modules.flatMap((module) => module.rows).length);
  assert.deepEqual(item("LINKS-slug-unique").range, new Range(line, 5, line, 8));
  assert.equal(item("LINKS-slug-unique").detail, "Requirement in Links › Slugs");
  assert.equal(item("LINKS-slug-unique").sortText < item("HOP-member").sortText, true);
  assert.equal(providers.completion.provideCompletionItems(document, new Position(2, 5)), undefined);
  await edit("links.md", read("links.md"));

  const outside = documentOf(join(root, "README.md"), "See [LIN", true);
  assert.equal(providers.completion.provideCompletionItems(outside, new Position(0, 8)), undefined);
});

test("a row without an anchor is a problem with a fix, and formatting the document writes the anchor", async () => {
  const path = join(spec, "links.md");
  const row = "| LINKS-never-reused | The slug of a disabled link is never given to another link |";
  const document = await edit("links.md", read("links.md").replace("A link is never deleted |\n", `A link is never deleted |\n${row}\n`));
  const problems = shown.get(path)!;
  assert.deepEqual(problems.map((problem) => problem.code), ["FORM-id-anchor"]);

  const actions = providers.actions.provideCodeActions(document, problems[0].range, { diagnostics: problems });
  assert.equal(actions.length, 1);
  assert.equal(actions[0].command.command, "spec-spec.format");
  assert.deepEqual(providers.actions.provideCodeActions(document, problems[0].range, { diagnostics: [{ source: "spec-spec", code: "FORM-id-unique" }] }), []);

  const edits = providers.formatting.provideDocumentFormattingEdits(document);
  assert.equal(edits.length, 1);
  assert.equal(edits[0].newText, '<a id="LINKS-never-reused"></a>');
  await edit("links.md", read("links.md"));
  assert.deepEqual(providers.formatting.provideDocumentFormattingEdits(documentOf(path, read("links.md"), false)), []);
});

test("the format command formats every file of the spec and saves it", async () => {
  documents.length = 0;
  for (const path of ["links.md", "manage/api.md"]) writeFileSync(join(spec, path), read(path).replace(/<a id="[^"]+"><\/a>/g, ""));
  assert.notDeepEqual(loadSpec(spec).reports, []);
  vscode.window.activeTextEditor = { document: documentOf(join(spec, "links.md"), read("links.md"), false) };
  await commands["spec-spec.format"]!();
  assert.deepEqual(loadSpec(spec).reports, []);
  assert.equal(messages.at(-1), "Spec Spec: formatted 2 files.");
  await commands["spec-spec.format"]!();
  assert.equal(messages.at(-1), "Spec Spec: the spec is already formatted.");
  assert.equal(shown.size, 0);
});

test("the status bar says how many rows and open questions the spec of the active file has", async () => {
  vscode.window.activeTextEditor = { document: documentOf(join(spec, "links.md"), read("links.md"), false) };
  for (const listener of listeners.active!) listener(vscode.window.activeTextEditor);
  assert.equal(status.visible, true);
  assert.equal(status.text, "$(checklist) Spec: 198 rows, 7 open");
  assert.equal(status.command, "spec-spec.goToRow");

  await edit("links.md", read("links.md").replace("A link is never deleted |", "A link is never deleted ([LINKS-no-such-row]) |"));
  assert.equal(status.text, "$(error) Spec: 198 rows, 7 open, 1 problem");
  await edit("links.md", read("links.md"));
  documents.length = 0;

  vscode.window.activeTextEditor = { document: documentOf("/nowhere/notes.md", "", false) };
  for (const listener of listeners.active!) listener(vscode.window.activeTextEditor);
  assert.equal(status.visible, false);
});

test("the anchors of IDs are shown faintly", () => {
  const editor = { document: documentOf(join(spec, "links.md"), read("links.md"), false), faint: [] as Any[], setDecorations: (_style: Any, ranges: Any[]) => void (editor.faint = ranges) };
  editors.push(editor);
  for (const listener of listeners.editors!) listener(editors);
  assert.equal(editor.faint.length, read("links.md").match(/<a id=/g)!.length);
  const first = editor.faint[0];
  assert.match(read("links.md").split("\n")[first.start.line]!.slice(first.start.character, first.end.character), /^<a id="LINKS-[a-z-]+"><\/a>$/);
});

test("a row is found by its ID or its words, from a list and from the symbols of the workspace", async () => {
  vscode.window.activeTextEditor = { document: documentOf(join(spec, "links.md"), read("links.md"), false) };
  pick = "HOP-member";
  // The row is shown in the preview, or in the editor when the setting says so.
  await commands["spec-spec.goToRow"]!();
  assert.deepEqual(previews.at(-1), uri(join(spec, "product.md")).with({ fragment: "HOP-member" }));
  settings.open = "source";
  await commands["spec-spec.goToRow"]!();
  delete settings.open;
  assert.equal(previews.length, 1);
  assert.equal(opened.at(-1).at.fsPath, join(spec, "product.md"));
  const { start, end } = opened.at(-1).options.selection;
  assert.equal(read("product.md").split("\n")[start.line]!.slice(start.character, end.character), "HOP-member");

  const symbols = providers.symbols.provideWorkspaceSymbols("never given to another");
  assert.deepEqual(symbols.map((symbol: Any) => symbol.values[0]), ["LINKS-slug-unique"]);
  assert.equal(providers.symbols.provideWorkspaceSymbols("links-slug-len").some((symbol: Any) => symbol.values[0] === "LINKS-slug-length"), true);
  assert.deepEqual(providers.symbols.provideWorkspaceSymbols("no row says this"), []);
});

test("the tree shows the modules, their sections and rows, and under each row the places that reference and cite it", async () => {
  const labels = (nodes: Any[]) => nodes.map((node) => node.label);
  const item = (node: Any) => tree.getTreeItem(node);
  const modules = tree.getChildren();
  assert.deepEqual(labels(modules), loadSpec(spec).modules.map((module) => module.title));
  // With one spec in the workspace, its name is shown beside the title of the view.
  assert.equal(view.description, "Hop");
  const links = modules.find((node: Any) => node.label === "Links");
  assert.equal(item(links).values[1], 1);
  assert.match(item(links).description, /^LINKS · \d+ not cited in code$/);
  assert.deepEqual(item(links).command.arguments, [{ file: join(spec, "links.md"), line: 0, start: 0, end: 0 }]);

  const slugs = links.children.find((node: Any) => node.label === "Slugs");
  assert.equal(slugs.kind, "section");
  const row = slugs.children.find((node: Any) => node.label === "LINKS-slug-unique");
  assert.equal(item(row).iconPath.values[0], "pass");
  assert.equal(item(row).description, "A slug, once given to a link, is never given to another");
  assert.equal(read("links.md").split("\n")[row.place.line]!.slice(row.place.start, row.place.end), "LINKS-slug-unique");

  // First the places in the spec, then the places in the code. A line that names the row twice is one place.
  assert.deepEqual(row.children.map((node: Any) => node.kind), ["reference", "reference", "citation", "citation"]);
  assert.match(row.children[0].label, /^links\.md:\d+$/);
  assert.match(row.children[1].label, /^manage\/api\.md:\d+$/);
  assert.deepEqual(labels(row.children.slice(2)), ["src/links.test.ts:1", "src/links.test.ts:2"]);
  assert.equal(row.children[3].description, 'test("LINKS-slug-unique: a slug is given once", () => {});');
  assert.equal(item(row.children[3]).values[1], 0);
  // A citation opens in the editor, at the ID.
  const run = (name: string, ...rest: Any[]) => (commands[name] as Any)(...rest);
  const before = previews.length;
  await run("spec-spec.open", ...item(row.children[3]).command.arguments);
  assert.equal(opened.at(-1).at.fsPath, join(root, "src", "links.test.ts"));
  assert.deepEqual(opened.at(-1).options.selection, new Range(1, 6, 1, 23));
  assert.equal(previews.length, before);

  // A row, a reference and a module open in the preview: at the row, at the row that holds the reference, and at the top.
  await run("spec-spec.open", ...item(row).command.arguments);
  assert.deepEqual(previews.at(-1), uri(join(spec, "links.md")).with({ fragment: "LINKS-slug-unique" }));
  await run("spec-spec.open", ...item(row.children[1]).command.arguments);
  assert.equal(previews.at(-1)!.fsPath, join(spec, "manage/api.md"));
  assert.match(read("manage/api.md").split("\n")[row.children[1].place.line]!, new RegExp(`<a id="${previews.at(-1)!.fragment}"></a>.*\\[LINKS-slug-unique\\]`));
  await run("spec-spec.open", ...item(links).command.arguments);
  assert.deepEqual(previews.at(-1), uri(join(spec, "links.md")));
  // The button on an item opens the Markdown itself.
  await run("spec-spec.openSource", row);
  assert.equal(opened.at(-1).at.fsPath, join(spec, "links.md"));
  assert.deepEqual(opened.at(-1).options.selection, new Range(row.place.line, row.place.start, row.place.line, row.place.end));
  assert.equal(previews.length, before + 3);

  // A requirement that no code cites is marked. Markdown outside the spec and node_modules do not count, and terms and open questions are not marked.
  const rows = links.children.flatMap((node: Any) => (node.kind === "section" ? node.children : [node]));
  const never = rows.find((node: Any) => node.label === "LINKS-never-deleted");
  assert.equal(never.cited, false);
  assert.deepEqual(item(never).iconPath.values.map((value: Any) => value.values?.[0] ?? value), ["circle-outline", "list.warningForeground"]);
  assert.match(item(never).description, /^not cited · A link is never deleted/);
  assert.equal(rows.find((node: Any) => node.label === "LINKS-slug-length").cited, true);
  assert.equal(rows.filter((node: Any) => node.kind !== "requirement").every((node: Any) => node.cited === null && !node.description.startsWith("not cited")), true);
  assert.equal(Number(/\d+/.exec(item(links).description)![0]), rows.filter((node: Any) => node.cited === false).length);
  // The mark is on the section and the module above a requirement that is not cited.
  for (const above of [links, slugs]) assert.deepEqual(item(above).iconPath.values.map((value: Any) => value.values?.[0] ?? value), ["circle-outline", "list.warningForeground"]);
});

test("an item dragged from the tree is written as a reference in a file of the spec, and as a citation in code", async () => {
  const find = (label: string, nodes: Any[] = tree.getChildren()): Any => nodes.map((node) => (node.label === label ? node : find(label, node.children))).find(Boolean);
  const drop = async (nodes: Any[], document: Any, line: number) => {
    const data = new Map<string, Any>();
    drag.handleDrag(nodes, data);
    return (await providers.drop.provideDocumentDropEdits(document, new Position(line, 0), data))?.values[0];
  };
  const row = find("LINKS-slug-unique");
  const module = documentOf(join(spec, "manage/api.md"), read("manage/api.md"), false);
  // In a module: a reference to the row, and a link to a module by its path from the file.
  assert.equal(await drop([row], module, 3), "[LINKS-slug-unique]");
  // The edit is of the kind text, which the editor's own edit for a dropped file gives way to.
  const data = new Map<string, Any>();
  drag.handleDrag([row], data);
  assert.deepEqual((await providers.drop.provideDocumentDropEdits(module, new Position(3, 0), data)).values.slice(1), ["Insert a reference", "text.spec-spec"]);
  // Each item carries its file, so that it can be dragged into a chat as the file is from the Explorer.
  assert.equal(tree.getTreeItem(row).resourceUri.fsPath, join(spec, "links.md"));
  assert.equal(tree.getTreeItem(row.children.at(-1)).resourceUri.fsPath, join(root, "src", "links.test.ts"));
  assert.equal(tree.getTreeItem(find("Links")).resourceUri.fsPath, join(spec, "links.md"));
  // The file has the line of the item in its fragment. The editor takes it off again when the item is dragged, and with it the editor does not mark the item with the changes and problems of the file.
  assert.equal(tree.getTreeItem(row).resourceUri.fragment, `L${row.place.line + 1},${row.place.start + 1}`);
  assert.equal(await data.get("text/uri-list").asString(), `file://${join(spec, "links.md")}#L${row.place.line + 1},${row.place.start + 1}`);
  assert.equal(await drop([row, row.children[0], find("LINKS-slug-length")], module, 3), "[LINKS-slug-unique], [LINKS-slug-length]");
  assert.equal(await drop([find("Links")], module, 3), "[Links](../links.md)");
  assert.equal(await drop([find("Slugs"), find("Links")], module, 3), "[Links](../links.md)");
  assert.equal(await drop([find("Authentication")], module, 3), undefined);

  // A row of another module that the file does not use yet: its link definition and its place in the list under References come with the reference.
  const text = read("links.md");
  const at = text.split("\n").findIndex((candidate) => candidate.startsWith("A short URL"));
  const links = documentOf(join(spec, "links.md"), text, false);
  const transfer = new Map<string, Any>();
  drag.handleDrag([find("LIMIT-fail-open")], transfer);
  const dropped = await providers.drop.provideDocumentDropEdits(links, new Position(at, 0), transfer);
  assert.equal(dropped.values[0], "[LIMIT-fail-open]");
  const more = dropped.additionalEdit.edits.get(join(spec, "links.md"));
  const after = applyTo(text, [{ range: new Range(at, 0, at, 0), newText: "[LIMIT-fail-open] " }, ...more]);
  assert.match(after, /\n- \[Rate limiting\]\(rate-limit\.md\): \[LIMIT-fail-open\]\n/);
  assert.match(after, /\n\[LIMIT-fail-open\]: rate-limit\.md#LIMIT-fail-open\n/);
  await edit("links.md", after);
  assert.equal(shown.has(join(spec, "links.md")), false);
  await edit("links.md", text);
  documents.length = 0;
  // A row that the file uses already, or a row of the file itself, changes nothing else.
  assert.equal((await providers.drop.provideDocumentDropEdits(links, new Position(at, 0), data)).additionalEdit, undefined);

  // In code: the ID as a comment on an empty line, and the ID alone inside a line or where the language is not known.
  const code = (text: string, languageId: string) => documentOf(join(root, "src", "links.test.ts"), text, false, languageId);
  assert.equal(await drop([row], code("\ntest(\"\", () => {});\n", "typescript"), 0), "// LINKS-slug-unique");
  assert.equal(await drop([row.children.at(-1)], code("\ntest(\"\", () => {});\n", "typescript"), 1), "LINKS-slug-unique");
  assert.equal(await drop([row], code("\n", "python"), 0), "# LINKS-slug-unique");
  assert.equal(await drop([row], code("\n", "plaintext"), 0), "LINKS-slug-unique");
  assert.equal(await drop([find("Links")], code("\n", "typescript"), 0), undefined);
  // Anything else that is dropped is left to the editor.
  assert.equal(await providers.drop.provideDocumentDropEdits(module, new Position(3, 0), new Map()), undefined);
});

test("the button on an item of the tree adds a row, ready to type over, after the last row of its table", async () => {
  const find = (label: string, nodes: Any[] = tree.getChildren()): Any => nodes.map((node) => (node.label === label ? node : find(label, node.children))).find(Boolean);
  const add = (node: Any) => (commands["spec-spec.addRow"] as Any)(node);
  const lines = (path: string) => read(path).split("\n");
  /** The last line of the table that a line is in. */
  const end = (path: string, line: number) => {
    let at = line;
    while ((lines(path)[at + 1] ?? "").startsWith("|")) at++;
    return at;
  };

  // From a requirement: a requirement in the same table.
  const row = find("LINKS-slug-length");
  await add(row);
  const last = end("links.md", row.place.line);
  assert.equal(opened.at(-1).at.fsPath, join(spec, "links.md"));
  assert.deepEqual(inserted.at(-1), { file: join(spec, "links.md"), text: "\n| LINKS-${1:name} | ${2:One sentence that is true of the software} |", at: new Position(last, lines("links.md")[last]!.length) });
  assert.match(lines("links.md")[last]!, /^\| <a id="LINKS-mixed-case-slug">/);

  // From a term: a term, with the ID last.
  const term = find("HOP-member");
  await add(term);
  assert.equal(inserted.at(-1)!.text, "\n| ${1:Term} | ${2:What the term means} | HOP-${3:name} |");
  assert.equal(inserted.at(-1)!.at.line, end("product.md", term.place.line));

  // From a section or a module: a row of the kind of its last table, after that table.
  const targets = find("Targets");
  await add(targets);
  const question = targets.children.at(-1);
  assert.equal(question.kind, "question");
  assert.match(inserted.at(-1)!.text, /^\n\| LINKS-\$\{1:name\} \| \$\{2:The decision/);
  assert.equal(inserted.at(-1)!.at.line, end("links.md", question.place.line));
  await add(find("Links"));
  assert.equal(inserted.at(-1)!.at.line, end("links.md", find("LINKS-never-deleted").place.line));

  // A reference has no table of its own.
  const before = inserted.length;
  await add(row.children[0]);
  assert.equal(inserted.length, before);
  assert.match(messages.at(-1)!, /no table here/);
});

test("the tree follows the code: a citation that is written appears, and one that is deleted goes", async () => {
  const find = (id: string) =>
    tree
      .getChildren()
      .flatMap((module: Any) => module.children)
      .flatMap((node: Any) => (node.kind === "section" ? node.children : [node]))
      .find((node: Any) => node.label === id);
  const file = join(root, "src", "delete.ts");
  writeFileSync(file, "// LINKS-never-deleted\nexport const keep = true;\n");
  const before = drawn;
  for (const listener of listeners.createdCode!) listener(uri(file));
  await wait(300);
  assert.equal(drawn > before, true);
  assert.equal(find("LINKS-never-deleted").cited, true);
  assert.deepEqual(find("LINKS-never-deleted").children.at(-1).label, "src/delete.ts:1");
  // The row is cited in code and in no test, which a half circle shows on it and on the module. A row that a test cites has a tick, and the citation a flask.
  const icon = (node: Any) => tree.getTreeItem(node).iconPath.values.map((value: Any) => value.values?.[0] ?? value);
  const kept = find("LINKS-never-deleted");
  assert.equal(kept.tested, false);
  assert.deepEqual(icon(kept), ["color-mode", "charts.blue"]);
  assert.match(tree.getTreeItem(kept).description, /^no test · A link is never deleted/);
  assert.deepEqual(icon(kept.children.at(-1)), ["code"]);
  const unique = find("LINKS-slug-unique");
  assert.equal(unique.tested, true);
  assert.deepEqual(icon(unique), ["pass", "testing.iconPassed"]);
  assert.deepEqual(icon(unique.children.at(-1)), ["beaker"]);
  const links = tree.getChildren().find((node: Any) => node.label === "Links");
  assert.match(tree.getTreeItem(links).description, /^LINKS · \d+ not cited in code · 1 with no test$/);

  rmSync(file);
  for (const listener of listeners.deletedCode!) listener(uri(file));
  await wait(300);
  assert.equal(find("LINKS-never-deleted").cited, false);
});

test("in the preview, an ID in its row does not wrap, and a reference shows its row", () => {
  const MarkdownIt = require("markdown-it");
  const html: string = api.extendMarkdownIt(new MarkdownIt({ html: true })).render(read("links.md"));
  assert.match(html, /<td><a id="LINKS-slug-unique"><\/a><span class="spec-spec-id">LINKS-slug-unique<\/span><\/td>/);
  assert.match(html, /<a href="product\.md#HOP-member" class="spec-spec-reference" title="Member: A person who has signed in[^"]*">HOP-member<\/a>/);
  assert.match(html, /<a href="#LINKS-expired-state" class="spec-spec-reference" title="When the link is not disabled[^"]*">LINKS-expired-state<\/a>/);
  // An ordinary link, and an ID that no spec declares, are left as they are.
  assert.match(html, /<a href="assets\/reserved-slugs\.txt">reserved-slugs\.txt<\/a>/);
  const other: string = api.extendMarkdownIt(new MarkdownIt({ html: true })).render("See [ABC-not-here].\n\n[ABC-not-here]: other.md#ABC-not-here\n");
  assert.match(other, /<a href="other\.md#ABC-not-here" class="spec-spec-reference">ABC-not-here<\/a>/);
  // A reference to a row of the same file has no link definition, and is a link all the same. One to a row that the file does not declare stays as text.
  assert.doesNotMatch(read("links.md"), /^\[LINKS-expired-state\]:/m);
  const local: string = api.extendMarkdownIt(new MarkdownIt({ html: true })).render('| ID | Requirement |\n| --- | --- |\n| <a id="PAY-one"></a>PAY-one | One ([PAY-two], [CART-total]) |\n| <a id="PAY-two"></a>PAY-two | Two, as in `[PAY-one]` |\n');
  assert.match(local, /One \(<a href="#PAY-two" class="spec-spec-reference">PAY-two<\/a>, \[CART-total\]\)/);
  assert.match(local, /<code>\[PAY-one\]<\/code>/);
});

test("an ID is completed after a key and a hyphen, and picking it updates the file", async () => {
  const document = await edit("links.md", `${read("links.md")}\nAs LIMIT-fa\n`);
  const line = document.getText().split("\n").length - 2;
  const items = providers.completion.provideCompletionItems(document, new Position(line, 11));
  const item = items.find((candidate: Any) => candidate.values[0] === "LIMIT-fail-open");
  assert.equal(item.insertText, "[LIMIT-fail-open]");
  assert.deepEqual(item.range, new Range(line, 3, line, 11));
  assert.equal(item.command.command, "spec-spec.updateFile");

  // In the cell where a row names its own ID, nothing is offered.
  const naming = await edit("links.md", read("links.md").replace("A link is never deleted |\n", "A link is never deleted |\n| LINKS-ne\n"));
  const row = naming.getText().split("\n").indexOf("| LINKS-ne");
  assert.equal(providers.completion.provideCompletionItems(naming, new Position(row, 10)), undefined);
  await edit("links.md", read("links.md"));
  documents.length = 0;
});

test("a reference that is written gets its link definition and its place in the References list, and the line of the cursor waits", async () => {
  const row = "| LINKS-never-reused | The slug of a disabled link is never given to another link ([LIMIT-fail-open]) |";
  const editor = editorOf("links.md", read("links.md").replace("A link is never deleted |\n", `A link is never deleted |\n${row}\n`), 0);
  editor.place(editor.lineOf("LINKS-never-reused"));
  await commands["spec-spec.updateFile"]!();
  assert.match(editor.text(), /\n- \[Rate limiting\]\(rate-limit\.md\): \[LIMIT-fail-open\]\n/);
  assert.match(editor.text(), /\n\[LIMIT-fail-open\]: rate-limit\.md#LIMIT-fail-open\n/);
  assert.deepEqual(editor.options.at(-1), { undoStopBefore: false, undoStopAfter: false });
  // The row that the cursor is on has no anchor yet. It gets one when the cursor leaves it.
  assert.equal(editor.text().includes(row), true);
  editor.place(0);
  await commands["spec-spec.updateFile"]!();
  assert.match(editor.text(), /\| <a id="LINKS-never-reused"><\/a>LINKS-never-reused \|/);
  await wait(400);
  assert.equal(shown.has(join(spec, "links.md")), false);
});

test("a file is brought up to date shortly after typing stops, but not after an undo", async () => {
  update = "asYouType";
  const text = `${read("rate-limit.md")}\nSee [HOP-member].\n`;
  const editor = editorOf("rate-limit.md", read("rate-limit.md"), 0);
  editor.type(text, 1);
  await wait(900);
  assert.equal(editor.text(), text);
  editor.type(`${text}\n`);
  await wait(900);
  assert.match(editor.text(), /\n\[HOP-member\]: product\.md#HOP-member\n/);
  update = "onSave";
  editor.type(read("rate-limit.md"));
  documents.length = 0;
});

test("a file is brought up to date when it is saved, unless the setting says never", async () => {
  const document = documentOf(join(spec, "rate-limit.md"), `${read("rate-limit.md")}\nSee [HOP-member].\n`);
  documents.push(document);
  for (const listener of listeners.changed!) listener({ document });
  let edits: Any;
  const saving = { document, waitUntil: (promise: Promise<Any>) => void (edits = promise) };
  for (const listener of listeners.saving!) listener(saving);
  assert.equal((await edits).some((edit: Any) => edit.newText.includes("[HOP-member]: product.md#HOP-member")), true);
  update = "never";
  edits = undefined;
  for (const listener of listeners.saving!) listener(saving);
  assert.equal(edits, undefined);
  update = "onSave";
  documents.length = 0;
});

test("typing a bar or a heading offers the components, written out", async () => {
  const document = await edit("rate-limit.md", `${read("rate-limit.md")}\n|\n\n##\n`);
  const lines = document.getText().split("\n");
  const tables = providers.completion.provideCompletionItems(document, new Position(lines.length - 4, 1));
  assert.deepEqual(tables.map((item: Any) => item.values[0]), ["Requirements table", "Terms table", "Open questions table"]);
  assert.equal(tables[0].insertText.values[0], "| ID | Requirement |\n| --- | --- |\n| LIMIT-${1:name} | ${2:One sentence that is true of the software} |");
  assert.equal(tables[0].filterText, "| ID | Requirement |");
  const headings = providers.completion.provideCompletionItems(document, new Position(lines.length - 2, 2));
  assert.deepEqual(headings.map((item: Any) => item.values[0]), ["## Scope", "## References"]);
  assert.equal(headings[1].command.command, "spec-spec.updateFile");
  await edit("rate-limit.md", read("rate-limit.md"));
  documents.length = 0;
});

test("the Enter key at the end of a row starts the next row, and on a row with nothing filled in ends the table", async () => {
  const editor = editorOf("links.md", read("links.md"), 0);
  assert.equal(contexts["spec-spec.atRow"], false);
  const last = editor.lineOf("LINKS-never-deleted |");
  editor.place(last, 5);
  assert.equal(contexts["spec-spec.atRow"], false);
  editor.place(last);
  assert.equal(contexts["spec-spec.atRow"], true);
  await commands["spec-spec.newRow"]!();
  assert.deepEqual(editor.snippets.at(-1), { text: "\n| LINKS-${1:name} | ${2:One sentence that is true of the software} |", at: editor.selection.active });

  // The row as the snippet leaves it, with the cursor in its name.
  editor.type(editor.text().replace("A link is never deleted |\n", "A link is never deleted |\n| LINKS-name | One sentence that is true of the software |\n"));
  editor.place(last + 1, 9);
  assert.equal(contexts["spec-spec.atRow"], true);
  await commands["spec-spec.newRow"]!();
  assert.equal(editor.text().includes("LINKS-name"), false);
  assert.equal(editor.text().includes("A link is never deleted |\n\n"), true);

  // Anywhere else the key types a new line.
  editor.place(2);
  await commands["spec-spec.newRow"]!();
  assert.deepEqual(typed, ["\n"]);
  editor.type(read("links.md"));
  documents.length = 0;
});

test("a command adds a row to the table of its kind in the section, or starts the table", async () => {
  const editor = editorOf("links.md", read("links.md"), 0);
  editor.place(editor.lineOf("A short URL ([HOP-short-url]) that is already in print"));
  await commands["spec-spec.addRequirement"]!();
  const row = editor.lineOf("LINKS-mixed-case-slug |");
  assert.deepEqual(editor.snippets.at(-1), { text: "\n| LINKS-${1:name} | ${2:One sentence that is true of the software} |", at: new Position(row, editor.text().split("\n")[row].length) });
  await commands["spec-spec.addQuestion"]!();
  assert.match(editor.snippets.at(-1).text, /^\n\n\| ID \| Question \| Until decided \|\n\| --- \| --- \| --- \|\n\| LINKS-/);
  await commands["spec-spec.addTerm"]!();
  assert.match(editor.snippets.at(-1).text, /\| Term \| Meaning \| ID \|/);

  editorOf("SPEC.md", read("SPEC.md"), 0);
  await commands["spec-spec.addRequirement"]!();
  assert.match(messages.at(-1)!, /has no rows/);
  documents.length = 0;
});

const HOP_SPEC = join(import.meta.dirname, "../../../examples/hop/spec");
const findNode = (label: string, nodes: Any[] = tree.getChildren()): Any => nodes.map((node) => (node.label === label ? node : findNode(label, node.children))).find(Boolean);
/** Puts the spec and the code back as they were before a test that changed files, and has the extension read them again. */
async function restore(code: string): Promise<void> {
  rmSync(spec, { recursive: true });
  cpSync(HOP_SPEC, spec, { recursive: true });
  writeFileSync(join(root, "src", "links.test.ts"), code);
  for (const listener of listeners.written!) listener(uri(join(spec, "SPEC.md")));
  for (const listener of listeners.writtenCode!) listener(uri(join(root, "src", "links.test.ts")));
  await wait(400);
  assert.deepEqual(loadSpec(spec).reports, []);
}

test("a row that is dragged onto another row of the tree takes its place in the table", async () => {
  const code = readFileSync(join(root, "src", "links.test.ts"), "utf8");
  const rows = findNode("Slugs").children.filter((node: Any) => node.kind === "requirement");
  const [first, second, third] = rows;
  const lineOf = (id: string) => read("links.md").split("\n").findIndex((line) => line.includes(`</a>${id} |`));
  const drop = async (nodes: Any[], target: Any) => {
    const data = new Map<string, Any>();
    drag.handleDrag(nodes, data);
    await drag.handleDrop(target, data);
    await wait(400);
  };
  const before = read("links.md");
  assert.equal(lineOf(first.label) < lineOf(second.label) && lineOf(second.label) < lineOf(third.label), true);
  await drop([first], third);
  assert.equal(lineOf(second.label) < lineOf(third.label) && lineOf(third.label) < lineOf(first.label), true);
  assert.deepEqual(read("links.md").split("\n").sort(), before.split("\n").sort());
  assert.deepEqual(loadSpec(spec).reports, []);
  // The tree shows the rows in their new order.
  assert.deepEqual(findNode("Slugs").children.filter((node: Any) => node.kind === "requirement").slice(0, 3).map((node: Any) => node.label), [second.label, third.label, first.label]);

  // A row cannot go to another module, and a module or a citation that is dropped moves nothing.
  const moved = read("links.md");
  messages.length = 0;
  await drop([findNode(second.label)], findNode("REDIRECT-gone-410"));
  assert.match(messages.at(-1)!, /^Spec Spec: A requirement can be moved among the requirements of its own module/);
  await drop([findNode("Redirect")], findNode(third.label));
  assert.equal(read("links.md"), moved);
  await restore(code);
});

test("the key of a module and the ID of a row are renamed in the spec and in the code", async () => {
  const code = readFileSync(join(root, "src", "links.test.ts"), "utf8");
  const run = (name: string, ...rest: Any[]) => (commands[name] as Any)(...rest);

  // A key that another module has is not accepted.
  messages.length = 0;
  answers.push("REDIRECT");
  await run("spec-spec.renameKey", findNode("Links"));
  assert.equal(asked.at(-1).value, "LINKS");
  assert.deepEqual(messages, ["REDIRECT is the key of Redirect"]);
  assert.match(read("links.md"), /LINKS-slug-unique/);

  answers.push("HREFS");
  await run("spec-spec.renameKey", findNode("Links"));
  await wait(400);
  assert.match(messages.at(-1)!, /^Spec Spec: renamed LINKS to HREFS in \d+ files\.$/);
  for (const path of filesUnder(spec).filter((path) => path.endsWith(".md"))) assert.doesNotMatch(readFileSync(path, "utf8"), /LINKS-[a-z]/, path);
  assert.match(read("links.md"), /<a id="HREFS-slug-unique"><\/a>HREFS-slug-unique \|/);
  assert.match(read("manage/api.md"), /\n\[HREFS-slug-unique\]: \.\.\/links\.md#HREFS-slug-unique\n/);
  assert.deepEqual(loadSpec(spec).reports, []);
  // The citations in the test are renamed, and a word that names no row is left.
  assert.equal(readFileSync(join(root, "src", "links.test.ts"), "utf8"), code.replaceAll("LINKS-slug-", "HREFS-slug-"));
  assert.match(code, /LINKS-no-such-row/);
  assert.equal(findNode("Links").description.startsWith("HREFS"), true);
  await restore(code);

  // The ID of a row, from the tree. The name is selected, so that typing replaces it and keeps the key.
  answers.push("LINKS-slug-given-once");
  await run("spec-spec.renameId", findNode("LINKS-slug-unique"));
  await wait(400);
  assert.deepEqual(asked.at(-1).valueSelection, [6, 17]);
  assert.match(read("links.md"), /<a id="LINKS-slug-given-once"><\/a>LINKS-slug-given-once \|/);
  assert.doesNotMatch(read("manage/api.md"), /LINKS-slug-unique/);
  assert.equal(readFileSync(join(root, "src", "links.test.ts"), "utf8"), code.replaceAll("LINKS-slug-unique", "LINKS-slug-given-once"));
  assert.deepEqual(loadSpec(spec).reports, []);
  await restore(code);

  // Rename Symbol on a citation in code gives the changes for every file, and refuses an ID with another key.
  const document = documentOf(join(root, "src", "links.test.ts"), code, false, "typescript");
  assert.deepEqual(providers.rename.prepareRename(document, new Position(0, 5)), new Range(0, 3, 0, 20));
  assert.throws(() => providers.rename.prepareRename(document, new Position(4, 15)), /renames the ID of a row/);
  assert.throws(() => providers.rename.provideRenameEdits(document, new Position(0, 5), "HREFS-slug-unique"), /The key of an ID is the key of its module/);
  const edits = providers.rename.provideRenameEdits(document, new Position(0, 5), "LINKS-slug-once").edits as Map<string, Any[]>;
  assert.deepEqual([...edits.keys()].map((path) => relative(root, path)).sort(), ["spec/links.md", "spec/manage/api.md", "src/links.test.ts"]);
  assert.equal(applyTo(code, edits.get(join(root, "src", "links.test.ts"))!), code.replaceAll("LINKS-slug-unique", "LINKS-slug-once"));
});

test("a new module is written, listed in the index and opened, at the top of the spec or in a new folder", async () => {
  const code = readFileSync(join(root, "src", "links.test.ts"), "utf8");
  const run = (name: string, ...rest: Any[]) => (commands[name] as Any)(...rest);
  answers.push("Billing");
  await run("spec-spec.newModule", findNode("Links"));
  await wait(400);
  assert.match(read("billing.md"), /^# Billing\n\nReplace this paragraph with what this module is for\.\n\n## Scope\n/);
  assert.match(read("SPEC.md"), /\n- \[Links\]\(links\.md\)\n- \[Billing\]\(billing\.md\)\n/);
  assert.equal(opened.at(-1).at.fsPath, join(spec, "billing.md"));
  assert.deepEqual(opened.at(-1).options.selection, new Range(2, 0, 2, 52));
  assert.deepEqual(loadSpec(spec).reports, []);
  assert.equal(findNode("Billing").kind, "module");

  // A title that gives the name of a file of the spec is not accepted.
  messages.length = 0;
  answers.push("Links");
  await run("spec-spec.newModule");
  assert.deepEqual(messages, ["links.md is in the spec already."]);

  // A folder holds modules, so it is made with its first module. From the title of the view, it goes at the top of the spec folder.
  answers.push("ops", "Audit log");
  await run("spec-spec.newFolder");
  await wait(400);
  assert.match(read("ops/audit-log.md"), /^# Audit log\n/);
  assert.match(read("SPEC.md"), /\n {2}- \[Dashboard\]\(manage\/dashboard\.md\)\n- \[Audit log\]\(ops\/audit-log\.md\)\n/);
  assert.deepEqual(loadSpec(spec).reports, []);
  await restore(code);
  assert.equal(findNode("Billing"), undefined);
});

test("the tree shows a row that the code marks as not met, and the second view lists the files that cite nothing", async () => {
  const icon = (node: Any) => tree.getTreeItem(node).iconPath.values.map((value: Any) => value.values?.[0] ?? value);
  const marks = join(root, "src", "marks.ts");
  const plain = join(root, "src", "plain.ts");
  const blob = join(root, "src", "blob.bin");
  writeFileSync(marks, "// LINKS-never-deleted (not met): the job that removes old links is still to be decided\n// LINKS-slug-field (needs no test): a reviewer reads the schema\n// LINKS-owner-field (not met)\n");
  writeFileSync(plain, "export const one = 1;\n");
  writeFileSync(blob, "LINKS-slug-unique\0\u0001");
  for (const file of [marks, plain, blob]) for (const listener of listeners.createdCode!) listener(uri(file));
  await wait(300);

  const unmet = findNode("LINKS-never-deleted");
  assert.deepEqual([unmet.cited, unmet.met], [null, false]);
  assert.deepEqual(icon(unmet), ["circle-slash", "list.warningForeground"]);
  assert.match(tree.getTreeItem(unmet).description, /^not met · A link is never deleted/);
  assert.deepEqual(icon(unmet.children.at(-1)), ["circle-slash"]);
  assert.equal(tree.getTreeItem(unmet.children.at(-1)).tooltip, "Marked as not met in src/marks.ts:1: the job that removes old links is still to be decided");
  // The module still has rows that nothing cites, so it keeps the empty circle, and it counts the row that is not met.
  const links = findNode("Links");
  assert.match(tree.getTreeItem(links).description, /^LINKS · \d+ not cited in code · 1 not met$/);
  assert.deepEqual(icon(links), ["circle-outline", "list.warningForeground"]);
  // A citation that says the row needs no test stands for the test: the row has a tick, in a spec whose other rows a test cites.
  const waived = findNode("LINKS-slug-field");
  assert.deepEqual([waived.cited, waived.tested], [true, true]);
  assert.deepEqual(icon(waived), ["pass", "testing.iconPassed"]);
  // A mark with no reason is shown with a warning, and the row is not cited.
  const wrong = findNode("LINKS-owner-field");
  assert.equal(wrong.cited, false);
  assert.deepEqual(icon(wrong.children.at(-1)), ["warning"]);

  // The second view: the files of text beside the spec in which no line names a row.
  const listed = fileList.getChildren();
  const labels = listed.map((item: Any) => item.label);
  assert.equal(labels.includes("src/plain.ts"), true);
  for (const label of ["src/marks.ts", "src/links.test.ts", "src/blob.bin", "NOTES.md", "spec/links.md", "node_modules/other/index.js"]) assert.equal(labels.includes(label), false, label);
  assert.deepEqual(labels, [...labels].sort((a: string, b: string) => a.localeCompare(b)));
  const entry = fileList.getTreeItem(listed.find((item: Any) => item.label === "src/plain.ts"));
  assert.equal(entry.command.command, "vscode.open");
  assert.equal(entry.command.arguments[0].fsPath, plain);
  assert.equal(entry.resourceUri.fsPath, plain);
  assert.match(filesView.description, new RegExp(`^${listed.length} of \\d+$`));

  // A file that comes to cite a row leaves the list.
  writeFileSync(plain, "// LINKS-slug-length\nexport const one = 1;\n");
  for (const listener of listeners.writtenCode!) listener(uri(plain));
  await wait(300);
  assert.equal(fileList.getChildren().some((item: Any) => item.label === "src/plain.ts"), false);

  // A file that the setting leaves out of the search is not read when it is written.
  const output = join(root, "build", "plain.js");
  mkdirSync(join(root, "build"), { recursive: true });
  writeFileSync(output, "export const one = 1;\n");
  settings["citations.exclude"] = "**/{build,out}/**";
  for (const listener of listeners.createdCode!) listener(uri(output));
  await wait(300);
  assert.equal(fileList.getChildren().some((item: Any) => item.label === "build/plain.js"), false);
  delete settings["citations.exclude"];
  rmSync(join(root, "build"), { recursive: true });

  for (const file of [marks, plain, blob]) {
    rmSync(file);
    for (const listener of listeners.deletedCode!) listener(uri(file));
  }
  await wait(300);
  assert.equal(findNode("LINKS-never-deleted").cited, false);
});

test("a row whose words changed since the revision in git is marked in the tree, and pointing at its ID shows what it was", async () => {
  const git = (...args: string[]) => {
    const result = spawnSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  };
  git("init", "--quiet");
  git("add", "--all");
  git("commit", "--quiet", "--message", "First");
  // git wrote its files: the specs are compared with the revision of the setting, which is HEAD.
  for (const listener of listeners.createdGit!) listener(uri(join(root, ".git", "HEAD")));
  await wait(600);
  assert.equal(findNode("LINKS-never-deleted").changed, undefined);

  await edit("links.md", read("links.md").replace("| A link is never deleted |", "| A link is never deleted by a member |"));
  const row = findNode("LINKS-never-deleted");
  assert.equal(row.changed, true);
  assert.match(tree.getTreeItem(row).description, /^changed · not cited · A link is never deleted by a member/);
  assert.match(tree.getTreeItem(row).tooltip, /Changed since HEAD\. It was: A link is never deleted$/);
  assert.match(tree.getTreeItem(findNode("Links")).description, /^LINKS · 1 changed · \d+ not cited in code$/);
  const code = documentOf(join(root, "src", "delete.ts"), "// LINKS-never-deleted", false, "typescript");
  assert.match(providers.hover.provideHover(code, new Position(0, 8)).values[0].values[0], /A link is never deleted by a member\n\n[^]*Changed since `HEAD`\. It was: A link is never deleted$/);

  // With the setting empty, a spec is compared with nothing.
  settings.compareWith = "";
  for (const listener of listeners.configuration!) listener({ affectsConfiguration: (name: string) => name === "spec-spec.compareWith" });
  await wait(600);
  assert.equal(findNode("LINKS-never-deleted").changed, undefined);
  assert.doesNotMatch(providers.hover.provideHover(code, new Position(0, 8)).values[0].values[0], /Changed since/);

  // A revision that the setting names and git does not have is said once, and the spec is compared with nothing.
  const changed = { affectsConfiguration: (name: string) => name === "spec-spec.compareWith" };
  settings.compareWith = "no-such-branch";
  messages.length = 0;
  for (const listener of listeners.configuration!) listener(changed);
  await wait(600);
  for (const listener of listeners.configuration!) listener(changed);
  await wait(600);
  assert.deepEqual(messages, ["Spec Spec: the spec is not compared with no-such-branch, the revision that the setting spec-spec.compareWith names: git has no revision no-such-branch"]);
  assert.equal(findNode("LINKS-never-deleted").changed, undefined);

  // A folder that is in no repository is compared with nothing, and nothing is said of it while the setting is as it comes.
  delete settings.compareWith;
  messages.length = 0;
  rmSync(join(root, ".git"), { recursive: true });
  await edit("links.md", read("links.md"));
  for (const listener of listeners.configuration!) listener(changed);
  await wait(600);
  assert.equal(findNode("LINKS-never-deleted").changed, undefined);
  assert.deepEqual(messages, []);
  assert.deepEqual(watchedGit, []);

  // A repository that git keeps outside the workspace folder is watched where it is.
  const apart = mkdtempSync(join(tmpdir(), "spec-spec-git-"));
  git("init", "--quiet", `--separate-git-dir=${apart}`);
  git("add", "--all");
  git("commit", "--quiet", "--message", "First");
  for (const listener of listeners.configuration!) listener(changed);
  await wait(600);
  assert.deepEqual(watchedGit, [`${realpathSync(apart)}: {HEAD,logs/HEAD}`]);
  const original = read("links.md");
  const later = original.replace("| A link is never deleted |", "| A link is never deleted by anyone |");
  await edit("links.md", later);
  assert.equal(findNode("LINKS-never-deleted").changed, true);
  // Once the change is committed, git writes its files, and the row is the same as at HEAD again.
  writeFileSync(join(spec, "links.md"), later);
  git("commit", "--quiet", "--all", "--message", "Second");
  for (const listener of listeners.writtenGit!) listener(uri(join(apart, "logs", "HEAD")));
  await wait(600);
  assert.equal(findNode("LINKS-never-deleted").changed, undefined);
  writeFileSync(join(spec, "links.md"), original);
  await edit("links.md", original);
  rmSync(join(root, ".git"));
  rmSync(apart, { recursive: true });
  for (const listener of listeners.configuration!) listener(changed);
  await wait(600);
});

test("a spec that was built into one file is shown in the tree and read from code, and is not changed", async () => {
  // A second project in the workspace, which has only the built file of Hop and code that cites it.
  const handed = join(root, "handed");
  const built = join(handed, "spec", "SPEC.md");
  buildSpec(loadSpec(HOP_SPEC), join(handed, "spec"));
  mkdirSync(join(handed, "src"));
  const cites = join(handed, "src", "redirect.ts");
  writeFileSync(cites, "// REDIRECT-gone-410\nexport const gone = 410;\n");
  const text = readFileSync(built, "utf8");
  for (const listener of listeners.created!) listener(uri(built));
  for (const listener of listeners.createdCode!) listener(uri(cites));
  await wait(500);
  assert.deepEqual(shown.get(built) ?? [], []);

  // With two specs, the tree shows each of them. The built one is marked, and its items have names that the menus for changes do not match.
  const top = tree.getChildren();
  assert.equal(top.length, 2);
  const hop = top.find((node: Any) => node.place.file === built);
  assert.match(tree.getTreeItem(hop).description, /^handed\/spec · read only · \d+ not cited in code$/);
  assert.equal(tree.getTreeItem(hop).contextValue, "spec.built");
  const module = findNode("Redirect", hop.children);
  assert.equal(tree.getTreeItem(module).contextValue, "module.built");
  assert.equal(tree.getTreeItem(module).resourceUri.fsPath, built);
  assert.match(text.split("\n")[module.place.line]!, /^# <a id="REDIRECT"><\/a>Redirect$/);
  const row = findNode("REDIRECT-gone-410", hop.children);
  assert.equal(tree.getTreeItem(row).contextValue, "requirement.built");
  assert.equal(row.cited, true);
  assert.equal(row.children.at(-1).label, "handed/src/redirect.ts:1");
  assert.equal(tree.getTreeItem(row.children.at(-1)).contextValue, "citation");

  // From the code: the row behind an ID, and where it is declared in the built file.
  const code = documentOf(cites, "// REDIRECT-gone-410", false, "typescript");
  const at = new Position(0, 8);
  assert.match(providers.hover.provideHover(code, at).values[0].values[0], /Hop answers `410`/);
  const declared = providers.definition.provideDefinition(code, at);
  assert.equal(declared.uri.fsPath, built);
  assert.equal(text.split("\n")[declared.range.start.line]!.slice(declared.range.start.character, declared.range.end.character), "REDIRECT-gone-410");

  // Selecting an item opens the preview of the built file at the row, or at the anchor of the module.
  previews.length = 0;
  await (commands["spec-spec.open"] as Any)(row.place);
  await (commands["spec-spec.open"] as Any)(module.place);
  assert.deepEqual(previews.map((preview) => [preview.fsPath, preview.fragment]), [[built, "REDIRECT-gone-410"], [built, "REDIRECT"]]);

  // Nothing changes the built file, and each command says why.
  const run = (name: string, ...rest: Any[]) => (commands[name] as Any)(...rest);
  const refusal = /^Spec Spec: This spec is one file that spec-spec build wrote, and it is read only/;
  for (const [name, node] of [["spec-spec.renameKey", module], ["spec-spec.renameId", row], ["spec-spec.newModule", module], ["spec-spec.newFolder", hop], ["spec-spec.addRow", row]] as const) {
    messages.length = 0;
    asked.length = 0;
    inserted.length = 0;
    await run(name, node);
    assert.match(messages.at(-1)!, refusal, name);
    assert.deepEqual([asked.length, inserted.length], [0, 0], name);
  }
  messages.length = 0;
  const data = new Map<string, Any>();
  drag.handleDrag([row], data);
  await drag.handleDrop(findNode("REDIRECT-missing-404", hop.children), data);
  assert.match(messages.at(-1)!, refusal);
  const document = documentOf(built, text, false);
  assert.throws(() => providers.rename.prepareRename(document, declared.range.start), /read only/);
  assert.throws(() => providers.rename.prepareRename(code, at), /read only/);
  assert.equal(providers.rename.provideRenameEdits(code, at, "REDIRECT-gone"), undefined);
  assert.equal(providers.completion.provideCompletionItems(documentOf(built, `${text}\n[`, true), new Position(text.split("\n").length, 1)), undefined);
  assert.deepEqual(providers.formatting.provideDocumentFormattingEdits(document), []);
  assert.equal(await providers.drop.provideDocumentDropEdits(document, new Position(4, 0), data), undefined);
  assert.equal((await providers.drop.provideDocumentDropEdits(documentOf(cites, "", false, "typescript"), new Position(0, 0), data)).values[0], "// REDIRECT-gone-410");
  assert.equal(readFileSync(built, "utf8"), text);

  // When the built file goes, so does its spec, and the tree shows the modules of the one that is left.
  rmSync(handed, { recursive: true });
  for (const listener of listeners.deleted!) listener(uri(built));
  for (const listener of listeners.deletedCode!) listener(uri(handed));
  await wait(400);
  assert.equal(tree.getChildren().some((node: Any) => node.kind === "spec"), false);
});

test("the extension stops cleanly", () => {
  for (const subscription of subscriptions) subscription.dispose();
});
