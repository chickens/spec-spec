#!/usr/bin/env node
/** The `spec-spec` command. */

import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { closure, exportSpec, findRoot, fixSpec, loadSpec, outline, SpecError, SUPPORTED_VERSIONS } from "./spec.ts";

const USAGE = `spec-spec: read and check specs written to the Spec Spec

Usage:
  spec-spec check [dir]          Report where the spec breaks the standard
  spec-spec fix [dir]            Write the anchors, link definitions and
                                 \`references\` that follow from the rest
  spec-spec outline [dir]        Show the module tree and the open questions
  spec-spec closure <KEY> [dir]  List the files to read for work on one module
  spec-spec export [dir]         Print the whole spec as JSON

  dir is the directory of the spec's root module. Without it, spec-spec looks
  in the current directory, then in ./spec, then in the directories above.

Options:
  -h, --help     Show this help
  -v, --version  Show the version of this tool and of the standard it supports

Exit status: 0 if all is well, 1 if the spec breaks the standard, 2 if it cannot be read.
`;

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

function main(argv: string[]): number {
  if (argv.length === 0 || argv.includes("-h") || argv.includes("--help")) {
    process.stdout.write(USAGE);
    return argv.length === 0 ? 2 : 0;
  }
  if (argv.includes("-v") || argv.includes("--version")) {
    const version = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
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
