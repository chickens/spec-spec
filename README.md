# Spec Spec

A standard for writing the specifications that software factories build from.

A software factory — some arrangement of AI models, tools and people that turns a specification into working software — will be rebuilt many times over the life of the software it makes. The specification should not have to be. Spec Spec defines a format for specs that are plain text in git, modular enough to copy from one project into another, able to grow to thousands of statements without becoming unreadable, and explicit about how much is left to the implementer's judgement.

**Version 0.1.** A first draft, published for comment. The questions it leaves open are listed [in the standard itself](spec/SPEC.md#open-questions).

Working with an AI agent? Start with the [cheat sheet](CHEATSHEET.md).

## What a spec looks like

A spec is a tree of directories. Each directory with a `SPEC.md` is a *module* that covers one area of the product. The root holds what is true everywhere, and every module inherits from the modules above it.

```text
spec/
├── SPEC.md               the product: purpose, vocabulary, rules for every area
├── payments/
│   ├── SPEC.md           one area
│   ├── exhibits/         its images, schemas and test data
│   └── refunds/
│       └── SPEC.md       an area within the area
└── rate-limit/
    └── SPEC.md           a module copied in from another project
```

A module is Markdown with a few lines of front matter.

```markdown
---
key: REFUND
latitude: closed
owners: [payments-team]
uses: [LEDGER]
---

# Refunds

Lets a customer get their money back for a payment, without contacting
support, and keeps the ledger right when they do.

- **REFUND-001** A customer can ask for a refund within 30 days of the payment.
  - **REFUND-001.1** Given a payment made 31 days ago, when the customer asks
    for a refund, then it is refused with the reason `window-closed`.
- **REFUND-002** A refund is paid to the original payment method and is
  recorded as LEDGER-014 requires.
- **REFUND-003** Support staff SHOULD be told of any customer who is refunded
  three times in 90 days.
- **REFUND-004** The confirmation email is laid out as in ![Wireframe of the
  confirmation email: logo, then the amount refunded in large type, then the
  payment method and a link to support](exhibits/confirmation.png). The
  arrangement binds; the wording is the implementer's choice.
- **REFUND-005** TBD: whether part of a payment can be refunded. Until this is
  decided, only whole payments are refunded.
```

Reading it from the top:

- **The purpose** — the paragraph under the title — says what the module is for. It is the one thing every module must have, and a module that has nothing else is still valid.
- **Statements** are the binding content. Each has an ID that never changes and is never reused, so reviews, tests and reports can point at it. Everything without an ID is context.
- **Keywords** set strength. A plain statement is an absolute requirement; `SHOULD` and `MAY` weaken it.
- **Sub-statements** such as `REFUND-001.1` pin a statement down with cases that can be checked one by one.
- **Latitude** says what silence means. Under `closed`, anything the spec does not answer has to be asked about. Under `open`, the implementer decides and keeps a record.
- **`TBD`** marks a gap the authors already know about, so that nobody fills it with a guess.
- **Exhibits** carry what words describe badly — images, schemas, data — and bind only as far as the statement that links to them says.
- **`uses`** names the other modules this one depends on. A module can be understood from itself, its ancestors and the modules it names, which is what keeps a large spec readable in parts.

## In this repository

| Path | What it is |
| --- | --- |
| [spec/](spec/SPEC.md) | The standard. It is written as a spec in its own format: a root and five modules covering structure, statements, meaning, reuse and tooling. Start at [spec/SPEC.md](spec/SPEC.md); the reasoning behind it is in [spec/rationale.spec.md](spec/rationale.spec.md). |
| [examples/hop/](examples/hop/README.md) | An example spec for a link shortener, with closed and open areas, a module copied in from elsewhere, and image and data exhibits. Start at its [reading guide](examples/hop/README.md). |
| [CHEATSHEET.md](CHEATSHEET.md) | For people: how to set a project up, and what to ask an agent for, with a prompt for each job. |
| [GUIDE.md](GUIDE.md) | For agents: the standard on one page. It covers building from a spec, writing one with someone or for software that already exists, changing one, and reusing a module. |
| [packages/spec-spec/](packages/spec-spec/README.md) | `spec-spec`, a command-line tool and library in TypeScript. It checks a spec against the standard, outlines it, lists what to read for work on one module, and exports it as data. |

## Checking a spec

The tool needs Node 22.18 or later.

```sh
npm install
npm run spec-spec -- check spec                 # the standard, checked against itself
npm run spec-spec -- check examples/hop         # the example
npm run spec-spec -- outline examples/hop       # the module tree, and what is still undecided
npm run spec-spec -- closure API examples/hop   # the files needed for work on one module
npm run spec-spec -- export examples/hop        # the whole spec as JSON, for other tools
```

Every problem the checker reports cites the statement of the standard that is violated, so a report can be looked up by searching for its ID.

## Versions

The standard is numbered `MAJOR.MINOR.PATCH`, and every spec names the `MAJOR.MINOR` it follows in the `spec-spec` field of its root. Below 1.0 the standard is a draft, and a new minor version can change what an existing spec means. From 1.0 onward, a spec that conforms to one version conforms to every later version with the same major number, and means the same under it. The rules are under "Versions of this standard" in [spec/SPEC.md](spec/SPEC.md), and each version is described in [spec/changes.spec.md](spec/changes.spec.md).

## Licence

MIT. See [LICENSE](LICENSE).
