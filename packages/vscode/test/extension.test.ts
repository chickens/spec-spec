// Runs the built extension against a stand-in for the editor's API. This checks how the extension uses the API, not the editor itself.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { test } from "node:test";
import { loadSpec } from "../../spec-spec/src/index.ts";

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
const uri = (fsPath: string) => ({ scheme: "file", fsPath });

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
cpSync(join(import.meta.dirname, "../../../examples/hop"), spec, { recursive: true });
const read = (path: string): string => readFileSync(join(spec, path), "utf8");

const providers: Record<string, Any> = {};
const listeners: Record<string, ((value: Any) => void)[]> = {};
const commands: Record<string, () => Promise<void>> = {};
const shown = new Map<string, Any[]>();
const messages: string[] = [];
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
/** The label of the item that the next list picks. */
let pick = "";

const vscode = {
  Position,
  Range,
  Uri: { file: uri },
  DiagnosticSeverity: { Error: 0 },
  StatusBarAlignment: { Right: 2 },
  SymbolKind: { Key: 19 },
  SymbolInformation: Holder,
  CompletionItemKind: { Reference: 17 },
  CodeActionKind: { QuickFix: "quickfix" },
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
    set(at: Any, edits: Any[]) {
      this.edits.set(at.fsPath, edits);
    }
  },
  languages: {
    createDiagnosticCollection: () => ({ set: (at: Any, list: Any[]) => shown.set(at.fsPath, list), delete: (at: Any) => shown.delete(at.fsPath), dispose() {} }),
    registerHoverProvider: provider("hover"),
    registerDefinitionProvider: provider("definition"),
    registerReferenceProvider: provider("references"),
    registerCompletionItemProvider: provider("completion"),
    registerDocumentFormattingEditProvider: provider("formatting"),
    registerCodeActionsProvider: provider("actions"),
    registerWorkspaceSymbolProvider: (value: Any) => provider("symbols")(null, value),
  },
  commands: { registerCommand: (name: string, run: () => Promise<void>) => ((commands[name] = run), { dispose() {} }) },
  window: {
    activeTextEditor: undefined as Any,
    visibleTextEditors: editors,
    showInformationMessage: say,
    showErrorMessage: say,
    createStatusBarItem: () => status,
    createTextEditorDecorationType: (style: Any) => ({ style, dispose() {} }),
    onDidChangeVisibleTextEditors: on("editors"),
    onDidChangeActiveTextEditor: on("active"),
    showQuickPick: async (items: Any[]) => items.find((item) => item.label === pick),
    showTextDocument: async (at: Any, options: Any) => void opened.push({ at, options }),
  },
  workspace: {
    textDocuments: documents,
    findFiles: async () => [uri(join(spec, "SPEC.md"))],
    createFileSystemWatcher: () => ({ onDidCreate: on("created"), onDidChange: on("written"), onDidDelete: on("deleted"), dispose() {} }),
    onDidOpenTextDocument: on("opened"),
    onDidChangeTextDocument: on("changed"),
    onDidSaveTextDocument: on("saved"),
    onDidCloseTextDocument: on("closed"),
    // Makes each edit in the file on disk, as the editor does once the document is saved.
    applyEdit: async (edit: Any) => {
      for (const [path, edits] of edit.edits as Map<string, Any[]>) {
        const before = readFileSync(path, "utf8");
        const lines = before.split("\n");
        const offset = (at: Position) => lines.slice(0, at.line).reduce((sum, line) => sum + line.length + 1, 0) + at.character;
        assert.equal(edits.length, 1);
        writeFileSync(path, before.slice(0, offset(edits[0].range.start)) + edits[0].newText + before.slice(offset(edits[0].range.end)));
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
  assert.deepEqual([...new Set(places.map((place: Any) => place.uri.fsPath))], [join(spec, "links.md"), join(spec, "manage/api.md")]);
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
  assert.equal(providers.completion.provideCompletionItems(document, new Position(0, 3)), undefined);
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
  await commands["spec-spec.goToRow"]!();
  assert.equal(opened.at(-1).at.fsPath, join(spec, "product.md"));
  const { start, end } = opened.at(-1).options.selection;
  assert.equal(read("product.md").split("\n")[start.line]!.slice(start.character, end.character), "HOP-member");

  const symbols = providers.symbols.provideWorkspaceSymbols("never given to another");
  assert.deepEqual(symbols.map((symbol: Any) => symbol.values[0]), ["LINKS-slug-unique"]);
  assert.equal(providers.symbols.provideWorkspaceSymbols("links-slug-len").some((symbol: Any) => symbol.values[0] === "LINKS-slug-length"), true);
  assert.deepEqual(providers.symbols.provideWorkspaceSymbols("no row says this"), []);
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
});

test("the extension stops cleanly", () => {
  for (const subscription of subscriptions) subscription.dispose();
});
