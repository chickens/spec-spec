/**
 * What the editor shows for a spec: problems, the row behind an ID, the places that reference it, completions and formatting.
 * Nothing here uses the editor's API, so that it can be tested without the editor.
 */
import { dirname, join } from "node:path";
import { findRoot, formatModule, ID_SOURCE, loadSpec, statement, type Kind, type Module, type Row, type Spec } from "../../spec-spec/src/index.ts";

/** A stretch of one line. Lines and characters are counted from 0, as the editor counts them. */
export interface Span {
  line: number;
  start: number;
  end: number;
}

export interface Place extends Span {
  file: string;
}

export interface Problem extends Place {
  /** The row of the standard that was broken, such as `FORM-id-anchor`. */
  rule: string;
  message: string;
}

/** A spec as last read. `spec` is null when the folder could not be read as a spec at all. */
export interface Loaded {
  root: string;
  spec: Spec | null;
  problems: Problem[];
}

/** A replacement of the text between two positions. */
export interface Change {
  from: { line: number; character: number };
  to: { line: number; character: number };
  text: string;
}

/** The rules that formatting the spec puts right. */
export const FORMAT_FIXES: ReadonlySet<string> = new Set([
  "FORM-id-anchor",
  "FORM-link-definitions",
  "FORM-local-link-definition",
  "FORM-no-unused-definitions",
  "FORM-references-list",
]);

const ID_IN_TEXT = new RegExp(`(?<![\\w-])${ID_SOURCE}(?![\\w-])`, "g");

/** The spec folder that a file belongs to or sits beside, or null when there is none. */
export function rootOf(file: string): string | null {
  try {
    return findRoot(dirname(file));
  } catch {
    return null;
  }
}

/** The files of a spec: the index and the modules. */
const filesOf = (spec: Spec): Module[] => [spec.index, ...spec.modules];

/** The file of the spec at a path, or null when the path is not a file of the spec. */
export function moduleAt(spec: Spec, file: string): Module | null {
  return filesOf(spec).find((module) => module.file === file) ?? null;
}

/** The part of a line to mark for a problem: the ID that the message names, if the line has it, or else the line without the space around it. */
function mark(text: string | undefined, message: string): { start: number; end: number } {
  if (text === undefined) return { start: 0, end: 0 };
  for (const [id] of message.matchAll(ID_IN_TEXT)) {
    const at = text.lastIndexOf(id);
    if (at >= 0) return { start: at, end: at + id.length };
  }
  const start = text.length - text.trimStart().length;
  const end = text.trimEnd().length;
  return end > start ? { start, end } : { start: 0, end: text.length };
}

/** Reads and checks the spec in `root`. `unsaved` gives the text of files that the editor has open with changes, by path. */
export function load(root: string, unsaved: ReadonlyMap<string, string> = new Map()): Loaded {
  let spec: Spec;
  try {
    spec = loadSpec(root, unsaved);
  } catch (error) {
    // A spec that cannot be read at all, such as one for a version this tool does not support, is one problem in the index.
    const message = error instanceof Error ? error.message : String(error);
    return { root, spec: null, problems: [{ file: join(root, "SPEC.md"), line: 0, start: 0, end: 0, rule: "spec-spec", message }] };
  }
  const problems = spec.reports.map((report) => {
    const line = Math.max(report.line - 1, 0);
    const text = moduleAt(spec, report.file)?.lines[line] ?? unsaved.get(report.file)?.split("\n")[line];
    return { file: report.file, line, ...mark(text, report.message), rule: report.rule, message: report.message };
  });
  return { root, spec, problems };
}

/** The ID that a position in a line is on, with where it starts and ends. */
export function idAt(text: string, character: number): { id: string; start: number; end: number } | null {
  for (const match of text.matchAll(ID_IN_TEXT)) {
    const start = match.index;
    const end = start + match[0].length;
    if (start <= character && character <= end) return { id: match[0], start, end };
  }
  return null;
}

/** A row as one line of text. */
export const rowText = (row: Row): string => statement(row);

/** The row that declares an ID, and its module. */
export function rowOf(spec: Spec, id: string): { row: Row; module: Module } | null {
  for (const module of spec.modules) {
    const row = module.rows.find((candidate) => candidate.id === id);
    if (row) return { row, module };
  }
  return null;
}

const KINDS: Record<Kind, string> = { term: "Term", requirement: "Requirement", question: "Open question" };

/** The name that a module is shown by: its title, or its path when it has none. */
const nameOf = (module: Module): string => module.title || module.path;

/** Where a row is: its module, then the headings it is under. */
function sectionOf(row: Row, module: Module): string {
  return [nameOf(module), ...row.headings.filter((heading) => heading !== module.title)].join(" › ");
}

/** A row as Markdown, for the box that the editor shows when the reader points at its ID. `dir` is the directory that links in the text are relative to. */
export function describe(spec: Spec, id: string): { markdown: string; dir: string } | null {
  const found = rowOf(spec, id);
  if (!found) return null;
  const { row, module } = found;
  const cell = (name: string) => row.cells[row.columns.indexOf(name)] ?? "";
  const body =
    row.kind === "term" ? `**${cell("Term")}**: ${cell("Meaning")}` : row.kind === "question" ? `${cell("Question")}\n\nUntil decided: ${cell("Until decided")}` : cell("Requirement");
  return { markdown: `**${id}**\n\n${body}\n\n*${KINDS[row.kind]} in ${sectionOf(row, module)}*`, dir: module.dir };
}

/** Where an ID is declared: the ID in its row, after the anchor if the row has one. */
export function declaration(spec: Spec, id: string): Place | null {
  const found = rowOf(spec, id);
  if (!found) return null;
  const line = found.row.line - 1;
  const text = found.module.lines[line] ?? "";
  const anchor = `<a id="${id}"></a>`;
  const at = text.indexOf(anchor);
  const start = at >= 0 ? at + anchor.length : Math.max(text.indexOf(id), 0);
  return { file: found.module.file, line, start, end: start + id.length };
}

/** Every place in the text of the spec that references an ID. The lists under References and the link definitions are left out: the formatter writes them. */
export function referencesTo(spec: Spec, id: string): Place[] {
  const places: Place[] = [];
  const reference = `[${id}]`;
  for (const module of filesOf(spec)) {
    const lines = new Set(module.uses.filter((use) => use.label === id).map((use) => use.line - 1));
    for (const line of [...lines].sort((a, b) => a - b)) {
      const text = module.lines[line] ?? "";
      for (let at = text.indexOf(reference); at >= 0; at = text.indexOf(reference, at + reference.length)) {
        places.push({ file: module.file, line, start: at + 1, end: at + 1 + id.length });
      }
    }
  }
  return places;
}

export interface Candidate {
  id: string;
  /** The kind of row and where it is, such as "Requirement in Payments › Charging". */
  detail: string;
  /** The row as one line of text. */
  text: string;
  /** True for a row of the module that is being edited. */
  local: boolean;
}

/** The rows that a file of the spec can reference: all of them, since the formatter writes the link definitions. */
export function candidates(spec: Spec, file: string): Candidate[] {
  return spec.modules.flatMap((module) =>
    module.rows.map((row) => ({ id: row.id, detail: `${KINDS[row.kind]} in ${sectionOf(row, module)}`, text: statement(row), local: module.file === file })),
  );
}

/**
 * Where an ID is being typed: after a `[` that is not yet closed, with only the characters of an ID since. `start` and `end` bound what a completion replaces.
 */
export function completionAt(text: string, character: number): { start: number; end: number } | null {
  const typed = /\[([A-Za-z0-9-]*)$/.exec(text.slice(0, character));
  if (!typed) return null;
  const rest = /^[A-Za-z0-9-]*/.exec(text.slice(character))![0];
  return { start: character - typed[1]!.length, end: character + rest.length };
}

/** The smallest replacement that turns one text into another, found by leaving out what they share at the start and at the end. */
export function changeBetween(before: string, after: string): Change | null {
  if (before === after) return null;
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  const position = (offset: number) => {
    const head = before.slice(0, offset);
    const line = head.split("\n").length - 1;
    return { line, character: offset - (head.lastIndexOf("\n") + 1) };
  };
  return { from: position(start), to: position(before.length - end), text: after.slice(start, after.length - end) };
}

/** The change that formats one file of the spec, or null when the file is as the formatter would leave it or is not a file of the spec. */
export function formatChange(spec: Spec, file: string): Change | null {
  const module = moduleAt(spec, file);
  if (!module || module.outside) return null;
  return changeBetween(module.lines.join("\n"), formatModule(spec, module));
}

/** The files of the spec that formatting would change, each with its change. */
export function formatChanges(spec: Spec): { file: string; change: Change }[] {
  return filesOf(spec).flatMap((module) => {
    const change = formatChange(spec, module.file);
    return change ? [{ file: module.file, change }] : [];
  });
}

/** The anchors of IDs in a text, which the editor shows faintly: `<a id="PAY-charged-once"></a>`. */
export function anchorSpans(lines: readonly string[]): Span[] {
  const anchor = new RegExp(`<a id="${ID_SOURCE}"></a>`, "g");
  return lines.flatMap((text, line) => [...text.matchAll(anchor)].map((match) => ({ line, start: match.index, end: match.index + match[0].length })));
}

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** A spec in a few words, for the status bar: its rows, its open questions and its problems. */
export function summary(loaded: Loaded): string {
  if (!loaded.spec) return "cannot be read";
  const rows = loaded.spec.modules.flatMap((module) => module.rows);
  const parts = [count(rows.length, "row"), `${rows.filter((row) => row.kind === "question").length} open`];
  if (loaded.problems.length > 0) parts.push(count(loaded.problems.length, "problem"));
  return parts.join(", ");
}

export interface Entry extends Candidate {
  place: Place;
}

/** Every row of the spec with where it is declared, for a list to pick from. */
export function entries(spec: Spec): Entry[] {
  return candidates(spec, "").flatMap((candidate) => {
    const place = declaration(spec, candidate.id);
    return place ? [{ ...candidate, place }] : [];
  });
}
