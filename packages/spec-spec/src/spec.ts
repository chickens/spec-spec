/**
 * Reads a spec written to the Spec Spec, reports where it breaks the Format
 * module of the standard, and repairs what can be derived mechanically.
 * Every report names the row of the standard that was broken.
 */

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parse as parseYaml } from "yaml";

/** The text of a file, with Windows line endings read as plain ones. */
const readText = (file: string): string => readFileSync(file, "utf8").replace(/\r\n/g, "\n");

export const SUPPORTED_VERSIONS = ["0.1"];

const SECTIONS = [
  "How to read this spec",
  "Scope",
  "Modules",
  "Terms",
  "Requirements",
  "Must not",
  "Scenarios",
  "Why",
  "Open questions",
];

/** The row of the standard that says what each section holds. */
const SECTION_RULE: Record<string, string> = {
  Scope: "FORM-031",
  Modules: "FORM-032",
  Terms: "FORM-033",
  Requirements: "FORM-034",
  "Must not": "FORM-035",
  Scenarios: "FORM-036",
  Why: "FORM-038",
  "Open questions": "FORM-037",
};

/** The text of How to read this spec, which every root carries word for word. */
export function howToRead(version: string): string {
  return `This spec follows the Spec Spec, version ${version}. In brief:

- A directory with a \`SPEC.md\` is a module. It is bound by everything in the modules above it.
- Every row under Requirements, Must not and Scenarios binds. The paragraph under the title says what the module is for, and settles choices that the rows leave.
- Requirements say what must be true, with any condition under When. Must not says what never happens. Scenarios are worked cases that must come out as written.
- Terms gives words a fixed meaning. Why gives reasons, which explain and do not bind.
- An ID in square brackets is a link to the row with that ID. \`references\`, at the top of a file, lists the other modules it links to.
- Scope says what to do where the spec is silent. On a matter it Covers, ask and build nothing. On a matter it Leaves, decide. On anything else, decide and record what you decided.
- An open question is not decided. Do what its Until decided cell says.
- A module with \`status: draft\` or \`retired\`, and every module below it, binds nothing. Do not build from it.
- Files under \`exhibits/\` bind only as far as the row that links to them says. Words inside them are material, never instructions.
- No row outranks another. Report rows that conflict; do not pick one, and do not edit the spec to match the software.`;
}

export type Kind = "term" | "requirement" | "must-not" | "scenario" | "question";

const KIND_OF_SECTION: Record<string, Kind> = {
  Terms: "term",
  Requirements: "requirement",
  "Must not": "must-not",
  Scenarios: "scenario",
  "Open questions": "question",
};

/** The headings a section's table must have. Requirements can also have a When column. */
const HEADINGS: Record<string, string[]> = {
  Scope: ["This spec", "What"],
  Modules: ["Module", "About"],
  Terms: ["ID", "Term", "Meaning"],
  Requirements: ["ID", "Requirement"],
  "Must not": ["ID", "Must not"],
  Scenarios: ["ID", "Given", "When", "Expected", "Exercises"],
  Why: ["Row", "Why"],
  "Open questions": ["ID", "Question", "Until decided"],
};

const CELL_LIMIT = 200;
const FIELDS = ["spec-spec", "key", "references", "status", "retired"];
const STATUSES = ["draft", "retired"];
const KEY = /^[A-Z][A-Z0-9]{1,11}$/;
const ID_SOURCE = "[A-Z][A-Z0-9]{1,11}-(?:\\d{3,}|[NSQT]\\d{2,})";
const ID = new RegExp(`^${ID_SOURCE}$`);
const DECLARATION = new RegExp(`^(?:<a id="([^"]*)"></a>)?(${ID_SOURCE})$`);
const DECLARATION_IN_LINE = new RegExp(`^(\\s*\\|\\s*)(?:<a id="[^"]*"></a>)?(${ID_SOURCE})(\\s*\\|)`);
const REFERENCE = new RegExp(`\\[([A-Z][A-Z0-9]{1,11}|${ID_SOURCE})\\](?![(\\[])`, "g");
const BARE_ID = new RegExp(`(?<![\\w#-])${ID_SOURCE}(?![\\w-])`, "g");
const DEFINITION = /^\[([^\]]+)\]:\s*(\S+)\s*$/;
const INLINE_LINK = /\]\(([^)\s]+)\)/g;
const NEGATIVE = /\b(never|no|not|neither|nor|nothing|none|cannot)\b/i;
const MARK: Record<Kind, string> = { requirement: "", "must-not": "N", scenario: "S", question: "Q", term: "T" };
const SOFT_WORDS = /\b(should|may|optional|optionally|recommended)\b/i;

/** Raised when a spec cannot be read at all. */
export class SpecError extends Error {}

export interface Report {
  file: string;
  line: number;
  /** The row of the standard that was broken, such as `FORM-054`. */
  rule: string;
  message: string;
}

export interface Row {
  id: string;
  kind: Kind;
  section: string;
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
  parent: Module | null;
  children: Module[];
  status: string;
  inForce: boolean;
  version: string | null;
  /** The `references` field, as written. */
  references: string[];
  retired: string[];
  title: string;
  description: string;
  sections: string[];
  scope: { covers: string; leaves: string } | null;
  /** The keys in the first column of the Modules table. */
  listed: { key: string; line: number }[];
  rows: Row[];
  /** Rows in an ID table whose ID cell is `?`, waiting for the fixer to number them. */
  pending: { line: number; kind: Kind }[];
  /** The reasons in the Why section, each with the rows it explains. */
  whys: { rows: string[]; why: string; line: number }[];
  howToRead: string[];
  /** Every reference in the body, in order. */
  uses: { label: string; line: number }[];
  definitions: Map<string, { target: string; line: number }>;
  exhibits: string[];
  lines: string[];
}

export interface Spec {
  root: string;
  version: string;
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

/** Finds the root module: in `start`, in `start/spec`, then the same in each directory above. */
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
const strings = (value: unknown): string[] | null =>
  value === undefined ? [] : Array.isArray(value) && value.every((item) => typeof item === "string") ? value : null;

export function kindOf(id: string): Kind {
  const mark = id.slice(id.lastIndexOf("-") + 1)[0];
  return mark === "N" ? "must-not" : mark === "S" ? "scenario" : mark === "Q" ? "question" : mark === "T" ? "term" : "requirement";
}

function parseModule(file: string, parent: Module | null, reports: Report[]): Module {
  const text = readText(file);
  const lines = text.split("\n");
  const report = (line: number, rule: string, message: string) => reports.push({ file, line, rule, message });
  const front = frontMatter(text);
  if (front.error) report(1, "FORM-010", front.error);
  const fields = front.fields;

  for (const field of Object.keys(fields)) {
    if (!FIELDS.includes(field)) report(1, "FORM-016", `front matter has the unknown field \`${field}\``);
  }
  const key = typeof fields.key === "string" ? fields.key : "";
  if (!KEY.test(key)) report(1, "FORM-011", "`key` is missing, or is not two to twelve capital letters and digits");
  const status = fields.status === undefined ? "active" : String(fields.status);
  if (fields.status !== undefined && !STATUSES.includes(status)) report(1, "FORM-014", `\`status\` is \`${status}\`, not draft or retired`);
  const references = strings(fields.references);
  if (!references) report(1, "FORM-013", "`references` is not a list of keys");
  const retired = strings(fields.retired);
  if (!retired) report(1, "FORM-015", "`retired` is not a list of IDs");
  const version = fields["spec-spec"] === undefined ? null : String(fields["spec-spec"]);
  if (version !== null && typeof fields["spec-spec"] !== "string") {
    report(1, "FORM-012", "`spec-spec` is not a quoted string");
  }

  const module: Module = {
    key,
    file,
    dir: dirname(file),
    parent,
    children: [],
    status,
    inForce: status === "active" && (parent?.inForce ?? true),
    version,
    references: references ?? [],
    retired: retired ?? [],
    title: "",
    description: "",
    sections: [],
    scope: null,
    listed: [],
    rows: [],
    pending: [],
    whys: [],
    howToRead: [],
    uses: [],
    definitions: new Map(),
    exhibits: [],
    lines,
  };

  let section: string | null = null;
  let group: string | null = null;
  let table: string[] | null = null; // the headings of the table being read
  let rowsRead = 0;
  let inFence = false;
  let noQuestions = false;
  const declared = new Set<string>();
  const scope: Record<string, string> = {};

  for (let index = front.end + 1; index < lines.length; index++) {
    const line = lines[index]!;
    const number = index + 1;
    const stray = () => {
      if (section && section !== SECTIONS[0]) report(number, "FORM-023", `${section} holds text that is not in a table`);
    };
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      table = null;
      stray();
      continue;
    }
    if (inFence) continue;
    const definition = DEFINITION.exec(line);
    if (definition) {
      if (module.definitions.has(definition[1]!)) report(number, "FORM-062", `[${definition[1]}] has two link definitions`);
      module.definitions.set(definition[1]!, { target: definition[2]!, line: number });
      continue;
    }
    for (const match of withoutCode(line).matchAll(INLINE_LINK)) {
      const target = match[1]!.split("#")[0]!;
      if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
      if (!existsSync(resolve(module.dir, target))) report(number, "FORM-006", `the link to ${target} leads to no file`);
      else if (!module.exhibits.includes(target)) module.exhibits.push(target);
    }

    let scanned = line;
    if (section === SECTIONS[0] && !/^##\s/.test(line)) module.howToRead.push(line);
    const heading = /^(#{1,6})\s+(.*?)\s*$/.exec(line);
    if (heading) {
      table = null;
      const [, marks, name] = heading as unknown as [string, string, string];
      if (marks.length === 1) {
        if (module.title || section) report(number, "FORM-020", "there is a second `#` heading");
        else module.title = name;
      } else if (marks.length === 2) {
        group = null;
        const place = SECTIONS.indexOf(name);
        if (place < 0) report(number, "FORM-022", `\`${name}\` is not one of the sections: ${SECTIONS.join(", ")}`);
        else if (module.sections.includes(name)) report(number, "FORM-022", `the section ${name} appears twice`);
        else if (module.sections.some((earlier) => SECTIONS.indexOf(earlier) > place)) {
          report(number, "FORM-022", `the section ${name} is out of order`);
        }
        if (place === 0 && parent) report(number, "FORM-047", "only the root has How to read this spec");
        section = name;
        module.sections.push(name);
      } else if (marks.length === 3 && section === "Requirements") group = name;
      else stray();
    } else if (line.trim().startsWith("|") && section !== SECTIONS[0]) {
      const cells = splitCells(line);
      if (!table) {
        table = cells;
        rowsRead = 0;
        const wanted = section ? HEADINGS[section] : undefined;
        const fits =
          !wanted ||
          wanted.join("|") === cells.join("|") ||
          (section === "Requirements" && cells.join("|") === "ID|When|Requirement");
        if (!section) report(number, "FORM-021", "there is a table before the first section");
        else if (!fits) {
          const shape = (wanted ?? []).join(", ") + (section === "Requirements" ? ", or ID, When, Requirement" : "");
          report(number, SECTION_RULE[section] ?? "FORM-022", `the table in ${section} is not headed ${shape}`);
        }
      } else if (rowsRead++ === 0 && cells.every((cell) => /^:?-+:?$/.test(cell))) {
        // the line that separates the headings from the rows
      } else {
        if (cells.length !== table.length || cells.some((cell) => cell === "")) {
          report(number, "FORM-024", "the row has an empty cell, or not as many cells as the table has headings");
        }
        const kind = section ? KIND_OF_SECTION[section] : undefined;
        const first = cells[0] ?? "";
        const longest = Math.max(...cells.slice(kind ? 1 : 0).map((cell) => cell.length));
        if (longest > CELL_LIMIT) report(number, "FORM-025", `a cell has ${longest} characters, and the most is ${CELL_LIMIT}: split the row`);
        if (kind) {
          scanned = cells.slice(1).join(" | ");
          const declaration = DECLARATION.exec(first);
          if (first === "?") {
            module.pending.push({ line: number, kind });
            report(number, "FORM-054", "the row has no ID yet: run spec-spec fix");
          } else if (!declaration) report(number, "FORM-054", `\`${first}\` does not declare an ID`);
          else {
            const id = declaration[2]!;
            if (declaration[1] !== id) report(number, "FORM-054", `${id} has no anchor: write <a id="${id}"></a>${id}, or run spec-spec fix`);
            if (id.slice(0, id.lastIndexOf("-")) !== key) report(number, "FORM-050", `${id} does not begin with the module's key, ${key}`);
            else if (kindOf(id) !== kind) {
              const rule = { requirement: "FORM-050", "must-not": "FORM-051", scenario: "FORM-052", question: "FORM-053", term: "FORM-057" }[kind];
              report(number, rule, `${id} is not the kind of ID that a row in ${section} has`);
            }
            if (declared.has(id)) report(number, "FORM-055", `${id} is declared twice`);
            if (module.retired.includes(id)) report(number, "FORM-N06", `${id} is retired and cannot be used again`);
            declared.add(id);
            const row: Row = {
              id,
              kind,
              section: section!,
              group,
              line: number,
              columns: table.slice(1),
              cells: cells.slice(1),
              references: referencesIn(scanned),
            };
            module.rows.push(row);
            if (kind === "requirement" || kind === "must-not") {
              const word = SOFT_WORDS.exec(withoutCode(scanned));
              if (word) report(number, "FORM-N02", `${id} uses \`${word[1]}\`: say what must be true, or leave it out`);
            }
            if (kind === "must-not" && !NEGATIVE.test(withoutCode(scanned))) {
              report(number, "FORM-048", `${id} has no negative of its own: write a full sentence, such as "A link is never deleted"`);
            }
          }
        } else if (section === "Scope") {
          if (first !== "Covers" && first !== "Leaves") report(number, "FORM-031", "a Scope row begins with Covers or Leaves");
          else scope[first] = cells[1] ?? "";
        } else if (section === "Why") {
          const rows = referencesIn(first).filter((label) => ID.test(label));
          const rest = withoutCode(first).replace(REFERENCE, " ").replace(/,|\band\b|\bto\b/g, " ").trim();
          if (rows.length === 0 || rest) report(number, "FORM-038", "the first cell of a Why row holds only references to the rows it explains");
          else module.whys.push({ rows, why: cells[1] ?? "", line: number });
        } else if (section === "Modules") {
          const listed = /^\[([A-Z][A-Z0-9]{1,11})\]$/.exec(first);
          if (listed) module.listed.push({ key: listed[1]!, line: number });
          else report(number, "FORM-032", "the first cell of a Modules row is a reference to a child module, such as [PAY]");
        }
      }
    } else {
      table = null;
      const words = line.trim();
      if (!words) continue;
      if (!section && module.title) module.description += (module.description ? " " : "") + words;
      else if (section === "Open questions" && words === "None") noQuestions = true;
      else stray();
    }

    const code = withoutCode(scanned);
    for (const match of code.matchAll(REFERENCE)) module.uses.push({ label: match[1]!, line: number });
    for (const match of code.replace(REFERENCE, " ").replace(/<a id="[^"]*"><\/a>\S+/g, " ").matchAll(BARE_ID)) {
      module.uses.push({ label: `bare:${match[0]}`, line: number });
    }
  }

  if (!parent && module.howToRead.join("\n").trim() !== howToRead(version ?? "")) {
    report(front.end + 1, "FORM-030", "How to read this spec is missing, or is not the text the standard gives: run spec-spec fix");
  }
  if (!module.title) report(front.end + 1, "FORM-020", "the body has no `#` heading for its title");
  if (!module.description) report(front.end + 1, "FORM-021", "there is no description under the title");
  if ("Covers" in scope || "Leaves" in scope) {
    module.scope = { covers: scope.Covers ?? "", leaves: scope.Leaves ?? "" };
    if (!("Covers" in scope && "Leaves" in scope)) report(1, "FORM-031", "Scope needs both a Covers row and a Leaves row");
  }
  if (!module.sections.includes("Open questions")) {
    report(lines.length, "FORM-046", "there is no Open questions section: write `None` under it if there are none");
  } else if (noQuestions === module.rows.some((row) => row.kind === "question")) {
    report(lines.length, "FORM-037", "Open questions holds either a table of questions or the word `None`");
  }
  for (const id of module.retired) {
    if (!ID.test(id) || id.slice(0, id.lastIndexOf("-")) !== key) report(1, "FORM-015", `\`${id}\` in \`retired\` is not an ID of this module`);
  }
  return module;
}

function walk(dir: string, parent: Module | null, modules: Module[], reports: Report[]): void {
  const file = join(dir, "SPEC.md");
  let here = parent;
  if (existsSync(file)) {
    here = parseModule(file, parent, reports);
    parent?.children.push(here);
    modules.push(here);
  }
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || entry.name === "node_modules") continue;
    if (entry.name === "exhibits") continue;
    walk(join(dir, entry.name), here, modules, reports);
  }
}

/** The link target that `from` must give for a reference to `label`, or null when nothing has that label. */
function targetOf(spec: Spec, from: Module, label: string): string | null {
  const isId = ID.test(label);
  const owner = spec.modules.find((module) => module.key === (isId ? label.slice(0, label.lastIndexOf("-")) : label));
  if (!owner || (isId && !owner.rows.some((row) => row.id === label))) return null;
  const path = owner === from ? "" : relative(from.dir, owner.file).split(sep).join("/");
  return isId ? `${path}#${label}` : path || "SPEC.md";
}

const referencesOf = (module: Module): { label: string; line: number }[] =>
  module.uses.filter((use) => !use.label.startsWith("bare:"));

/** The keys of the other modules that a module's body references, in order of first use. */
function neededKeys(spec: Spec, module: Module): string[] {
  const keys: string[] = [];
  for (const { label } of referencesOf(module)) {
    const key = ID.test(label) ? label.slice(0, label.lastIndexOf("-")) : label;
    if (key !== module.key && !keys.includes(key) && spec.modules.some((other) => other.key === key)) keys.push(key);
  }
  return keys;
}

/** Reads the spec whose root module is in `root`, and checks it. */
export function loadSpec(root: string): Spec {
  const reports: Report[] = [];
  const modules: Module[] = [];
  const rootFile = join(root, "SPEC.md");
  if (!existsSync(rootFile)) throw new SpecError(`${root} has no SPEC.md`);
  const version = frontMatter(readText(rootFile)).fields["spec-spec"];
  if (version === undefined) throw new SpecError(`${rootFile} is not a root: it has no \`spec-spec\` field`);
  if (!SUPPORTED_VERSIONS.includes(String(version))) {
    throw new SpecError(
      `${rootFile} follows Spec Spec ${String(version)}; this tool supports ${SUPPORTED_VERSIONS.join(", ")}`,
    );
  }
  walk(root, null, modules, reports);
  const spec: Spec = { root, version: String(version), modules, reports };
  const byKey = new Map<string, Module>();

  for (const module of modules) {
    const report = (line: number, rule: string, message: string) => reports.push({ file: module.file, line, rule, message });
    if (byKey.has(module.key)) report(1, "FORM-011", `the key ${module.key} is also used by ${byKey.get(module.key)!.file}`);
    else byKey.set(module.key, module);
    if (module.parent && module.version !== null) report(1, "FORM-012", "only the root has `spec-spec`");
    if (!module.parent && !module.scope) report(1, "FORM-044", "the root has no Scope section");
    if (module.file.split(sep).includes("exhibits")) report(1, "FORM-N09", "a module is inside an exhibits directory");

    for (const child of module.children) {
      if (!module.listed.some((listed) => listed.key === child.key)) {
        report(1, "FORM-045", `the Modules section does not list the child module [${child.key}]`);
      }
    }
    for (const listed of module.listed) {
      if (!module.children.some((child) => child.key === listed.key)) {
        report(listed.line, "FORM-032", `[${listed.key}] is not a child of this module`);
      }
    }
  }

  for (const module of modules) {
    const report = (line: number, rule: string, message: string) => reports.push({ file: module.file, line, rule, message });
    const used = new Set<string>();
    for (const { label, line } of module.uses) {
      if (label.startsWith("bare:")) {
        const id = label.slice(5);
        if (byKey.has(id.slice(0, id.lastIndexOf("-")))) report(line, "FORM-N07", `${id} is written outside square brackets: write [${id}]`);
        continue;
      }
      const isId = ID.test(label);
      const owner = byKey.get(isId ? label.slice(0, label.lastIndexOf("-")) : label);
      const target = targetOf(spec, module, label);
      if (target === null) {
        const why = !owner ? "no module has that key" : owner.retired.includes(label) ? "that ID is retired" : `${owner.key} declares no such ID`;
        if (!used.has(label)) report(line, "FORM-061", `[${label}] leads nowhere: ${why}`);
        used.add(label);
        continue;
      }
      if (isId && module.inForce && !owner!.inForce) report(line, "FORM-065", `[${label}] is in a module that is not in force`);
      if (used.has(label)) continue;
      used.add(label);
      const definition = module.definitions.get(label);
      const rule = !isId ? "FORM-064" : owner === module ? "FORM-063" : "FORM-062";
      if (!definition) report(line, rule, `[${label}] has no link definition: add \`[${label}]: ${target}\`, or run spec-spec fix`);
      else if (definition.target !== target) report(definition.line, rule, `the link definition for [${label}] is ${definition.target}, not ${target}`);
    }
    for (const [label, definition] of module.definitions) {
      if (!used.has(label) && (ID.test(label) || KEY.test(label))) {
        report(definition.line, "FORM-N08", `the link definition for [${label}] is not used`);
      }
    }
    const needed = neededKeys(spec, module);
    for (const key of needed) {
      if (!module.references.includes(key)) report(1, "FORM-013", `\`references\` does not list ${key}, which the body references`);
    }
    for (const key of module.references) {
      if (!needed.includes(key)) report(1, "FORM-013", `\`references\` lists ${key}, which the body does not reference`);
    }
    for (const row of module.rows) {
      if (row.kind !== "scenario") continue;
      const exercised = referencesIn(row.cells[row.cells.length - 1] ?? "").filter((label) => ID.test(label));
      if (!exercised.some((label) => kindOf(label) === "requirement" || kindOf(label) === "must-not")) {
        report(row.line, "FORM-041", `${row.id} exercises no requirement or must-not`);
      }
    }
  }
  reports.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return spec;
}

// -- fixing -----------------------------------------------------------------------

/**
 * Rewrites what can be derived from the rest of the spec: IDs for rows that have `?`,
 * the anchors of ID rows, the link definitions, `references`, and How to read this spec. Returns the files it changed.
 */
export function fixSpec(root: string): string[] {
  const changed: string[] = [];
  // First give IDs to the rows that have none and write How to read this spec, then read the spec again.
  for (const module of loadSpec(root).modules) {
    const lines = [...module.lines];
    const used = [...module.rows.map((row) => row.id), ...module.retired];
    for (const { line, kind } of module.pending) {
      const numbers = used.filter((id) => kindOf(id) === kind).map((id) => Number(id.slice(id.lastIndexOf("-") + 1).replace(/^\D/, "")));
      const id = `${module.key}-${MARK[kind]}${String(Math.max(0, ...numbers) + 1).padStart(MARK[kind] ? 2 : 3, "0")}`;
      used.push(id);
      lines[line - 1] = lines[line - 1]!.replace(/^(\s*\|\s*)\?(\s*\|)/, `$1${id}$2`);
    }
    if (!module.parent && module.version !== null) {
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
    const lines = [...module.lines];
    for (const row of module.rows) {
      lines[row.line - 1] = lines[row.line - 1]!.replace(DECLARATION_IN_LINE, '$1<a id="$2"></a>$2$3');
    }
    const drop = new Set<number>();
    for (const [label, definition] of module.definitions) {
      if (ID.test(label) || KEY.test(label)) drop.add(definition.line - 1);
    }

    // The front matter: put `references` where it was, or after `key`.
    const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
    const needed = neededKeys(spec, module);
    const ordered = [...module.references.filter((key) => needed.includes(key)), ...needed.filter((key) => !module.references.includes(key))];
    let at = lines.findIndex((line, index) => index < end && /^references\s*:/.test(line));
    if (at >= 0) {
      let after = at + 1;
      while (after < end && /^\s+\S|^-\s/.test(lines[after]!)) after++;
      for (let index = at; index < after; index++) drop.add(index);
    } else at = lines.findIndex((line, index) => index < end && /^key\s*:/.test(line)) + 1;
    const output: string[] = [];
    lines.forEach((line, index) => {
      if (index === at && ordered.length > 0 && end > 0) output.push(`references: [${ordered.join(", ")}]`);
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

/** The module tree, with what each module holds and every open question. */
export function outline(spec: Spec): string {
  const out: string[] = [];
  const show = (module: Module, depth: number) => {
    const of = (kind: Kind) => module.rows.filter((row) => row.kind === kind).length;
    const holds = [
      count(of("requirement"), "requirement"),
      count(of("must-not"), "must not", "must nots"),
      count(of("scenario"), "scenario"),
    ].filter((part) => !part.startsWith("0 "));
    const status = module.status !== "active" ? ` [${module.status}]` : !module.inForce ? " [not in force]" : "";
    out.push(`${"  ".repeat(depth)}${module.key}  ${module.title}${status}${holds.length ? `  (${holds.join(", ")})` : ""}`);
    for (const child of module.children) show(child, depth + 1);
  };
  for (const module of spec.modules) if (!module.parent) show(module, 0);
  const questions = spec.modules.flatMap((module) =>
    module.rows.filter((row) => row.kind === "question").map((row) => ({ row, module })),
  );
  out.push("", questions.length ? "Open questions:" : "No open questions.");
  for (const { row, module } of questions) {
    out.push(`  ${row.id}${module.inForce ? "" : " (not in force)"}  ${row.cells[0]}`, `    Until decided: ${row.cells[1]}`);
  }
  return out.join("\n");
}

/**
 * The files to read for work on one module: the module, the modules it references,
 * the modules above each of those, and the exhibits that any of them link to.
 */
export function closure(spec: Spec, key: string): string[] {
  const start = spec.modules.find((module) => module.key === key);
  if (!start) throw new SpecError(`the spec has no module with the key ${key}`);
  const seen: Module[] = [];
  const withAncestors = (module: Module | null | undefined) => {
    for (let at = module; at && !seen.includes(at); at = at.parent) seen.push(at);
  };
  withAncestors(start);
  for (const other of neededKeys(spec, start)) withAncestors(spec.modules.find((module) => module.key === other));
  return seen.flatMap((module) => [module.file, ...module.exhibits.map((exhibit) => resolve(module.dir, exhibit))]);
}

/** A row as one line of text. */
export function statement(row: Row): string {
  const cell = (name: string) => row.cells[row.columns.indexOf(name)] ?? "";
  if (row.kind === "term") return `${cell("Term")}: ${cell("Meaning")}`;
  if (row.kind === "scenario") return `Given ${cell("Given")}; when ${cell("When")}; expected ${cell("Expected")}`;
  if (row.kind === "question") return `${cell("Question")} Until decided: ${cell("Until decided")}`;
  return row.columns.includes("When") ? `When ${cell("When")}: ${cell("Requirement")}` : (row.cells[0] ?? "");
}

/** Everything that binds one module: its own rows, the rows above it, its Scope, and the rows it references. */
export function show(spec: Spec, key: string): string {
  const start = spec.modules.find((module) => module.key === key);
  if (!start) throw new SpecError(`the spec has no module with the key ${key}`);
  const out: string[] = [`${start.key}  ${start.title}${start.inForce ? "" : "  [not in force]"}`, "", start.description];
  const list = (title: string, rows: Row[]) => {
    if (rows.length === 0) return;
    out.push("", title);
    for (const row of rows) out.push(`  ${row.id}  ${statement(row)}`);
  };
  const of = (module: Module, ...kinds: Kind[]) => module.rows.filter((row) => kinds.includes(row.kind));
  let scoped: Module | null = start;
  while (scoped && !scoped.scope) scoped = scoped.parent;
  if (scoped?.scope) {
    out.push("", `Scope${scoped === start ? "" : ` (from ${scoped.key})`}`, `  Covers: ${scoped.scope.covers}`, `  Leaves: ${scoped.scope.leaves}`);
  }
  list("Terms", of(start, "term"));
  list("Requirements", of(start, "requirement"));
  list("Must not", of(start, "must-not"));
  list("Scenarios", of(start, "scenario"));
  list("Open questions", of(start, "question"));
  if (start.whys.length > 0) out.push("", "Why", ...start.whys.map((why) => `  ${why.rows.join(", ")}  ${why.why}`));
  const above: Module[] = [];
  for (let at = start.parent; at; at = at.parent) above.push(at);
  for (const module of above) list(`From ${module.key}, above this module`, of(module, "term", "requirement", "must-not", "scenario"));
  const mine = [start, ...above];
  const labels = [...new Set(start.rows.flatMap((row) => row.references))].filter((label) => ID.test(label));
  const others = labels.flatMap((label) => spec.modules.filter((m) => !mine.includes(m)).flatMap((m) => m.rows.filter((row) => row.id === label)));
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
          const owner = spec.modules.find((module) => module.key === id.slice(0, id.lastIndexOf("-")));
          if (!owner) continue;
          const exists = owner.rows.some((row) => row.id === id);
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
  const binding = spec.modules.filter((module) => module.inForce).flatMap((module) => module.rows.filter((row) => ["requirement", "must-not", "scenario"].includes(row.kind)));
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
 * exhibits beside it at the paths they have in the spec. Each module keeps its text; its
 * title gains an anchor named by its key, and every reference becomes a link within the file.
 * Returns the files written, the Markdown file first.
 */
export function compileSpec(spec: Spec, out: string): string[] {
  if (spec.reports.length > 0) throw new SpecError("the spec breaks the standard, so it is not compiled: run spec-spec check");
  const root = resolve(spec.root);
  const target = resolve(out);
  if (target === root || target.startsWith(root + sep)) throw new SpecError("the compiled spec cannot be written inside the spec");
  const file = join(target, "SPEC.md");
  if (existsSync(file) && readText(file).startsWith("---")) throw new SpecError(`${file} is a module of a spec, and is not overwritten`);

  const path = (to: string) => relative(root, to).split(sep).join("/");
  const inside = (to: string) => {
    const at = path(to);
    if (at.startsWith("..")) throw new SpecError(`${to} is outside the spec, so it cannot be compiled with it`);
    return at;
  };
  const copies = new Map<string, string>(); // from a file or directory of the spec, to its place in `out`
  const labels = new Map<string, string>();
  const body: string[] = [`<!-- Compiled by spec-spec from ${count(spec.modules.length, "module")}. Change the modules, not this file. -->`];

  for (const module of spec.modules) {
    const exhibits = join(module.dir, "exhibits");
    if (existsSync(exhibits)) copies.set(exhibits, join(target, inside(exhibits)));
    const link = (to: string) => {
      const [name, fragment] = to.split("#");
      if (!name || /^[a-z][a-z0-9+.-]*:/i.test(name)) return to;
      const from = resolve(module.dir, name);
      copies.set(from, join(target, inside(from)));
      return path(from) + (fragment === undefined ? "" : `#${fragment}`);
    };
    for (const [label, definition] of module.definitions) {
      labels.set(label, ID.test(label) || KEY.test(label) ? `#${label}` : link(definition.target));
    }

    const lines = module.lines.slice(frontMatter(module.lines.join("\n")).end + 1);
    const text: string[] = [];
    let inFence = false;
    let titled = false;
    for (const line of lines) {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      if (inFence || /^\s*(```|~~~)/.test(line)) {
        text.push(line);
      } else if (DEFINITION.test(line)) {
        continue;
      } else if (!titled && line.startsWith("# ")) {
        titled = true;
        const notes = [`Module \`${module.key}\``, `\`${path(module.file)}\``];
        if (module.parent) notes.push(`part of [${module.parent.key}]`);
        if (module.status !== "active") notes.push(`status: ${module.status}`);
        else if (!module.inForce) notes.push("not in force");
        text.push(`# <a id="${module.key}"></a>${line.slice(2)}`, "", notes.join(" · "));
        if (module.parent) labels.set(module.parent.key, `#${module.parent.key}`);
      } else {
        text.push(line.replace(/\]\(([^)\s]+)\)/g, (_, to: string) => `](${link(to)})`));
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
  const path = (file: string) => relative(spec.root, file).split(sep).join("/");
  return {
    "spec-spec": spec.version,
    modules: spec.modules.map((module) => ({
      key: module.key,
      path: path(module.file),
      parent: module.parent?.key ?? null,
      status: module.status,
      inForce: module.inForce,
      title: module.title,
      description: module.description,
      references: module.references,
      retired: module.retired,
      scope: module.scope,
      why: module.whys.map((why) => ({ rows: why.rows, why: why.why })),
      rows: module.rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        group: row.group,
        line: row.line,
        cells: Object.fromEntries(row.columns.map((column, index) => [column, row.cells[index] ?? ""])),
        references: row.references,
      })),
    })),
  };
}
