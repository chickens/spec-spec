#!/usr/bin/env node
/** The `spec-spec` command. */

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { closure, compileSpec, coverage, diffSpecs, exportSpec, findRoot, fixSpec, loadSpec, outline, show as showModule, SpecError, SUPPORTED_VERSIONS } from "./spec.ts";
import type { Spec } from "./spec.ts";

const USAGE = `spec-spec: read and check specs written to the Spec Spec

Usage:
  spec-spec check [dir]          Report where the spec breaks the standard
  spec-spec fix [dir]            Number the rows marked ?, and write the anchors,
                                 link definitions and \`references\`
  spec-spec outline [dir]        Show the module tree and the open questions
  spec-spec show <KEY> [dir]     Print everything that binds one module
  spec-spec closure <KEY> [dir]  List the files to read for work on one module
  spec-spec coverage <path>...   Find where code and tests cite rows, and the
                                 rows that nothing cites
  spec-spec diff <ref> [dir]     Compare the spec with a git revision, row by row
  spec-spec compile <out> [dir]  Write the whole spec into the directory <out> as
                                 one Markdown file, with its exhibits beside it
  spec-spec export [dir]         Print the whole spec as JSON

  dir is the directory of the spec's root module. Without it, spec-spec looks
  in the current directory, then in ./spec, then in the directories above.

Options:
  -h, --help     Show this help
  -v, --version  Show the version of this tool and of the standard it supports

Exit status: 0 if all is well, 1 if the spec breaks the standard, 2 if it cannot be read.
`;

/** The version of the tool, set when it is built into one executable file. */
declare const SPEC_SPEC_VERSION: string | undefined;

/** Raised for a command line that cannot be acted on. */
class UsageError extends Error {}

const show = (file: string): string => relative(process.cwd(), file) || ".";
const write = (text: string): void => void process.stdout.write(text + "\n");

function check(root: string): number {
  const spec = loadSpec(root);
  for (const report of spec.reports) write(`${show(report.file)}:${report.line}: ${report.message} [${report.rule}]`);
  const rows = spec.modules.reduce((sum, module) => sum + module.rows.length, 0);
  const failures = spec.reports.length;
  write(`${spec.modules.length} modules, ${rows} rows: ${failures === 0 ? "no failures" : failures === 1 ? "1 failure" : `${failures} failures`}`);
  return failures > 0 ? 1 : 0;
}

/** Reads the spec in `root` as it was at a git revision. */
function revision(root: string, ref: string): Spec {
  try {
    const git = (...args: string[]) => execFileSync("git", ["-C", root, ...args], { maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
    const top = git("rev-parse", "--show-toplevel").toString().trim();
    const path = relative(realpathSync(top), realpathSync(root)) || ".";
    const copy = mkdtempSync(join(tmpdir(), "spec-spec-"));
    execFileSync("tar", ["-x", "-C", copy], { input: execFileSync("git", ["-C", top, "archive", ref, "--", path], { maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }) });
    return loadSpec(join(copy, path));
  } catch (error) {
    if (error instanceof SpecError) throw error;
    throw new SpecError(`cannot read the spec at ${ref}: ${(error as Error).message.split("\n")[0]}`);
  }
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
    case "fix": {
      const dir = root(0);
      for (const file of fixSpec(dir)) write(`fixed ${show(file)}`);
      return check(dir);
    }
    case "outline":
      write(outline(loadSpec(root(0))));
      return 0;
    case "closure": {
      if (!rest[0]) throw new UsageError("closure needs the key of a module");
      for (const file of closure(loadSpec(root(1)), rest[0])) write(show(file));
      return 0;
    }
    case "show": {
      if (!rest[0]) throw new UsageError("show needs the key of a module");
      write(showModule(loadSpec(root(1)), rest[0]));
      return 0;
    }
    case "coverage": {
      if (rest.length === 0) throw new UsageError("coverage needs at least one file or directory to scan");
      const result = coverage(loadSpec(findRoot(".")), rest);
      const wrong = result.citations.filter((citation) => citation.problem);
      for (const citation of wrong) write(`${show(citation.file)}:${citation.line}: cites ${citation.id}, which ${citation.problem}`);
      if (result.uncited.length > 0) write("Not cited:");
      for (const row of result.uncited) write(`  ${row.id}  ${row.cells[row.cells.length > 1 && row.kind === "requirement" ? 1 : 0]}`);
      write(`${result.rows - result.uncited.length} of ${result.rows} rows in force are cited; ${wrong.length} wrong ${wrong.length === 1 ? "citation" : "citations"}`);
      return wrong.length > 0 ? 1 : 0;
    }
    case "diff": {
      if (!rest[0]) throw new UsageError("diff needs a git revision, such as main");
      const dir = root(1);
      const changes = diffSpecs(revision(dir, rest[0]), loadSpec(dir));
      for (const change of changes) {
        const sign = { added: "+", removed: "-", reworded: "~", module: "*" }[change.what];
        write(`${sign} ${change.id}${change.failure ? "  [not retired]" : ""}`);
        if (change.before !== null) write(`    was: ${change.before}`);
        if (change.after !== null) write(`    now: ${change.after}`);
      }
      const failures = changes.filter((change) => change.failure);
      for (const change of failures) write(`${change.failure} [FORM-056]`);
      write(`${changes.length} ${changes.length === 1 ? "change" : "changes"} since ${rest[0]}`);
      return failures.length > 0 ? 1 : 0;
    }
    case "compile": {
      if (!rest[0]) throw new UsageError("compile needs a directory to write to");
      const spec = loadSpec(root(1));
      const others = compileSpec(spec, rest[0]).length - 1;
      write(`compiled ${spec.modules.length} modules into ${join(rest[0], "SPEC.md")}${others > 0 ? ", with their exhibits beside it" : ""}`);
      return 0;
    }
    case "export":
      write(JSON.stringify(exportSpec(loadSpec(root(0))), null, 2));
      return 0;
    default:
      throw new UsageError(`unknown command ${command}`);
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof SpecError || error instanceof UsageError)) throw error;
  process.stderr.write(`spec-spec: ${error.message}\n`);
  if (error instanceof UsageError) process.stderr.write("Try spec-spec --help\n");
  process.exitCode = 2;
}
