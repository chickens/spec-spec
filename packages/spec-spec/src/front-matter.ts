/** Front matter: reading it (STRUCT-020) and checking its fields (STRUCT-021 to STRUCT-024). */

import { isMap, isScalar, LineCounter, parseDocument } from "yaml";
import { LATITUDES, STATUSES } from "./model.ts";
import type { Severity } from "./model.ts";
import { ID_RE, KEY_RE, VERSION_RE } from "./patterns.ts";

/** The fields the standard defines. Any other field is an extension (STRUCT-023). */
export const KNOWN_FIELDS: readonly string[] = [
  "spec-spec", "key", "status", "latitude", "owners", "uses", "version", "portable", "origin", "retired",
];

/** Keys that read as other well-known identifiers once a number follows them (STRUCT-022). */
const LOOKALIKE_KEYS = new Set(["UTF", "SHA", "ISO", "RFC", "TLS", "SSL", "HTTP", "CVE", "BCP", "IEEE", "ECMA", "MD"]);

export interface FrontMatter {
  fields: Map<string, unknown>;
  /** The line of each field, counted from the top of the file. */
  where: Map<string, number>;
  /** Index of the line that closes the front matter. */
  end: number;
  /** What could not be read. */
  problems: { line: number; message: string }[];
}

export interface FieldProblem {
  line: number;
  severity: Severity;
  cites: string;
  message: string;
}

/** Read the front matter at the top of a document, or return null if it has none. */
export function parseFrontMatter(lines: readonly string[]): FrontMatter | null {
  if (lines.length === 0 || lines[0]!.trimEnd() !== "---") return null;
  const end = lines.findIndex((line, index) => index > 0 && line.trimEnd() === "---");
  if (end < 0) return null;

  const fields = new Map<string, unknown>();
  const where = new Map<string, number>();
  const problems: FrontMatter["problems"] = [];
  const counter = new LineCounter();
  const document = parseDocument(lines.slice(1, end).join("\n"), { lineCounter: counter, version: "1.2" });
  // The YAML starts on the second line of the file.
  const lineOf = (offset: number): number => counter.linePos(offset).line + 1;

  for (const error of document.errors) {
    problems.push({
      line: error.linePos ? error.linePos[0].line + 1 : 2,
      message: `is not valid YAML: ${error.message.split("\n")[0]}`,
    });
  }
  const contents = document.contents;
  if (contents !== null && !isMap(contents)) {
    problems.push({ line: 2, message: "has to be a mapping of field names to values" });
  } else if (contents !== null) {
    for (const pair of contents.items) {
      const key = pair.key;
      if (!isScalar(key) || typeof key.value !== "string") {
        problems.push({ line: 2, message: "has a field whose name is not a string" });
        continue;
      }
      if (fields.has(key.value)) continue; // the parser has already reported the repeat
      const value = pair.value as { toJS(doc: unknown): unknown } | null;
      fields.set(key.value, value === null ? null : value.toJS(document));
      where.set(key.value, key.range ? lineOf(key.range[0]) : 2);
    }
  }
  return { fields, where, end, problems };
}

/** Check the fields of one module's front matter against the standard. */
export function checkFields(frontMatter: FrontMatter): FieldProblem[] {
  const { fields, where } = frontMatter;
  const problems: FieldProblem[] = frontMatter.problems.map(({ line, message }) => ({
    line, severity: "error", cites: "STRUCT-021", message: `front matter ${message}`,
  }));
  const bad = (name: string, message: string, cites = "STRUCT-021"): void => {
    problems.push({ line: where.get(name) ?? 1, severity: "error", cites, message: `\`${name}\` ${message}` });
  };
  const warn = (name: string, message: string, cites: string): void => {
    problems.push({ line: where.get(name) ?? 1, severity: "warning", cites, message });
  };

  const string = (name: string, rule: { pattern?: RegExp; choices?: readonly string[] } = {}): void => {
    const value = fields.get(name);
    if (typeof value === "number") {
      bad(name, `is read by YAML as the number ${value}, not as a string; put it in quotes`, "STRUCT-024");
    } else if (typeof value !== "string") {
      bad(name, `has to be a string, and is ${describe(value)}`);
    } else if (value === "") {
      bad(name, "is empty");
    } else if (rule.pattern && !rule.pattern.test(value)) {
      bad(name, `is ${JSON.stringify(value)}, which does not have the required form`);
    } else if (rule.choices && !rule.choices.includes(value)) {
      bad(name, `is ${JSON.stringify(value)}; it has to be one of: ${rule.choices.join(", ")}`);
    }
  };
  const strings = (name: string, pattern?: RegExp): void => {
    const value = fields.get(name);
    if (!Array.isArray(value)) {
      bad(name, `has to be a list, and is ${describe(value)}`);
      return;
    }
    for (const item of value) {
      if (typeof item === "number") {
        bad(name, `contains ${item}, which YAML reads as a number; put it in quotes`, "STRUCT-024");
      } else if (typeof item !== "string" || item === "") {
        bad(name, "has to be a list of strings, none of them empty");
      } else if (pattern && !pattern.test(item)) {
        bad(name, `contains ${JSON.stringify(item)}, which does not have the required form`);
      }
    }
    if (new Set(value).size !== value.length) bad(name, "lists the same value more than once");
  };

  if (!fields.has("key")) {
    problems.push({ line: 1, severity: "error", cites: "STRUCT-021", message: "front matter has no `key`" });
  } else {
    string("key", { pattern: KEY_RE });
    const key = fields.get("key");
    if (typeof key === "string" && LOOKALIKE_KEYS.has(key)) {
      warn("key", `IDs with the key \`${key}\` can be mistaken for other well-known identifiers`, "STRUCT-022");
    }
  }
  if (fields.has("spec-spec")) string("spec-spec", { pattern: VERSION_RE });
  if (fields.has("status")) string("status", { choices: STATUSES });
  if (fields.has("latitude")) string("latitude", { choices: LATITUDES });
  if (fields.has("owners")) strings("owners");
  if (fields.has("uses")) strings("uses", KEY_RE);
  if (fields.has("version")) string("version");
  if (fields.has("origin")) string("origin");
  if (fields.has("retired")) strings("retired", ID_RE);
  if (fields.has("portable") && typeof fields.get("portable") !== "boolean") {
    bad("portable", `has to be \`true\` or \`false\`, and is ${describe(fields.get("portable"))}`);
  }
  if (fields.get("portable") === true && !fields.has("version")) {
    bad("portable", "is set, so the module has to have a `version`", "REUSE-004");
  }

  for (const [name, value] of fields) {
    if (KNOWN_FIELDS.includes(name)) continue;
    const simple =
      typeof value === "string" ||
      typeof value === "boolean" ||
      (Array.isArray(value) && value.every((item) => typeof item === "string"));
    if (!simple) bad(name, "has to be a string, a boolean or a list of strings", "STRUCT-023");
    if (!name.startsWith("x-")) {
      warn(
        name,
        `\`${name}\` is not a field of the standard; a name that begins with \`x-\` is safe from later versions`,
        "STRUCT-023",
      );
    }
  }
  return problems;
}

function describe(value: unknown): string {
  if (value === null || value === undefined) return "empty";
  if (Array.isArray(value)) return "a list";
  if (typeof value === "object") return "a mapping";
  if (typeof value === "number") return `the number ${value}`;
  return JSON.stringify(value);
}
