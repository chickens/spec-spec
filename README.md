# Spec Spec

![The Spec Spec logo: a row and a tick between square brackets](assets/logo.svg)

**A way to write, extract and manage software specs in Markdown, through a small set of reusable Markdown components.**

- **Plain Markdown in git.** There is no new language and no platform. A spec renders in any Markdown reader, and you review a change to it in a pull request.
- **Any document structure.** You choose the headings, the text and the diagrams. Where something has to be exact, you use one of seven components, and the CLI finds them wherever they are.
- **Every requirement has a named ID.** Each requirement is one table row with an ID such as `PAY-charged-once`. The ID changes only in a rename that also changes every reference and citation. Code and tests cite it, and `spec-spec coverage` lists each requirement with the places that cite it, and marks the ones that nothing cites and the ones that no test cites. It writes the same result as JUnit XML, LCOV or Cobertura XML, so that a tool for test results or code coverage shows each requirement as a test or a line.
- **A requirement that is not met says so.** Where the code does not meet a row, a comment gives the ID, `(not met)` and the reason, and `coverage` lists the row apart from the rows that were forgotten. `spec-spec diff` lists the rows whose words changed since a git revision while the ID stayed, with the code and tests that cite them.
- **Modular.** A spec is a folder of modules, one Markdown file per area of the product. A module names each row it uses from another module, like an import. `spec-spec show` prints what applies to one module, so an agent can be given that and nothing else.
- **Checked in CI.** The CLI is a single executable with no dependencies. It exits with an error on a reference to a row that does not exist, an ID declared twice, or a link to a file that is missing. Each command that reports something prints it as JSON when asked.
- **Editor support.** A VS Code extension checks the spec as you type, completes IDs, and shows the row behind an ID, in the spec and in the code and tests that cite it. It shows the spec as a tree, with the places that reference and cite each row, and marks each requirement that no code or no test cites, each that the code marks as not met, and each row that changed since the last commit. A second list shows the files that cite nothing. From the tree you add, move and rename rows and modules.
- **Separate from the code.** The CLI fails a spec that links to a file outside its own folder, unless the spec allows that directory. A spec cannot come to depend on its implementation.
- **Defined handling of gaps.** A Scope lists what the spec covers and what it leaves to the builder. An open question says what to do until it is decided. When the spec does not answer something, the agent knows whether to ask, decide or wait.
- **Works on existing software.** An agent can extract a spec from code or documents you already have. Existing documents can become modules as they are.

The format does not say how the software gets built. The models, tools and people that build it (the "software factory") can change without changing the spec.

## The components

There are seven. Each is ordinary Markdown that renders in any Markdown reader, and each is recognised by its heading, wherever you put it in a document.

### Requirements

```markdown
| ID | Requirement |
| --- | --- |
| PAY-charged-once | An order is charged once, for its total ([CART-order-total]) |
| PAY-declined-unpaid | A charge that the card issuer declines leaves the order unpaid |
| PAY-no-card-numbers | A card number is never stored |
| PAY-double-payment | When the customer pays for an unpaid order twice in one second, one charge is made ([PAY-charged-once]) |
```

A table headed `ID`, `Requirement`. Each row is one sentence that must be true of the software. You name the ID, and it changes only together with every reference and citation, so tests, commits and questions can cite it. A row can also be a concrete test case, like the last one here.

### Terms

```markdown
| Term | Meaning | ID |
| --- | --- | --- |
| Charge | One attempt to take the total of an order from a card | PAY-charge |
```

A table headed `Term`, `Meaning`, `ID`. Each row gives a word one fixed meaning, which other rows can reference.

### Open questions

```markdown
| ID | Question | Until decided |
| --- | --- | --- |
| PAY-refunds | Are refunds made from here? | No refund is built |
```

A table headed `ID`, `Question`, `Until decided`. Each row is a decision you have not made yet. The last column tells the agent what to do in the meantime, so it does not build its own answer.

### References

```markdown
A double charge has to be found and refunded by hand. This is the reason for [PAY-charged-once].

## References

- [Cart](cart.md): [CART-order-total]

[CART-order-total]: cart.md#CART-order-total
```

An ID in square brackets is a reference to that row, in the same file or another. A reference to a row of another module is a link, and has a link definition at the end of the file. The link definitions work like imports: they list each row the file uses from another module, and the file that declares it. A reference to a row of the same file needs none. A renderer does not show them, so a file can also have a heading named `References`, with a list that a reader can see and click: each other module the file uses, and the rows used from it. The CLI writes the list and the link definitions for you, and reports a reference to a row that does not exist.

### Scope

```markdown
## Scope

### Covers

- Which payments are accepted
- What the customer is told

### Leaves

- The payment provider's library
- Logging
```

A heading named `Scope`, with `Covers` and `Leaves` under it. It says what the agent does when the spec does not answer a question. If the topic is under `Covers`, the agent asks you. If it is under `Leaves`, the agent decides. Otherwise the agent decides and records the decision. A Scope applies to the section it is in, and it is not required.

### Contents

```markdown
## Contents

- [Shop](shop.md)
- [Cart](cart.md)
- [Payments](payments.md)
  - [Refunds](payments/refunds.md)
```

A heading named `Contents` in `SPEC.md`, the file at the top of the spec folder. It is an ordinary table of contents. Each file it links to is part of the spec, and other Markdown files in the folder are not.

### Specification info

```markdown
## Specification info

- spec-spec: 0.3
```

A heading named `Specification info` in `SPEC.md`, with a list under it. `spec-spec` is the version of the standard that the spec follows. Three more settings are available: `allow` names a directory outside the spec folder that the spec can link to, `max-cell-length` replaces the limit of 300 characters in a cell, and `tests` is a pattern for the files that hold tests, for a spec whose tests do not have one of the usual names. The section is not required.

## What a spec looks like

A spec is a folder. `SPEC.md` is the index, and each file it lists is a module that covers one area of the product. You choose the file names, the subdirectories and the headings.

```text
spec/
├── SPEC.md          the index: what the product is, the contents and the specification info
├── shop.md          a module with requirements for the whole shop
├── cart.md          the cart module
├── payments.md      the payments module
└── assets/          images, schemas and test data
```

For a diagram, the preferred form is a [Mermaid](https://mermaid.js.org) code block. It is text, so an agent can read it and a pull request shows what changed in it, and GitHub draws it.

A spec cannot link to the code that implements it. The CLI fails a link that leaves the spec folder, unless an `allow` setting names the directory.

For a complete module, see [the sample in the standard](spec/format.md#a-sample-module). For a larger example, see [Hop](examples/README.md), a spec for a link shortener in eight modules.

## Get started

**1. Install the spec-spec CLI.** It is a single executable for macOS, Linux or Windows. It has no dependencies. On macOS and Linux, install it with the [GitHub CLI](https://cli.github.com):

```sh
gh release download --repo chickens/spec-spec --pattern install.sh --output - | sh
```

For Windows, or to install the npm package, see [Release files](#release-files).

**2. Copy the template.** The folder [template/](template/SPEC.md) is a spec with an index and one module, which the CLI passes as it is. It also has a `.markdownlint.jsonc`, so that markdownlint accepts long rows and the anchors that `spec-spec format` writes. Copy it into your project as `spec/`, then replace its text and its example rows with your own. To start from nothing instead, skip this step: your agent can write the first files.

**3. Give your agent [AGENTS.md](AGENTS.md).** Copy it into your project, or add its text to the instruction file that your agent already reads. It tells the agent how to read, write and change a spec. Then ask for what you want, for example:

```text
Let's write a spec for <what you are building>, in spec/. Interview me, one question at a time.
Write a spec for this codebase in spec/. Show me the list of modules first, and change no code.
Build the Payments module from spec/.
Judge the code against the Payments module in spec/. Change nothing.
```

**4. Run the CLI.**

```sh
spec-spec check          # validate the spec
spec-spec format         # write anchors, References lists and link definitions into the spec files, then validate
spec-spec show           # list the modules
spec-spec show PAY       # print every requirement that applies to one module
spec-spec show PAY-charged-once   # print one row, the rows it references and the rows that reference it
spec-spec coverage src   # list each row with the places in the code and tests that cite it
spec-spec coverage src --not-cited --no-test --not-met   # list only the rows that nothing cites, that no test cites, or that are marked as not met
spec-spec coverage src --cites-nothing   # list the files that cite no row
spec-spec diff main src  # list the rows that changed since a git revision, with the places that cite them
spec-spec build out      # write the whole spec as one Markdown file, plus the files it links to
```

`check`, `show`, `coverage` and `diff` print their result as JSON with `--json`. The [readme of the CLI](packages/spec-spec/README.md) describes each command.

You write a row with its ID, and references in square brackets. `spec-spec format` writes the rest: an anchor for each ID, the list under `References`, and the link definitions.

Each error message includes the ID of the requirement in the standard that the spec breaks, such as `FORM-link-definitions`.

The file that `spec-spec build` writes can be handed to a team that builds from the spec in another repository. Saved as `spec/SPEC.md` there, it is read by `show`, by `coverage`, by `diff` and by the VS Code extension as the modules are, and none of them writes to it.

**5. In VS Code, install the extension.** It shows the same errors as you type, completes IDs after `[`, shows a row when you point at its ID, and formats the spec. Its tree in the activity bar lists every row with the places in the spec and the code that name it. See [Spec Spec for VS Code](packages/vscode/README.md), which also has a task that shows the output of `spec-spec check` in the Problems panel without the extension.

## In this repository

| Path | What it is |
| --- | --- |
| [spec/](spec/SPEC.md) | The standard. It is written in its own format, as an index and four modules: [The standard](spec/standard.md), [Format](spec/format.md), [Reading](spec/reading.md) and [Checking](spec/checking.md) |
| [examples/](examples/README.md) | The example, Hop: [its spec](examples/hop/spec/SPEC.md), a [small part of its code](examples/hop/src/redirect.ts) that cites the spec, and a guide to both |
| [template/](template/SPEC.md) | A spec to copy and start from: an index and one module, with an example of each table |
| [AGENTS.md](AGENTS.md) | Instructions for agents: how to read, write, extract and change a spec |
| [packages/spec-spec/](packages/spec-spec/README.md) | The spec-spec CLI. It can also be used as a TypeScript library |
| [packages/vscode/](packages/vscode/README.md) | The extension for VS Code, built on the same library |

To run the CLI from source, you need Node 22.18 or later:

```sh
npm install
npm run spec-spec -- check examples/hop/spec
npm test
```

## Release files

| File | What it is |
| --- | --- |
| `spec-spec-darwin-arm64.tar.gz`, `-darwin-x64`, `-linux-x64`, `-linux-arm64`, `spec-spec-windows-x64.zip` | The spec-spec CLI as a single executable |
| `spec-spec-<version>.tgz` | The CLI as an npm package. It needs Node 22.18 or later. Install it with `npm install --global ./spec-spec-<version>.tgz` |
| `spec-spec-standard.md` | The standard as one Markdown file, written by `spec-spec build` |
| `spec-spec-standard.tar.gz` | The same file (`SPEC.md`), the module files it was built from (`source/`), and `AGENTS.md` |
| `spec-spec-vscode-<version>.vsix` | The extension for VS Code. Install it with `code --install-extension spec-spec-vscode-<version>.vsix` |
| `spec-spec-template.tar.gz` | The template as a folder named `spec/` |
| `AGENTS.md` | The instructions for agents as a separate file |
| `install.sh` | A script that installs the executable for your machine into `~/.local/bin` |
| `SHA256SUMS` | Checksums of the other files |

## Licence

Copyright (c) 2026 James Clemoes. All rights reserved.
