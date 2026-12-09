/**
 * Reads a spec written to the Spec Spec, reports where it breaks the Format
 * module of the standard, and writes what can be derived mechanically.
 * Every report names the row of the standard that was broken.
 */

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

/** The text of a file, with Windows line endings read as plain ones. */
const readText = (file: string): string => readFileSync(file, "utf8").replace(/\r\n/g, "\n");

export const SUPPORTED_VERSIONS = ["0.2", "0.3"];

export type Kind = "term" | "requirement" | "question";

/** The tables that declare IDs, by their headings. */
const SHAPES: Record<string, Kind | undefined> = {
  "ID|Requirement": "requirement",
  "Term|Meaning|ID": "term",
  "ID|Question|Until decided": "question",
};
/** The headings that a tool recognises wherever they are. Every other heading is the authors' choice. */
const SCOPE = "Scope";
/** The two sections one level below a Scope heading: what the spec covers, and what it leaves to the builder. */
const SCOPE_PARTS = ["Covers", "Leaves"];
/** The section of the index that lists the modules. */
const CONTENTS = "Contents";
/** The section of the index that holds the settings of the spec, each an item of a list: a name, a colon and a value. */
const INFO = "Specification info";
/** The section of a file that lists, as links a reader can see, the rows of other modules that the file references. */
const REFERENCES = "References";
const INFO_ITEM = /^\s*[-*+]\s+(.*)$/;
const SETTING = /^`?([A-Za-z][\w-]*)`?\s*:\s*`?(.+?)`?$/;
const SETTINGS = ["spec-spec", "allow", "max-cell-length", "tests"];
/** The settings that can have several items. */
const LISTS = ["allow", "tests"];
/** The patterns for the files that hold tests, in a spec that sets none. */
export const DEFAULT_TESTS = ["*.test.*", "*.spec.*", "*_test.*", "*_spec.*", "test_*", "*Test.*", "*Tests.*", "test/**", "tests/**", "__tests__/**"];

/** The most characters in a cell of a table with IDs, unless the `max-cell-length` setting gives another number. */
const CELL_LIMIT = 300;
/** The shape of an ID, as the source of a regular expression. */
export const ID_SOURCE = "[A-Z][A-Z0-9]{1,11}-[a-z][a-z0-9]*(?:-[a-z0-9]+){0,4}";
const ID = new RegExp(`^${ID_SOURCE}$`);
const DECLARATION = new RegExp(`^(?:<a id="([^"]*)"></a>)?(${ID_SOURCE})$`);
const DECLARATION_IN_LINE = new RegExp(`^(\\s*\\|\\s*)(?:<a id="[^"]*"></a>)?(${ID_SOURCE})(\\s*\\|)`);
const DECLARATION_AT_END = new RegExp(`(\\|\\s*)(?:<a id="[^"]*"></a>)?(${ID_SOURCE})(\\s*\\|\\s*)$`);
const ANCHOR = new RegExp(`<a id="(${ID_SOURCE})">`);
const REFERENCE = new RegExp(`\\[(${ID_SOURCE})\\](?![(\\[])`, "g");
const BARE_ID = new RegExp(`(?<![\\w#-])${ID_SOURCE}(?![\\w-])`, "g");
const DEFINITION = /^\[([^\]]+)\]:\s*(\S+)\s*$/;
const INLINE_LINK = /\]\(([^)\s]+)\)/g;
/** An item of the contents list that begins with a link: the link leads to the file of a module. */
const CONTENTS_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+\[[^\]]+\]\(([^)\s]+)\)/;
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
  /** The headings that the row is under, outermost first. */
  headings: string[];
  line: number;
  /** The table's headings and this row's cells, without the ID column. */
  columns: string[];
  cells: string[];
  references: string[];
}

export interface Scope {
  /** The heading of the section that the Scope applies to, or null when it applies to the whole module. */
  of: string | null;
  line: number;
  covers: string;
  leaves: string;
}

export interface Module {
  key: string;
  file: string;
  dir: string;
  /** The file's path from the spec folder, with forward slashes. */
  path: string;
  /** True for the index, SPEC.md, which lists the modules and is not one of them. */
  isIndex: boolean;
  /** True for a module outside the spec folder, read because the index lists it. */
  outside: boolean;
  /** The line of `file` that the module starts at, counted from 1. It is 1, except in a spec that was read from a built file, where it is the line of the anchor of the module. */
  line: number;
  /** The first `#` heading of the file, or an empty string when it has none. */
  title: string;
  /** The text between the title and the next heading. */
  description: string;
  scopes: Scope[];
  /** The settings under Specification info, which only the index has. */
  settings: { name: string; value: string; line: number }[];
  /** The files that the contents list of the index links to, in order. */
  listed: { target: string; line: number }[];
  rows: Row[];
  /** Every reference to an ID in the body, in order, apart from those in the References section. */
  uses: { label: string; line: number }[];
  /** The References section, if the file has one: the lines it runs from and to, counted from 0, and the IDs it references. */
  references: { start: number; end: number; labels: string[] } | null;
  /** The link definitions for IDs. */
  definitions: Map<string, { target: string; line: number }>;
  /** Every other link to a file: the path as written, without any fragment. */
  links: { target: string; line: number }[];
  lines: string[];
}

export interface Spec {
  root: string;
  version: string;
  /** The directories outside the spec folder that the spec can link to, from the `allow` settings. */
  allow: string[];
  /** The most characters in a cell of a table with IDs. */
  maxCellLength: number;
  /** The patterns for the files that hold tests: the `tests` settings, or the standard's own patterns when the spec sets none. */
  tests: string[];
  /** The file SPEC.md: the title and description of the spec, and the list of its modules. */
  index: Module;
  /** The modules, in the order in which the index lists them. */
  modules: Module[];
  reports: Report[];
  /**
   * True when the spec was read from the one file that `build` wrote. Every module then has that file as its `file` and all of its lines as its `lines`,
   * so that a row is found at its line of the file. Such a spec is read and never written, and is not checked: only a spec without failures is built.
   */
  built: boolean;
}

// -- finding and loading --------------------------------------------------------

/** The first line of a file that `build` wrote. Such a file is named SPEC.md, and holds the index and every module of a spec. */
const BUILT = "<!-- Built by spec-spec";
/** The anchor that `build` writes at the start of the index and of each module, after the marks of a heading if the file has one. */
const BUILT_ANCHOR = /^((?:#{1,6}\s+)?)<a id="[^"]*"><\/a>/;
/** The line that `build` writes under the anchor of a module, with the path that the module had. */
const BUILT_MODULE = /^Module `(.+)`$/;

/** Whether a directory holds a spec: its modules when `built` is false, and the one file that `build` wrote when it is true. */
function isRoot(dir: string, built: boolean): boolean {
  const file = join(dir, "SPEC.md");
  return existsSync(file) && readText(file).startsWith(BUILT) === built;
}

/**
 * Finds the spec folder: `start`, `start/spec`, then the same in each directory above. A directory that holds a built spec is found too,
 * after the two that could hold the modules.
 */
export function findRoot(start: string): string {
  let dir = resolve(start);
  for (;;) {
    for (const built of [false, true]) for (const candidate of [dir, join(dir, "spec")]) if (isRoot(candidate, built)) return candidate;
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
/** The path of a file from a directory, with forward slashes. */
export const pathFrom = (from: string, file: string): string => posix(relative(from, file)) || ".";
const within = (dir: string, file: string): boolean => file === dir || file.startsWith(dir + sep);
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

/** Reads one file of a spec. `built` is given for a part of a built file: the path that the module had, and whether the part is the index. */
function parseModule(file: string, root: string, limit: number, reports: Report[], text = readText(file), built?: { path: string; isIndex: boolean }): Module {
  const lines = text.split("\n");
  const report = (line: number, rule: string, message: string) => reports.push({ file, line, rule, message });
  const isIndex = built ? built.isIndex : file === join(root, "SPEC.md");
  if (lines[0]?.trim() === "---") report(1, "FORM-no-front-matter", "the file begins with front matter: a module has none");

  const module: Module = {
    // The key is read from the first ID that the module declares.
    key: "",
    file,
    dir: dirname(file),
    path: built ? built.path : posix(relative(root, file)),
    isIndex,
    outside: !within(root, file),
    line: 1,
    title: "",
    description: "",
    scopes: [],
    settings: [],
    listed: [],
    rows: [],
    uses: [],
    references: null,
    definitions: new Map(),
    links: [],
    lines,
  };

  // The headings that the line being read is under, outermost first.
  const stack: { level: number; name: string; line: number }[] = [];
  let first: { level: number; line: number } | null = null;
  // True when a later heading is at the level of the first one or above it, so the first does not hold the whole file.
  let firstEnds = false;
  // True between the first heading and the next: the text there is the description.
  let describing = false;
  let titled = false;
  let hasContents = false;
  // The table being read: its headings, and what its rows are.
  let table: { headings: string[]; kind: Kind | "free" } | null = null;
  let rowsRead = 0;
  let infoSections = 0;
  const inFence = fences();
  const declared = new Set<string>();
  // The Scope being read, the line of the heading it is under, and its part being read, Covers or Leaves.
  let scope: { level: number; line: number; parent: { name: string; line: number } | null; parts: Record<string, string[]> } | null = null;
  let part: string | null = null;
  const scopes: { parent: { name: string; line: number } | null; line: number; covers: string; leaves: string }[] = [];
  // The References section being read, if any.
  let listing: { level: number; start: number; labels: string[] } | null = null;
  const closeScope = () => {
    if (!scope) return;
    if (!scope.parts.Covers?.length || !scope.parts.Leaves?.length) {
      report(scope.line, "FORM-scope-sections", "a Scope needs a section named `Covers` and a section named `Leaves`, one level below its heading, each with text");
    } else scopes.push({ parent: scope.parent, line: scope.line, covers: scope.parts.Covers.join("\n"), leaves: scope.parts.Leaves.join("\n") });
    scope = null;
    part = null;
  };

  for (let index = 0; index < lines.length; index++) {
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
    const heading = /^(#{1,6})\s+(.*?)\s*$/.exec(line);
    if (heading) {
      table = null;
      const [, marks, name] = heading as unknown as [string, string, string];
      const level = marks.length;
      while (stack.length > 0 && stack[stack.length - 1]!.level >= level) stack.pop();
      // The title is the first `#` heading, and the text between it and the next heading is the description.
      describing = level === 1 && !titled;
      if (describing) {
        titled = true;
        module.title = name;
      }
      if (first === null) first = { level, line: number };
      else if (level <= first.level) firstEnds = true;
      if (scope && level <= scope.level) closeScope();
      if (listing && level <= listing.level) {
        module.references = { start: listing.start, end: index, labels: listing.labels };
        listing = null;
      }
      if (name === REFERENCES) {
        if (module.references || listing) report(number, "FORM-references-list", "the file has two sections named References");
        else listing = { level, start: index, labels: [] };
      }
      if (name === SCOPE) {
        // A Scope applies to the section that holds it: the nearest heading above it of a higher level.
        const parent = stack[stack.length - 1] ?? null;
        if (scopes.some((other) => other.parent?.line === parent?.line)) {
          report(number, "FORM-scope-per-section", parent ? `the section ${parent.name} has two Scopes` : "the module has two Scopes that are under no heading");
        }
        scope = { level, line: number, parent, parts: {} };
      } else if (scope && level === scope.level + 1) {
        part = SCOPE_PARTS.includes(name) ? name : null;
        if (part && part in scope.parts) report(number, "FORM-scope-sections", `a Scope has two sections named ${part}`);
        else if (part) scope.parts[part] = [];
      }
      if (name === CONTENTS) hasContents = true;
      if (isIndex && name === INFO && ++infoSections === 2) report(number, "FORM-specification-info", `the index has two sections named ${INFO}`);
      stack.push({ level, name, line: number });
    } else if (line.trim().startsWith("|")) {
      const cells = splitCells(line);
      if (!table) {
        const headings = cells.join("|");
        const kind = SHAPES[headings] ?? "free";
        table = { headings: cells, kind };
        rowsRead = 0;
        if (kind === "free" && cells.includes("ID")) {
          report(number, "FORM-id-tables", "a table with an ID column is headed `ID`, `Requirement`, or `Term`, `Meaning`, `ID`, or `ID`, `Question`, `Until decided`");
        }
      } else if (rowsRead++ === 0 && cells.every((cell) => /^:?-+:?$/.test(cell))) {
        // the line that separates the headings from the rows
      } else if (table.kind !== "free") {
        const headings = table.headings;
        if (cells.length !== headings.length) report(number, "FORM-cells-filled", "the row does not have as many cells as the table has headings");
        else if (cells.includes("")) report(number, "FORM-cells-filled", "the row has an empty cell");
        {
          const kind = table.kind;
          // The ID cell is the last in a table of terms, so that the term is read first, and the first elsewhere.
          const idAt = kind === "term" ? headings.length - 1 : 0;
          const idCell = cells[idAt] ?? "";
          const others = cells.filter((_, at) => at !== idAt);
          const longest = Math.max(0, ...others.map((cell) => cell.length));
          if (longest > limit) report(number, "FORM-cell-length", `a cell has ${longest} characters, and the most is ${limit}: split the row`);
          scanned = others.join(" | ");
          declares = true;
          const declaration = DECLARATION.exec(idCell);
          if (!declaration) report(number, "FORM-id-shape", `\`${idCell}\` is not an ID: write a key of capital letters, a hyphen, and a name of one to five lower-case words joined by hyphens`);
          else {
            const id = declaration[2]!;
            if (declaration[1] !== id) report(number, "FORM-id-anchor", `${id} has no anchor: write <a id="${id}"></a>${id}, or run spec-spec format`);
            if (!module.key) module.key = keyOf(id);
            else if (keyOf(id) !== module.key) report(number, "FORM-module-key", `${id} does not begin with ${module.key}, the key of the other IDs in this file`);
            if (declared.has(id)) report(number, "FORM-id-unique", `${id} is declared twice`);
            // A Scope runs to the next heading at its level or above, so a table straight after it would be read as part of it.
            if (scope) report(number, "FORM-scope-no-rows", `${id} is declared inside a Scope: put a heading before the table, or put the Scope at the end of its section`);
            declared.add(id);
            module.rows.push({ id, kind, headings: stack.map((entry) => entry.name), line: number, columns: headings.filter((_, at) => at !== idAt), cells: others, references: referencesIn(scanned) });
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
      const item = isIndex && stack.some((entry) => entry.name === CONTENTS) ? CONTENTS_ITEM.exec(line) : null;
      if (item && !URL.test(item[1]!)) module.listed.push({ target: item[1]!.split("#")[0]!, line: number });
      const info = isIndex && stack.some((entry) => entry.name === INFO) ? INFO_ITEM.exec(line) : null;
      if (info) {
        const setting = SETTING.exec(info[1]!.trim());
        if (setting) module.settings.push({ name: setting[1]!, value: setting[2]!.trim(), line: number });
        else report(number, "FORM-specification-info", `an item under ${INFO} gives the name of a setting, a colon and its value, such as \`spec-spec: 0.3\``);
      }
      if (words && describing) module.description += (module.description ? " " : "") + words;
    }

    if (!heading && scope && part && line.trim()) scope.parts[part]!.push(line.trimEnd());

    const code = withoutCode(scanned);
    if (!declares && ANCHOR.test(code)) report(number, "FORM-id-tables", "an ID is declared only in a table of requirements, terms or open questions");
    // The References section repeats the references of the rest of the file, so it is not counted among them.
    for (const match of code.matchAll(REFERENCE)) {
      if (listing && !heading) listing.labels.push(match[1]!);
      else module.uses.push({ label: match[1]!, line: number });
    }
    for (const match of code.replace(REFERENCE, " ").replace(/<a id="[^"]*"><\/a>\S+/g, " ").matchAll(BARE_ID)) {
      module.uses.push({ label: `bare:${match[0]}`, line: number });
    }
  }

  closeScope();
  if (listing) module.references = { start: listing.start, end: lines.length, labels: listing.labels };
  // A Scope under the first heading applies to the whole module when that heading holds the whole file.
  const whole = (parent: { line: number } | null) => parent === null || (parent.line === first?.line && !firstEnds);
  module.scopes = scopes.map(({ parent, line, covers, leaves }) => ({ of: whole(parent) ? null : parent!.name, line, covers, leaves }));
  if (isIndex && !hasContents) report(1, "FORM-contents-list", "the index needs a section named `Contents`, with a list of links to the modules");
  return module;
}

/** The Markdown files in the spec folder. */
function markdownFiles(root: string): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.startsWith(".") && entry.name !== "node_modules") walk(path);
      } else if (entry.isFile() && entry.name.endsWith(".md")) files.push(path);
    }
  };
  walk(root);
  return files;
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
export function neededModules(spec: Spec, module: Module): Module[] {
  const needed: Module[] = [];
  for (const { label } of referencesOf(module)) {
    const owner = spec.modules.find((other) => other.key === keyOf(label));
    if (owner && owner !== module && !needed.includes(owner)) needed.push(owner);
  }
  return needed;
}

/** The IDs of rows of other modules that a module's body references, in alphabetical order. */
function importsOf(spec: Spec, module: Module): string[] {
  const labels = new Set(referencesOf(module).map((use) => use.label));
  return [...labels].filter((label) => spec.modules.some((owner) => owner !== module && owner.rows.some((row) => row.id === label))).sort((a, b) => a.localeCompare(b));
}

/** The list that a References section holds: for each other module whose rows the file references, a link to it, then those references. */
function referenceList(spec: Spec, module: Module): string[] {
  const labels = importsOf(spec, module);
  return spec.modules.flatMap((owner) => {
    const rows = labels.filter((label) => owner.rows.some((row) => row.id === label));
    if (owner === module || rows.length === 0) return [];
    return [`- [${owner.title || owner.path}](${posix(relative(module.dir, owner.file))}): ${rows.map((label) => `[${label}]`).join(", ")}`];
  });
}

/** Reads the settings of the index, if it has any. Without a setting, the standard's own value applies. */
function readSettings(index: Module, reports: Report[]): { version: string | null; allow: { path: string; line: number }[]; maxCellLength: number; tests: string[] } {
  const settings = { version: null as string | null, allow: [] as { path: string; line: number }[], maxCellLength: CELL_LIMIT, tests: [] as string[] };
  const seen = new Set<string>();
  for (const { name, value, line } of index.settings) {
    const report = (rule: string, message: string) => reports.push({ file: index.file, line, rule, message });
    if (!SETTINGS.includes(name)) report("FORM-specification-info", `\`${name}\` is not a setting that the standard has`);
    else if (!LISTS.includes(name) && seen.has(name)) report("FORM-specification-info", `\`${name}\` is set twice`);
    else if (name === "allow") settings.allow.push({ path: value, line });
    else if (name === "tests") settings.tests.push(value);
    else if (name === "spec-spec") {
      if (/^\d+\.\d+$/.test(value)) settings.version = value;
      else report("FORM-setting-version", "`spec-spec` is not a version such as 0.3");
    } else if (/^[1-9]\d*$/.test(value)) settings.maxCellLength = Number(value);
    else report("FORM-setting-cell-length", "`max-cell-length` is not a whole number of at least 1");
    seen.add(name);
  }
  return settings;
}

/** The version that a spec follows: the one its index names, or the newest that this tool supports. */
function versionOf(named: string | null, rootFile: string): string {
  const version = named ?? SUPPORTED_VERSIONS[SUPPORTED_VERSIONS.length - 1]!;
  if (!SUPPORTED_VERSIONS.includes(version)) {
    throw new SpecError(`${rootFile} names Spec Spec ${version}; this tool supports ${SUPPORTED_VERSIONS.join(", ")}`);
  }
  return version;
}

/**
 * Reads a spec from the one file that `build` wrote. The file holds the index, then each module after a line of `---`, with an anchor and the line
 * `Module` and its path at its first heading. Each part is read as the file it was, at the lines that it has in the built file.
 */
function loadBuilt(root: string, rootFile: string, text: string): Spec {
  const lines = text.split("\n");
  const inFence = fences();
  const fenced = lines.map((line) => inFence(line));
  // A module starts at the last line of `---` above the line that names it.
  const parts: { from: number; anchor: number; named: number; path: string }[] = [];
  let rule = -1;
  lines.forEach((line, at) => {
    if (fenced[at]) return;
    if (line === "---" && lines[at - 1] === "" && lines[at + 1] === "") rule = at;
    const named = BUILT_MODULE.exec(line);
    if (named && rule >= 0 && lines[at - 1] === "" && BUILT_ANCHOR.test(lines[at - 2] ?? "") && parts[parts.length - 1]?.from !== rule + 1) {
      parts.push({ from: rule + 1, anchor: at - 2, named: at, path: named[1]! });
    }
  });
  /** Reads the lines from `from` up to `to` as one file. `anchor` is the line with the anchor that `build` wrote, and `named` the line that names a module. */
  const read = (from: number, to: number, anchor: number, named: number | null, built: { path: string; isIndex: boolean }, limit: number): Module => {
    // The lines of the other parts are left empty, so that every line keeps its number. What `build` added is taken out again.
    const own = lines.map((line, at) => (at >= from && at < to ? line : ""));
    if (anchor >= 0) own[anchor] = own[anchor]!.replace(BUILT_ANCHOR, "$1");
    if (named !== null) own[named] = "";
    const module = parseModule(rootFile, root, limit, [], own.join("\n"), built);
    module.lines = lines;
    module.line = Math.max(anchor, from) + 1;
    return module;
  };
  const end = parts[0] ? parts[0].from - 1 : lines.length;
  const first = lines.findIndex((line, at) => at > 0 && at < end && !fenced[at] && BUILT_ANCHOR.test(line));
  const index = read(1, end, first, null, { path: "SPEC.md", isIndex: true }, CELL_LIMIT);
  const config = readSettings(index, []);
  const version = versionOf(config.version, rootFile);
  const modules = parts.map((part, at) => read(part.from, parts[at + 1] ? parts[at + 1]!.from - 1 : lines.length, part.anchor, part.named, { path: part.path, isIndex: false }, config.maxCellLength));
  return { root, version, allow: [], maxCellLength: config.maxCellLength, tests: config.tests.length > 0 ? config.tests : DEFAULT_TESTS, index, modules, reports: [], built: true };
}

/**
 * Reads the spec in the folder `root`, and checks it. `unsaved` gives the text of files that differ from what is on disk, by absolute path: an editor passes the documents it has open.
 * A folder whose SPEC.md was written by `build` is read from that one file, and is not checked.
 */
export function loadSpec(root: string, unsaved: ReadonlyMap<string, string> = new Map()): Spec {
  root = resolve(root);
  const read = (file: string): string => unsaved.get(file)?.replace(/\r\n/g, "\n") ?? readText(file);
  const reports: Report[] = [];
  const rootFile = join(root, "SPEC.md");
  if (!existsSync(rootFile)) throw new SpecError(`${root} has no SPEC.md`);
  if (read(rootFile).startsWith(BUILT)) return loadBuilt(root, rootFile, read(rootFile));
  // The index lists the modules of the spec, in order, and holds its settings. It is not a module itself.
  const index = parseModule(rootFile, root, CELL_LIMIT, reports, read(rootFile));
  const config = readSettings(index, reports);
  // A spec that names no version is checked against the newest version that this tool supports.
  const version = versionOf(config.version, rootFile);
  const modules: Module[] = [];
  const allow = config.allow.map(({ path }) => resolve(root, path));
  const spec: Spec = { root, version, allow, maxCellLength: config.maxCellLength, tests: config.tests.length > 0 ? config.tests : DEFAULT_TESTS, index, modules, reports, built: false };
  /** A path the spec can use: inside the spec folder, or under a directory that an `allow` setting names. */
  const allowed = (file: string) => within(root, file) || allow.some((dir) => within(dir, file));

  const byFile = new Map([[index.file, index]]);
  for (const { target, line } of index.listed) {
    let path = target;
    try {
      path = decodeURIComponent(target);
    } catch {
      // keep the path as written
    }
    const file = resolve(root, path);
    if (byFile.has(file)) {
      reports.push({ file: rootFile, line, rule: "FORM-contents-list", message: file === rootFile ? "the index lists itself as a module" : `the index lists ${target} twice` });
      continue;
    }
    // A path that leaves the spec folder, or leads to no file, is reported with the other paths.
    if (!allowed(file) || !existsSync(file) || !statSync(file).isFile()) continue;
    const listed = parseModule(file, root, config.maxCellLength, reports, read(file));
    byFile.set(file, listed);
    modules.push(listed);
  }
  // A file with rows that the index does not list would be left out without anyone noticing.
  for (const file of markdownFiles(root)) {
    if (byFile.has(file) || read(file).startsWith(BUILT)) continue;
    if (parseModule(file, root, config.maxCellLength, [], read(file)).rows.length > 0) {
      reports.push({ file: rootFile, line: 1, rule: "FORM-contents-lists-all", message: `${posix(relative(root, file))} has rows with IDs, and the index does not list it` });
    }
  }

  const byKey = new Map<string, Module>();
  const all = [index, ...modules];
  const kinds = new Map(all.flatMap((module) => module.rows.map((row) => [row.id, row.kind] as const)));
  const name = (module: Module) => module.path;

  config.allow.forEach(({ path, line }, at) => {
    const problem = isAbsolute(path) || URL.test(path) ? "is not a relative path" : within(root, allow[at]!) ? "is inside the spec folder" : !existsSync(allow[at]!) ? "does not exist" : null;
    if (problem) reports.push({ file: rootFile, line, rule: "FORM-setting-allow", message: `\`allow\` names ${path}, which ${problem}` });
  });

  for (const row of index.rows) reports.push({ file: index.file, line: row.line, rule: "FORM-index-no-ids", message: `the index declares ${row.id}: a row with an ID goes in a module` });
  for (const module of modules) {
    const report = (line: number, rule: string, message: string) => reports.push({ file: module.file, line, rule, message });
    if (module.key && byKey.has(module.key)) report(1, "FORM-module-key", `the IDs of this file begin with ${module.key}, which is also the key of ${name(byKey.get(module.key)!)}`);
    else if (module.key) byKey.set(module.key, module);
  }

  for (const module of all) {
    const report = (line: number, rule: string, message: string) => reports.push({ file: module.file, line, rule, message });

    // Every path leads to a file that exists, inside the spec folder or under a directory that an `allow` setting names.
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
        : !allowed(file) ? "leads outside the spec folder, and no `allow` setting of the index names a directory that holds it"
        : state === "no" ? "leads to no file"
        : state === "case" ? "differs in upper and lower case from the name of the file"
        : null;
      if (problem) report(line, problem.startsWith("leads outside") ? "FORM-path-allowed" : "FORM-file-links", `${what} ${target} ${problem}`);
      return problem ? null : file;
    };
    for (const link of module.links) checkPath(link.target, link.line, "the link to");

    // A link definition for an ID is what lets the file use that row: it gives the path of the module that declares the ID.
    for (const [label, definition] of module.definitions) checkPath(definition.target.split("#")[0]!, definition.line, `the link definition for [${label}] leads to`);
    const used = new Set<string>();
    for (const { label, line } of module.uses) {
      if (label.startsWith("bare:")) {
        const id = label.slice(5);
        if (kinds.has(id)) report(line, "FORM-no-bare-ids", `${id} is written outside square brackets: write [${id}]`);
        continue;
      }
      const owner = byKey.get(keyOf(label));
      const target = targetOf(spec, module, label);
      if (target === null) {
        const why = !owner ? "no module has that key" : `${owner.key} declares no such ID`;
        if (!used.has(label)) report(line, "FORM-reference-exists", `[${label}] leads nowhere: ${why}`);
        used.add(label);
        continue;
      }
      if (used.has(label)) continue;
      used.add(label);
      // A row of the file itself needs no link definition: only a row of another module is imported.
      if (owner === module) continue;
      const definition = module.definitions.get(label);
      if (!definition) report(line, "FORM-link-definitions", `[${label}] has no link definition: add \`[${label}]: ${target}\`, or run spec-spec format`);
      else if (definition.target !== target) report(definition.line, "FORM-link-definitions", `the link definition for [${label}] is ${definition.target}, not ${target}`);
    }
    for (const [label, definition] of module.definitions) {
      if (module.rows.some((row) => row.id === label)) report(definition.line, "FORM-no-local-definitions", `the link definition for [${label}] is not needed, because this file declares ${label}: remove it, or run spec-spec format`);
      else if (!used.has(label)) report(definition.line, "FORM-no-unused-definitions", `the link definition for [${label}] is not used`);
    }
    if (module.references) {
      const needed = importsOf(spec, module);
      const listed = new Set(module.references.labels);
      if (needed.length !== listed.size || needed.some((label) => !listed.has(label))) {
        report(module.references.start + 1, "FORM-references-list", "the References section does not reference exactly the rows of other modules that the rest of the file references: run spec-spec format");
      }
    }
  }
  reports.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return spec;
}

// -- formatting -----------------------------------------------------------------------

/**
 * The text of one file of the spec with everything that can be derived from the rest of the spec rewritten: the anchors of ID rows, the list of a References section and the link definitions.
 */
export function formatModule(spec: Spec, module: Module): string {
  const lines = [...module.lines];
  for (const row of module.rows) {
    lines[row.line - 1] = lines[row.line - 1]!.replace(row.kind === "term" ? DECLARATION_AT_END : DECLARATION_IN_LINE, '$1<a id="$2"></a>$2$3');
  }
  const drop = new Set<number>();
  for (const definition of module.definitions.values()) drop.add(definition.line - 1);

  const output: string[] = [];
  const references = module.references;
  const list = references ? referenceList(spec, module) : [];
  lines.forEach((line, index) => {
    if (drop.has(index)) return;
    if (references && index === references.start) output.push(line, "", ...(list.length > 0 ? [...list, ""] : []));
    else if (!references || index < references.start || index >= references.end) output.push(line);
  });
  while (output.length > 0 && output[output.length - 1]!.trim() === "") output.pop();

  const definitions = importsOf(spec, module).map((label) => `[${label}]: ${targetOf(spec, module, label)}`);
  return [...output, ...(definitions.length > 0 ? ["", ...definitions] : []), ""].join("\n");
}

/** Formats every file of the spec in the folder `root`, as `formatModule` does. Returns the files it changed. */
export function formatSpec(root: string): string[] {
  const changed: string[] = [];
  const spec = loadSpec(root);
  if (spec.built) throw new SpecError(`${join(spec.root, "SPEC.md")} was written by spec-spec build, and is not formatted: change the modules it was built from`);
  for (const module of [spec.index, ...spec.modules]) {
    if (module.outside) continue; // a module outside the spec folder belongs to another spec
    const text = formatModule(spec, module);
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
  return cell("Requirement");
}

/** The module that a name stands for: its key, or its path in the spec. */
export function moduleNamed(spec: Spec, name: string): Module {
  const found = name === "" ? undefined : (spec.modules.find((module) => module.key === name) ?? spec.modules.find((module) => module.path === posix(name)));
  if (!found) throw new SpecError(`the spec has no module with the key or the path ${name}`);
  return found;
}

/** The row with an ID, and its module. */
export function rowNamed(spec: Spec, id: string): { row: Row; module: Module } {
  for (const module of spec.modules) {
    const row = module.rows.find((candidate) => candidate.id === id);
    if (row) return { row, module };
  }
  throw new SpecError(`the spec has no row with the ID ${id}`);
}

/** The rows of other modules that a module references, in the order of the spec. */
export function referencedRows(spec: Spec, module: Module): { row: Row; module: Module }[] {
  const labels = new Set(module.uses.map((use) => use.label));
  return spec.modules.filter((other) => other !== module).flatMap((other) => other.rows.filter((row) => labels.has(row.id)).map((row) => ({ row, module: other })));
}

/** The rows that a row references, and the rows that reference it, each in the order of the spec. */
export function rowsAround(spec: Spec, row: Row): { references: { row: Row; module: Module }[]; referencedBy: { row: Row; module: Module }[] } {
  const all = spec.modules.flatMap((module) => module.rows.map((other) => ({ row: other, module })));
  return { references: all.filter((other) => row.references.includes(other.row.id)), referencedBy: all.filter((other) => other.row.references.includes(row.id)) };
}

const KINDS: Record<Kind, string> = { term: "Term", requirement: "Requirement", question: "Open question" };
const heading = (module: Module): string => [module.key, module.title, `(${module.path})`].filter(Boolean).join("  ");

/**
 * What a builder needs to read. For the key or the path of a module: the modules it uses, its Scopes, its own rows, and the rows it references.
 * For the ID of a row: the row, where it is, the rows it references and the rows that reference it. Without a name: the list of the modules.
 */
export function show(spec: Spec, name?: string): string {
  const out: string[] = [];
  const list = (title: string, rows: Row[]) => {
    if (rows.length === 0) return;
    out.push("", title);
    for (const row of rows) out.push(`  ${row.id}  ${statement(row)}`);
  };
  if (name === undefined) {
    return spec.modules
      .map((module) => {
        const of = (kind: Kind, one: string) => count(module.rows.filter((row) => row.kind === kind).length, one);
        const rows = [of("requirement", "requirement"), of("term", "term"), of("question", "open question")].filter((part) => !part.startsWith("0 "));
        return `${heading(module)}  ${rows.join(", ") || "no rows"}`;
      })
      .join("\n");
  }
  if (ID.test(name)) {
    const { row, module } = rowNamed(spec, name);
    const section = [module.title || module.path, ...row.headings.filter((other) => other !== module.title)].join(" › ");
    // In a spec that was read from a built file, the line is a line of that file.
    out.push(`${row.id}  ${statement(row)}`, `  ${KINDS[row.kind]} in ${section}  (${spec.built ? "SPEC.md" : module.path}:${row.line})`);
    const around = rowsAround(spec, row);
    list("References", around.references.map((other) => other.row));
    list("Referenced by", around.referencedBy.map((other) => other.row));
    return out.join("\n");
  }
  const start = moduleNamed(spec, name);
  out.push(heading(start), ...(start.description ? ["", start.description] : []));
  const of = (module: Module, ...kinds: Kind[]) => module.rows.filter((row) => kinds.includes(row.kind));
  const uses = neededModules(spec, start);
  if (uses.length > 0) out.push("", "Uses", ...uses.map((module) => `  ${heading(module)}`));
  for (const scope of start.scopes) {
    const indented = (text: string) => text.split("\n").map((line) => `    ${line}`);
    out.push("", scope.of === null ? "Scope" : `Scope of ${scope.of}`, "  Covers", ...indented(scope.covers), "  Leaves", ...indented(scope.leaves));
  }
  list("Terms", of(start, "term"));
  list("Requirements", of(start, "requirement"));
  list("Open questions", of(start, "question"));
  list("Referenced rows", referencedRows(spec, start).map((other) => other.row));
  return out.join("\n");
}

const matchers = new WeakMap<Spec, RegExp[]>();

/**
 * Whether a file holds tests, by the patterns of the spec. In a pattern, `*` stands for any characters other than `/`, and `**` for any characters.
 * A pattern is matched against the path of the file from the directory that holds the spec folder, and against each end of that path that follows a `/`.
 */
export function isTest(spec: Spec, file: string): boolean {
  let patterns = matchers.get(spec);
  if (!patterns) {
    patterns = spec.tests.map((pattern) => {
      const body = pattern
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*\*\/?|\*|\?/g, (found) => (found === "**/" ? "(?:.*/)?" : found === "**" ? ".*" : found === "*" ? "[^/]*" : "[^/]"));
      return new RegExp(`^(?:.*/)?${body}$`);
    });
    matchers.set(spec, patterns);
  }
  const path = posix(relative(dirname(resolve(spec.root)), resolve(file)));
  return patterns.some((pattern) => pattern.test(path.startsWith("..") ? posix(resolve(file)) : path));
}

/** What a builder writes after the ID of a row, in the code, to say that the row is not met, or that it has no test because no program can check it. */
export type Mark = "not met" | "needs no test";

/** A mark directly after an ID. The ID can be closed first, as `[PAY-refunds]` or in code quotes are, and a colon or a dash can stand between them. */
const MARK = /^[\]`]?\s*[:–—-]?\s*\(\s*(not\s+met|needs\s+no\s+test)\s*\)/i;
/** What ends a comment. The reason that a mark gives stops there. */
const COMMENT_END = /\*\/|-->|\*\)|#\}|%>/;

/**
 * The mark that follows an ID in a line of code, with the reason that the line gives for it. `end` is where the ID ends in the line.
 * The reason is what follows a colon after the mark, up to the end of the line or of the comment. It is empty when the line gives none.
 * READ-mark-not-met, READ-mark-needs-no-test
 */
export function markAfter(text: string, end: number): { mark: Mark; reason: string } | null {
  const found = MARK.exec(text.slice(end));
  if (!found) return null;
  const mark = found[1]!.toLowerCase().replace(/\s+/g, " ") as Mark;
  const rest = /^\s*:(.*)$/s.exec(text.slice(end + found[0].length));
  const reason = (rest?.[1] ?? "").split(COMMENT_END)[0]!.trim();
  return { mark, reason: /[\p{L}\p{N}]/u.test(reason) ? reason : "" };
}

const MARKED: Record<Mark, string> = { "not met": "is marked as not met", "needs no test": "is marked as needing no test" };
const NOT_A_REQUIREMENT: Record<Exclude<Kind, "requirement">, string> = { term: "a term", question: "an open question" };

/**
 * Why a mark on a row is wrong, as words that follow the ID, or null when it is right. A mark says something of a requirement, so one on a term or an open question is wrong,
 * and so is one that gives no reason. READ-mark-without-reason
 */
export function markProblem(kind: Kind, marked: { mark: Mark; reason: string }): string | null {
  if (kind !== "requirement") return `${MARKED[marked.mark]} and is ${NOT_A_REQUIREMENT[kind]}, not a requirement`;
  return marked.reason === "" ? `${MARKED[marked.mark]} with no reason` : null;
}

export interface Citation {
  id: string;
  file: string;
  line: number;
  /** Whether the file holds tests. */
  test: boolean;
  /** The mark that follows the ID, or null for a citation without one. A place that marks a row as not met is not a citation of the row. */
  mark: Mark | null;
  /** The reason that the mark gives. Empty without a mark. */
  reason: string;
  /** Why the place is wrong, as words that follow the ID, or null when it names a row of the spec, and any mark is on a requirement and has a reason. */
  problem: string | null;
}

/** What `coverage` finds. */
export interface Coverage {
  /** Every place that names a row: the citations, the marks, and the places that are wrong. */
  citations: Citation[];
  /** The modules whose requirements are counted: all of them, or the ones that were asked for. */
  modules: Module[];
  /** The requirements that nothing cites, and that no mark says are not met. */
  uncited: Row[];
  /** The requirements that are cited, but by no test, and that no citation says need no test. */
  untested: Row[];
  /** The requirements that a mark in the code says are not met. */
  notMet: Row[];
  /** How many requirements the modules have. */
  rows: number;
  /** Whether a test cites a row. Tests are not required, so a requirement is marked for the test it lacks only then. */
  tests: boolean;
  /** The files that were read: every file of text under the paths. */
  files: string[];
  /** The files among them that name no row of the spec. */
  silent: string[];
}

export interface CoverageOptions {
  /** The modules whose requirements are counted, each named by its key or its path. Without it, every module is. */
  modules?: readonly string[];
  /** IDs that are recorded where they are written although no row has them, such as the IDs of rows that were removed. */
  also?: ReadonlySet<string>;
}

/** What `coverage` says of a requirement. Each requirement has one state. */
export type State = "cited" | "not cited" | "no test" | "not met";

/** A requirement with the places that name it. */
export interface Covered {
  row: Row;
  module: Module;
  /** The places that cite the row or mark it, and are not wrong. */
  places: Citation[];
  state: State;
}

/**
 * Each requirement that `coverage` counted, with its places and its state. A requirement that a mark says is not met is `not met`, whatever else cites it.
 * One that nothing cites is `not cited`. One that no test cites is `no test`, unless a citation says that it needs no test, and only when `noTest` is true:
 * without it, that is when a test cites a row.
 */
export function requirements(result: Coverage, noTest: boolean = result.tests): Covered[] {
  const places = new Map<string, Citation[]>();
  for (const citation of result.citations) {
    if (citation.problem) continue;
    const list = places.get(citation.id);
    if (list) list.push(citation);
    else places.set(citation.id, [citation]);
  }
  return result.modules.flatMap((module) =>
    module.rows
      .filter((row) => row.kind === "requirement")
      .map((row): Covered => {
        const all = places.get(row.id) ?? [];
        const cites = all.filter((place) => place.mark !== "not met");
        const checked = cites.some((place) => place.test || place.mark === "needs no test");
        const state = cites.length < all.length ? "not met" : cites.length === 0 ? "not cited" : noTest && !checked ? "no test" : "cited";
        return { row, module, places: all, state };
      }),
  );
}

/**
 * Where the files under `paths` cite the IDs of the spec or mark them, which requirements nothing cites, which are cited but by no test, and which are marked as not met.
 * READ-cite-ids
 */
export function coverage(spec: Spec, paths: string[], options: CoverageOptions = {}): Coverage {
  const cited = new RegExp(`(?<![\\w-])${ID_SOURCE}(?![\\w-])`, "g");
  const citations: Citation[] = [];
  const files: string[] = [];
  const naming = new Set<string>();
  const seen = new Set<string>();
  const kinds = new Map(spec.modules.flatMap((module) => module.rows.map((row) => [row.id, row.kind] as const)));
  const keys = new Set(spec.modules.map((module) => module.key));
  const visit = (path: string) => {
    const name = path.split(sep).pop() ?? "";
    if (name.startsWith(".") || name === "node_modules" || name === "dist" || resolve(path) === resolve(spec.root)) return;
    // A link that leads to nothing is not a file to read.
    const stats = statSync(path, { throwIfNoEntry: false });
    if (!stats) return;
    if (stats.isDirectory()) {
      for (const entry of readdirSync(path).sort()) visit(join(path, entry));
    } else if (stats.isFile() && stats.size < 1_000_000 && !seen.has(path)) {
      seen.add(path);
      const text = readText(path);
      // A file that is not text cites nothing, and is not counted among the files that were read.
      if (text.includes("\0")) return;
      files.push(path);
      const test = isTest(spec, path);
      text.split("\n").forEach((line, index) => {
        for (const match of line.matchAll(cited)) {
          const id = match[0];
          const kind = kinds.get(id);
          // A single word after a key, such as API-key, is ordinary prose unless a row has that ID. So is a word whose key no module has.
          if (!kind && !options.also?.has(id) && (!keys.has(keyOf(id)) || !id.slice(id.indexOf("-") + 1).includes("-"))) continue;
          const marked = markAfter(line, match.index + id.length);
          const problem = !kind ? "is not in the spec" : marked ? markProblem(kind, marked) : null;
          citations.push({ id, file: path, line: index + 1, test, mark: marked?.mark ?? null, reason: marked?.reason ?? "", problem });
          if (!problem) naming.add(path);
        }
      });
    }
  };
  for (const path of paths) {
    if (!existsSync(path)) throw new SpecError(`${path} does not exist`);
    visit(resolve(path));
  }
  const named = (options.modules ?? []).map((name) => moduleNamed(spec, name));
  const modules = options.modules ? spec.modules.filter((module) => named.includes(module)) : spec.modules;
  const tests = citations.some((citation) => citation.test && !citation.problem && citation.mark !== "not met");
  const result: Coverage = { citations, modules, uncited: [], untested: [], notMet: [], rows: 0, tests, files, silent: files.filter((file) => !naming.has(file)) };
  const all = requirements(result, true);
  const rows = (state: State) => all.filter((entry) => entry.state === state).map((entry) => entry.row);
  return { ...result, uncited: rows("not cited"), untested: rows("no test"), notMet: rows("not met"), rows: all.length };
}

/**
 * Writes the whole spec into the directory `out` as one Markdown file, `SPEC.md`, with the
 * files it links to beside it. A file inside the spec folder keeps its path, and a file outside it goes
 * under `outside/`. Each module keeps its text; its first heading gains an anchor named by its key, a
 * reference becomes a link within the file, and a link to a module becomes a link to its title.
 * Returns the files written, the Markdown file first.
 */
export function buildSpec(spec: Spec, out: string): string[] {
  if (spec.built) throw new SpecError(`${join(spec.root, "SPEC.md")} was written by spec-spec build already: build from the modules`);
  if (spec.reports.length > 0) throw new SpecError("the spec breaks the standard, so it is not built: run spec-spec check");
  const root = resolve(spec.root);
  const target = resolve(out);
  if (target === root || target.startsWith(root + sep)) throw new SpecError("the built spec cannot be written inside the spec");
  const file = join(target, "SPEC.md");
  if (existsSync(file) && !readText(file).startsWith(BUILT)) throw new SpecError(`${file} was not written by spec-spec build, and is not overwritten`);

  /** The place in `out` of a file that the spec links to. */
  const place = (from: string) => {
    const path = posix(relative(root, from));
    return path.startsWith("..") ? `outside/${path.replace(/^(\.\.\/)+/, "")}` : path;
  };
  const copies = new Map<string, string>(); // from a file or directory, to its place in `out`
  const labels = new Map<string, string>();
  /** The anchor of a module in the built file: its key, or a name made from its path when it declares no ID. */
  const anchor = (module: Module) => module.key || module.path.replace(/[^A-Za-z0-9]+/g, "-");
  const body: string[] = [`${BUILT} from ${count(spec.modules.length, "module")}. Change the modules, not this file. -->`];

  const files = [spec.index, ...spec.modules];
  for (const module of files) {
    const link = (to: string) => {
      const [name, fragment] = to.split("#");
      if (!name || URL.test(name)) return to;
      const from = resolve(module.dir, decodeURIComponent(name));
      const linked = files.find((other) => other.file === from);
      if (linked) return `#${fragment ?? anchor(linked)}`;
      copies.set(from, join(target, place(from)));
      return place(from) + (fragment === undefined ? "" : `#${fragment}`);
    };
    // In the built file every row is in the same file, so each reference gets a link definition that leads to the anchor of its row.
    for (const { label } of referencesOf(module)) if (targetOf(spec, module, label) !== null) labels.set(label, `#${label}`);

    const lines = module.lines;
    const text: string[] = [];
    const inFence = fences();
    let titled = false;
    for (const line of lines) {
      const definition = DEFINITION.exec(line);
      if (inFence(line)) {
        text.push(line);
      } else if (definition) {
        if (!ID.test(definition[1]!)) text.push(`[${definition[1]}]: ${link(definition[2]!)}`);
      } else if (!titled && /^#{1,6}\s/.test(line)) {
        titled = true;
        text.push(line.replace(/^(#{1,6})\s+/, `$1 <a id="${anchor(module)}"></a>`), ...(module.isIndex ? [] : ["", `Module \`${module.path}\``]));
      } else {
        // Rewrite the links, and leave code as it is.
        const parts = line.split(/(`[^`]*`)/);
        text.push(parts.map((part) => (part.startsWith("`") ? part : part.replace(/\]\(([^)\s]+)\)/g, (_, to: string) => `](${link(to)})`))).join(""));
      }
    }
    while (text.length > 0 && text[text.length - 1]!.trim() === "") text.pop();
    while (text.length > 0 && text[0]!.trim() === "") text.shift();
    // A file without a heading still needs the anchor that links to it lead to.
    if (!titled) text.unshift(`<a id="${anchor(module)}"></a>`, "", ...(module.isIndex ? [] : [`Module \`${module.path}\``, ""]));
    body.push("", ...(module === spec.index ? [] : ["---", ""]), ...text);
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
    title: spec.index.title,
    description: spec.index.description,
    modules: spec.modules.map((module) => ({
      key: module.key,
      path: module.path,
      title: module.title,
      description: module.description,
      uses: neededModules(spec, module).map((other) => other.path),
      scopes: module.scopes,
      rows: module.rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        headings: row.headings,
        line: row.line,
        cells: Object.fromEntries(row.columns.map((column, index) => [column, row.cells[index] ?? ""])),
        references: row.references,
      })),
    })),
  };
}
