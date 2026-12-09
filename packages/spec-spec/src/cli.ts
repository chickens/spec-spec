#!/usr/bin/env node
/** The `spec-spec` command. */

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { changes, specAt, type Placed } from "./changes.ts";
import { changesData, checkData, coverageData, listed, placesOf, showData, totals, type Listing } from "./data.ts";
import { cobertura, junit, lcov } from "./reports.ts";
import { buildSpec, coverage, findRoot, formatSpec, loadSpec, moduleNamed, rowsAround, show as showSpec, SpecError, statement, SUPPORTED_VERSIONS, type Citation, type Kind, type State } from "./spec.ts";

const USAGE = `spec-spec: read and check specs written to the Spec Spec

Usage:
  spec-spec check [dir]          Report where the spec breaks the standard
  spec-spec format [dir]         Write the anchors, the lists under References
                                 and the link definitions into the spec files,
                                 then check
  spec-spec show [name] [dir]    Print everything that applies to one module,
                                 named by its key or by its path in the spec,
                                 or one row, named by its ID, with the rows it
                                 references and the rows that reference it.
                                 Without a name, or with a spec folder alone,
                                 list the modules
  spec-spec coverage <path>...   List each requirement with the places in the
                                 code and tests that cite it, and mark the ones
                                 that nothing cites, that no test cites, or
                                 that the code marks as not met
      --not-cited                List only the requirements that nothing cites
      --no-test                  List only the requirements that code cites and
                                 no test does
      --not-met                  List only the requirements that the code marks
                                 as not met
      --cites-nothing            List only the files, among those read, that
                                 cite no row. With several of these four
                                 options, list what each of them lists
      --module <name>            Count only the requirements of one module,
                                 named by its key or its path. Give the option
                                 again for each further module
      --no-lines                 Leave out the line numbers and list each file
                                 once, so that the output can be kept in a
                                 file and compared with a later run
      --junit <file>             Also write the result as JUnit XML, with a
                                 test case for each requirement
      --lcov <file>              Also write it as LCOV, with the line of each
                                 requirement covered when it is cited
      --cobertura <file>         Also write it as Cobertura XML
      --require-tests            In those files, count a requirement only
                                 when a test cites it
  spec-spec diff <revision> [path]...
                                 List the rows whose words changed since a git
                                 revision while the ID stayed, and the rows
                                 that were added and removed, each with the
                                 places under the paths that cite it
  spec-spec build <out> [dir]    Write the whole spec into the directory <out> as
                                 one Markdown file, with the files it links to

  dir is the spec folder, which holds the index, SPEC.md. Without it,
  spec-spec looks in the current directory, then in ./spec, then in the
  directories above.
  show, coverage and diff also read a folder whose SPEC.md was written by build.

Options:
  --json         With check, show, coverage and diff: print the result as JSON
  -h, --help     Show this help
  -v, --version  Show the version of this tool and of the standard it supports

Exit status: 0 if all is well, 1 if the spec breaks the standard or a citation
is wrong, 2 if the command cannot be carried out.
`;

/** The version of the tool, set when it is built into one executable file. */
declare const SPEC_SPEC_VERSION: string | undefined;

/** Raised for a command line that cannot be acted on. */
class UsageError extends Error {}

/** The formats that `coverage` can write its result in, by the option that asks for each. */
const REPORTS = { "--junit": junit, "--lcov": lcov, "--cobertura": cobertura };
type Format = keyof typeof REPORTS;

/** The options of `coverage` that list only the requirements in one state. */
const ONLY: Record<string, State> = { "--not-cited": "not cited", "--no-test": "no test", "--not-met": "not met" };

/** The options that each command takes: the ones that stand alone, and the ones that are followed by a value. */
const OPTIONS: Record<string, { flags: string[]; valued: string[] }> = {
  check: { flags: ["--json"], valued: [] },
  format: { flags: [], valued: [] },
  show: { flags: ["--json"], valued: [] },
  coverage: { flags: ["--json", ...Object.keys(ONLY), "--cites-nothing", "--no-lines", "--require-tests"], valued: [...Object.keys(REPORTS), "--module"] },
  diff: { flags: ["--json"], valued: [] },
  build: { flags: [], valued: [] },
};

/** Takes the options of a command out of its arguments. A value follows its option as the next argument, or after `=`. Nothing after `--` is an option. */
function options(command: string, argv: string[]): { rest: string[]; flags: Set<string>; values: Map<string, string[]> } {
  const allowed = OPTIONS[command] ?? { flags: [], valued: [] };
  const rest: string[] = [];
  const flags = new Set<string>();
  const values = new Map<string, string[]>();
  for (let at = 0; at < argv.length; at++) {
    if (argv[at] === "--") {
      rest.push(...argv.slice(at + 1));
      break;
    }
    const [name, given] = argv[at]!.split(/=(.*)/s) as [string, string | undefined];
    if (!name.startsWith("-")) rest.push(argv[at]!);
    else if (allowed.flags.includes(name) && given === undefined) flags.add(name);
    else if (allowed.valued.includes(name)) {
      const value = given ?? argv[++at];
      if (!value || value.startsWith("-")) throw new UsageError(`${name} needs ${name === "--module" ? "the key or the path of a module" : "the file to write"}`);
      values.set(name, [...(values.get(name) ?? []), value]);
    } else throw new UsageError(`unknown option ${argv[at]}`);
  }
  return { rest, flags, values };
}

/** A path as it is printed: from the current directory, with forward slashes on every system, so that output that is kept compares equal. */
const show = (file: string): string => relative(process.cwd(), file).split(sep).join("/") || ".";
const write = (text: string): void => void process.stdout.write(text + "\n");
const json = (data: unknown): void => write(JSON.stringify(data, null, 2));
const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** A place as one line: its file and line, then its mark and reason, or that it is in a test. */
const place = (citation: Citation, lines = true): string =>
  `${show(citation.file)}${lines ? `:${citation.line}` : ""}${citation.mark ? `  (${citation.mark}) ${citation.reason}` : citation.test ? "  (test)" : ""}`;

/** Checks the spec, and prints each place where it breaks the standard. */
function check(root: string, asJson: boolean): number {
  const spec = loadSpec(root);
  if (spec.built) throw new SpecError(`${show(join(spec.root, "SPEC.md"))} was written by spec-spec build, and is not checked: check the modules it was built from`);
  const failures = spec.reports.length;
  if (asJson) {
    json(checkData(spec, process.cwd()));
    return failures > 0 ? 1 : 0;
  }
  for (const report of spec.reports) write(`${show(report.file)}:${report.line}: ${report.message} [${report.rule}]`);
  const all = spec.modules.flatMap((module) => module.rows);
  const open = all.filter((row) => row.kind === "question").length;
  write(`${spec.modules.length} ${spec.modules.length === 1 ? "module" : "modules"}, ${all.length} ${all.length === 1 ? "row" : "rows"}, ${open} open ${open === 1 ? "question" : "questions"}: ${failures === 0 ? "no failures" : failures === 1 ? "1 failure" : `${failures} failures`}`);
  return failures > 0 ? 1 : 0;
}

/** Whether a path is a spec folder, or a directory that holds one named `spec`. */
function isSpecFolder(path: string): boolean {
  if (!statSync(path, { throwIfNoEntry: false })?.isDirectory()) return false;
  try {
    const root = findRoot(path);
    return root === resolve(path) || root === join(resolve(path), "spec");
  } catch (error) {
    if (error instanceof SpecError) return false;
    throw error;
  }
}

/** Whether a name is the key or the path of a module of the spec that is found from the current directory. */
function isModuleHere(name: string): boolean {
  try {
    moduleNamed(loadSpec(findRoot(".")), name);
    return true;
  } catch (error) {
    if (error instanceof SpecError) return false;
    throw error;
  }
}

const A_KIND: Record<Kind, string> = { requirement: "a requirement", term: "a term", question: "an open question" };

function main(argv: string[]): number {
  if (argv.length === 0 || argv.includes("-h") || argv.includes("--help")) {
    process.stdout.write(USAGE);
    return argv.length === 0 ? 2 : 0;
  }
  if (argv.includes("-v") || argv.includes("--version")) {
    const version = typeof SPEC_SPEC_VERSION === "string" ? SPEC_SPEC_VERSION : JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
    write(`spec-spec ${version} (Spec Spec ${SUPPORTED_VERSIONS.join(", ")})`);
    return 0;
  }
  const at = argv.findIndex((arg) => !arg.startsWith("-"));
  if (at < 0) throw new UsageError(`unknown option ${argv[0]}`);
  const command = argv[at]!;
  const { rest, flags, values } = options(command, [...argv.slice(0, at), ...argv.slice(at + 1)]);
  const asJson = flags.has("--json");
  const root = (given: number) => {
    if (rest.length > given + 1) throw new UsageError(`too many arguments for ${command}`);
    return findRoot(rest[given] ?? ".");
  };
  switch (command) {
    case "check":
      return check(root(0), asJson);
    case "format": {
      const dir = root(0);
      for (const file of formatSpec(dir)) write(`formatted ${show(file)}`);
      return check(dir, false);
    }
    case "show": {
      // One argument that is a spec folder, and not a module of the spec found from here, is the folder whose modules are listed.
      const alone = rest.length === 1 && isSpecFolder(rest[0]!) && !isModuleHere(rest[0]!);
      const spec = loadSpec(alone ? findRoot(rest[0]!) : root(1));
      const name = alone ? undefined : rest[0];
      if (asJson) json(showData(spec, name, process.cwd()));
      else write(showSpec(spec, name));
      return 0;
    }
    case "coverage": {
      if (rest.length === 0) throw new UsageError("coverage needs at least one file or directory to scan");
      const files = new Map<Format, string>();
      for (const name of Object.keys(REPORTS) as Format[]) if (values.has(name)) files.set(name, values.get(name)!.at(-1)!);
      const requireTests = flags.has("--require-tests");
      if (requireTests && files.size === 0) throw new UsageError("--require-tests applies to a file that is written: give --junit, --lcov or --cobertura with it");
      const spec = loadSpec(findRoot("."));
      const result = coverage(spec, rest, { modules: values.get("--module") });
      const only = new Set(Object.entries(ONLY).flatMap(([name, state]) => (flags.has(name) ? [state] : [])));
      // Tests are not required: a row is marked for the test it lacks only once a test cites a row.
      // Asking for the rows with no test marks them even then.
      const listing: Listing = { from: process.cwd(), only, citesNothing: flags.has("--cites-nothing"), noTest: only.has("no test") || result.tests, lines: !flags.has("--no-lines") };
      for (const [name, file] of files) {
        mkdirSync(dirname(resolve(file)), { recursive: true });
        writeFileSync(file, REPORTS[name](spec, result, { from: process.cwd(), requireTests }));
      }
      const sum = totals(result, listing.noTest);
      if (asJson) {
        json(coverageData(result, listing));
        return sum.wrongCitations > 0 ? 1 : 0;
      }
      // The map: each requirement, with the places that cite it or mark it. A place in a file that holds tests is marked.
      for (const entry of listed(result, listing)) {
        write(`${entry.row.id}  ${statement(entry.row)}`);
        for (const citation of placesOf(entry.places, listing.lines)) write(`  ${place(citation, listing.lines)}`);
        if (entry.state === "not cited" || entry.state === "no test") write(`  (${entry.state})`);
      }
      const wrong = placesOf(result.citations.filter((citation) => citation.problem), listing.lines);
      for (const citation of wrong) write(`${show(citation.file)}${listing.lines ? `:${citation.line}` : ""}: cites ${citation.id}, which ${citation.problem}`);
      if (listing.citesNothing) for (const file of result.silent) write(show(file));
      write(`${sum.cited} of ${sum.rows} rows are cited${sum.tested === null ? "" : `, ${sum.tested} by a test`}${sum.notMet > 0 ? `, ${sum.notMet} not met` : ""}; ${count(sum.wrongCitations, "wrong citation")}`);
      if (listing.citesNothing) write(`${sum.filesThatCiteNothing} of ${count(sum.files, "file")} ${sum.filesThatCiteNothing === 1 ? "cites" : "cite"} nothing`);
      return sum.wrongCitations > 0 ? 1 : 0;
    }
    case "diff": {
      if (!rest[0]) throw new UsageError("diff needs a git revision to compare with, such as HEAD or main");
      const spec = loadSpec(findRoot("."));
      const earlier = specAt(spec.root, rest[0]);
      const found = changes(spec, earlier.spec, earlier.top);
      // The IDs of rows that were removed are looked for as well: a place that still cites one is a wrong citation now.
      const citations = rest.length > 1 ? coverage(spec, rest.slice(1), { also: new Set(found.removed.map((entry) => entry.row.id)) }).citations : [];
      if (asJson) {
        json(changesData(spec, earlier, found, citations, process.cwd()));
        return 0;
      }
      const print = (entry: Placed, mark: string, was?: Placed) => {
        write(`${entry.row.id}  ${statement(entry.row)}`);
        if (was) write(`  was${was.row.kind === entry.row.kind ? "" : ` ${A_KIND[was.row.kind]}`}  ${statement(was.row)}`);
        if (was) for (const other of rowsAround(spec, entry.row).referencedBy) write(`  referenced by ${other.row.id}`);
        for (const citation of citations.filter((other) => other.id === entry.row.id)) write(`  ${place(citation)}`);
        write(`  (${mark})`);
      };
      for (const entry of found.changed) print(entry, "changed", entry.was);
      for (const entry of found.added) print(entry, "added");
      for (const entry of found.removed) print(entry, "removed");
      write(`${count(found.changed.length, "row")} changed, ${found.added.length} added, ${found.removed.length} removed since ${rest[0]}`);
      return 0;
    }
    case "build": {
      if (!rest[0]) throw new UsageError("build needs a directory to write to");
      const spec = loadSpec(root(1));
      const others = buildSpec(spec, rest[0]).length - 1;
      write(`built ${spec.modules.length} modules into ${join(rest[0], "SPEC.md")}${others > 0 ? ", with the files it links to" : ""}`);
      return 0;
    }
    default:
      throw new UsageError(`unknown command ${command}`);
  }
}

// A reader that stops early, such as `head`, closes the pipe. That is not a failure of the tool.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code !== "EPIPE") throw error;
});

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof SpecError || error instanceof UsageError)) throw error;
  process.stderr.write(`spec-spec: ${error.message}\n`);
  if (error instanceof UsageError) process.stderr.write("Try spec-spec --help\n");
  process.exitCode = 2;
}
