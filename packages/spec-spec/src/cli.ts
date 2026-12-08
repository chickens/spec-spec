#!/usr/bin/env node
/** The `spec-spec` command. */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { cobertura, junit, lcov } from "./reports.ts";
import { buildSpec, coverage, findRoot, formatSpec, loadSpec, show as showModule, SpecError, statement, SUPPORTED_VERSIONS } from "./spec.ts";

const USAGE = `spec-spec: read and check specs written to the Spec Spec

Usage:
  spec-spec check [dir]          Report where the spec breaks the standard
  spec-spec format [dir]         Write the anchors, the lists under References
                                 and the link definitions into the spec files,
                                 then check
  spec-spec show <KEY> [dir]     Print everything that applies to one module,
                                 named by its key or by its path in the spec
  spec-spec coverage <path>...   List each row with the places in the code and
                                 tests that cite it, and mark the rows that
                                 nothing cites or that no test cites
      --junit <file>             Also write the result as JUnit XML, with a
                                 test case for each requirement
      --lcov <file>              Also write it as LCOV, with the line of each
                                 requirement covered when it is cited
      --cobertura <file>         Also write it as Cobertura XML
      --not-cited                List only the requirements that nothing cites
      --no-test                  List only the requirements that code cites and
                                 no test does. With --not-cited, list both
      --require-tests            In those files, count a requirement only
                                 when a test cites it
  spec-spec build <out> [dir]    Write the whole spec into the directory <out> as
                                 one Markdown file, with the files it links to

  dir is the spec folder, which holds the index, SPEC.md. Without it,
  spec-spec looks in the current directory, then in ./spec, then in the
  directories above.
  show and coverage also read a folder whose SPEC.md was written by build.

Options:
  -h, --help     Show this help
  -v, --version  Show the version of this tool and of the standard it supports

Exit status: 0 if all is well, 1 if the spec breaks the standard, 2 if it cannot be read.
`;

/** The version of the tool, set when it is built into one executable file. */
declare const SPEC_SPEC_VERSION: string | undefined;

/** Raised for a command line that cannot be acted on. */
class UsageError extends Error {}

/** The formats that `coverage` can write its result in, by the option that asks for each. */
const REPORTS = { "--junit": junit, "--lcov": lcov, "--cobertura": cobertura };
type Format = keyof typeof REPORTS;

/** The options of `coverage` that list only the requirements that lack something, with the mark that each one keeps. */
const ONLY = { "--not-cited": "(not cited)", "--no-test": "(no test)" };
type Mark = (typeof ONLY)[keyof typeof ONLY];

/** Takes the options of `coverage` out of its arguments: the file to write for each format, whether tests are required, and the marks to list. */
function coverageOptions(argv: string[]): { rest: string[]; files: Map<Format, string>; requireTests: boolean; only: Set<Mark> } {
  const rest: string[] = [];
  const files = new Map<Format, string>();
  const only = new Set<Mark>();
  let requireTests = false;
  for (let at = 0; at < argv.length; at++) {
    const [name, given] = argv[at]!.split(/=(.*)/s) as [string, string | undefined];
    if (name === "--require-tests" && given === undefined) requireTests = true;
    else if (name in ONLY && given === undefined) only.add(ONLY[name as keyof typeof ONLY]);
    else if (name in REPORTS) {
      const file = given ?? argv[++at];
      if (!file || file.startsWith("-")) throw new UsageError(`${name} needs the file to write`);
      files.set(name as Format, file);
    } else rest.push(argv[at]!);
  }
  if (requireTests && files.size === 0) throw new UsageError("--require-tests applies to a file that is written: give --junit, --lcov or --cobertura with it");
  return { rest, files, requireTests, only };
}

const show = (file: string): string => relative(process.cwd(), file) || ".";
const write = (text: string): void => void process.stdout.write(text + "\n");

/** Checks the spec, and prints each place where it breaks the standard. */
function check(root: string): number {
  const spec = loadSpec(root);
  if (spec.built) throw new SpecError(`${show(join(spec.root, "SPEC.md"))} was written by spec-spec build, and is not checked: check the modules it was built from`);
  for (const report of spec.reports) write(`${show(report.file)}:${report.line}: ${report.message} [${report.rule}]`);
  const failures = spec.reports.length;
  const all = spec.modules.flatMap((module) => module.rows);
  const open = all.filter((row) => row.kind === "question").length;
  write(`${spec.modules.length} ${spec.modules.length === 1 ? "module" : "modules"}, ${all.length} ${all.length === 1 ? "row" : "rows"}, ${open} open ${open === 1 ? "question" : "questions"}: ${failures === 0 ? "no failures" : failures === 1 ? "1 failure" : `${failures} failures`}`);
  return failures > 0 ? 1 : 0;
}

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
  const reports = argv[0] === "coverage" ? coverageOptions(argv) : null;
  if (reports) argv = reports.rest;
  const option = argv.find((arg) => arg.startsWith("-"));
  if (option) throw new UsageError(`unknown option ${option}`);

  const [command, ...rest] = argv;
  const root = (given: number) => {
    if (rest.length > given + 1) throw new UsageError(`too many arguments for ${command}`);
    return findRoot(rest[given] ?? ".");
  };
  switch (command) {
    case "check":
      return check(root(0));
    case "format": {
      const dir = root(0);
      for (const file of formatSpec(dir)) write(`formatted ${show(file)}`);
      return check(dir);
    }
    case "show": {
      if (!rest[0]) throw new UsageError("show needs the key or the path of a module");
      write(showModule(loadSpec(root(1)), rest[0]));
      return 0;
    }
    case "coverage": {
      if (rest.length === 0) throw new UsageError("coverage needs at least one file or directory to scan");
      const spec = loadSpec(findRoot("."));
      const result = coverage(spec, rest);
      // The map: each requirement, with the places that cite it. A place in a file that holds tests is marked.
      // Tests are not required: a row is marked for the test it lacks only once a test cites a row.
      // Asking for the rows with no test marks them even then.
      const only = reports!.only;
      const tests = only.has("(no test)") || result.citations.some((citation) => citation.test && !citation.problem);
      for (const module of spec.modules) {
        for (const row of module.rows) {
          if (row.kind !== "requirement") continue;
          const places = result.citations.filter((citation) => citation.id === row.id);
          const mark = places.length === 0 ? "(not cited)" : tests && !places.some((place) => place.test) ? "(no test)" : null;
          if (only.size > 0 && !(mark && only.has(mark))) continue;
          write(`${row.id}  ${statement(row)}`);
          for (const place of places) write(`  ${show(place.file)}:${place.line}${place.test ? "  (test)" : ""}`);
          if (mark) write(`  ${mark}`);
        }
      }
      const wrong = result.citations.filter((citation) => citation.problem);
      for (const citation of wrong) write(`${show(citation.file)}:${citation.line}: cites ${citation.id}, which ${citation.problem}`);
      const cited = result.rows - result.uncited.length;
      for (const [name, file] of reports?.files ?? []) {
        mkdirSync(dirname(resolve(file)), { recursive: true });
        writeFileSync(file, REPORTS[name](spec, result, { from: process.cwd(), requireTests: reports!.requireTests }));
      }
      write(`${cited} of ${result.rows} rows are cited${tests ? `, ${cited - result.untested.length} by a test` : ""}; ${wrong.length} wrong ${wrong.length === 1 ? "citation" : "citations"}`);
      return wrong.length > 0 ? 1 : 0;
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
