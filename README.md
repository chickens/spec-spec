# Spec Spec

**Specs that read like code.** Spec Spec is a format for writing software specifications that AI agents build from. It comes with a CLI that checks them.

- **Plain Markdown in git.** There is no new language and no platform. You review a spec change in a pull request.
- **Arranged by subject.** Each section covers one subject. It can hold any text, tables and examples, followed by a table of requirements.
- **Every requirement has a named ID.** Each requirement is one table row with an ID such as `PAY-charged-once`. Tests and commits cite the ID. The ID never changes.
- **Modular.** A spec is a folder of modules, one Markdown file per area of the product. A module names each row it uses from another module, like an import. Several modules can use the same one, and you can copy a module into another project.
- **Checked references.** `[CART-order-total]` links to that row. The CLI reports an error if the row does not exist, or if the link does not lead to the module that declares it.
- **Separate from the code.** The CLI fails a spec that links to a file outside its own folder, unless the spec's config file allows that path. A spec cannot come to depend on its implementation.
- **Defined handling of gaps.** Each spec lists what it covers and what it leaves to the builder. When the spec does not answer a question, the agent knows whether to ask or to decide.

The format does not say how the software gets built. The models, tools and people that build it (the "software factory") can change without changing the spec.

The standard is at version 0.1 and the CLI is at [0.1.0](https://github.com/chickens/spec-spec/releases/latest). Until 1.0, a new version can break existing specs.

## What a spec looks like

A spec is a folder of Markdown files. `SPEC.md` is the index: it says what the product is and lists the modules under `Contents`, nested as the directories are. Each module is one file, and covers one area of the product. All modules have the same form. You choose the file names and the subdirectories.

```text
spec/
├── SPEC.md          the index: what the product is, and the contents
├── shop.md          a module with requirements for the whole shop
├── cart.md          the cart module
├── payments.md      the payments module
├── assets/          images, schemas and test data
└── .spec-config.json   optional settings, such as the version of the standard
```

A module is arranged by subject. Each `##` section can hold any Markdown. Three kinds of table have fixed headings, and the CLI checks them: requirements, terms and open questions. Here is a complete module:

````markdown
# Payments

Takes payment for an order. A wrong charge costs more than a slow one, so correctness comes first.

## Scope

### Covers

- Which payments are accepted
- What the customer is told
- What is stored

### Leaves

- The payment provider's library
- Logging
- Retries

## Charging

The customer pays by card. The payment provider makes the charge, and tells Shop whether it was accepted.

| Term | Meaning | ID |
| --- | --- | --- |
| Charge | One attempt to take the total of an order from a card | <a id="PAY-charge"></a>PAY-charge |

| ID | Requirement |
| --- | --- |
| <a id="PAY-charged-once"></a>PAY-charged-once | An order is charged once, for its total ([CART-order-total]) |
| <a id="PAY-declined-unpaid"></a>PAY-declined-unpaid | A charge that the card issuer declines leaves the order unpaid |
| <a id="PAY-no-card-numbers"></a>PAY-no-card-numbers | A card number is never stored ([SHOP-no-card-data]) |
| <a id="PAY-double-payment"></a>PAY-double-payment | When the customer pays for an unpaid order twice in one second, one charge is made ([PAY-charged-once]) |

A double charge has to be found and refunded by hand. This is the reason for [PAY-charged-once].

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-refunds"></a>PAY-refunds | Are refunds made from here? | No refund is built |

[CART-order-total]: cart.md#CART-order-total
[PAY-charged-once]: #PAY-charged-once
[SHOP-no-card-data]: shop.md#SHOP-no-card-data
````

| Part | Purpose |
| --- | --- |
| Key | The capitals that start every ID in the module, such as `PAY`. Each module has its own. There is no front matter. |
| Description | The paragraph under the title. It says what the module is for. The builder uses it to make choices that the requirements do not cover. |
| Scope | Two sections, `### Covers` and `### Leaves`. They say what the builder does when the spec does not answer a question. If the topic is under `Covers`, the builder asks the authors. If it is under `Leaves`, the builder decides. |
| Sections | One `##` section for each subject, with a name you choose. The text, examples and other tables in it explain the requirements. They add none. |
| Requirements | A table headed `ID`, `Requirement`. Each row is one sentence: something that must be true, or something that must never happen. A row that applies only in some case gives the case in the sentence. |
| Test cases | A requirement can be a concrete case, such as `PAY-double-payment`. It references the requirements it is a case of. |
| Terms | A table headed `Term`, `Meaning`, `ID`. Each row gives a word a fixed meaning. |
| Open questions | A table headed `ID`, `Question`, `Until decided`. Each row is a decision the authors have not made yet, and says what the builder does in the meantime. |

You do not write the `<a id>` anchors, or the link definitions at the end of the file by hand. Write a new row with its ID, for example `PAY-declined-message`, and write references as `[CART-order-total]`. Then run `spec-spec format`. It generates the rest. The link definitions work like imports: they list each row the file uses from another module, and the file that declares it.

For a larger example, see [Hop](examples/README.md), a spec for a link shortener in eight modules.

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
spec-spec format         # write anchors and link definitions into the spec files, then validate
spec-spec show PAY       # print every requirement that applies to one module
spec-spec coverage src   # list each row with the places in the code and tests that cite it
spec-spec build out      # write the whole spec as one Markdown file, plus the files it links to
```

Each error message includes the ID of the requirement in the standard that the spec breaks, such as `FORM-link-definitions`.

## In this repository

| Path | What it is |
| --- | --- |
| [spec/](spec/SPEC.md) | The standard. It is written in its own format, as an index and four modules: [The standard](spec/standard.md), [Format](spec/format.md), [Reading](spec/reading.md) and [Checking](spec/checking.md) |
| [examples/](examples/README.md) | The example spec, [Hop](examples/hop/SPEC.md), with a guide to it |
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
