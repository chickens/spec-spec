# spec-spec CLI

The command-line tool for the [Spec Spec](../../README.md), a format for software specifications that AI agents build from.

The CLI supports version 0.2 of the standard. It is not on npm. Install it from a [release](../../README.md#release-files), either as a single executable or as an npm package.

## Commands

```sh
spec-spec check [dir]          # validate the spec
spec-spec format [dir]         # write anchors, References lists and link definitions into the spec files, then validate
spec-spec show <KEY> [dir]     # print every requirement that applies to one module, named by its key or its path
spec-spec coverage <path>...   # list each row with the places in the code and tests that cite it
    --junit <file>             #   also write the result as JUnit XML, LCOV (--lcov) or Cobertura XML (--cobertura)
spec-spec build <out> [dir]    # write the whole spec into <out> as one Markdown file, plus the files it links to
```

`dir` is the spec folder: the directory that contains the index, `SPEC.md`. If you omit it, the CLI looks in the current directory, then in `./spec`, then in each parent directory.

Exit codes: 0 on success, 1 if the command found a problem in the spec, 2 if it could not run.

### check

Prints one line per error. Each line has the file, the line number, a message and the ID of the requirement in the standard that the spec breaks:

```text
payments.md:18: [SHIP-gift-wrap] leads nowhere: SHIP declares no such ID [FORM-reference-exists]
payments.md:22: [SHIP-sent-within-day] has no link definition: add `[SHIP-sent-within-day]: shipping.md#SHIP-sent-within-day`, or run spec-spec format [FORM-link-definitions]
payments.md:31: the link to ../src/charge.ts leads outside the spec folder, and no `allow` setting of the index names a directory that holds it [FORM-path-allowed]
```

`check` treats the link definitions at the end of a file as its imports. A file can reference a row of another module only if it has a link definition for it, and the definition must lead to the module that declares the row. `check` also checks every path in the spec, in links and in link definitions. A path must lead to a file that exists inside the spec folder, or under a directory that an `allow` setting names.

`check` reads the Markdown as it is. It recognises a table by its headings and a Scope or the contents by the name of its heading, at any level, and it checks nothing else about how a file is arranged.

The settings are a list under an optional heading named `Specification info` in the index, `SPEC.md`:

```markdown
## Specification info

- spec-spec: 0.2
- allow: ../shared/spec
- max-cell-length: 400
- tests: `*.test.ts`
- tests: `e2e/**`
```

`spec-spec` names the version of the standard that the spec follows. Without it, `check` uses the newest version it supports. `allow` names a directory outside the spec folder that the spec can link to, with one item for each directory. `max-cell-length` replaces the limit of 300 characters in a cell. `tests` is a pattern for the files that hold tests, with one item for each pattern. [coverage](#coverage) uses it.

Some requirements of the standard need human judgement, for example that no fact is stated twice. The CLI does not check these.

### format

The only command that changes spec files. It:

- adds the `<a id>` anchor to each row
- rewrites the list under a heading named `References`, in a file that has one: for each other module that the file uses, a link to it and the rows used from it
- regenerates the link definitions at the end of each file: one for each row of another module that the file references

It never changes the text of a row or an existing ID. It runs `check` when it finishes.

### show

Prints what a builder needs for one module: the other modules it uses, its Scopes, its own rows, and the text of each row it references. The title of a module is its first `#` heading.

### coverage

Scans the given files and directories for IDs, and prints each requirement with the places that cite it:

```text
PAY-charged-once  An order is charged once, for its total
  src/pay/charge.ts:41
  tests/pay.test.ts:12  (test)
PAY-declined-unpaid  A charge that the card issuer declines leaves the order unpaid
  (not cited)
PAY-no-card-numbers  A card number is never stored
  src/pay/store.ts:8
  (no test)
14 of 20 rows are cited, 9 by a test; 0 wrong citations
```

A place in a file that holds tests is marked `(test)`, and a row that code cites but no test does is marked `(no test)`. Tests are not required: when no test cites a row, nothing is marked for the test it lacks.

To list only the requirements that lack something, add one or both of these options. The rows are printed in the same form, and the last line still counts every row.

| Option | Lists only |
| --- | --- |
| `--not-cited` | The requirements that nothing cites |
| `--no-test` | The requirements that code cites and no test does. It lists them even when no test cites a row |

```sh
spec-spec coverage src tests --not-cited --no-test
```

```text
PAY-declined-unpaid  A charge that the card issuer declines leaves the order unpaid
  (not cited)
PAY-no-card-numbers  A card number is never stored
  src/pay/store.ts:8
  (no test)
14 of 20 rows are cited, 9 by a test; 0 wrong citations
```

A file holds tests when its path matches one of the patterns of the setting `tests`. In a pattern, `*` stands for any characters other than `/`, `**` for any characters, and `?` for one character other than `/`. A pattern is matched against the path of the file from the directory that holds the spec folder, and against each end of that path that follows a `/`, so `*.test.ts` matches `src/pay/charge.test.ts` and `e2e/**` matches `packages/shop/e2e/pay.ts`. A spec without the setting uses these patterns:

```text
*.test.*  *.spec.*  *_test.*  *_spec.*  test_*  *Test.*  *Tests.*  test/**  tests/**  __tests__/**
```

A spec that sets `tests` uses its own patterns and none of these.

To show the result in another tool, `coverage` also writes it in the formats that tools for test results and code coverage read:

```sh
spec-spec coverage src tests --junit reports/spec.xml --lcov reports/spec.info
```

| Option | Format | What a requirement is in it |
| --- | --- | --- |
| `--junit <file>` | JUnit XML, which the test reports of CI systems such as GitLab, Jenkins and Azure DevOps read | A test case, in a test suite for its module. It passes when something cites it, and fails when nothing does. Its name is the ID and the text of the row |
| `--lcov <file>` | LCOV, which Codecov, Coveralls, `genhtml` and coverage extensions for editors read | A line of the Markdown file of its module, run once for each place that cites it. It is also a function, named by its ID |
| `--cobertura <file>` | Cobertura XML, which GitLab, Jenkins and Azure DevOps read | The same line, in a class for its module and a package for the directory |

Paths in these files are written from the directory that the command is run in. A citation of a row that is not in the spec is a failed test case in the JUnit file, in a suite named `Citations`.

Tests are not required. A requirement passes, or is covered, when anything cites it. With `--require-tests`, only a citation in a file that holds tests counts, so a requirement that code cites and no test does fails.

The files do not change the exit status of the command, which is 1 only for a citation of a row that is not in the spec. The tool that reads a file decides what a failed requirement means for a build.

This is the link from the implementation back to the spec. The convention is that the ID is written in a comment above the code that implements a row, and in the name of each test that checks it. A citation is a claim: the CLI shows that the claim exists and names a real row, and a person or an agent judges whether it is true.

It exits 1 if a file cites a row that is not in the spec. Run it from inside the repository; it finds the spec itself.

### build

Writes the whole spec into one file, `<out>/SPEC.md`, and copies the files that the spec links to next to it. A file from outside the spec folder goes under `outside/`. References, and links to modules, become links within that file. It refuses to run if `check` reports errors.

The built file can be used in place of the modules by someone who only reads the spec, such as a team that builds from it in another repository. A folder whose `SPEC.md` was written by `build` is found as a spec folder is, after a folder that holds the modules. `show` and `coverage` read it and print what they print for the modules. `check`, `format` and `build` refuse it, because it is changed in the modules it was built from: only a spec without errors is built, so the file is not checked again.

## As a library

```ts
import { exportSpec, loadSpec } from "spec-spec";

const spec = loadSpec("spec"); // a folder of modules, or a folder with a built SPEC.md, for which spec.built is true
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
