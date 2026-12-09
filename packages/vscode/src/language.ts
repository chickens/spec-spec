/**
 * What the editor shows for a spec: problems, the row behind an ID, the places that reference it, completions, formatting and the tree of the spec.
 * Nothing here uses the editor's API, so that it can be tested without the editor.
 */
import { basename, dirname, join, relative, sep } from "node:path";
import { findRoot, formatModule, gitDirectory, ID_SOURCE, isTest, loadSpec, markAfter, markProblem, specAt, statement, words, type Kind, type Mark, type Module, type Row, type Spec } from "../../spec-spec/src/index.ts";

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
  "FORM-no-local-definitions",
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

/** The file of the spec at a path, or null when the path is not a file of the spec. In a built spec, where one file holds everything, it is the index. */
export function moduleAt(spec: Spec, file: string): Module | null {
  return filesOf(spec).find((module) => module.file === file) ?? null;
}

/** What the author is told when they ask for a change to a spec that was read from a built file. */
export const BUILT = "This spec is one file that spec-spec build wrote, and it is read only. Change the modules it was built from, and build it again.";

/** The part of a file of the spec that a line is in: the file itself, or in a built spec the index or the module that starts last at or above the line. */
function partAt(spec: Spec, file: string, line: number): Module | null {
  const parts = filesOf(spec).filter((module) => module.file === file);
  return parts.reduce<Module | null>((last, part) => (part.line - 1 <= line && (!last || part.line >= last.line) ? part : last), null) ?? parts[0] ?? null;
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

/** The rows of a spec as they were at a revision in git, by their IDs: each as one line of text, and as the words that are compared. */
export interface Baseline {
  revision: string;
  rows: ReadonlyMap<string, { text: string; words: string }>;
}

/**
 * Reads the rows that the spec in `root` had at a revision in git. When they cannot be read, gives the reason as text: the folder is in no repository,
 * git has no such revision, or the revision has no spec there.
 */
export function baseline(root: string, revision: string): Baseline | string {
  try {
    const { spec } = specAt(root, revision);
    return { revision, rows: new Map(spec.modules.flatMap((module) => module.rows.map((row) => [row.id, { text: statement(row), words: words(row) }]))) };
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** The directory in which git keeps the repository that holds a spec folder, or null for a folder in no repository. git writes there when it moves to another commit. */
export const gitDirectoryOf = (root: string): string | null => gitDirectory(root);

/**
 * Whether a glob pattern of the editor matches a path that is written from a workspace folder, with forward slashes.
 * In a pattern, `**` stands for any directories, `*` and `?` for characters other than `/`, `{a,b}` for either word, and `[a-z]` for one character.
 */
export function matchesGlob(pattern: string, path: string): boolean {
  let body = "";
  let braces = 0;
  for (let at = 0; at < pattern.length; at++) {
    const char = pattern[at]!;
    if (pattern.startsWith("**/", at)) (body += "(?:.*/)?"), (at += 2);
    else if (pattern.startsWith("**", at)) (body += ".*"), (at += 1);
    else if (char === "*") body += "[^/]*";
    else if (char === "?") body += "[^/]";
    else if (char === "{") (body += "(?:"), braces++;
    else if (char === "}" && braces > 0) (body += ")"), braces--;
    else if (char === "," && braces > 0) body += "|";
    else if (char === "[" && pattern.indexOf("]", at + 2) > 0) {
      const end = pattern.indexOf("]", at + 2);
      const set = pattern.slice(at + 1, end);
      body += `[${set.startsWith("!") ? `^${set.slice(1)}` : set}]`.replace(/\\/g, "\\\\");
      at = end;
    } else body += char.replace(/[.+^$()|[\]{}\\]/, "\\$&");
  }
  try {
    return braces === 0 && new RegExp(`^${body}$`).test(path);
  } catch {
    return false;
  }
}

/** What a row was at the revision of a baseline, as one line of text, when its words have changed since while its ID stayed. Null for a row that is the same or new. */
export function was(row: Row, earlier: Baseline | null | undefined): string | null {
  const before = earlier?.rows.get(row.id);
  return before && before.words !== words(row) ? before.text : null;
}

/**
 * A row as Markdown, for the box that the editor shows when the reader points at its ID. `dir` is the directory that links in the text are relative to.
 * With a baseline, a row whose words changed since its revision says so, and what it was.
 */
export function describe(spec: Spec, id: string, earlier?: Baseline | null): { markdown: string; dir: string } | null {
  const found = rowOf(spec, id);
  if (!found) return null;
  const { row, module } = found;
  const cell = (name: string) => row.cells[row.columns.indexOf(name)] ?? "";
  const body =
    row.kind === "term" ? `**${cell("Term")}**: ${cell("Meaning")}` : row.kind === "question" ? `${cell("Question")}\n\nUntil decided: ${cell("Until decided")}` : cell("Requirement");
  const before = was(row, earlier);
  const changed = before === null ? "" : `\n\nChanged since \`${earlier!.revision}\`. It was: ${before}`;
  return { markdown: `**${id}**\n\n${body}\n\n*${KINDS[row.kind]} in ${sectionOf(row, module)}*${changed}`, dir: module.dir };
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

/** The ID of the row at a place in a file of the spec, or of the last row above it. The preview of the file is opened at the anchor of that row. Empty when the place is above every row. */
export function anchorAt(spec: Spec, place: Place): string {
  const part = partAt(spec, place.file, place.line);
  const rows = part?.rows.filter((row) => row.line - 1 <= place.line) ?? [];
  const row = rows.reduce<Row | null>((last, other) => (!last || other.line >= last.line ? other : last), null);
  // In a built spec, a place above the rows of its module is shown at the anchor that the module has there.
  return row?.id ?? (spec.built && part ? (/<a id="([^"]*)">/.exec(part.lines[part.line - 1] ?? "")?.[1] ?? "") : "");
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

/** Where an ID is being typed, and what a completion replaces. */
export interface Typing {
  start: number;
  end: number;
  /** True when the ID follows a `[`, so that the completion adds only the ID. */
  bracketed: boolean;
  /** True when a `]` already follows. */
  closed: boolean;
}

/**
 * Where an ID is being typed: after a `[` that is not yet closed, or bare, as a key of the spec, a hyphen and the start of a name.
 * Nothing is completed inside code, or in a link target or an anchor.
 */
export function completionAt(text: string, character: number, keys: ReadonlySet<string> = new Set()): Typing | null {
  const before = text.slice(0, character);
  if ((before.match(/`/g) ?? []).length % 2 === 1) return null;
  const rest = /^[A-Za-z0-9-]*/.exec(text.slice(character))![0];
  const end = character + rest.length;
  const closed = text[end] === "]";
  const bracketed = /\[([A-Za-z0-9-]*)$/.exec(before);
  if (bracketed) return { start: character - bracketed[1]!.length, end, bracketed: true, closed };
  const bare = /(?<![\w[#"/(-])([A-Z][A-Z0-9]{1,11})-[a-z0-9-]*$/.exec(before);
  if (bare && keys.has(bare[1]!)) return { start: bare.index, end, bracketed: false, closed: false };
  return null;
}

/** What a completion of an ID writes in place of what was typed. */
export const referenceText = (id: string, typing: Typing): string => (typing.bracketed ? `${id}${typing.closed ? "" : "]"}` : `[${id}]`);

/** The keys of the modules of a spec. */
export const keysOf = (spec: Spec): Set<string> => new Set(spec.modules.map((module) => module.key).filter((key) => key !== ""));

const TABLES: { kind: Kind; headings: string[]; idAt: number }[] = [
  { kind: "requirement", headings: ["ID", "Requirement"], idAt: 0 },
  { kind: "term", headings: ["Term", "Meaning", "ID"], idAt: 2 },
  { kind: "question", headings: ["ID", "Question", "Until decided"], idAt: 0 },
];

const cellsOf = (text: string): string[] =>
  text
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());

/** The kind of table with IDs that a line is in, from the headings of the table. */
export function tableAt(lines: readonly string[], line: number): (typeof TABLES)[number] | null {
  let first = line;
  if (!(lines[first] ?? "").trimStart().startsWith("|")) return null;
  while (first > 0 && (lines[first - 1] ?? "").trimStart().startsWith("|")) first--;
  const headings = cellsOf(lines[first]!);
  return TABLES.find((table) => table.headings.length === headings.length && table.headings.every((heading, at) => heading === headings[at])) ?? null;
}

/** True when a position is in the cell of a row that declares its ID, where the author names a new ID and nothing is completed. */
export function inIdCell(lines: readonly string[], line: number, character: number): boolean {
  const table = tableAt(lines, line);
  if (!table) return false;
  const before = (lines[line] ?? "").slice(0, character).trimStart();
  return before.split("|").length - 2 === table.idAt;
}

/** A component that the editor offers to write, as a snippet with places to fill in. */
export interface Scaffold {
  label: string;
  detail: string;
  /** The text that what has been typed is matched against. */
  filter: string;
  snippet: string;
  /** True when the file is formatted after the component is written, because the formatter writes part of it. */
  format: boolean;
}

/** A key for the IDs of a file with no rows yet, made from its name: `payments.md` gives `PAYMENTS`. */
function keyFor(module: Module): string {
  if (module.key !== "") return module.key;
  const key = basename(module.path)
    .replace(/\.[^.]*$/, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^[0-9]+/, "")
    .slice(0, 12);
  return key.length >= 2 ? key : "KEY";
}

/** The first row of a table of one kind, as a snippet. An ID starts with the key of the module, which is a place to fill in while the module has no rows. */
function rowSnippet(kind: Kind, module: Module): string {
  let place = 0;
  const fill = (text: string) => `\${${++place}:${text}}`;
  const id = () => `${module.key !== "" ? module.key : fill(keyFor(module))}-${fill("name")}`;
  if (kind === "term") return `| ${fill("Term")} | ${fill("What the term means")} | ${id()} |`;
  if (kind === "question") return `| ${id()} | ${fill("The decision that is not made yet?")} | ${fill("What a builder does in the meantime")} |`;
  return `| ${id()} | ${fill("One sentence that is true of the software")} |`;
}

/** A snippet as the text it writes when nothing is filled in. */
const plain = (snippet: string): string => snippet.replace(/\$\{\d+:([^}]*)\}/g, "$1");

/** The module that rows can be added to at a file: a module of the spec, and not the index, which declares no IDs. */
function moduleForRows(spec: Spec, file: string): Module | null {
  const module = spec.built ? null : moduleAt(spec, file);
  return module && !module.isIndex ? module : null;
}

/**
 * What follows a line of a table with IDs, as a snippet: the next row, and before it the line of dashes when the line is the headings of a new table. `untouched` is true when the line is such a row with nothing filled in: the author asked for a row and wants none, so the table ends there.
 */
export function nextRow(spec: Spec, file: string, lines: readonly string[], line: number): { snippet: string; untouched: boolean } | null {
  const module = moduleForRows(spec, file);
  const table = module && tableAt(lines, line);
  if (!module || !table) return null;
  const row = rowSnippet(table.kind, module);
  const isTableLine = (at: number) => (lines[at] ?? "").trimStart().startsWith("|");
  if (line > 0 && isTableLine(line - 1)) return { snippet: row, untouched: (lines[line] ?? "").trim() === plain(row) };
  // The line is the headings of the table. With no line of dashes under it yet, the table is new, and that line is written too.
  if (isTableLine(line + 1)) return null;
  return { snippet: `|${" --- |".repeat(table.headings.length)}\n${row}`, untouched: false };
}

/**
 * Where a new row of one kind goes, and what is written there: after the last row of a table of that kind in the section of the cursor, or else as a new table at the cursor.
 */
export function addition(spec: Spec, file: string, lines: readonly string[], line: number, kind: Kind): { line: number; character: number; snippet: string } | null {
  const module = moduleForRows(spec, file);
  if (!module) return null;
  const row = rowSnippet(kind, module);
  const isHeading = (at: number) => /^#{1,6} /.test(lines[at] ?? "");
  let first = line;
  while (first > 0 && !isHeading(first)) first--;
  let last = line;
  while (last + 1 < lines.length && !isHeading(last + 1)) last++;
  // The table that the cursor is in comes first, then the first table of that kind in the section.
  const inSection = Array.from({ length: last - first + 1 }, (_, at) => first + at);
  const found = [line, ...inSection].find((at) => tableAt(lines, at)?.kind === kind);
  if (found !== undefined) {
    let end = found;
    while ((lines[end + 1] ?? "").trimStart().startsWith("|")) end++;
    return { line: end, character: lines[end]!.length, snippet: `\n${row}` };
  }
  const table = TABLES.find((candidate) => candidate.kind === kind)!;
  const text = `| ${table.headings.join(" | ")} |\n|${" --- |".repeat(table.headings.length)}\n${row}`;
  const blank = (at: number) => (lines[at] ?? "").trim() === "";
  const after = blank(line + 1) ? "" : "\n";
  if (blank(line)) return { line, character: 0, snippet: `${line > 0 && !blank(line - 1) ? "\n" : ""}${text}${after === "" ? "" : "\n"}` };
  return { line, character: lines[line]!.length, snippet: `\n\n${text}${after}` };
}

/**
 * The components that can be written at a position: after a `|` at the start of a line, a table or its next row; after the `#` of a heading, a Scope, a References section, and in the index the Contents and the Specification info.
 */
export function scaffoldsAt(spec: Spec, file: string, lines: readonly string[], line: number, character: number): Scaffold[] {
  const module = spec.built ? null : moduleAt(spec, file);
  const text = lines[line] ?? "";
  const before = text.slice(0, character);
  if (!module || text.slice(character).trim() !== "") return [];

  if (/^\|[^|]*(\|[^|]*){0,3}$/.test(before) && !module.isIndex) {
    const table = line > 0 ? tableAt(lines, line - 1) : null;
    if (table) return before.trim() === "|" ? [{ label: "New row", detail: `A row of this table, with an ID that starts ${keyFor(module)}-`, filter: "|", snippet: rowSnippet(table.kind, module), format: false }] : [];
    if (line > 0 && lines[line - 1]!.trimStart().startsWith("|")) return [];
    const names: Record<Kind, string> = { requirement: "Requirements table", term: "Terms table", question: "Open questions table" };
    return TABLES.map((kind) => {
      const heading = `| ${kind.headings.join(" | ")} |`;
      return { label: names[kind.kind], detail: heading, filter: heading, snippet: `${heading}\n|${" --- |".repeat(kind.headings.length)}\n${rowSnippet(kind.kind, module)}`, format: false };
    });
  }

  const heading = /^(#{1,6})( [A-Za-z ]*)?$/.exec(before);
  if (!heading) return [];
  const marks = heading[1]!;
  const has = (name: string) => module.lines.some((other, at) => at !== line && new RegExp(`^#{1,6} ${name}\\s*$`).test(other));
  const scaffolds: Scaffold[] = [];
  const add = (name: string, detail: string, body: string, format = false) => scaffolds.push({ label: `${marks} ${name}`, detail, filter: `${marks} ${name}`, snippet: `${marks} ${name}\n${body}`, format });
  if (marks.length < 6) add("Scope", "What the spec covers here, and what it leaves to the builder", `\n${marks}# Covers\n\n- \${1:A matter that is decided here}\n\n${marks}# Leaves\n\n- \${2:A matter that a builder decides}\n`);
  if (!has("References")) add("References", "The rows that this file uses from other modules. The list is written for you", "", true);
  if (module.isIndex) {
    if (!has("Contents")) add("Contents", "The list of the modules of the spec", "\n- [\${1:Module}](\${2:module}.md)\n");
    if (!has("Specification info")) add("Specification info", "The version of the standard that the spec follows", `\n- spec-spec: ${spec.version}\n`);
  }
  return scaffolds;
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

/**
 * The changes that turn one text into another, each as small as it can be, so that the cursor stays where it is when a change is made elsewhere in the file.
 * Lines that both texts have are kept. A changed line is replaced only where it differs.
 */
export function changesBetween(before: string, after: string): Change[] {
  if (before === after) return [];
  const whole = () => [changeBetween(before, after)!];
  if (!before.endsWith("\n") || !after.endsWith("\n")) return whole();
  const a = before.split("\n");
  const b = after.split("\n");
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const rows = a.length - head - tail;
  const columns = b.length - head - tail;
  if (rows * columns > 4_000_000) return whole();

  // The longest run of lines that both texts have, between what they share at the start and at the end.
  const longest: Uint32Array[] = Array.from({ length: rows + 1 }, () => new Uint32Array(columns + 1));
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = columns - 1; j >= 0; j--) {
      longest[i]![j] = a[head + i] === b[head + j] ? longest[i + 1]![j + 1]! + 1 : Math.max(longest[i + 1]![j]!, longest[i]![j + 1]!);
    }
  }
  const changes: Change[] = [];
  let i = 0;
  let j = 0;
  while (i < rows || j < columns) {
    if (i < rows && j < columns && a[head + i] === b[head + j]) {
      i++;
      j++;
      continue;
    }
    const fromA = i;
    const fromB = j;
    while ((i < rows || j < columns) && !(i < rows && j < columns && a[head + i] === b[head + j])) {
      if (j < columns && (i === rows || longest[i]![j + 1]! >= longest[i + 1]![j]!)) j++;
      else i++;
    }
    if (i - fromA === j - fromB) {
      // The same number of lines: each is replaced only where it differs, as when an anchor is written into a row.
      for (let at = 0; at < i - fromA; at++) {
        const line = head + fromA + at;
        const change = changeBetween(a[line]!, b[head + fromB + at]!);
        if (change) changes.push({ from: { line, character: change.from.character }, to: { line, character: change.to.character }, text: change.text });
      }
    } else {
      const text = b.slice(head + fromB, head + j).map((line) => `${line}\n`).join("");
      changes.push({ from: { line: head + fromA, character: 0 }, to: { line: head + i, character: 0 }, text });
    }
  }
  return changes;
}

/** The changes that format one file of the spec. There are none when the file is as the formatter would leave it, is not a file of the spec, or is a built spec. */
export function formatChanges(spec: Spec, file: string): Change[] {
  const module = moduleAt(spec, file);
  if (!module || module.outside || spec.built) return [];
  return changesBetween(module.lines.join("\n"), formatModule(spec, module));
}

/**
 * The changes that follow elsewhere in a file of a spec when `inserted` is written at a place in it, such as a reference that is dropped there:
 * the link definition for the row, and its place in the list under References. `text` is the file as it is before, and the changes are places in that text.
 * The line that is written to is left alone.
 */
export function changesAfterInsert(root: string, unsaved: ReadonlyMap<string, string>, file: string, text: string, at: { line: number; character: number }, inserted: string): Change[] {
  const lines = text.split("\n");
  const line = lines[at.line] ?? "";
  lines[at.line] = line.slice(0, at.character) + inserted + line.slice(at.character);
  const { spec } = load(root, new Map([...unsaved, [file, lines.join("\n")]]));
  if (!spec) return [];
  return formatChanges(spec, file).filter((change) => !(change.from.line <= at.line && at.line <= change.to.line));
}

/** The files of the spec that formatting would change, each with its changes. */
export function formatAll(spec: Spec): { file: string; changes: Change[] }[] {
  return filesOf(spec).flatMap((module) => {
    const changes = formatChanges(spec, module.file);
    return changes.length > 0 ? [{ file: module.file, changes }] : [];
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
  if (loaded.spec.built) parts.push("read only");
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

/** A word with the shape of an ID in a file outside the spec, such as code or a test. `text` is the line that it is in. */
export interface Mention extends Span {
  id: string;
  text: string;
}

export interface Citation extends Mention {
  file: string;
}

/** Every word in a text that has the shape of an ID. A file that is not text has none. */
export function idsIn(text: string): Mention[] {
  if (text.includes("\0")) return [];
  return text.split(/\r?\n/).flatMap((line, at) => [...line.matchAll(ID_IN_TEXT)].map((match) => ({ id: match[0], line: at, start: match.index, end: match.index + match[0].length, text: line })));
}

/** One item of the tree that the editor shows for a spec. */
export interface Node {
  /** A name that stays the same while the spec changes around the item, so that the editor keeps the item open. */
  id: string;
  kind: "spec" | "module" | "section" | Kind | "reference" | "citation";
  label: string;
  description: string;
  tooltip: string;
  /** Where selecting the item leads. */
  place: Place | null;
  /** The ID of the row that the item is, or that the item is a reference to or a citation of. */
  row?: string;
  /**
   * For a requirement: whether a file outside the spec cites it. For a section, a module or a spec: whether every requirement in it is cited, or null when it has none.
   * Null for every other item.
   */
  cited: boolean | null;
  /**
   * For a requirement: whether a file that holds tests cites it. For a section, a module or a spec: whether every requirement in it is cited by a test.
   * Null for every other item, and for every item of a spec that no test cites a row of: such a spec is not marked for the tests it lacks.
   */
  tested: boolean | null;
  /** For a citation: whether it is in a file that holds tests. */
  test?: boolean;
  /** For a place in code that marks the row: the mark. A place that marks a row as not met is not a citation of it. */
  mark?: Mark;
  /** For a place in code that marks the row and gives no reason: what is wrong with it. Such a place is neither a mark nor a citation. */
  problem?: string;
  /** False for a requirement that a mark in the code says is not met, and for each section, module and spec that holds one. Absent for every other item. */
  met?: false;
  /** True for a row whose words changed since the revision that the spec is compared with, while its ID stayed. Absent for every other item. */
  changed?: true;
  /** True for an item of a spec that was read from a built file: the item is not changed from the tree. */
  fixed?: boolean;
  children: Node[];
}

const path = (from: string, to: string): string => relative(from, to).split(sep).join("/");
const short = (text: string): string => {
  // A row of a table is shown without its bars: the ID, then the cells.
  const words = text
    .replace(/<a id="[^"]*"><\/a>/g, "")
    .replace(/^\s*\|\s*|\s*\|\s*$/g, "")
    .replace(/\s+\|\s+/g, " · ")
    .replace(/\s+/g, " ")
    .trim();
  return words.length > 200 ? `${words.slice(0, 199)}…` : words;
};
const uncitedIn = (nodes: readonly Node[]): number => nodes.reduce((sum, node) => sum + (node.kind === "requirement" && node.cited === false ? 1 : 0) + uncitedIn(node.children), 0);
/** Whether every requirement under some items is cited: false as soon as one is not, and null when there is no requirement. */
const allCited = (nodes: readonly Node[]): boolean | null => (nodes.some((node) => node.cited === false) ? false : nodes.some((node) => node.cited === true) ? true : null);
const notCited = (n: number): string => (n === 0 ? "" : `${n} not cited in code`);
const untestedIn = (nodes: readonly Node[]): number => nodes.reduce((sum, node) => sum + (node.kind === "requirement" && node.cited === true && node.tested === false ? 1 : 0) + untestedIn(node.children), 0);
const allTested = (nodes: readonly Node[]): boolean | null => (nodes.some((node) => node.tested === false) ? false : nodes.some((node) => node.tested === true) ? true : null);
const noTest = (n: number): string => (n === 0 ? "" : `${n} with no test`);
const isRowNode = (node: Node): boolean => node.kind === "requirement" || node.kind === "term" || node.kind === "question";
const changedIn = (nodes: readonly Node[]): number => nodes.reduce((sum, node) => sum + (isRowNode(node) ? (node.changed ? 1 : 0) : changedIn(node.children)), 0);
const notMetIn = (nodes: readonly Node[]): number => nodes.reduce((sum, node) => sum + (isRowNode(node) ? (node.met === false ? 1 : 0) : notMetIn(node.children)), 0);
/** What an item that holds rows says beside its name about the rows under it. */
const lacking = (nodes: readonly Node[]): string[] => {
  const changed = changedIn(nodes);
  const notMet = notMetIn(nodes);
  return [changed === 0 ? "" : `${changed} changed`, notCited(uncitedIn(nodes)), notMet === 0 ? "" : `${notMet} not met`, noTest(untestedIn(nodes))];
};
/** The mark of an item that holds a requirement that is not met. */
const unmet = (nodes: readonly Node[]): { met?: false } => (nodes.some((node) => node.met === false) ? { met: false } : {});

/**
 * The tree of a spec: its modules, their sections and their rows. Under each row are the places in the spec that reference it, then the places outside the spec that cite it.
 * `citations` are the words with the shape of an ID in the files that belong with this spec, and paths of those files are shown from `base`.
 * A citation in a file that holds tests, by the setting `tests` of the spec, counts as a test of the row.
 * A place that marks a row as not met is shown under the row and is not a citation of it, and a citation that says the row needs no test stands for the test.
 * With `earlier`, a row whose words changed since that revision is marked as changed.
 */
export function outline(loaded: Loaded, citations: readonly Citation[], base: string, earlier?: Baseline | null): Node {
  const { root, spec } = loaded;
  const index = { file: join(root, "SPEC.md"), line: 0, start: 0, end: 0 };
  const folder = path(base, root) || basename(root);
  if (!spec) return { id: root, kind: "spec", label: folder, description: "cannot be read", tooltip: loaded.problems[0]?.message ?? "", place: index, cited: null, tested: null, children: [] };

  const used = new Set<string>();
  /** Two rows that declare the same ID, which is a failure, still get items with different names. */
  const unique = (id: string): string => {
    let name = id;
    for (let n = 2; used.has(name); n++) name = `${id}~${n}`;
    used.add(name);
    return name;
  };
  const byId = new Map<string, Citation[]>();
  for (const citation of citations) byId.set(citation.id, [...(byId.get(citation.id) ?? []), citation]);
  const tests = new Map<string, boolean>();
  const inTest = (file: string): boolean => tests.get(file) ?? (tests.set(file, isTest(spec, file)), tests.get(file)!);
  // Tests are not required: a spec is marked for the tests it lacks only once a test cites one of its rows.
  // A place that marks a row as not met is not a citation, and neither is a place whose mark is wrong.
  const anyTest = citations.some((citation) => inTest(citation.file) && namesRow(spec, citation) && markAfter(citation.text, citation.end)?.mark !== "not met");

  const rowNode = (row: Row, module: Module, parent: string): Node => {
    const id = unique(`${parent}/${row.id}`);
    const seen = new Set<string>();
    const once = (place: Place): boolean => !seen.has(`${place.file}:${place.line}`) && !!seen.add(`${place.file}:${place.line}`);
    const references = referencesTo(spec, row.id)
      .filter(once)
      .map((place): Node => {
        const from = partAt(spec, place.file, place.line)!;
        const label = `${path(root, place.file)}:${place.line + 1}`;
        return { id: `${id}@${label}`, kind: "reference", row: row.id, label, description: short(from.lines[place.line] ?? ""), tooltip: `Referenced in ${nameOf(from)}`, place, cited: null, tested: null, children: [] };
      });
    const reasons: string[] = [];
    // A line that names the row twice is one place. It is the mention with a mark, when one has it.
    const mentions = byId.get(row.id) ?? [];
    const withMark = new Set(mentions.filter((citation) => markAfter(citation.text, citation.end)).map((citation) => `${citation.file}:${citation.line}`));
    const places = mentions.filter((citation) => !withMark.has(`${citation.file}:${citation.line}`) || markAfter(citation.text, citation.end)).filter(once).map((citation): Node => {
      const label = `${path(base, citation.file)}:${citation.line + 1}`;
      const place = { file: citation.file, line: citation.line, start: citation.start, end: citation.end };
      const test = inTest(citation.file);
      const node: Node = { id: `${id}@${citation.file}:${citation.line}`, kind: "citation", row: row.id, label, description: short(citation.text), tooltip: `Cited in ${test ? "a test, " : ""}${label}`, place, cited: null, tested: null, test, children: [] };
      const marked = markAfter(citation.text, citation.end);
      if (!marked) return node;
      // A mark with no reason, or on a row that is not a requirement, is neither a mark nor a citation.
      const problem = markProblem(row.kind, marked);
      if (problem) return { ...node, problem, tooltip: `${row.id} ${problem} in ${label}${marked.reason === "" && row.kind === "requirement" ? ": write a colon and the reason after the mark, on the same line" : ""}` };
      if (marked.mark === "not met") {
        reasons.push(marked.reason);
        return { ...node, mark: marked.mark, tooltip: `Marked as not met in ${label}: ${marked.reason}` };
      }
      return { ...node, mark: marked.mark, tooltip: `${node.tooltip}, which says that the row needs no test: ${marked.reason}` };
    });
    const cites = places.filter((node) => !node.problem && node.mark !== "not met");
    const notMet = row.kind === "requirement" && reasons.length > 0;
    const cited = row.kind === "requirement" && !notMet ? cites.length > 0 : null;
    const checks = cites.filter((cite) => cite.test).length;
    const waived = cites.some((cite) => cite.mark === "needs no test");
    const tested = cited === null || !anyTest ? null : checks > 0 || waived;
    const text = statement(row);
    const before = was(row, earlier);
    const where = `${KINDS[row.kind]} in ${sectionOf(row, module)}`;
    const inTests = tested === null ? "" : checks > 0 ? `, ${checks} in tests` : waived ? ", none in a test: a citation says that it needs none" : ", none in a test";
    const said = notMet ? `\nMarked as not met: ${reasons.join("; ")}` : cited === null ? "" : cited ? `\nCited in ${count(cites.length, "place")}${inTests}` : "\nNo code cites this requirement";
    const tooltip = `${row.id}\n\n${text}\n\n${where}${said}${before === null ? "" : `\n\nChanged since ${earlier!.revision}. It was: ${before}`}`;
    const marks = [before === null ? "" : "changed", notMet ? "not met" : cited === false ? "not cited" : tested === false ? "no test" : ""].filter(Boolean);
    const description = [...marks, text].join(" · ");
    return { id, kind: row.kind, row: row.id, label: row.id, description, tooltip, place: declaration(spec, row.id), cited, tested, ...(notMet ? { met: false } : {}), ...(before === null ? {} : { changed: true }), children: [...references, ...places] };
  };

  const moduleNode = (module: Module): Node => {
    const id = unique(`${root}/${module.path}`);
    const nameOfSection = (row: Row) => row.headings.filter((heading) => heading !== module.title).join(" › ");
    const names = [...new Set(module.rows.map(nameOfSection))];
    // A module whose rows are all in one section shows them directly.
    const sections = names.filter((name) => name !== "").length > 1;
    const children: Node[] = module.rows.filter((row) => !sections || nameOfSection(row) === "").map((row) => rowNode(row, module, id));
    for (const name of sections ? names.filter((candidate) => candidate !== "") : []) {
      const rows = module.rows.filter((row) => nameOfSection(row) === name);
      const section = unique(`${id}/${name}`);
      const nodes = rows.map((row) => rowNode(row, module, section));
      const place = declaration(spec, rows[0]!.id);
      children.push({ id: section, kind: "section", label: name, description: lacking(nodes).filter(Boolean).join(" · "), tooltip: `${name}: ${count(rows.length, "row")}`, place, cited: allCited(nodes), tested: allTested(nodes), ...unmet(nodes), children: nodes });
    }
    const description = [module.key, ...lacking(children)].filter(Boolean).join(" · ");
    const tooltip = [`${nameOf(module)} (${module.path})`, module.description, count(module.rows.length, "row")].filter(Boolean).join("\n\n");
    return { id, kind: "module", label: nameOf(module), description, tooltip, place: { file: module.file, line: module.line - 1, start: 0, end: 0 }, cited: allCited(children), tested: allTested(children), ...unmet(children), children };
  };

  const children = spec.modules.map(moduleNode);
  const description = [folder, spec.built ? "read only" : "", ...lacking(children)].filter(Boolean).join(" · ");
  const top: Node = { id: root, kind: "spec", label: spec.index.title || folder, description, tooltip: `${spec.index.title || folder}: ${summary(loaded)}`, place: index, cited: allCited(children), tested: allTested(children), ...unmet(children), children };
  // Every item of a built spec says that it is not changed from the tree.
  const fix = (node: Node): void => {
    node.fixed = true;
    node.children.forEach(fix);
  };
  if (spec.built) fix(top);
  return top;
}

/** Whether a place in code names a row rightly: the row is in the spec, and a mark after its ID is on a requirement and has a reason. */
function namesRow(spec: Spec, citation: Citation): boolean {
  const found = rowOf(spec, citation.id);
  const marked = found ? markAfter(citation.text, citation.end) : null;
  return found !== null && (!marked || markProblem(found.row.kind, marked) === null);
}

/** A file that cites nothing, for the list that the editor shows. */
export interface Silent {
  file: string;
  /** The path of the file from `base`. */
  label: string;
}

/**
 * The files beside a spec that cite nothing: those among `files` in which no line names a row of the spec. `files` are the files of text that belong with this spec,
 * `citations` the words with the shape of an ID in them, and the paths are shown from `base`. A mark with no reason names no row.
 */
export function citeNothing(spec: Spec, files: readonly string[], citations: readonly Citation[], base: string): Silent[] {
  const naming = new Set(citations.filter((citation) => namesRow(spec, citation)).map((citation) => citation.file));
  return files
    .filter((file) => !naming.has(file))
    .map((file) => ({ file, label: path(base, file) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** What is carried when an item of the tree is dragged into a file. */
export interface Dragged {
  kind: Node["kind"];
  /** The ID of the row, for a row, a reference or a citation. */
  row: string | null;
  /** The file of the module, for a module. */
  file: string | null;
  label: string;
}

export const dragged = (node: Node): Dragged => ({ kind: node.kind, row: node.row ?? null, file: node.kind === "module" || node.kind === "section" ? (node.place?.file ?? null) : null, label: node.label });

/** The row that a new row goes after when it is added from an item of the tree: the row itself, or the last row in a section or a module. */
export function lastRow(node: Node): Node | null {
  if (node.kind === "term" || node.kind === "requirement" || node.kind === "question") return node;
  if (node.kind !== "module" && node.kind !== "section") return null;
  return node.children.map(lastRow).reduce<Node | null>((last, row) => (row?.place && (!last?.place || row.place.line >= last.place.line) ? row : last), null);
}

/** The words that start a comment that runs to the end of the line, by the name that the editor gives each language. */
const COMMENTS: Record<string, string[]> = {
  "//": ["c", "cpp", "csharp", "dart", "fsharp", "go", "groovy", "java", "javascript", "javascriptreact", "jsonc", "kotlin", "objective-c", "php", "rust", "scala", "swift", "typescript", "typescriptreact", "zig"],
  "#": ["dockerfile", "elixir", "makefile", "perl", "powershell", "python", "r", "ruby", "shellscript", "toml", "yaml"],
  "--": ["haskell", "lua", "sql"],
};

/**
 * The text that dropping items of the tree writes into a file, or null when they write nothing there.
 * In a file of a spec, a row becomes a reference, and a module or a section becomes a link to the module: `spec` is the spec that the file is in, and is null for any other file.
 * In any other file a row becomes a citation: its ID, as a comment when the line it is dropped on is empty and the language is known.
 */
export function dropText(spec: Spec | null, items: readonly Dragged[], target: { file: string; languageId: string; line: string }): string | null {
  const ids = [...new Set(items.flatMap((item) => (item.row === null ? [] : [item.row])))];
  if (spec?.built) return null;
  if (spec) {
    const references = ids.filter((id) => rowOf(spec, id)).map((id) => `[${id}]`);
    const links = items.flatMap((item) => {
      const module = item.file === null ? null : spec.modules.find((candidate) => candidate.file === item.file);
      return module && module.file !== target.file ? [`[${nameOf(module)}](${path(dirname(target.file), module.file)})`] : [];
    });
    return [...references, ...new Set(links)].join(", ") || null;
  }
  if (ids.length === 0) return null;
  const comment = Object.entries(COMMENTS).find(([, languages]) => languages.includes(target.languageId))?.[0];
  return target.line.trim() === "" && comment ? `${comment} ${ids.join(", ")}` : ids.join(", ");
}

/** The changes to one file. */
export interface FileChanges {
  file: string;
  changes: Change[];
}

const isRow = (kind: Node["kind"]): kind is Kind => kind === "term" || kind === "requirement" || kind === "question";

/** The IDs of the rows at and under an item of the tree, in the order of the tree. */
export const rowsUnder = (node: Node): string[] => (isRow(node.kind) ? [node.row!] : node.kind === "module" || node.kind === "section" ? node.children.flatMap(rowsUnder) : []);

/**
 * The changes that move rows of a table to another place among the rows of their kind in their module, as when they are dragged in the tree.
 * Dropped on a row, they take its place: they go after it when they come from above it, and before it when they come from below.
 * Dropped on a section or a module, which is given as the IDs of its rows, they go after its last row of their kind.
 * The result is null when nothing moves, and a sentence for the author when the rows cannot go there.
 */
export function moveRows(spec: Spec, ids: readonly string[], target: { row: string } | { rows: readonly string[] }): FileChanges | string | null {
  if (spec.built) return BUILT;
  const found = [...new Set(ids)].flatMap((id) => rowOf(spec, id) ?? []);
  const first = found[0];
  if (!first) return null;
  const { module } = first;
  const { kind } = first.row;
  if (found.some((other) => other.module !== module || other.row.kind !== kind)) return "Rows that are moved together are of one kind, and in one module.";
  const lineOf = (id: string): number => declaration(spec, id)!.line;
  const fits = (id: string): boolean => {
    const other = rowOf(spec, id);
    return !!other && other.module === module && other.row.kind === kind;
  };
  const moving = found.map((other) => lineOf(other.row.id)).sort((a, b) => a - b);
  const rest = module.lines.map((_, line) => line).filter((line) => !moving.includes(line));
  const what = KINDS[kind].toLowerCase();
  let at: number;
  if ("row" in target) {
    if (!fits(target.row)) return `A ${what} can be moved among the ${what}s of its own module. Its ID has the key of the module, so it stays in ${nameOf(module)}.`;
    const line = lineOf(target.row);
    if (moving.includes(line)) return null;
    at = rest.indexOf(line) + (moving[0]! < line ? 1 : 0);
  } else {
    const lines = target.rows.filter(fits).map(lineOf);
    const others = lines.filter((line) => !moving.includes(line));
    if (others.length === 0) return lines.length > 0 ? null : `There is no table of ${what}s of ${nameOf(module)} here to move the row to.`;
    at = rest.indexOf(Math.max(...others)) + 1;
  }
  const order = [...rest.slice(0, at), ...moving, ...rest.slice(at)];
  const changes = changesBetween(module.lines.join("\n"), order.map((line) => module.lines[line]!).join("\n"));
  return changes.length > 0 ? { file: module.file, changes } : null;
}

const KEY = /^[A-Z][A-Z0-9]{1,11}$/;
const WHOLE_ID = new RegExp(`^${ID_SOURCE}$`);
const keyOf = (id: string): string => id.slice(0, id.indexOf("-"));

/** Why a module cannot have a key, as a sentence for the author, or null when it can. */
export function keyProblem(spec: Spec, key: string, current: string): string | null {
  if (!KEY.test(key)) return "A key is 2 to 12 capitals and digits, and starts with a capital";
  if (key === current) return null;
  if (spec.modules.some((module) => module.key === key)) return `${key} is the key of ${nameOf(spec.modules.find((module) => module.key === key)!)}`;
  const taken = spec.modules.flatMap((module) => module.rows).find((row) => row.id.startsWith(`${current}-`) && rowOf(spec, `${key}${row.id.slice(current.length)}`));
  return taken ? `${key}${taken.id.slice(current.length)} is a row already` : null;
}

/** Why a row cannot have an ID, as a sentence for the author, or null when it can. */
export function idProblem(spec: Spec, id: string, current: string): string | null {
  if (!WHOLE_ID.test(id)) return "An ID is a key, a hyphen, then a name of one to five lower-case words joined by hyphens";
  if (keyOf(id) !== keyOf(current)) return `The key of an ID is the key of its module, ${keyOf(current)}. To change it, rename the key of the module`;
  return id !== current && rowOf(spec, id) ? `${id} is a row already` : null;
}

/** The new ID of each row of a module whose key changes. */
export const withKey = (spec: Spec, current: string, key: string): Map<string, string> =>
  new Map(spec.modules.filter((module) => module.key === current).flatMap((module) => module.rows.map((row): [string, string] => [row.id, `${key}${row.id.slice(current.length)}`])));

/**
 * The changes that give rows new IDs everywhere: where each row is declared, each reference to it, each link definition and list under References, and each citation outside the spec.
 * `renamed` has the new ID of each row by its ID now, and `citations` are the words with the shape of an ID in the files that belong with the spec.
 * The files of the spec are left as the formatter leaves them, so that the link definitions stay in their order.
 */
export function renameChanges(root: string, unsaved: ReadonlyMap<string, string>, citations: readonly Citation[], renamed: ReadonlyMap<string, string>): FileChanges[] {
  const { spec } = load(root, unsaved);
  if (!spec || spec.built) return [];
  const files = filesOf(spec).filter((module) => !module.outside);
  const before = new Map(files.map((module) => [module.file, module.lines.join("\n")]));
  const after = new Map([...before].map(([file, text]) => [file, text.replace(ID_IN_TEXT, (id) => renamed.get(id) ?? id)]));
  const next = load(root, new Map([...unsaved, ...after])).spec;
  const inSpec = files.flatMap((module): FileChanges[] => {
    const written = next && moduleAt(next, module.file);
    const changes = changesBetween(before.get(module.file)!, written ? formatModule(next, written) : after.get(module.file)!);
    return changes.length > 0 ? [{ file: module.file, changes }] : [];
  });
  const outside = new Map<string, Change[]>();
  for (const citation of citations) {
    const id = renamed.get(citation.id);
    if (id === undefined || before.has(citation.file)) continue;
    const change = { from: { line: citation.line, character: citation.start }, to: { line: citation.line, character: citation.end }, text: id };
    outside.set(citation.file, [...(outside.get(citation.file) ?? []), change]);
  }
  return [...inSpec, ...[...outside].map(([file, changes]) => ({ file, changes }))];
}

/** A name for a file from a title: `Refunds and returns` gives `refunds-and-returns`. */
export const fileName = (title: string): string =>
  title
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * A new module: its file, the text it starts with, and the change that lists it in the index.
 * The file goes in `dir`, a directory in the spec folder, and the item in the contents goes after the item of the module `beside`, or at the end.
 * The result is a sentence for the author when the module cannot be made.
 */
export function newModule(spec: Spec, title: string, dir: string, beside: string | null): { file: string; text: string; select: Span; index: FileChanges } | string {
  if (spec.built) return BUILT;
  const name = fileName(title);
  if (name === "") return "A module needs a title with a letter or a digit in it.";
  const file = join(dir, `${name}.md`);
  const from = path(spec.root, file);
  if (from.startsWith("..")) return "A module is a file in the spec folder.";
  if (filesOf(spec).some((module) => module.file === file)) return `${from} is in the spec already.`;
  const lines = spec.index.lines;
  const item = (target: string): number => lines.findIndex((line) => /^\s*[-*+]\s+\[/.test(line) && line.includes(`](${target})`));
  const indent = (line: number): number => /^\s*/.exec(lines[line]!)![0].length;
  const listed = spec.index.listed.map((entry) => item(entry.target)).filter((line) => line >= 0);
  let at = beside === null ? -1 : item(path(spec.root, beside));
  if (at < 0) at = Math.max(-1, ...listed.filter((line) => indent(line) === Math.min(...listed.map(indent))));
  if (at < 0) return "The index has no list under Contents to add the module to. Write the list in SPEC.md first.";
  // The new item goes after the item beside it and the items nested under that one.
  let end = at + 1;
  while (end < lines.length && lines[end]!.trim() !== "" && indent(end) > indent(at)) end++;
  const marker = /^\s*[-*+]\s+/.exec(lines[at]!)![0];
  const purpose = "Replace this paragraph with what this module is for.";
  const text = `# ${title}\n\n${purpose}\n\n## Scope\n\n### Covers\n\n- A matter that this module decides\n\n### Leaves\n\n- A matter that a builder is free to decide\n`;
  // A list that ends the file without a line break is added to at its end.
  const last = end >= lines.length ? { line: lines.length - 1, character: lines[lines.length - 1]!.length } : null;
  const change = last ? { from: last, to: last, text: `\n${marker}[${title}](${from})` } : { from: { line: end, character: 0 }, to: { line: end, character: 0 }, text: `${marker}[${title}](${from})\n` };
  return { file, text, select: { line: 2, start: 0, end: purpose.length }, index: { file: spec.index.file, changes: [change] } };
}
