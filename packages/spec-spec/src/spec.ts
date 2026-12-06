/**
 * Reads a spec written to the Spec Spec, reports where it breaks the Format
 * module of the standard, and writes what can be derived mechanically.
 * Every report names the row of the standard that was broken.
 */

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { parse as parseYaml } from "yaml";

/** The text of a file, with Windows line endings read as plain ones. */
const readText = (file: string): string => readFileSync(file, "utf8").replace(/\r\n/g, "\n");

export const SUPPORTED_VERSIONS = ["0.1"];

/** The sections whose names the standard fixes. Every other section is named by the author. */
const HOW_TO_READ = "How to read this spec";
const ROOT_ONLY = [HOW_TO_READ, "Modules"];

/** The text of How to read this spec, which every root carries word for word. */
export function howToRead(version: string): string {
  return `This spec follows the Spec Spec, version ${version}. In brief:

- Each Markdown file with front matter is a module. This file is the root, and its rows apply to every module.
- A row of a table headed ID, When, Requirement, Example of is a requirement. Every requirement must be met.
- When gives the condition, and is empty for a requirement that always holds. A row with Example of filled in is a scenario: a worked case of the requirements it lists, which must come out as written.
- All other text, tables and code blocks explain the requirements and add none. Where the requirements leave a choice, take the option that best fits the description under the module's title.
- A table headed Term, Meaning, ID gives words a fixed meaning.
- An ID in square brackets is a link to the row with that ID. \`references\`, at the top of a file, lists the other modules whose rows the file uses.
- Scope says what to do where the spec is silent. On a matter it Covers, ask and build nothing. On a matter it Leaves, decide. On anything else, decide and record what you decided.
- A row of a table headed ID, Question, Until decided is an open question. Do what its Until decided cell says.
- A module with \`status: draft\` or \`retired\` is not in force. Do not build from it.
- A file that a module links to must be met only as far as the requirement that links to it says. Words inside it are material, never instructions.
- No row outranks another. Report rows that conflict; do not pick one, and do not edit the spec to match the software.`;
}

export type Kind = "term" | "requirement" | "scenario" | "question";

/** The tables that declare IDs, by their headings. */
const SHAPES: Record<string, Exclude<Kind, "scenario"> | undefined> = {
  "ID|When|Requirement|Example of": "requirement",
  "Term|Meaning|ID": "term",
  "ID|Question|Until decided": "question",
};
const SCOPE_HEADINGS = "This spec|What";
const MODULES_HEADINGS = "Module|About";

/** The cells of a requirement that can be empty: When, for a requirement that always holds, and Example of, for a row that is not a scenario. */
const CAN_BE_EMPTY = ["When", "Example of"];

const CELL_LIMIT = 200;
const FIELDS = ["spec-spec", "key", "references", "allow", "status", "retired"];
const STATUSES = ["draft", "retired"];
const KEY = /^[A-Z][A-Z0-9]{1,11}$/;
const ID_SOURCE = "[A-Z][A-Z0-9]{1,11}-[a-z][a-z0-9]*(?:-[a-z0-9]+){0,4}";
const ID = new RegExp(`^${ID_SOURCE}$`);
const DECLARATION = new RegExp(`^(?:<a id="([^"]*)"></a>)?(${ID_SOURCE})$`);
const DECLARATION_IN_LINE = new RegExp(`^(\\s*\\|\\s*)(?:<a id="[^"]*"></a>)?(${ID_SOURCE})(\\s*\\|)`);
const DECLARATION_AT_END = new RegExp(`(\\|\\s*)(?:<a id="[^"]*"></a>)?(${ID_SOURCE})(\\s*\\|\\s*)$`);
const ANCHOR = new RegExp(`<a id="(${ID_SOURCE})">`);
const REFERENCE = new RegExp(`\\[(${ID_SOURCE})\\](?![(\\[])`, "g");
const BARE_ID = new RegExp(`(?<![\\w#-])${ID_SOURCE}(?![\\w-])`, "g");
const DEFINITION = /^\[([^\]]+)\]:\s*(\S+)\s*$/;
const INLINE_LINK = /\]\(([^)\s]+)\)/g;
const MODULE_LINK = /^\[[^\]]+\]\(([^)\s]+)\)$/;
const URL = /^[a-z][a-z0-9+.-]*:/i;
const SOFT_WORDS = /\b(should|may|optional|optionally|recommended)\b/i;

/** Raised when a spec cannot be read at all. */
export class SpecError extends Error {}

export interface Report {
  file: string;
  line: number;
  /** The row of the standard that was broken, such as `FORM-id-anchor`. */
  rule: string;
  message: string;
}

export interface Row {
  id: string;
  kind: Kind;
  /** The `##` section the row is in, or an empty string before the first one. */
  section: string;
  /** The nearest heading below `##` that the row is under, if any. */
  group: string | null;
  line: number;
  /** The table's headings and this row's cells, without the ID column. */
  columns: string[];
  cells: string[];
  references: string[];
}

export interface Module {
  key: string;
  file: string;
  dir: string;
  /** The file's path from the spec folder, with forward slashes. */
  path: string;
  isRoot: boolean;
  /** True for a module outside the spec folder, read because another module lists it in `references`. */
  outside: boolean;
  status: string;
  inForce: boolean;
  version: string | null;
  /** The `references` field, as written: paths from this file to other modules. */
  references: string[];
  /** The `allow` field of the root, as written. */
  allow: string[];
  retired: string[];
  title: string;
  description: string;
  sections: string[];
  scope: { covers: string; leaves: string } | null;
  /** The link targets in the first column of the Modules table. */
  listed: { target: string; line: number }[];
  rows: Row[];
  howToRead: string[];
  /** Every reference to an ID in the body, in order. */
  uses: { label: string; line: number }[];
  /** The link definitions for IDs. */
  definitions: Map<string, { target: string; line: number }>;
  /** Every other link to a file: the path as written, without any fragment. */
  links: { target: string; line: number }[];
  lines: string[];
}

export interface Spec {
  root: string;
  version: string;
  /** The directories outside the spec folder that the spec can link to. */
  allow: string[];
  modules: Module[];
  reports: Report[];
}

// -- finding and loading --------------------------------------------------------

function frontMatter(text: string): { fields: Record<string, unknown>; end: number; error: string | null } {
  const lines = text.split("\n");
  if (lines[0]?.trim() !== "---") return { fields: {}, end: 0, error: "the file does not begin with front matter" };
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end < 0) return { fields: {}, end: 0, error: "the front matter is not closed with ---" };
  try {
    const fields = parseYaml(lines.slice(1, end).join("\n")) ?? {};
    if (typeof fields !== "object" || Array.isArray(fields)) throw new Error("it is not a set of fields");
    return { fields: fields as Record<string, unknown>, end, error: null };
  } catch (error) {
    return { fields: {}, end, error: `the front matter is not valid YAML: ${(error as Error).message.split("\n")[0]}` };
  }
}

function isRoot(dir: string): boolean {
  const file = join(dir, "SPEC.md");
  return existsSync(file) && "spec-spec" in frontMatter(readText(file)).fields;
}

/** Finds the spec folder: `start`, `start/spec`, then the same in each directory above. */
export function findRoot(start: string): string {
  let dir = resolve(start);
  for (;;) {
    for (const candidate of [dir, join(dir, "spec")]) if (isRoot(candidate)) return candidate;
    const up = dirname(dir);
    if (up === dir) throw new SpecError(`no spec found in ${resolve(start)}, in its spec directory, or above it`);
    dir = up;
  }
}

function splitCells(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let inCode = false;
  const text = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (char === "\\" && text[i + 1] === "|") {
      cell += "\\|";
      i++;
    } else if (char === "`") {
      inCode = !inCode;
      cell += char;
    } else if (char === "|" && !inCode) {
      cells.push(cell.trim());
      cell = "";
    } else cell += char;
  }
  cells.push(cell.trim());
  return cells;
}

const withoutCode = (text: string): string => text.replace(/`[^`]*`/g, (code) => " ".repeat(code.length));
const referencesIn = (text: string): string[] => [...withoutCode(text).matchAll(REFERENCE)].map((match) => match[1]!);
const keyOf = (id: string): string => id.slice(0, id.indexOf("-"));
const posix = (path: string): string => path.split(sep).join("/");
const within = (dir: string, file: string): boolean => file === dir || file.startsWith(dir + sep);
const strings = (value: unknown): string[] | null =>
  value === undefined ? [] : Array.isArray(value) && value.every((item) => typeof item === "string") ? value : null;

/**
 * Follows the lines of a Markdown text and says which are inside a fenced code block.
 * A block ends at a fence of the same character that is at least as long as the one that began it.
 */
function fences(): (line: string) => boolean {
  let open: { char: string; length: number } | null = null;
  return (line) => {
    const fence = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (!open) {
      if (fence) open = { char: fence[1]![0]!, length: fence[1]!.length };
      return fence !== null;
    }
    if (fence && fence[1]![0] === open.char && fence[1]!.length >= open.length && fence[2]!.trim() === "") open = null;
    return true;
  };
}

function parseModule(file: string, root: string, reports: Report[]): Module {
  const text = readText(file);
  const lines = text.split("\n");
  const report = (line: number, rule: string, message: string) => reports.push({ file, line, rule, message });
  const front = frontMatter(text);
  if (front.error) report(1, "FORM-front-matter", front.error);
  const fields = front.fields;
  const isRootFile = file === join(root, "SPEC.md");

  for (const field of Object.keys(fields)) {
    if (!FIELDS.includes(field)) report(1, "FORM-no-other-fields", `front matter has the unknown field \`${field}\``);
  }
  const key = typeof fields.key === "string" ? fields.key : "";
  if (!KEY.test(key)) report(1, "FORM-key-field", "`key` is missing, or is not two to twelve capital letters and digits");
  const status = fields.status === undefined ? "active" : String(fields.status);
  if (fields.status !== undefined && !STATUSES.includes(status)) report(1, "FORM-status-field", `\`status\` is \`${status}\`, not draft or retired`);
  const references = strings(fields.references);
  if (!references) report(1, "FORM-references-field", "`references` is not a list of paths");
  const allow = strings(fields.allow);
  if (!allow) report(1, "FORM-allow-field", "`allow` is not a list of paths");
  else if (allow.length > 0 && !isRootFile) report(1, "FORM-allow-field", "only the root has `allow`");
  const retired = strings(fields.retired);
  if (!retired) report(1, "FORM-retired-field", "`retired` is not a list of IDs");
  const version = fields["spec-spec"] === undefined ? null : String(fields["spec-spec"]);
  if (version !== null && typeof fields["spec-spec"] !== "string") report(1, "FORM-version-field", "`spec-spec` is not a quoted string");
  if (version !== null && !isRootFile) report(1, "FORM-version-field", "only the root has `spec-spec`");

  const module: Module = {
    key,
    file,
    dir: dirname(file),
    path: posix(relative(root, file)),
    isRoot: isRootFile,
    outside: !within(root, file),
    status,
    inForce: status === "active",
    version,
    references: references ?? [],
    allow: allow ?? [],
    retired: retired ?? [],
    title: "",
    description: "",
    sections: [],
    scope: null,
    listed: [],
    rows: [],
    howToRead: [],
    uses: [],
    definitions: new Map(),
    links: [],
    lines,
  };

  let section = "";
  let group: string | null = null;
  // The table being read: its headings, and what its rows are.
  let table: { headings: string[]; kind: Exclude<Kind, "scenario"> | "scope" | "modules" | "free" } | null = null;
  let rowsRead = 0;
  const inFence = fences();
  const declared = new Set<string>();
  const scope: Record<string, string> = {};
  const tablesIn: Record<string, number> = {};

  for (let index = front.end + 1; index < lines.length; index++) {
    const line = lines[index]!;
    const number = index + 1;
    if (inFence(line)) {
      table = null;
      continue;
    }
    const definition = DEFINITION.exec(line);
    if (definition) {
      const [, label, target] = definition as unknown as [string, string, string];
      if (!ID.test(label)) module.links.push({ target: target.split("#")[0]!, line: number });
      else if (module.definitions.has(label)) report(number, "FORM-link-definitions", `[${label}] has two link definitions`);
      else module.definitions.set(label, { target, line: number });
      continue;
    }
    for (const match of withoutCode(line).matchAll(INLINE_LINK)) module.links.push({ target: match[1]!.split("#")[0]!, line: number });

    let scanned = line;
    let declares = false;
    if (section === HOW_TO_READ && !/^##\s/.test(line)) module.howToRead.push(line);
    const heading = /^(#{1,6})\s+(.*?)\s*$/.exec(line);
    if (heading) {
      table = null;
      const [, marks, name] = heading as unknown as [string, string, string];
      if (marks.length === 1) {
        if (module.title || section) report(number, "FORM-title", "there is a second `#` heading");
        else module.title = name;
      } else if (marks.length === 2) {
        group = null;
        if (ROOT_ONLY.includes(name) && !isRootFile) {
          report(number, name === HOW_TO_READ ? "FORM-root-has-how-to-read" : "FORM-modules-table", `only the root has the section ${name}`);
        }
        if ([...ROOT_ONLY, "Scope"].includes(name) && module.sections.includes(name)) {
          report(number, name === "Scope" ? "FORM-scope-table" : name === "Modules" ? "FORM-modules-table" : "FORM-root-has-how-to-read", `the section ${name} appears twice`);
        }
        section = name;
        module.sections.push(name);
      } else group = name;
    } else if (line.trim().startsWith("|") && section !== HOW_TO_READ) {
      const cells = splitCells(line);
      if (!table) {
        const headings = cells.join("|");
        const kind = SHAPES[headings] ?? (section === "Scope" && headings === SCOPE_HEADINGS ? "scope" : section === "Modules" && headings === MODULES_HEADINGS ? "modules" : "free");
        table = { headings: cells, kind };
        rowsRead = 0;
        tablesIn[kind] = (tablesIn[kind] ?? 0) + 1;
        if (kind === "free" && cells.includes("ID")) {
          report(number, "FORM-id-tables", "a table with an ID column is headed `ID`, `When`, `Requirement`, `Example of`, or `Term`, `Meaning`, `ID`, or `ID`, `Question`, `Until decided`");
        }
      } else if (rowsRead++ === 0 && cells.every((cell) => /^:?-+:?$/.test(cell))) {
        // the line that separates the headings from the rows
      } else if (table.kind !== "free") {
        const headings = table.headings;
        const canBeEmpty = table.kind === "requirement" ? CAN_BE_EMPTY : [];
        if (cells.length !== headings.length) report(number, "FORM-cells-filled", "the row does not have as many cells as the table has headings");
        else if (cells.some((cell, at) => cell === "" && !canBeEmpty.includes(headings[at]!))) {
          report(number, "FORM-cells-filled", `the row has an empty cell${canBeEmpty.length ? `: only ${canBeEmpty.join(" and ")} can be empty` : ""}`);
        }
        const first = cells[0] ?? "";
        if (table.kind === "scope") {
          if (first !== "Covers" && first !== "Leaves") report(number, "FORM-scope-table", "a Scope row begins with Covers or Leaves");
          else scope[first] = cells[1] ?? "";
          if (Math.max(...cells.map((cell) => cell.length)) > CELL_LIMIT) report(number, "FORM-cell-length", `a cell has more than ${CELL_LIMIT} characters`);
        } else if (table.kind === "modules") {
          const listed = MODULE_LINK.exec(first);
          if (listed) module.listed.push({ target: listed[1]!.split("#")[0]!, line: number });
          else report(number, "FORM-modules-table", "the first cell of a Modules row is a link to a module, such as [Payments](payments.md)");
        } else {
          // A requirement with Example of filled in is a scenario.
          const kind: Kind = table.kind === "requirement" && cells[headings.indexOf("Example of")] ? "scenario" : table.kind;
          // The ID cell is the last in a table of terms, so that the term is read first, and the first elsewhere.
          const idAt = kind === "term" ? headings.length - 1 : 0;
          const idCell = cells[idAt] ?? "";
          const others = cells.filter((_, at) => at !== idAt);
          const longest = Math.max(0, ...others.map((cell) => cell.length));
          if (longest > CELL_LIMIT) report(number, "FORM-cell-length", `a cell has ${longest} characters, and the most is ${CELL_LIMIT}: split the row`);
          scanned = others.join(" | ");
          declares = true;
          const declaration = DECLARATION.exec(idCell);
          if (!declaration) report(number, "FORM-id-shape", `\`${idCell}\` is not an ID: write the module's key, a hyphen, and a name of one to five lower-case words joined by hyphens`);
          else {
            const id = declaration[2]!;
            if (declaration[1] !== id) report(number, "FORM-id-anchor", `${id} has no anchor: write <a id="${id}"></a>${id}, or run spec-spec format`);
            if (keyOf(id) !== key) report(number, "FORM-id-shape", `${id} does not begin with the module's key, ${key}`);
            if (declared.has(id)) report(number, "FORM-id-unique", `${id} is declared twice`);
            if (module.retired.includes(id)) report(number, "FORM-ids-never-change", `${id} is retired and cannot be used again`);
            declared.add(id);
            module.rows.push({ id, kind, section, group, line: number, columns: headings.filter((_, at) => at !== idAt), cells: others, references: referencesIn(scanned) });
            if (kind === "requirement") {
              const word = SOFT_WORDS.exec(withoutCode(scanned));
              if (word) report(number, "FORM-no-soft-words", `${id} uses \`${word[1]}\`: say what must be true, or leave it out`);
            }
          }
        }
      }
    } else {
      table = null;
      const words = line.trim();
      if (words && !section && module.title) module.description += (module.description ? " " : "") + words;
    }

    const code = withoutCode(scanned);
    if (!declares && ANCHOR.test(code)) report(number, "FORM-id-tables", "an ID is declared only in a table of requirements, terms or open questions");
    for (const match of code.matchAll(REFERENCE)) module.uses.push({ label: match[1]!, line: number });
    for (const match of code.replace(REFERENCE, " ").replace(/<a id="[^"]*"><\/a>\S+/g, " ").matchAll(BARE_ID)) {
      module.uses.push({ label: `bare:${match[0]}`, line: number });
    }
  }

  if (isRootFile && module.howToRead.join("\n").trim() !== howToRead(version ?? "")) {
    report(front.end + 1, "FORM-how-to-read-text", "How to read this spec is missing, or is not the text the standard gives: run spec-spec format");
  }
  if (!module.title) report(front.end + 1, "FORM-title", "the body has no `#` heading for its title");
  if (!module.description) report(front.end + 1, "FORM-description", "there is no description under the title");
  if (module.sections.includes("Scope")) {
    if (!("Covers" in scope && "Leaves" in scope)) report(1, "FORM-scope-table", "Scope needs a table headed `This spec`, `What`, with a Covers row and a Leaves row");
    else module.scope = { covers: scope.Covers ?? "", leaves: scope.Leaves ?? "" };
  }
  if (module.sections.includes("Modules") && !tablesIn.modules) report(1, "FORM-modules-table", "Modules needs a table headed `Module`, `About`");
  for (const id of module.retired) {
    if (!ID.test(id) || keyOf(id) !== key) report(1, "FORM-retired-field", `\`${id}\` in \`retired\` is not an ID of this module`);
  }
  return module;
}

/** The Markdown files under `dir` that begin with front matter, which are the modules of a spec. The root comes first. */
function moduleFiles(root: string): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.startsWith(".") && entry.name !== "node_modules") walk(path);
      } else if (entry.isFile() && entry.name.endsWith(".md") && readText(path).startsWith("---")) files.push(path);
    }
  };
  walk(root);
  const rootFile = join(root, "SPEC.md");
  return [rootFile, ...files.filter((file) => file !== rootFile)];
}

/** Whether a path leads to a file, and whether it is spelt as the file is on disk: a path that differs only in case works on some machines and not on others. */
function onDisk(file: string, below: string): "yes" | "no" | "case" {
  if (!existsSync(file)) return "no";
  for (let at = file; !within(at, below) && dirname(at) !== at; at = dirname(at)) {
    try {
      if (!readdirSync(dirname(at)).includes(basename(at))) return "case";
    } catch {
      break;
    }
  }
  return "yes";
}

/** The link target that `from` must give for a reference to the ID `label`, or null when no row has that ID. */
function targetOf(spec: Spec, from: Module, label: string): string | null {
  const owner = spec.modules.find((module) => module.key === keyOf(label));
  if (!owner || !owner.rows.some((row) => row.id === label)) return null;
  return `${owner === from ? "" : posix(relative(from.dir, owner.file))}#${label}`;
}

const referencesOf = (module: Module): { label: string; line: number }[] =>
  module.uses.filter((use) => !use.label.startsWith("bare:"));

/** The other modules whose rows a module's body references, in order of first use. */
function neededModules(spec: Spec, module: Module): Module[] {
  const needed: Module[] = [];
  for (const { label } of referencesOf(module)) {
    const owner = spec.modules.find((other) => other.key === keyOf(label));
    if (owner && owner !== module && !needed.includes(owner)) needed.push(owner);
  }
  return needed;
}

/** Reads the spec in the folder `root`, and checks it. */
export function loadSpec(root: string): Spec {
  root = resolve(root);
  const reports: Report[] = [];
  const rootFile = join(root, "SPEC.md");
  if (!existsSync(rootFile)) throw new SpecError(`${root} has no SPEC.md`);
  const version = frontMatter(readText(rootFile)).fields["spec-spec"];
  if (version === undefined) throw new SpecError(`${rootFile} is not a root: it has no \`spec-spec\` field`);
  if (!SUPPORTED_VERSIONS.includes(String(version))) {
    throw new SpecError(
      `${rootFile} follows Spec Spec ${String(version)}; this tool supports ${SUPPORTED_VERSIONS.join(", ")}`,
    );
  }
  const modules = moduleFiles(root).map((file) => parseModule(file, root, reports));
  const rootModule = modules[0]!;
  const allow = rootModule.allow.map((path) => resolve(root, path));
  const spec: Spec = { root, version: String(version), allow, modules, reports };
  /** A path the spec can use: inside the spec folder, or under a directory that `allow` lists. */
  const allowed = (file: string) => within(root, file) || allow.some((dir) => within(dir, file));

  // Read the modules outside the spec folder that `references` lists, where `allow` lets the spec use them.
  const byFile = new Map(modules.map((module) => [module.file, module]));
  for (const module of modules) {
    for (const path of module.references) {
      const file = resolve(module.dir, path);
      if (byFile.has(file) || within(root, file) || !allowed(file) || !existsSync(file) || !statSync(file).isFile()) continue;
      if (!readText(file).startsWith("---")) continue;
      const outside = parseModule(file, root, reports);
      byFile.set(file, outside);
      modules.push(outside); // read in turn, for what it references
    }
  }
  for (const module of modules) module.inForce = module.status === "active" && rootModule.status === "active";
  // Put the modules in the order in which the root's Modules table lists them, with any that it does not list last.
  const place = (module: Module) => {
    const at = rootModule.listed.findIndex((listed) => resolve(root, listed.target) === module.file);
    return module.isRoot ? -1 : at < 0 ? rootModule.listed.length : at;
  };
  modules.splice(0, modules.length, ...[...modules].sort((a, b) => place(a) - place(b)));

  const byKey = new Map<string, Module>();
  const kinds = new Map(modules.flatMap((module) => module.rows.map((row) => [row.id, row.kind] as const)));
  const name = (module: Module) => module.path;

  rootModule.allow.forEach((path, at) => {
    const problem = isAbsolute(path) || URL.test(path) ? "is not a relative path" : within(root, allow[at]!) ? "is inside the spec folder" : !existsSync(allow[at]!) ? "does not exist" : null;
    if (problem) reports.push({ file: rootFile, line: 1, rule: "FORM-allow-field", message: `\`allow\` lists ${path}, which ${problem}` });
  });

  for (const module of modules) {
    const report = (line: number, rule: string, message: string) => reports.push({ file: module.file, line, rule, message });
    if (byKey.has(module.key)) report(1, "FORM-key-field", `the key ${module.key} is also used by ${name(byKey.get(module.key)!)}`);
    else byKey.set(module.key, module);
    if (module.isRoot && !module.scope) report(1, "FORM-root-has-scope", "the root has no Scope section");
    if (!module.isRoot && !rootModule.listed.some((listed) => resolve(root, listed.target) === module.file)) {
      reports.push({ file: rootFile, line: 1, rule: "FORM-modules-lists-all", message: `the Modules section of the root does not list ${name(module)}` });
    }
  }
  for (const listed of rootModule.listed) {
    const target = byFile.get(resolve(root, listed.target));
    if (!target || target.isRoot) reports.push({ file: rootFile, line: listed.line, rule: "FORM-modules-table", message: `${listed.target} is not a module of this spec` });
  }

  for (const module of modules) {
    const report = (line: number, rule: string, message: string) => reports.push({ file: module.file, line, rule, message });

    // Every path leads to a file that exists, inside the spec folder or under a path that `allow` lists.
    const checkPath = (target: string, line: number, what: string): string | null => {
      if (!target || URL.test(target)) return null;
      let path = target;
      try {
        path = decodeURIComponent(target);
      } catch {
        // keep the path as written
      }
      const file = resolve(module.dir, path);
      const state = onDisk(file, root);
      const problem =
        isAbsolute(path) || path.startsWith("/") ? "is not a relative path"
        : !allowed(file) ? "leads outside the spec folder, and `allow` in the root does not list a directory that holds it"
        : state === "no" ? "leads to no file"
        : state === "case" ? "differs in upper and lower case from the name of the file"
        : null;
      if (problem) report(line, problem.startsWith("leads outside") ? "FORM-path-allowed" : "FORM-file-links", `${what} ${target} ${problem}`);
      return problem ? null : file;
    };
    for (const link of module.links) checkPath(link.target, link.line, "the link to");

    // `references` lists, by path, exactly the other modules whose rows the body references.
    const listed: Module[] = [];
    for (const path of module.references) {
      const file = checkPath(path, 1, "`references` lists");
      if (file === null) {
        if (URL.test(path)) report(1, "FORM-references-field", `\`references\` lists ${path}, which is not a path to a file`);
        continue;
      }
      const target = byFile.get(file);
      if (!target) report(1, "FORM-references-field", `\`references\` lists ${path}, which is not a module`);
      else if (target === module) report(1, "FORM-references-field", "`references` lists the file itself");
      else if (listed.includes(target)) report(1, "FORM-references-field", `\`references\` lists ${path} twice`);
      else listed.push(target);
    }
    const needed = neededModules(spec, module);
    const pathTo = (other: Module) => posix(relative(module.dir, other.file));
    for (const other of needed) {
      if (!listed.includes(other)) report(1, "FORM-references-field", `\`references\` does not list ${pathTo(other)}, whose rows the body references: add it, or run spec-spec format`);
    }
    for (const other of listed) {
      if (!needed.includes(other)) report(1, "FORM-references-field", `\`references\` lists ${pathTo(other)}, and the body references none of its rows`);
    }

    const used = new Set<string>();
    for (const { label, line } of module.uses) {
      if (label.startsWith("bare:")) {
        const id = label.slice(5);
        if (kinds.has(id) || byKey.get(keyOf(id))?.retired.includes(id)) report(line, "FORM-no-bare-ids", `${id} is written outside square brackets: write [${id}]`);
        continue;
      }
      const owner = byKey.get(keyOf(label));
      const target = targetOf(spec, module, label);
      if (target === null) {
        const why = !owner ? "no module has that key" : owner.retired.includes(label) ? "that ID is retired" : `${owner.key} declares no such ID`;
        if (!used.has(label)) report(line, "FORM-reference-exists", `[${label}] leads nowhere: ${why}`);
        used.add(label);
        continue;
      }
      if (module.inForce && !owner!.inForce) report(line, "FORM-no-reference-to-draft", `[${label}] is in a module that is not in force`);
      if (used.has(label)) continue;
      used.add(label);
      const definition = module.definitions.get(label);
      const rule = owner === module ? "FORM-local-link-definition" : "FORM-link-definitions";
      if (!definition) report(line, rule, `[${label}] has no link definition: add \`[${label}]: ${target}\`, or run spec-spec format`);
      else if (definition.target !== target) report(definition.line, rule, `the link definition for [${label}] is ${definition.target}, not ${target}`);
    }
    for (const [label, definition] of module.definitions) {
      if (!used.has(label)) report(definition.line, "FORM-no-unused-definitions", `the link definition for [${label}] is not used`);
    }
    for (const row of module.rows) {
      if (row.kind !== "scenario") continue;
      const tested = referencesIn(row.cells[row.cells.length - 1] ?? "");
      if (!tested.some((label) => kinds.get(label) === "requirement")) {
        report(row.line, "FORM-example-of-cell", `the Example of cell of ${row.id} references no requirement`);
      }
    }
  }
  reports.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return spec;
}

// -- formatting -----------------------------------------------------------------------

/**
 * Rewrites what can be derived from the rest of the spec: the anchors of ID rows, the link definitions, `references`, and How to read this spec. Returns the files it changed.
 */
export function formatSpec(root: string): string[] {
  const changed: string[] = [];
  // First write How to read this spec, then read the spec again.
  for (const module of loadSpec(root).modules) {
    const lines = [...module.lines];
    if (module.isRoot && module.version !== null) {
      const text = ["", ...howToRead(module.version).split("\n"), ""];
      const isSection = (line: string) => /^##\s/.test(line);
      const at = lines.findIndex((line) => /^##\s+How to read this spec\s*$/.test(line));
      if (at >= 0) {
        const next = lines.findIndex((line, index) => index > at && isSection(line));
        lines.splice(at + 1, (next < 0 ? lines.length : next) - at - 1, ...text);
      } else {
        const first = lines.findIndex(isSection);
        lines.splice(first < 0 ? lines.length : first, 0, "## How to read this spec", ...text);
      }
    }
    if (lines.join("\n") !== module.lines.join("\n")) {
      writeFileSync(module.file, lines.join("\n"));
      changed.push(module.file);
    }
  }
  const spec = loadSpec(root);
  for (const module of spec.modules) {
    if (module.outside) continue; // a module outside the spec folder belongs to another spec
    const lines = [...module.lines];
    for (const row of module.rows) {
      lines[row.line - 1] = lines[row.line - 1]!.replace(row.kind === "term" ? DECLARATION_AT_END : DECLARATION_IN_LINE, '$1<a id="$2"></a>$2$3');
    }
    const drop = new Set<number>();
    for (const definition of module.definitions.values()) drop.add(definition.line - 1);

    // The front matter: put `references` where it was, or after `key`. Keep the paths that are already right, in their order.
    const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
    const needed = neededModules(spec, module);
    const pathTo = (other: Module) => posix(relative(module.dir, other.file));
    const kept = module.references.filter((path, at) => {
      const target = needed.find((other) => other.file === resolve(module.dir, path));
      return target !== undefined && module.references.findIndex((earlier) => resolve(module.dir, earlier) === target.file) === at;
    });
    const ordered = [...kept, ...needed.filter((other) => !kept.some((path) => resolve(module.dir, path) === other.file)).map(pathTo)];
    let at = lines.findIndex((line, index) => index < end && /^references\s*:/.test(line));
    if (at >= 0) {
      let after = at + 1;
      while (after < end && /^\s+\S|^-\s/.test(lines[after]!)) after++;
      for (let index = at; index < after; index++) drop.add(index);
    } else at = lines.findIndex((line, index) => index < end && /^key\s*:/.test(line)) + 1;
    const output: string[] = [];
    lines.forEach((line, index) => {
      if (index === at && ordered.length > 0 && end > 0) output.push("references:", ...ordered.map((path) => `  - ${path}`));
      if (!drop.has(index)) output.push(line);
    });
    while (output.length > 0 && output[output.length - 1]!.trim() === "") output.pop();

    const labels = [...new Set(referencesOf(module).map((use) => use.label))].sort((a, b) => a.localeCompare(b));
    const definitions = labels.flatMap((label) => {
      const target = targetOf(spec, module, label);
      return target === null ? [] : [`[${label}]: ${target}`];
    });
    const text = [...output, ...(definitions.length > 0 ? ["", ...definitions] : []), ""].join("\n");
    if (text !== module.lines.join("\n")) {
      writeFileSync(module.file, text);
      if (!changed.includes(module.file)) changed.push(module.file);
    }
  }
  return changed;
}

// -- showing ------------------------------------------------------------------------

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** A row as one line of text. */
export function statement(row: Row): string {
  const cell = (name: string) => row.cells[row.columns.indexOf(name)] ?? "";
  if (row.kind === "term") return `${cell("Term")}: ${cell("Meaning")}`;
  if (row.kind === "question") return `${cell("Question")} Until decided: ${cell("Until decided")}`;
  return cell("When") ? `When ${cell("When")}: ${cell("Requirement")}` : cell("Requirement");
}

/** Everything that applies to one module: its own rows, its Scope, the root's rows, and the rows it references. */
export function show(spec: Spec, key: string): string {
  const start = spec.modules.find((module) => module.key === key);
  if (!start) throw new SpecError(`the spec has no module with the key ${key}`);
  const root = spec.modules[0]!;
  const out: string[] = [`${start.key}  ${start.title}  (${start.path})${start.inForce ? "" : "  [not in force]"}`, "", start.description];
  const list = (title: string, rows: Row[]) => {
    if (rows.length === 0) return;
    out.push("", title);
    for (const row of rows) out.push(`  ${row.id}  ${statement(row)}`);
  };
  const of = (module: Module, ...kinds: Kind[]) => module.rows.filter((row) => kinds.includes(row.kind));
  const scoped = start.scope ? start : root;
  if (scoped.scope) {
    out.push("", `Scope${scoped === start ? "" : ` (from the root, ${scoped.key})`}`, `  Covers: ${scoped.scope.covers}`, `  Leaves: ${scoped.scope.leaves}`);
  }
  list("Terms", of(start, "term"));
  list("Requirements", of(start, "requirement"));
  list("Scenarios", of(start, "scenario"));
  list("Open questions", of(start, "question"));
  if (start !== root) list(`From the root, ${root.key}`, of(root, "term", "requirement", "scenario"));
  const labels = [...new Set(start.uses.map((use) => use.label))];
  const others = spec.modules.filter((module) => module !== start && module !== root).flatMap((module) => module.rows.filter((row) => labels.includes(row.id)));
  list("Referenced rows", others);
  return out.join("\n");
}

export interface Citation {
  id: string;
  file: string;
  line: number;
  /** Why the citation is wrong, or null when it names a row in force. */
  problem: string | null;
}

/** Where the files under `paths` cite the IDs of the spec, and which rows in force nothing cites. */
export function coverage(spec: Spec, paths: string[]): { citations: Citation[]; uncited: Row[]; rows: number } {
  const cited = new RegExp(`(?<![\\w-])${ID_SOURCE}(?![\\w-])`, "g");
  const citations: Citation[] = [];
  const visit = (path: string) => {
    const name = path.split(sep).pop() ?? "";
    if (name.startsWith(".") || name === "node_modules" || name === "dist" || resolve(path) === resolve(spec.root)) return;
    const stats = statSync(path);
    if (stats.isDirectory()) {
      for (const entry of readdirSync(path).sort()) visit(join(path, entry));
    } else if (stats.isFile() && stats.size < 1_000_000) {
      readText(path).split("\n").forEach((text, index) => {
        for (const [id] of text.matchAll(cited)) {
          const owner = spec.modules.find((module) => module.key === keyOf(id));
          if (!owner) continue;
          const exists = owner.rows.some((row) => row.id === id);
          // A single word after a key, such as API-key, is ordinary prose unless a row has that ID.
          if (!exists && !owner.retired.includes(id) && !id.slice(id.indexOf("-") + 1).includes("-")) continue;
          const problem = !exists ? (owner.retired.includes(id) ? "is retired" : "is not in the spec") : owner.inForce ? null : "is in a module that is not in force";
          citations.push({ id, file: path, line: index + 1, problem });
        }
      });
    }
  };
  for (const path of paths) {
    if (!existsSync(path)) throw new SpecError(`${path} does not exist`);
    visit(resolve(path));
  }
  const binding = spec.modules.filter((module) => module.inForce).flatMap((module) => module.rows.filter((row) => ["requirement", "scenario"].includes(row.kind)));
  return { citations, uncited: binding.filter((row) => !citations.some((citation) => citation.id === row.id)), rows: binding.length };
}

export interface Change {
  what: "added" | "removed" | "reworded" | "module";
  id: string;
  before: string | null;
  after: string | null;
  /** Set when the change breaks the standard. */
  failure: string | null;
}

/** What changed between two readings of a spec, row by row. */
export function diffSpecs(before: Spec, after: Spec): Change[] {
  const changes: Change[] = [];
  const describe = (module: Module) => `${module.status}; ${module.description}; covers ${module.scope?.covers ?? "-"}; leaves ${module.scope?.leaves ?? "-"}`;
  for (const key of new Set([...before.modules, ...after.modules].map((module) => module.key))) {
    const was = before.modules.find((module) => module.key === key);
    const is = after.modules.find((module) => module.key === key);
    const [old, now] = [was ? describe(was) : null, is ? describe(is) : null];
    if (old !== now) changes.push({ what: "module", id: key, before: old, after: now, failure: null });
    for (const id of new Set([...(was?.rows ?? []), ...(is?.rows ?? [])].map((row) => row.id))) {
      const a = was?.rows.find((row) => row.id === id);
      const b = is?.rows.find((row) => row.id === id);
      const [textA, textB] = [a ? statement(a) : null, b ? statement(b) : null];
      if (textA === textB) continue;
      const failure = a && !b && is && !is.retired.includes(id) ? `${id} was removed and is not in \`retired\`` : null;
      changes.push({ what: !a ? "added" : !b ? "removed" : "reworded", id, before: textA, after: textB, failure });
    }
  }
  return changes;
}

/**
 * Writes the whole spec into the directory `out` as one Markdown file, `SPEC.md`, with the
 * files it links to beside it. A file inside the spec folder keeps its path, and a file outside it goes
 * under `outside/`. Each module keeps its text; its title gains an anchor named by its key, a
 * reference becomes a link within the file, and a link to a module becomes a link to its title.
 * Returns the files written, the Markdown file first.
 */
export function buildSpec(spec: Spec, out: string): string[] {
  if (spec.reports.length > 0) throw new SpecError("the spec breaks the standard, so it is not built: run spec-spec check");
  const root = resolve(spec.root);
  const target = resolve(out);
  if (target === root || target.startsWith(root + sep)) throw new SpecError("the built spec cannot be written inside the spec");
  const file = join(target, "SPEC.md");
  if (existsSync(file) && readText(file).startsWith("---")) throw new SpecError(`${file} is a module of a spec, and is not overwritten`);

  /** The place in `out` of a file that the spec links to. */
  const place = (from: string) => {
    const path = posix(relative(root, from));
    return path.startsWith("..") ? `outside/${path.replace(/^(\.\.\/)+/, "")}` : path;
  };
  const copies = new Map<string, string>(); // from a file or directory, to its place in `out`
  const labels = new Map<string, string>();
  const body: string[] = [`<!-- Built by spec-spec from ${count(spec.modules.length, "module")}. Change the modules, not this file. -->`];

  for (const module of spec.modules) {
    const link = (to: string) => {
      const [name, fragment] = to.split("#");
      if (!name || URL.test(name)) return to;
      const from = resolve(module.dir, decodeURIComponent(name));
      const linked = spec.modules.find((other) => other.file === from);
      if (linked) return `#${fragment ?? linked.key}`;
      copies.set(from, join(target, place(from)));
      return place(from) + (fragment === undefined ? "" : `#${fragment}`);
    };
    for (const label of module.definitions.keys()) labels.set(label, `#${label}`);

    const lines = module.lines.slice(frontMatter(module.lines.join("\n")).end + 1);
    const text: string[] = [];
    const inFence = fences();
    let titled = false;
    for (const line of lines) {
      const definition = DEFINITION.exec(line);
      if (inFence(line)) {
        text.push(line);
      } else if (definition) {
        if (!ID.test(definition[1]!)) text.push(`[${definition[1]}]: ${link(definition[2]!)}`);
      } else if (!titled && line.startsWith("# ")) {
        titled = true;
        const notes = [`Module \`${module.key}\``, `\`${module.path}\``];
        if (module.status !== "active") notes.push(`status: ${module.status}`);
        else if (!module.inForce) notes.push("not in force");
        text.push(`# <a id="${module.key}"></a>${line.slice(2)}`, "", notes.join(" · "));
      } else {
        // Rewrite the links, and leave code as it is.
        const parts = line.split(/(`[^`]*`)/);
        text.push(parts.map((part) => (part.startsWith("`") ? part : part.replace(/\]\(([^)\s]+)\)/g, (_, to: string) => `](${link(to)})`))).join(""));
      }
    }
    while (text.length > 0 && text[text.length - 1]!.trim() === "") text.pop();
    while (text.length > 0 && text[0]!.trim() === "") text.shift();
    body.push("", ...(module === spec.modules[0] ? [] : ["---", ""]), ...text);
  }

  const definitions = [...labels].sort(([a], [b]) => (a < b ? -1 : 1)).map(([label, to]) => `[${label}]: ${to}`);
  mkdirSync(target, { recursive: true });
  writeFileSync(file, [...body, "", ...definitions, ""].join("\n"));
  const written = [file];
  for (const [from, to] of [...copies].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if ([...copies.keys()].some((other) => from.startsWith(other + sep))) continue; // copied with its directory
    mkdirSync(dirname(to), { recursive: true });
    cpSync(from, to, { recursive: true });
    written.push(to);
  }
  return written;
}

/** The whole spec as plain data. */
export function exportSpec(spec: Spec): unknown {
  return {
    "spec-spec": spec.version,
    modules: spec.modules.map((module) => ({
      key: module.key,
      path: module.path,
      status: module.status,
      inForce: module.inForce,
      title: module.title,
      description: module.description,
      references: module.references,
      retired: module.retired,
      scope: module.scope,
      rows: module.rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        section: row.section,
        group: row.group,
        line: row.line,
        cells: Object.fromEntries(row.columns.map((column, index) => [column, row.cells[index] ?? ""])),
        references: row.references,
      })),
    })),
  };
}
