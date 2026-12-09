/**
 * The result of `coverage`, written in formats that other tools read: JUnit XML, which tools for test results show, and LCOV and Cobertura XML, which tools for code coverage show.
 * In each, a requirement stands for a test or a line: it passes, or is covered, when something cites it.
 */
import { dirname } from "node:path";
import { pathFrom, requirements, statement, type Citation, type Coverage, type Module, type Row, type Spec } from "./spec.ts";

export interface ReportOptions {
  /** The directory that the paths in the report are written from. */
  from: string;
  /** Whether a requirement passes only when a test cites it, or a citation says that it needs no test. Without this, a citation anywhere is enough. */
  requireTests: boolean;
}

interface Entry {
  row: Row;
  places: Citation[];
  /** How many of the places count: the citations, or the ones in tests when tests are required. None counts for a requirement that is marked as not met. */
  hits: number;
  /** The reasons that the marks give for a requirement that is marked as not met, or null for any other. Such a requirement is skipped: it neither passes nor fails. */
  notMet: string | null;
}

interface Group {
  module: Module;
  /** The path of the module's file, with forward slashes. */
  file: string;
  entries: Entry[];
}

/** Each module that has requirements, among the modules that were counted, with what cites each of them. */
function groups(result: Coverage, options: ReportOptions): Group[] {
  const all = requirements(result, true);
  return result.modules.flatMap((module) => {
    const entries = all
      .filter((entry) => entry.module === module)
      .map(({ row, places, state }): Entry => {
        const cites = places.filter((place) => place.mark !== "not met");
        const counted = options.requireTests && !cites.some((place) => place.mark === "needs no test") ? cites.filter((place) => place.test) : cites;
        const reasons = places.filter((place) => place.mark === "not met").map((place) => place.reason);
        return state === "not met" ? { row, places, hits: 0, notMet: reasons.join("; ") } : { row, places, hits: counted.length, notMet: null };
      });
    return entries.length > 0 ? [{ module, file: pathFrom(options.from, module.file), entries }] : [];
  });
}

/** A text as it is written inside XML, in an element or in an attribute. Characters that XML does not allow are left out. */
const xml = (text: string): string =>
  text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const placeOf = (from: string, place: Citation): string => `${pathFrom(from, place.file)}:${place.line}${place.mark ? ` (${place.mark}) ${place.reason}` : place.test ? " (test)" : ""}`;

/**
 * JUnit XML: a test suite for each module and a test case for each requirement. A requirement that nothing cites fails, and so does one that no test cites when tests are required.
 * A requirement that the code marks as not met is a skipped case, with the reason. A wrong citation, such as one of a row that is not in the spec, is a failed case in a suite of its own.
 */
export function junit(spec: Spec, result: Coverage, options: ReportOptions): string {
  const suites = groups(result, options).map(({ module, file, entries }) => {
    const name = module.title || module.path;
    const cases = entries.map(({ row, places, hits, notMet }) => {
      const where = places.map((place) => placeOf(options.from, place)).join("\n");
      const open = `    <testcase classname="${xml(module.key)}" name="${xml(`${row.id}: ${statement(row)}`)}" file="${xml(file)}" line="${row.line}" time="0">`;
      if (notMet !== null) return `${open}\n      <skipped message="${xml(`${row.id} is marked as not met: ${notMet}`)}">${xml(where)}</skipped>\n    </testcase>`;
      if (hits > 0) return `${open}\n      <system-out>${xml(where)}</system-out>\n    </testcase>`;
      const [type, message] = places.length === 0 ? ["not cited", `Nothing cites ${row.id}`] : ["no test", `No test cites ${row.id}`];
      return `${open}\n      <failure type="${type}" message="${xml(message)}">${xml([`${file}:${row.line}`, where].filter(Boolean).join("\n"))}</failure>\n    </testcase>`;
    });
    const skipped = entries.filter((entry) => entry.notMet !== null).length;
    const failures = entries.filter((entry) => entry.hits === 0).length - skipped;
    return { tests: entries.length, failures, skipped, text: `  <testsuite name="${xml(name)}" file="${xml(file)}" tests="${entries.length}" failures="${failures}" errors="0" skipped="${skipped}" time="0">\n${cases.join("\n")}\n  </testsuite>` };
  });
  const wrong = result.citations.filter((citation) => citation.problem);
  if (wrong.length > 0) {
    const cases = wrong.map((citation) => {
      const place = `${pathFrom(options.from, citation.file)}:${citation.line}`;
      const message = `${citation.id} ${citation.problem}`;
      return `    <testcase classname="citations" name="${xml(`${place} cites ${citation.id}`)}" file="${xml(pathFrom(options.from, citation.file))}" line="${citation.line}" time="0">\n      <failure type="wrong citation" message="${xml(message)}">${xml(place)}</failure>\n    </testcase>`;
    });
    suites.push({ tests: wrong.length, failures: wrong.length, skipped: 0, text: `  <testsuite name="Citations" tests="${wrong.length}" failures="${wrong.length}" errors="0" skipped="0" time="0">\n${cases.join("\n")}\n  </testsuite>` });
  }
  const sum = (pick: (suite: (typeof suites)[number]) => number): number => suites.reduce((total, suite) => total + pick(suite), 0);
  const head = `<testsuites name="${xml(spec.index.title || "spec")}" tests="${sum((suite) => suite.tests)}" failures="${sum((suite) => suite.failures)}" errors="0" skipped="${sum((suite) => suite.skipped)}" time="0">`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n${head}\n${suites.map((suite) => `${suite.text}\n`).join("")}</testsuites>\n`;
}

/**
 * LCOV: a record for each module's file, in which the line of each requirement is a line that can be covered, and the number of places that cite it is how many times it was run.
 * Each requirement is also a function, named by its ID.
 */
export function lcov(_spec: Spec, result: Coverage, options: ReportOptions): string {
  return groups(result, options)
    .map(({ file, entries }) => {
      const covered = entries.filter((entry) => entry.hits > 0).length;
      return [
        "TN:",
        `SF:${file}`,
        ...entries.map(({ row }) => `FN:${row.line},${row.id}`),
        ...entries.map(({ row, hits }) => `FNDA:${hits},${row.id}`),
        `FNF:${entries.length}`,
        `FNH:${covered}`,
        ...entries.map(({ row, hits }) => `DA:${row.line},${hits}`),
        `LF:${entries.length}`,
        `LH:${covered}`,
        "end_of_record",
        "",
      ].join("\n");
    })
    .join("");
}

/** Cobertura XML: a package for each directory, a class for each module, and in it the line of each requirement with the number of places that cite it. */
export function cobertura(_spec: Spec, result: Coverage, options: ReportOptions): string {
  const all = groups(result, options);
  const rate = (entries: readonly Entry[]): string => (entries.length === 0 ? "1" : String(Math.round((entries.filter((entry) => entry.hits > 0).length / entries.length) * 10_000) / 10_000));
  const packages = [...new Set(all.map((group) => dirname(group.file)))].map((dir) => {
    const inside = all.filter((group) => dirname(group.file) === dir);
    const classes = inside.map(({ module, file, entries }) => {
      const line = ({ row, hits }: Entry): string => `<line number="${row.line}" hits="${hits}"/>`;
      const methods = entries.map((entry) => `            <method name="${xml(entry.row.id)}" signature="" line-rate="${entry.hits > 0 ? 1 : 0}" branch-rate="0">\n              <lines>${line(entry)}</lines>\n            </method>\n`);
      const lines = entries.map((entry) => `            ${line(entry)}\n`);
      return `        <class name="${xml(module.title || module.path)}" filename="${xml(file)}" line-rate="${rate(entries)}" branch-rate="0" complexity="0">\n          <methods>\n${methods.join("")}          </methods>\n          <lines>\n${lines.join("")}          </lines>\n        </class>\n`;
    });
    return `    <package name="${xml(dir)}" line-rate="${rate(inside.flatMap((group) => group.entries))}" branch-rate="0" complexity="0">\n      <classes>\n${classes.join("")}      </classes>\n    </package>\n`;
  });
  const entries = all.flatMap((group) => group.entries);
  const covered = entries.filter((entry) => entry.hits > 0).length;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE coverage SYSTEM "http://cobertura.sourceforge.net/xml/coverage-04.dtd">',
    `<coverage line-rate="${rate(entries)}" branch-rate="0" lines-covered="${covered}" lines-valid="${entries.length}" branches-covered="0" branches-valid="0" complexity="0" version="spec-spec" timestamp="${Date.now()}">`,
    "  <sources>",
    `    <source>${xml(options.from)}</source>`,
    "  </sources>",
    "  <packages>",
    `${packages.join("")}  </packages>`,
    "</coverage>",
    "",
  ].join("\n");
}
