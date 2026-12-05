# spec-spec

The tool for the [Spec Spec](../../README.md), a standard for writing the specifications that software factories build from. It checks a spec against the standard, outlines it, lists what to read for work on one module, and exports it as data. It reads a spec and never changes it.

It supports version 0.1 of the standard. It is not yet published to npm, and runs from this repository.

## Commands

```sh
spec-spec check [dir]          # report where the spec fails to conform
spec-spec outline [dir]        # show the module tree and what is unresolved
spec-spec closure <KEY> [dir]  # list the files needed for work on one module
spec-spec export [dir]         # print the whole spec as JSON
```

`dir` is the directory that holds the spec's root `SPEC.md`. Without it, the tool looks in the current directory, then in `./spec`, then in the directories above.

`check` prints one line for each problem, naming the file, the line and the statement of the standard that is violated:

```text
pay/SPEC.md:11: error STMT-041: cites SHIP-404, which is not defined
```

A violation of a `MUST` is an error and a violation of a `SHOULD` is a warning. The exit status is 0 if there are no errors, 1 if there are, and 2 if the spec could not be read.

Some rules of the standard call for judgement, such as whether a purpose can be understood on its own. The tool does not decide these, so a clean result does not show that they are met.

## As a library

```ts
import { loadSpec, toModel } from "spec-spec";

const spec = loadSpec("spec");
for (const report of spec.reports) {
  console.log(`${report.path}:${report.line} ${report.cites} ${report.message}`);
}
const model = toModel(spec); // modules, statements and exhibits, named as TOOL-010 names them
```

## Working on it

The package runs from its TypeScript source on Node 22.18 or later, with no build step.

```sh
npm install                                    # at the top of the repository
npm test                                       # the tests, including a check of both specs in the repository
npm run typecheck
node packages/spec-spec/src/cli.ts check spec  # run the command from source
npm run build                                  # compile to dist/, which is what a published package runs
```
