# Spec Spec

A standard for writing the specifications that software factories build from.

A software factory, some arrangement of AI models, tools and people that turns a specification into working software, will be rebuilt many times over the life of the software it makes. The specification should not have to be. The Spec Spec defines a format for specs that are Markdown in git but laid out like code: everything that binds is a table row with an ID, every reference is a link that a program can follow and check, and each file says at its top which other modules it relies on.

**Version 0.1.** A draft, published for comment, and not yet released.

Working with an AI agent? Start with the [cheat sheet](CHEATSHEET.md).

## What a spec looks like

A spec is a tree of directories. Each directory with a `SPEC.md` is a *module* that covers one area of the product. The root holds what is true everywhere, and every module is bound by the modules above it.

```text
spec/
├── SPEC.md               the product: intent, scope, terms, rules for every area
├── cart/
│   └── SPEC.md           one area
└── payments/
    ├── SPEC.md           another
    └── exhibits/         its images, schemas and test data
```

A module has a fixed set of sections, and everything in them is a table.

```markdown
---
key: PAY
references: [SHOP, CART]
---

# Payments

Takes payment for an order. Money is involved, so nothing here is left to chance.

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
| [PAY-001] | A customer who is charged twice loses trust at once |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-Q01"></a>PAY-Q01 | Are refunds made from here? | No refund is built |

[CART-004]: ../cart/SPEC.md#CART-004
[PAY-001]: #PAY-001
[SHOP-N02]: ../SPEC.md#SHOP-N02
```

Reading it from the top:

- **`references`** lists the other modules this file relies on, like imports at the top of a source file. The checker fails the spec if the list and the body disagree.
- **The intent**, the paragraph under the title, says what the module is for.
- **Scope** says what silence means. Where the spec says nothing about a matter it covers, the builder asks. What it leaves, the builder chooses. Anything else, the builder chooses and records.
- **Requirements** say what must be true, **Must not** what must never happen, and **Scenarios** are worked cases that must come out as written. Each row is short, at most 200 characters to a cell, and has an ID that is never changed or reused. Where requirements hold under a condition, the table gains a `When` column, and those are the only two shapes a Requirements table has.
- **Why** gives the reason for a row. It explains and does not bind, so the rows themselves stay short.
- **Open questions** are the gaps the authors know about, each with what to do until it is decided.
- **`[CART-004]`** is a reference to a row in another module. It renders as a link straight to that row, and the checker fails the spec if the row is not there.

The anchors in the ID cells and the link definitions at the end are mechanical: you write `?` for a new row's ID and `[CART-004]` for a reference, and `spec-spec fix` numbers the row and writes the rest.

## In this repository

| Path | What it is |
| --- | --- |
| [spec/](spec/SPEC.md) | The standard, written in its own format: a root and three modules, [Format](spec/format/SPEC.md), [Reading](spec/reading/SPEC.md) and [Checking](spec/checking/SPEC.md). |
| [examples/hop/](examples/hop/README.md) | An example spec for a link shortener, in nine modules. Start at its [reading guide](examples/hop/README.md). |
| [CHEATSHEET.md](CHEATSHEET.md) | For people: how to set a project up, and what to ask an agent for, with a prompt for each job. |
| [GUIDE.md](GUIDE.md) | For agents: the standard on one page. |
| [packages/spec-spec/](packages/spec-spec/README.md) | `spec-spec`, a command-line tool and library in TypeScript that checks a spec, numbers and links its rows, shows what binds a module, and traces rows to the code that cites them. |

## Installing the tool

Each [release](https://github.com/chickens/spec-spec/releases) holds:

| File | What it is |
| --- | --- |
| `spec-spec-darwin-arm64.tar.gz`, `-darwin-x64`, `-linux-x64`, `-linux-arm64`, `spec-spec-windows-x64.zip` | `spec-spec` as one executable file, which needs nothing else installed |
| `spec-spec-<version>.tgz` | The npm package, for Node 22.18 or later: `npm install --global ./spec-spec-<version>.tgz` |
| `spec-spec-standard.tar.gz` | The standard, the guide and the cheat sheet |
| `GUIDE.md`, `CHEATSHEET.md` | The guide for agents and the cheat sheet, to copy into a project |
| `install.sh` | Installs the executable for this machine into `~/.local/bin` |
| `SHA256SUMS` | The checksum of every file above |

On macOS and Linux, with the [GitHub CLI](https://cli.github.com):

```sh
gh release download --repo chickens/spec-spec --pattern install.sh --output - | sh
```

## Checking a spec

From a copy of this repository the tool runs from source, on Node 22.18 or later.

```sh
npm install
npm run spec-spec -- check spec                 # the standard, checked against itself
npm run spec-spec -- check examples/hop         # the example
npm run spec-spec -- fix examples/hop           # number new rows, write anchors, links and references
npm run spec-spec -- outline examples/hop       # the module tree, and every open question
npm run spec-spec -- show API examples/hop      # everything that binds one module
npm run spec-spec -- coverage packages          # where code and tests cite rows of the standard
npm run spec-spec -- diff HEAD~1 spec           # what changed since a git revision, row by row
npm run spec-spec -- closure API examples/hop   # the files to read for work on one module
npm run spec-spec -- export examples/hop        # the whole spec as JSON, for other tools
```

Every failure the checker reports names the row of the standard that is broken, such as `FORM-062`, so it can be looked up.

## Versions

The standard is numbered `MAJOR.MINOR`, and every spec names the version it follows in the `spec-spec` field of its root. Below 1.0 the standard is a draft, and a new version can break specs written to an older one.

## Licence

MIT. See [LICENSE](LICENSE).
