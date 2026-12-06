# Spec Spec

**A way to write, extract and manage software specs in Markdown, through a small set of reusable Markdown components.**

Write your documents however you like: any headings, any text, any diagrams. Where something has to be exact, use one of the components below. An AI agent, or the CLI, can then find every requirement, follow every reference, and report what is missing.

- **Write.** Draft a spec with your agent, one decision at a time. What you have not decided yet goes in as an open question, so the spec is usable from the first day.
- **Extract.** Point your agent at code or documents you already have. It proposes requirements for what is plainly intended, and asks you about the rest.
- **Manage.** A spec is Markdown in git, so you review a change to it in a pull request. The CLI checks it, and your code and tests cite requirement IDs, so you can see what is covered.

The format does not say how the software gets built. The models, tools and people that build it can change without changing the spec.

The standard is at version 0.1 and the CLI is at [0.1.0](https://github.com/chickens/spec-spec/releases/latest). Until 1.0, a new version can break existing specs. The format on `main` has changed since that release, so run the CLI from source until the next one.

## The components

There are seven. Each is ordinary Markdown that renders on GitHub, and each is recognised by its heading, wherever you put it in a document.

### Requirements

```markdown
| ID | Requirement |
| --- | --- |
| PAY-charged-once | An order is charged once, for its total ([CART-order-total]) |
| PAY-declined-unpaid | A charge that the card issuer declines leaves the order unpaid |
| PAY-no-card-numbers | A card number is never stored |
| PAY-double-payment | When the customer pays for an unpaid order twice in one second, one charge is made ([PAY-charged-once]) |
```

A table headed `ID`, `Requirement`. Each row is one sentence that must be true of the software. You name the ID, and it never changes, so tests, commits and questions can cite it. A row can also be a concrete test case, like the last one here.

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
[PAY-charged-once]: #PAY-charged-once
```

An ID in square brackets is a link to that row, in the same file or another. The link definitions at the end of a file work like imports: they list each row the file uses, and the file that declares it. A renderer does not show them, so a file can also have a heading named `References`, with a list that a reader can see and click: each other module the file uses, and the rows used from it. The CLI writes the list and the link definitions for you, and reports a reference to a row that does not exist.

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

- spec-spec: 0.1
```

A heading named `Specification info` in `SPEC.md`, with a list under it. `spec-spec` is the version of the standard that the spec follows. Two more settings are available: `allow` names a directory outside the spec folder that the spec can link to, and `max-cell-length` replaces the limit of 300 characters in a cell. The section is not required.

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

A spec cannot link to the code that implements it. The CLI fails a link that leaves the spec folder, unless an `allow` setting names the directory.

For a complete module, see [the sample in the standard](spec/format.md#a-sample-module). For a larger example, see [Hop](examples/README.md), a spec for a link shortener in eight modules.

## Get started

**1. Install the spec-spec CLI.** It is a single executable for macOS, Linux or Windows. It has no dependencies. On macOS and Linux, install it with the [GitHub CLI](https://cli.github.com):

```sh
gh release download --repo chickens/spec-spec --pattern install.sh --output - | sh
```

For Windows, or to install the npm package, see [Release files](#release-files).

**2. Give your agent [AGENTS.md](AGENTS.md).** Copy it into your project, or add its text to the instruction file that your agent already reads. It tells the agent how to read, write and change a spec. Then ask for what you want, for example:

```text
Let's write a spec for <what you are building>, in spec/. Interview me, one question at a time.
Write a spec for this codebase in spec/. Show me the list of modules first, and change no code.
Build the Payments module from spec/.
Judge the code against the Payments module in spec/. Change nothing.
```

**3. Run the CLI.**

```sh
spec-spec check          # validate the spec
spec-spec format         # write anchors, References lists and link definitions into the spec files, then validate
spec-spec show PAY       # print every requirement that applies to one module
spec-spec coverage src   # list each row with the places in the code and tests that cite it
spec-spec build out      # write the whole spec as one Markdown file, plus the files it links to
```

You write a row with its ID, and references in square brackets. `spec-spec format` writes the rest: an anchor for each ID, the list under `References`, and the link definitions.

Each error message includes the ID of the requirement in the standard that the spec breaks, such as `FORM-link-definitions`.

## In this repository

| Path | What it is |
| --- | --- |
| [spec/](spec/SPEC.md) | The standard. It is written in its own format, as an index and four modules: [The standard](spec/standard.md), [Format](spec/format.md), [Reading](spec/reading.md) and [Checking](spec/checking.md) |
| [examples/](examples/README.md) | The example spec, [Hop](examples/hop/SPEC.md), with a guide to it |
| [AGENTS.md](AGENTS.md) | Instructions for agents: how to read, write, extract and change a spec |
| [packages/spec-spec/](packages/spec-spec/README.md) | The spec-spec CLI. It can also be used as a TypeScript library |

To run the CLI from source, you need Node 22.18 or later:

```sh
npm install
npm run spec-spec -- check examples/hop
npm test
```

## Release files

| File | What it is |
| --- | --- |
| `spec-spec-darwin-arm64.tar.gz`, `-darwin-x64`, `-linux-x64`, `-linux-arm64`, `spec-spec-windows-x64.zip` | The spec-spec CLI as a single executable |
| `spec-spec-<version>.tgz` | The CLI as an npm package. It needs Node 22.18 or later. Install it with `npm install --global ./spec-spec-<version>.tgz` |
| `spec-spec-standard.tar.gz` | The standard as one Markdown file (`SPEC.md`), the module files it was built from (`source/`), and `AGENTS.md` |
| `AGENTS.md` | The instructions for agents as a separate file |
| `install.sh` | A script that installs the executable for your machine into `~/.local/bin` |
| `SHA256SUMS` | Checksums of the other files |

## Licence

MIT. See [LICENSE](LICENSE).
