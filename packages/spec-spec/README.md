# spec-spec CLI

The command-line tool for the [Spec Spec](../../README.md), a format for software specifications that AI agents build from.

The CLI supports versions 0.2 and 0.3 of the standard. It is not on npm. Install it from a [release](../../README.md#release-files), either as a single executable or as an npm package.

## Commands

```sh
spec-spec check [dir]          # validate the spec
spec-spec format [dir]         # write anchors, References lists and link definitions into the spec files, then validate
spec-spec show [name] [dir]    # print every requirement that applies to one module, named by its key or its path,
                               #   or one row, named by its ID. Without a name, list the modules
spec-spec coverage <path>...   # list each row with the places in the code and tests that cite it
    --not-cited --no-test --not-met   #   list only the rows that lack something
    --cites-nothing            #   list the files that cite no row
    --module <name>            #   count the rows of one module
    --no-lines                 #   leave out line numbers, to keep the output in a file and compare it
    --junit <file>             #   also write the result as JUnit XML, LCOV (--lcov) or Cobertura XML (--cobertura)
spec-spec diff <revision> [path]...   # list the rows that changed since a git revision, with the places that cite them
spec-spec build <out> [dir]    # write the whole spec into <out> as one Markdown file, plus the files it links to
```

`check`, `show`, `coverage` and `diff` take `--json`, which prints the result as [JSON](#json).

`dir` is the spec folder: the directory that contains the index, `SPEC.md`. If you omit it, the CLI looks in the current directory, then in `./spec`, then in each parent directory.

Exit codes: 0 on success, 1 if `check` found a problem in the spec or `coverage` found a wrong citation, 2 if the command could not run.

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

- spec-spec: 0.3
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

Given the ID of a row instead, it prints the row, where it is, the rows it references and the rows that reference it:

```text
PAY-charged-once  An order is charged once, for its total ([CART-order-total])
  Requirement in Payments › Charging  (payments.md:27)

References
  CART-order-total  The total of an order is the sum of its lines, with tax

Referenced by
  PAY-double-payment  When the customer pays for an unpaid order twice in one second, one charge is made ([PAY-charged-once])
```

Without a name, it lists the modules, each with its key, its title, its path and the number of its rows. A spec folder given alone, as in `spec-spec show spec`, is the folder whose modules are listed:

```text
SHOP  Shop  (shop.md)  3 requirements, 2 terms
CART  Cart  (cart.md)  9 requirements, 1 term
PAY  Payments  (payments.md)  6 requirements, 1 term, 1 open question
```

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

#### Marks in the code

A builder says two things in the code that a citation cannot say. Each is a mark after the ID, then a colon and the reason, on the same line:

```ts
// PAY-double-payment (not met): two requests in one second can both reach the payment provider
// PAY-no-card-numbers (needs no test): a reviewer reads the schema, which has no column for a card number
```

| Mark | What it says | What `coverage` does |
| --- | --- | --- |
| `(not met)` | The software does not meet the row, and why | The line is not a citation. The row is listed with the place and the reason, and is neither cited nor `(not cited)`, whatever else cites it. The last line counts it |
| `(needs no test)` | The row is met, and no program can check it | The line is a citation. The row is not marked `(no test)`, and with `--require-tests` it counts as the rows that a test cites do |

```text
PAY-double-payment  When the customer pays for an unpaid order twice in one second, one charge is made ([PAY-charged-once])
  src/pay/charge.ts:3  (not met) two requests in one second can both reach the payment provider
PAY-no-card-numbers  A card number is never stored
  src/pay/store.ts:8  (needs no test) a reviewer reads the schema, which has no column for a card number
14 of 20 rows are cited, 9 by a test, 1 not met; 0 wrong citations
```

Without the mark, a row that was left out for a reason looks the same as one that was forgotten, and a comment that explains why a row is not built counts as a citation of it. The marks are in the code because a spec never records the state of the work. They change nothing that the spec requires.

A mark is read whatever its case and spacing, and whatever version of the standard the spec names. It applies to the one ID directly before it, which can be in square brackets or code quotes. The reason is what follows the colon, up to the end of the line or of the comment.

A mark with no colon and reason after it is a wrong citation, and so is a mark on a term or an open question, which have nothing to meet or to test. `coverage` exits 1 for either.

#### Listing only what lacks something

To list only the requirements that lack something, add one or more of these options. The rows are printed in the same form, and the last line still counts every row.

| Option | Lists only |
| --- | --- |
| `--not-cited` | The requirements that nothing cites |
| `--no-test` | The requirements that code cites and no test does. It lists them even when no test cites a row |
| `--not-met` | The requirements that the code marks as not met |
| `--cites-nothing` | The files, among those read, in which no line names a row of the spec. A second last line counts them |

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

`--cites-nothing` shows code that the spec does not account for, which helps when a spec is being extracted from software that exists, and code that lacks a citation. Every file of text under the paths is read, apart from `node_modules`, `dist`, files and folders whose name starts with a dot, and files over 1 MB.

```text
src/pay/legacy.ts
src/util/format.ts
14 of 20 rows are cited, 9 by a test; 0 wrong citations
2 of 31 files cite nothing
```

#### One module, and output to keep

`--module <name>` counts only the requirements of one module, named by its key or its path, as `show` names it. Give the option again for each further module. A wrong citation is still reported wherever it is.

`--no-lines` leaves out the line numbers and lists each file once. The output then changes only when a row, its state or the files that cite it change, so it can be kept in the repository and compared in CI:

```sh
spec-spec coverage src tests --no-lines > spec-coverage.txt
git diff --exit-code spec-coverage.txt
```

Keep the file outside the paths that are scanned: it names every row, so inside them it would count as a place that cites each one. Paths are printed with forward slashes on every system, so the file is the same wherever it is written.

#### Which files hold tests

A file holds tests when its path matches one of the patterns of the setting `tests`. In a pattern, `*` stands for any characters other than `/`, `**` for any characters, and `?` for one character other than `/`. A pattern is matched against the path of the file from the directory that holds the spec folder, and against each end of that path that follows a `/`, so `*.test.ts` matches `src/pay/charge.test.ts` and `e2e/**` matches `packages/shop/e2e/pay.ts`. A spec without the setting uses these patterns:

```text
*.test.*  *.spec.*  *_test.*  *_spec.*  test_*  *Test.*  *Tests.*  test/**  tests/**  __tests__/**
```

A spec that sets `tests` uses its own patterns and none of these.

#### Files for other tools

To show the result in another tool, `coverage` also writes it in the formats that tools for test results and code coverage read:

```sh
spec-spec coverage src tests --junit reports/spec.xml --lcov reports/spec.info
```

| Option | Format | What a requirement is in it |
| --- | --- | --- |
| `--junit <file>` | JUnit XML, which the test reports of CI systems such as GitLab, Jenkins and Azure DevOps read | A test case, in a test suite for its module. It passes when something cites it, and fails when nothing does. Its name is the ID and the text of the row |
| `--lcov <file>` | LCOV, which Codecov, Coveralls, `genhtml` and coverage extensions for editors read | A line of the Markdown file of its module, run once for each place that cites it. It is also a function, named by its ID |
| `--cobertura <file>` | Cobertura XML, which GitLab, Jenkins and Azure DevOps read | The same line, in a class for its module and a package for the directory |

Paths in these files are written from the directory that the command is run in. A wrong citation, such as one of a row that is not in the spec, is a failed test case in the JUnit file, in a suite named `Citations`. A requirement that is marked as not met is a skipped test case with the reason, and a line that is not covered.

Tests are not required. A requirement passes, or is covered, when anything cites it. With `--require-tests`, only a citation in a file that holds tests counts, so a requirement that code cites and no test does fails, unless a citation says that it needs no test.

The files do not change the exit status of the command, which is 1 only for a wrong citation. The tool that reads a file decides what a failed requirement means for a build.

This is the link from the implementation back to the spec. The convention is that the ID is written in a comment above the code that implements a row, and in the name of each test that checks it. A citation is a claim: the CLI shows that the claim exists and names a real row, and a person or an agent judges whether it is true.

It exits 1 if a file cites a row that is not in the spec, or has a mark with no reason. Run it from inside the repository; it finds the spec itself.

### diff

Compares the spec with the spec as it was at a git revision, and lists the rows that differ:

```sh
spec-spec diff main src tests
```

```text
PAY-charged-once  An order is charged once, for its total ([CART-order-total])
  was  An order is charged once
  referenced by PAY-double-payment
  src/pay/charge.ts:41
  tests/pay.test.ts:12  (test)
  (changed)
PAY-refund-window  A refund is made within 14 days of the charge
  (added)
PAY-gift-cards  A gift card pays for all or part of an order
  src/pay/gift.ts:4
  (removed)
1 row changed, 1 added, 1 removed since main
```

| Mark | The row |
| --- | --- |
| `(changed)` | Has the ID it had at the revision, and other words. The line `was` gives the row as it was, and `referenced by` names each row that references it |
| `(added)` | Has an ID that no row had at the revision |
| `(removed)` | Was in the spec at the revision, and its ID is in the spec no longer |

The standard says that a row whose meaning changes gets a new ID, and nothing else can check that. `diff` shows each row whose words changed under an ID that stayed, so that a person or an agent decides whether the meaning stayed too. The places listed are the code and tests that were written against the old words. A place that still cites a removed row is a wrong citation for `coverage`.

The revision is anything that git takes for a commit: `HEAD`, a branch, a tag or a hash. The spec is compared as it is in the working tree, with changes that are not committed. The paths are the code and tests to look in for citations, as for `coverage`, and without them the rows are listed alone. A change of spacing in a row is not a change. Rows of all three tables are compared. A module in a directory outside the repository, which an `allow` setting can name, is not compared: git has no earlier form of it.

`diff` reads from git and writes nothing to the working tree or the repository. It exits 0 whatever it lists, and 2 when the folder is in no git repository, git does not know the revision, the revision has no spec at the place of the spec folder, or the spec at the revision names a version of the standard that this tool does not read.

### JSON

With `--json`, `check`, `show`, `coverage` and `diff` print their result as one JSON value in place of the text. It holds what the text holds, the exit status is the same, and a message for exit status 2 still goes to standard error as text. Paths are written from the directory that the command is run in, with forward slashes.

| Command | The value |
| --- | --- |
| `check --json` | `spec-spec`, `modules`, `rows`, `questions`, and `failures`: each with `file`, `line`, `rule` and `message` |
| `show --json` | Without a name: `title`, `description`, and `modules`, each with its `rows`. For a module: its `uses`, `scopes`, `terms`, `requirements`, `questions` and `referenced` rows. For a row: `row`, `references` and `referencedBy` |
| `coverage --json` | `summary`, the numbers of the last lines. `requirements`, each a row with its `state` (`cited`, `not cited`, `no test` or `not met`) and its `places`. `wrongCitations`. With `--cites-nothing`, `filesThatCiteNothing`. The options narrow it as they narrow the text |
| `diff --json` | `revision`, `commit`, and `changed`, `added` and `removed`. A changed or an added row is a row with its `places`, and a changed row also has `was` and `referencedBy`. A removed row is in no file now, so it has `id`, `kind`, `module`, `path` (the path that its module had in the spec folder), `text` and `places` |

A row is written the same way in each: `id`, `kind`, `module` (the key), `file`, `line`, `headings`, `text` (the row as one line), `cells` (by the headings of its table) and `references`. A place has `file`, `line`, `test`, `mark` and `reason`.

```sh
spec-spec coverage src --not-cited --json | jq -r '.requirements[].id'
```

### build

Writes the whole spec into one file, `<out>/SPEC.md`, and copies the files that the spec links to next to it. A file from outside the spec folder goes under `outside/`. References, and links to modules, become links within that file. It refuses to run if `check` reports errors.

The built file can be used in place of the modules by someone who only reads the spec, such as a team that builds from it in another repository. A folder whose `SPEC.md` was written by `build` is found as a spec folder is, after a folder that holds the modules. `show`, `coverage` and `diff` read it and print what they print for the modules. `check`, `format` and `build` refuse it, because it is changed in the modules it was built from: only a spec without errors is built, so the file is not checked again.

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
npm version 0.3.0 --workspace packages/spec-spec --workspace packages/vscode --no-git-tag-version   # set the version
git commit -am "Version 0.3.0" && git tag v0.3.0
git push origin main v0.3.0
```

The workflow runs the tests, checks that the tag matches the version in `package.json`, builds and runs the executable on each platform, and publishes the release. If you start the workflow manually from the Actions tab, it builds everything but does not publish.

```sh
npm run binary --workspace packages/spec-spec   # build the executable for this machine into build/
```
