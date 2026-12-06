# Spec Spec

**Specs that read like code.** A standard for writing the specifications that software factories build from, and a CLI that checks them.

A software factory is the AI models, tools and people that turn a spec into working software. Factories are replaced more often than the software they build, so this standard defines the format of the spec and nothing about the factory:

- **Markdown in git.** No new language and no platform. A spec is files you review in a pull request.
- **Made from modules.** A spec is a tree of modules, one for each area of the product. A module says at its top which others it relies on, so modules compose: one can be used by several others, and shared between projects by copying its directory.
- **Every rule is a table row with an ID.** Tests, commits and questions cite `PAY-001`, and the ID never changes.
- **References are checked like imports.** `[CART-004]` is a link to that row, and the spec fails if the row is gone.
- **Gaps are handled by rule.** Each spec lists what it covers and what it leaves to the builder, so an agent knows whether to ask or to decide when the spec says nothing.

The standard is at version 0.1, the CLI at [0.1.0](https://github.com/chickens/spec-spec/releases/latest). Before 1.0, a new version can break specs written to an older one.

## What a spec looks like

A spec is a tree of directories. Each directory with a `SPEC.md` is a module that covers one area of the product, and is bound by the modules above it.

```text
spec/
├── SPEC.md               the product: intent, scope, terms, rules for every area
├── cart/
│   └── SPEC.md           one area
└── payments/
    ├── SPEC.md           another
    └── exhibits/         its images, schemas and test data
```

A module has a fixed set of sections, and everything in them is a table:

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

| Part | What it does |
| --- | --- |
| `references` | Lists the other modules this file relies on, like imports. The CLI fails the spec if the list and the body disagree. |
| The paragraph under the title | The intent: what the module is for. It settles what the rows leave. |
| Scope | What to do where the spec says nothing. On a matter the spec covers, the builder asks. On one it leaves, the builder chooses. |
| Requirements | What must be true. Rows that hold under a condition get a `When` column. |
| Must not | What never happens, in any situation. |
| Scenarios | Worked cases that must come out as written. |
| Why | The reason for a row. It explains and does not bind, so the rows stay short. |
| Open questions | The gaps the authors know about, each with what to do until it is decided. |

You do not type the anchors or the link definitions. Write `?` for a new row's ID and `[CART-004]` for a reference, and `spec-spec fix` numbers the row and writes the rest.

For a full example, read [Hop](examples/hop/README.md): a link shortener specified in nine modules.

## Get started

**1. Install the spec-spec CLI.** It is one executable file for macOS, Linux and Windows, with nothing else to install. On macOS and Linux, with the [GitHub CLI](https://cli.github.com):

```sh
gh release download --repo chickens/spec-spec --pattern install.sh --output - | sh
```

For Windows, or to install it as an npm package instead, see [the files in a release](#the-files-in-a-release).

**2. Write a spec with your agent.** The [cheat sheet](CHEATSHEET.md) has a prompt for each job: starting a spec for a new project, writing one for code you already have, building from it, changing it and reviewing it. Give your agent the [guide](GUIDE.md), which is the standard on one page.

**3. Check it.**

```sh
spec-spec check          # does the spec follow the standard?
spec-spec fix            # number new rows, write anchors, links and references, then check
spec-spec outline        # the module tree, and every open question
spec-spec show PAY       # everything that binds one module: hand this to an agent
spec-spec closure PAY    # the files to read for work on one module
spec-spec coverage src   # where code and tests cite rows, and the rows nothing cites
spec-spec diff main      # what changed since a git revision, row by row
spec-spec compile out    # the whole spec as one Markdown file, with its exhibits
spec-spec export         # the whole spec as JSON
```

Every failure names the row of the standard that is broken, such as `FORM-062`, so you can look it up.

## In this repository

| Path | What it is |
| --- | --- |
| [spec/](spec/SPEC.md) | The standard, written in its own format: a root and three modules, [Format](spec/format/SPEC.md), [Reading](spec/reading/SPEC.md) and [Checking](spec/checking/SPEC.md) |
| [examples/hop/](examples/hop/README.md) | The example spec, with a reading guide |
| [CHEATSHEET.md](CHEATSHEET.md) | For people: how to set a project up, and what to ask an agent for |
| [GUIDE.md](GUIDE.md) | For agents: the standard on one page |
| [packages/spec-spec/](packages/spec-spec/README.md) | The spec-spec CLI, which is also a TypeScript library |

To run the CLI from source, on Node 22.18 or later:

```sh
npm install
npm run spec-spec -- check examples/hop
npm test
```

## The files in a release

| File | What it is |
| --- | --- |
| `spec-spec-darwin-arm64.tar.gz`, `-darwin-x64`, `-linux-x64`, `-linux-arm64`, `spec-spec-windows-x64.zip` | The spec-spec CLI as one executable file |
| `spec-spec-<version>.tgz` | The CLI as an npm package, for Node 22.18 or later: `npm install --global ./spec-spec-<version>.tgz` |
| `spec-spec-standard.tar.gz` | The standard compiled into one file, `SPEC.md`, with its modules under `source/`, the guide and the cheat sheet |
| `GUIDE.md`, `CHEATSHEET.md` | The guide and the cheat sheet, to copy into a project |
| `install.sh` | Installs the executable for this machine into `~/.local/bin` |
| `SHA256SUMS` | The checksum of every file above |

## Licence

MIT. See [LICENSE](LICENSE).
