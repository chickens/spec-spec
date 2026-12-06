# spec-spec CLI

The command-line tool for the [Spec Spec](../../README.md), a standard for writing the specifications that software factories build from. It checks a spec against the standard, writes the parts that follow mechanically from the rest, shows what binds a module, traces rows to the code that cites them, and compares a spec with an earlier revision.

It supports version 0.1 of the standard. It is not on npm: install it from a [release](../../README.md#the-files-in-a-release), as one executable file or as an npm package.

## Commands

```sh
spec-spec check [dir]          # report where the spec breaks the standard
spec-spec fix [dir]            # number new rows, write anchors, links and references, then check
spec-spec outline [dir]        # show the module tree and the open questions
spec-spec show <KEY> [dir]     # print everything that binds one module
spec-spec coverage <path>...   # find where code and tests cite rows, and the rows nothing cites
spec-spec diff <ref> [dir]     # compare the spec with a git revision, row by row
spec-spec closure <KEY> [dir]  # list the files to read for work on one module
spec-spec compile <out> [dir]  # write the whole spec into <out> as one Markdown file, with its exhibits
spec-spec export [dir]         # print the whole spec as JSON
```

`dir` is the directory that holds the spec's root `SPEC.md`. Without it, the CLI looks in the current directory, then in `./spec`, then in the directories above.

`check` prints one line for each failure, naming the file, the line and the row of the standard that is broken:

```text
pay/SPEC.md:18: [SHIP-404] leads nowhere: SHIP declares no such ID [FORM-061]
```

The exit status is 0 if the spec conforms, 1 if it does not, and 2 if it could not be read.

`fix` is the only command that changes files. It gives an ID to each row whose ID cell is `?`, adds the anchor to each row, rewrites the link definitions at the end of each file to match the references in its body, sets `references` in the front matter, and writes How to read this spec in the root. It never changes the words of a row, or an ID that a row already has. So an author writes `?` and `[CART-004]`, and `fix` does the rest.

`show` prints one module's own rows, the rows of the modules above it, the Scope that applies, and the text of each row it references: everything a builder needs for that module, in one piece.

`coverage` scans the files and directories it is given for IDs. It lists the rows in force that nothing cites, and exits 1 if anything cites a row that is retired, missing, or in a module that is not in force. It runs from inside the repository and finds the spec itself.

`diff` reads the spec as it was at a git revision and lists the rows added, removed and reworded since. It exits 1 if a row was removed and its ID is not in `retired`.

Some rows of the standard call for judgement, such as whether a fact is stated twice. The CLI does not decide these, so a clean result does not show that they are met.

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

## Releasing

A release is built by [GitHub Actions](../../.github/workflows/release.yml) when a version tag is pushed:

```sh
npm version 0.2.0 --workspace packages/spec-spec --no-git-tag-version   # set the version
git commit -am "Version 0.2.0" && git tag v0.2.0
git push origin main v0.2.0
```

The workflow runs the tests, checks that the tag is the version in `package.json`, builds the executable on each platform and tries it, and publishes the release with every file attached. Run by hand from the Actions tab, it builds everything and publishes nothing.

```sh
npm run binary --workspace packages/spec-spec   # build the executable for this machine, in build/
```
