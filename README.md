# Spec Spec

**Specs that read like code.** Spec Spec is a format for writing software specifications that AI agents build from. It comes with a CLI that checks them.

- **Plain Markdown in git.** There is no new language and no platform. You review a spec change in a pull request.
- **Modular.** A spec is a tree of modules, one per area of the product. Each module declares the modules it depends on. Several modules can use the same one, and you can copy a module's directory into another project.
- **Every requirement has a named ID.** Each requirement is one table row with an ID such as `PAY-charged-once`. Tests and commits cite the ID. The ID never changes.
- **Checked references.** `[CART-order-total]` links to that row. The CLI reports an error if the row does not exist.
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

Every module uses the same sections, in the same order. Each requirement is a row in a table. Text and code blocks around the tables explain the rows. Here is a complete module:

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

The customer pays by card. The payment provider makes the charge, and tells Shop whether it was accepted.

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="PAY-charged-once"></a>PAY-charged-once | | An order is charged once, for its total ([CART-order-total]) | |
| <a id="PAY-declined-unpaid"></a>PAY-declined-unpaid | | A charge that the card issuer declines leaves the order unpaid | |
| <a id="PAY-no-card-numbers"></a>PAY-no-card-numbers | | A card number is never stored ([SHOP-no-card-data]) | |
| <a id="PAY-double-payment"></a>PAY-double-payment | The customer pays for an unpaid order twice in one second | One charge is made | [PAY-charged-once] |

## Why

| Row | Why |
| --- | --- |
| [PAY-charged-once] | A double charge has to be found and refunded by hand |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-refunds"></a>PAY-refunds | Are refunds made from here? | No refund is built |

[CART-order-total]: ../cart/SPEC.md#CART-order-total
[PAY-charged-once]: #PAY-charged-once
[SHOP-no-card-data]: ../SPEC.md#SHOP-no-card-data
```

| Part | Purpose |
| --- | --- |
| `references` | The modules this file depends on, like imports. The CLI reports an error if the list does not match the references in the file. |
| Description | The paragraph under the title. It says what the module is for. The builder uses it to make choices that the rows do not cover. |
| Scope | What the builder does when the spec does not answer a question. If the topic is under `Covers`, the builder asks the authors. If it is under `Leaves`, the builder decides. |
| Requirements | Each row is something that must be true, or something that must never happen. `When` gives the condition, and is empty if the row always applies. Text and code blocks outside the table explain the rows. They add no requirements. |
| Scenarios | A row with `Example of` filled in is a scenario: a concrete test case. `When` gives the case, `Requirement` gives the result, and `Example of` references the requirements it tests. |
| Why | The reason for a requirement. This section is explanation only. It adds no requirements. |
| Open questions | Decisions the authors have not made yet. Each one says what the builder does in the meantime. |

You do not write the `<a id>` anchors or the link definitions at the end of the file by hand. Write a new row with its ID, for example `PAY-declined-message`, and write references as `[CART-order-total]`. Then run `spec-spec format`. It generates the anchors and the link definitions.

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
spec-spec check --since main   # also fail if a row removed since main is not in `retired`
spec-spec format         # write anchors and link definitions into the spec files, then validate
spec-spec show PAY       # print every requirement that applies to one module
spec-spec coverage src   # list each row with the places in the code and tests that cite it
spec-spec build out      # write the whole spec as one Markdown file, plus its exhibits
```

Each error message includes the ID of the requirement in the standard that the spec breaks, such as `FORM-link-definitions`.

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
| `spec-spec-standard.tar.gz` | The standard as one Markdown file (`SPEC.md`), the module files it was built from (`source/`), the guide and the cheat sheet |
| `GUIDE.md`, `CHEATSHEET.md` | The guide and the cheat sheet as separate files |
| `install.sh` | A script that installs the executable for your machine into `~/.local/bin` |
| `SHA256SUMS` | Checksums of the other files |

## Licence

MIT. See [LICENSE](LICENSE).
