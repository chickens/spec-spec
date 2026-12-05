#!/usr/bin/env node
/** The `spec-spec` command. */

import { readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { count, formatReport, outline, summary, toModel } from "./output.ts";
import { findRoot, loadSpec, SpecError, SUPPORTED_VERSIONS } from "./spec.ts";
import type { Spec } from "./spec.ts";

const USAGE = `spec-spec: read and check specs written to the Spec Spec

Usage:
  spec-spec check [dir]          Report where the spec fails to conform
  spec-spec outline [dir]        Show the module tree and what is unresolved
  spec-spec closure <KEY> [dir]  List the files needed for work on one module
  spec-spec export [dir]         Print the whole spec as JSON

  dir is the directory of the spec's root module. Without it, spec-spec looks
  in the current directory, then in ./spec, then in the directories above.

Options:
  -h, --help     Show this help
  -v, --version  Show the version of this tool and of the standard it supports

Exit status: 0 if all is well, 1 if the spec has errors, 2 if it cannot be read.
`;

/** Raised for a command line that cannot be acted on. */
class UsageError extends Error {}

function main(argv: string[]): number {
  if (argv.length === 0 || argv.includes("-h") || argv.includes("--help")) {
    process.stdout.write(USAGE);
    return argv.length === 0 ? 2 : 0;
  }
  if (argv.includes("-v") || argv.includes("--version")) {
    const version = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
    process.stdout.write(`spec-spec ${version} (Spec Spec ${SUPPORTED_VERSIONS.join(", ")})\n`);
    return 0;
  }
  const option = argv.find((arg) => arg.startsWith("-"));
  if (option) throw new UsageError(`unknown option ${option}`);

  const [command, ...rest] = argv;
  switch (command) {
    case "check": {
      const spec = read(rest, 0);
      const show = shower(spec);
      for (const report of spec.reports) process.stdout.write(formatReport(report, show) + "\n");
      for (const note of spec.notes) process.stdout.write(`note: ${note}\n`);
      const found = [count(spec.errors.length, "error"), count(spec.warnings.length, "warning")].join(", ");
      process.stdout.write(`${summary(spec)}: ${found}\n`);
      return spec.errors.length > 0 ? 1 : 0;
    }
    case "outline": {
      const spec = read(rest, 0);
      process.stdout.write(outline(spec, shower(spec)) + "\n");
      return remind(spec);
    }
    case "closure": {
      const key = rest[0];
      if (!key) throw new UsageError("closure needs the key of a module");
      const spec = read(rest, 1);
      const module = spec.byKey.get(key);
      if (!module) {
        const known = spec.inOrder.map((m) => m.key).join(", ");
        throw new UsageError(`there is no module with the key ${key}; the keys are ${known}`);
      }
      const show = shower(spec);
      for (const path of spec.closure(module)) process.stdout.write(show(path) + "\n");
      return remind(spec);
    }
    case "export": {
      const spec = read(rest, 0);
      process.stdout.write(JSON.stringify(toModel(spec), null, 2) + "\n");
      return remind(spec);
    }
    default:
      throw new UsageError(`unknown command ${command}`);
  }
}

/** Read the spec named by the argument at `position`, or the one found from here. */
function read(args: string[], position: number): Spec {
  if (args.length > position + 1) throw new UsageError(`unexpected argument ${args[position + 1]}`);
  const named = args[position];
  const root = named ? resolve(named) : findRoot(process.cwd());
  if (!root) {
    throw new SpecError("no spec found here: no SPEC.md with a `spec-spec` field in this directory, in ./spec or above");
  }
  return loadSpec(root);
}

/** Render paths, which the spec holds relative to its root, relative to where the command runs. */
function shower(spec: Spec): (path: string) => string {
  return (path) => relative(process.cwd(), join(spec.root, path)) || ".";
}

/** After a command other than `check`, say that the spec has errors if it has. */
function remind(spec: Spec): number {
  if (spec.errors.length > 0) {
    process.stderr.write(`spec-spec: this spec has ${count(spec.errors.length, "error")}; run \`spec-spec check\`\n`);
  }
  return 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof SpecError) && !(error instanceof UsageError)) throw error;
  process.stderr.write(`spec-spec: ${error.message}\n`);
  if (error instanceof UsageError) process.stderr.write("Run `spec-spec --help` for usage.\n");
  process.exitCode = 2;
}
