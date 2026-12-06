# Spec Spec

**Specs that read like code.** Spec Spec is a format for writing software specifications that AI agents build from. It comes with a CLI that checks them.

- **Plain Markdown in git.** There is no new language and no platform. You review a spec change in a pull request.
- **Modular.** A spec is a tree of modules, one per area of the product. Each module declares the modules it depends on. Several modules can use the same one, and you can copy a module's directory into another project.
- **Every requirement has an ID.** Each requirement is one table row, such as `PAY-001`. Tests and commits cite the ID. The ID never changes.
- **Checked references.** `[CART-004]` links to that row. The CLI reports an error if the row does not exist.
- **Defined handling of gaps.** Each spec lists what it covers and what it leaves to the builder. When the spec does not answer a question, the agent knows whether to ask or to decide.

The format does not say how the software gets built. The models, tools and people that build it (the "software factory") can change without changing the spec.

The standard is at version 0.1 and the CLI is at [0.1.0](https://github.com/chickens/spec-spec/releases/latest). Until 1.0, a new version can break existing specs.

## What a spec looks like

A spec is a directory tree. Each directory that contains a `SPEC.md` is a module. A module covers one area of the product. The requirements of a module also apply to every module below it.

```text
spec/
├── SPEC.md               the root module: requirements for the whole product
├── cart/
│   └── SPEC.md           the cart module
└── payments/
    ├── SPEC.md           the payments module
    └── exhibits/         images, schemas and test data for payments
```

Every module uses the same sections, in the same order. Each section contains only tables. Here is a complete module:

```markdown
---
key: PAY
references: [SHOP, CART]
---

# Payments

Takes payment for an order. A wrong charge costs more than a slow one, so correctness comes first.

## Scope

| This spec | What |
| --- | --- |
| Covers | Which payments are accepted, what the customer is told, and what is stored |
| Leaves | The payment provider's library, logging, and retries |

## Requirements

| ID | Requirement |
| --- | --- |
| <a id="PAY-001"></a>PAY-001 | An order is charged once, for its total ([CART-004]) |
| <a id="PAY-002"></a>PAY-002 | A charge that the card issuer declines leaves the order unpaid |

## Must not

| ID | Must not |
| --- | --- |
| <a id="PAY-N01"></a>PAY-N01 | A card number is never stored ([SHOP-N02]) |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="PAY-S01"></a>PAY-S01 | An unpaid order | The customer pays twice in one second | One charge is made | [PAY-001] |

## Why

| Row | Why |
| --- | --- |
| [PAY-001] | A double charge has to be found and refunded by hand |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-Q01"></a>PAY-Q01 | Are refunds made from here? | No refund is built |

[CART-004]: ../cart/SPEC.md#CART-004
[PAY-001]: #PAY-001
[SHOP-N02]: ../SPEC.md#SHOP-N02
```

| Part | Purpose |
| --- | --- |
| `references` | The modules this file depends on, like imports. The CLI reports an error if the list does not match the references in the file. |
| Description | The paragraph under the title. It says what the module is for. The builder uses it to make choices that the rows do not cover. |
| Scope | What the builder does when the spec does not answer a question. If the topic is under `Covers`, the builder asks the authors. If it is under `Leaves`, the builder decides. |
| Requirements | Things that must be true. A `When` column gives the condition, if there is one. |
| Must not | Things that must never happen. |
| Scenarios | Concrete test cases: a starting state, an action and the expected result. |
| Why | The reason for a requirement. This section is explanation only. It adds no requirements. |
| Open questions | Decisions the authors have not made yet. Each one says what the builder does in the meantime. |

You do not write the `<a id>` anchors or the link definitions at the end of the file by hand. Write `?` as the ID of a new row and write references as `[CART-004]`. Then run `spec-spec fix`. It assigns the ID and generates the anchors and link definitions.

For a larger example, see [Hop](examples/hop/README.md), a spec for a link shortener in nine modules.

## Get started

**1. Install the spec-spec CLI.** It is a single executable for macOS, Linux or Windows. It has no dependencies. On macOS and Linux, install it with the [GitHub CLI](https://cli.github.com):

```sh
gh release download --repo chickens/spec-spec --pattern install.sh --output - | sh
```

For Windows, or to install the npm package, see [Release files](#release-files).

**2. Write a spec with your agent.** Copy the [guide](GUIDE.md) into your project. It is a one-page summary of the standard for agents. The [cheat sheet](CHEATSHEET.md) has prompts for common tasks: writing a spec for a new project, writing a spec for existing code, building from a spec, changing a spec and reviewing a change.

**3. Run the CLI.**

```sh
spec-spec check          # validate the spec
spec-spec fix            # assign IDs to new rows, generate anchors and links, then validate
spec-spec outline        # print the module tree and the open questions
spec-spec show PAY       # print every requirement that applies to one module
spec-spec closure PAY    # list the files needed to work on one module
spec-spec coverage src   # list the IDs that the code and tests cite, and the ones they do not
spec-spec diff main      # list the rows that changed since a git revision
spec-spec compile out    # write the whole spec as one Markdown file, plus its exhibits
spec-spec export         # print the whole spec as JSON
```

Each error message includes the ID of the requirement in the standard that the spec breaks, such as `FORM-062`.

## In this repository

| Path | What it is |
| --- | --- |
| [spec/](spec/SPEC.md) | The standard. It is written in its own format, as a root module and three child modules: [Format](spec/format/SPEC.md), [Reading](spec/reading/SPEC.md) and [Checking](spec/checking/SPEC.md) |
| [examples/hop/](examples/hop/README.md) | The example spec |
| [CHEATSHEET.md](CHEATSHEET.md) | Project setup, and prompts to give your agent |
| [GUIDE.md](GUIDE.md) | A one-page summary of the standard, written for agents |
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
| `spec-spec-standard.tar.gz` | The standard as one Markdown file (`SPEC.md`), the module files it was compiled from (`source/`), the guide and the cheat sheet |
| `GUIDE.md`, `CHEATSHEET.md` | The guide and the cheat sheet as separate files |
| `install.sh` | A script that installs the executable for your machine into `~/.local/bin` |
| `SHA256SUMS` | Checksums of the other files |

## Licence

MIT. See [LICENSE](LICENSE).
