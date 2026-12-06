# spec-spec CLI

The command-line tool for the [Spec Spec](../../README.md), a format for software specifications that AI agents build from.

The CLI supports version 0.1 of the standard. It is not on npm. Install it from a [release](../../README.md#release-files), either as a single executable or as an npm package.

## Commands

```sh
spec-spec check [dir]          # validate the spec
spec-spec fix [dir]            # assign IDs to new rows, generate anchors and links, then validate
spec-spec outline [dir]        # print the module tree and the open questions
spec-spec show <KEY> [dir]     # print every requirement that applies to one module
spec-spec closure <KEY> [dir]  # list the files needed to work on one module
spec-spec coverage <path>...   # list the IDs that the code and tests cite, and the ones they do not
spec-spec diff <ref> [dir]     # list the rows that changed since a git revision
spec-spec compile <out> [dir]  # write the whole spec into <out> as one Markdown file, plus its exhibits
spec-spec export [dir]         # print the whole spec as JSON
```

`dir` is the directory that contains the root `SPEC.md`. If you omit it, the CLI looks in the current directory, then in `./spec`, then in each parent directory.

Exit codes: 0 on success, 1 if the command found a problem in the spec, 2 if it could not run.

### check

Prints one line per error. Each line has the file, the line number, a message and the ID of the requirement in the standard that the spec breaks:

```text
pay/SPEC.md:18: [SHIP-404] leads nowhere: SHIP declares no such ID [FORM-061]
```

Some requirements of the standard need human judgement, for example that no fact is stated twice. The CLI does not check these.

### fix

The only command that changes spec files. It:

- assigns an ID to each row whose ID cell is `?`
- adds the `<a id>` anchor to each row
- regenerates the link definitions at the end of each file
- sets `references` in the front matter
- writes the `How to read this spec` section in the root module

It never changes the text of a row or an existing ID. It runs `check` when it finishes.

### show

Prints what a builder needs for one module: the module's own rows, the rows of its parent modules, the Scope that applies, and the text of each row it references.

### closure

Lists the files to read for one module: its `SPEC.md`, the modules it references, the parents of all of those, and the exhibits they link to.

### coverage

Scans the given files and directories for IDs. It lists the rows that nothing cites. It exits 1 if a file cites a row that does not exist, is retired, or is in a draft or retired module. Run it from inside the repository; it finds the spec itself.

### diff

Compares the spec with the same spec at a git revision. It lists the rows that were added, removed or reworded. It exits 1 if a row was removed and its ID was not added to `retired`.

### compile

Writes the whole spec into one file, `<out>/SPEC.md`, and copies the exhibits next to it. References become links within that file. It refuses to run if `check` reports errors.

## As a library

```ts
import { exportSpec, loadSpec } from "spec-spec";

const spec = loadSpec("spec");
for (const report of spec.reports) {
  console.log(`${report.file}:${report.line} ${report.message} [${report.rule}]`);
}
const data = exportSpec(spec); // the modules and their rows as plain objects
```

## Development

Node 22.18 or later runs the TypeScript source directly. There is no build step during development.

```sh
npm install                                    # run at the top of the repository
npm test                                       # run the tests, which also validate both specs in the repository
npm run typecheck
node packages/spec-spec/src/cli.ts check spec  # run the CLI from source
npm run build                                  # compile to dist/ for the npm package
```

## Releasing

[GitHub Actions](../../.github/workflows/release.yml) builds and publishes a release when you push a version tag:

```sh
npm version 0.2.0 --workspace packages/spec-spec --no-git-tag-version   # set the version
git commit -am "Version 0.2.0" && git tag v0.2.0
git push origin main v0.2.0
```

The workflow runs the tests, checks that the tag matches the version in `package.json`, builds and runs the executable on each platform, and publishes the release. If you start the workflow manually from the Actions tab, it builds everything but does not publish.

```sh
npm run binary --workspace packages/spec-spec   # build the executable for this machine into build/
```
