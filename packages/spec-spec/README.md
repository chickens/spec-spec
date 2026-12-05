# spec-spec

The tool for the [Spec Spec](../../README.md), a standard for writing the specifications that software factories build from. It checks a spec against the standard, repairs the parts that follow mechanically from the rest, outlines it, lists what to read for work on one module, and exports it as data.

It supports version 0.1 of the standard. It is not yet published to npm, and runs from this repository.

## Commands

```sh
spec-spec check [dir]          # report where the spec breaks the standard
spec-spec fix [dir]            # write anchors, link definitions and references, then check
spec-spec outline [dir]        # show the module tree and the open questions
spec-spec closure <KEY> [dir]  # list the files to read for work on one module
spec-spec export [dir]         # print the whole spec as JSON
```

`dir` is the directory that holds the spec's root `SPEC.md`. Without it, the tool looks in the current directory, then in `./spec`, then in the directories above.

`check` prints one line for each failure, naming the file, the line and the row of the standard that is broken:

```text
pay/SPEC.md:18: [SHIP-404] leads nowhere: SHIP declares no such ID [FORM-061]
```

The exit status is 0 if the spec conforms, 1 if it does not, and 2 if it could not be read.

`fix` is the only command that changes files. It adds the anchor to each row that declares an ID, rewrites the link definitions at the end of each file to match the references in its body, and sets `references` in the front matter. It never changes the words or the ID of a row. So an author writes `PAY-001` and `[CART-004]`, and `fix` does the rest.

Some rows of the standard call for judgement, such as whether a cell holds one sentence or a fact is stated twice. The tool does not decide these, so a clean result does not show that they are met.

## As a library

```ts
import { exportSpec, loadSpec } from "spec-spec";

const spec = loadSpec("spec");
for (const report of spec.reports) {
  console.log(`${report.file}:${report.line} ${report.message} [${report.rule}]`);
}
const data = exportSpec(spec); // modules and their rows, as plain data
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
