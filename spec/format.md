# Format

The files of a spec and what a tool recognises in them. A spec is ordinary Markdown, written for people and checked by programs. The authors choose the headings, their order and everything under them. A program recognises a small set of things by their headings, wherever they are: three kinds of table whose rows have IDs, Scope sections, the contents and the specification info in the index, and references that can be followed and checked.

## Scope

### Covers

- The files of a spec folder
- What a tool recognises in a module, and by which headings
- The tables with IDs, the IDs, and the references between rows

### Leaves

- What a spec says
- How authors arrange a module: its headings, their levels and their order
- How a spec is displayed

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Spec folder | The directory that holds a spec: the index, the modules, and the files they link to | <a id="FORM-spec-folder"></a>FORM-spec-folder |
| Module | A file that the index lists, and the part of the software that the file covers | <a id="FORM-module"></a>FORM-module |
| Index | The file `SPEC.md` at the top of the spec folder, which lists the modules of the spec and holds its settings | <a id="FORM-index"></a>FORM-index |
| Section | A heading and everything after it, up to the next heading at the same level or above | <a id="FORM-section"></a>FORM-section |
| Scope | A section named `Scope`, which lists what the spec covers and what it leaves to the builder | <a id="FORM-scope"></a>FORM-scope |
| Row | A table row that declares an ID: a term, a requirement or an open question | <a id="FORM-row"></a>FORM-row |
| Key | The capital letters and digits before the first hyphen of an ID, such as `API` in `API-slug-taken` | <a id="FORM-key"></a>FORM-key |
| Asset | A file that a module links to and that is not a module, such as an image, a schema or test data | <a id="FORM-asset"></a>FORM-asset |

## Files

A spec is a folder of Markdown files. The index, `SPEC.md`, lists the modules, and is where a reader starts. It is not a module: every requirement is in a module, and no module has rules that the others lack. The file names and the subdirectories are the authors' choice. Keeping assets in a directory named `assets` is a convention, and nothing checks it.

```text
spec/
├── SPEC.md            the index
├── cart.md            a module
├── payments.md        a module
├── admin/
│   └── reports.md     a module in a subdirectory
└── assets/
    └── receipt.png    an asset
```

| ID | Requirement |
| --- | --- |
| <a id="FORM-index-file"></a>FORM-index-file | A spec folder has a file named `SPEC.md` at its top, which is the index |
| <a id="FORM-module-files"></a>FORM-module-files | The modules of a spec are the files that the index lists, whatever their names and whichever directories they are in |
| <a id="FORM-markdown"></a>FORM-markdown | A module is UTF-8 text in GitHub Flavored Markdown |
| <a id="FORM-no-front-matter"></a>FORM-no-front-matter | A module has no front matter |

## Specification info

The index can have a section named `Specification info`, which holds the settings of the spec: what applies to the whole of it. Each setting is an item of a list, with a name, a colon and a value. A spec without the section, or without one of the settings, uses the values that this standard gives. A spec that names no version is checked against the newest version that the checker supports. A name or a value can be written as code.

```markdown
## Specification info

- spec-spec: 0.3
- allow: ../shared/spec
- max-cell-length: 400
- tests: `*.test.ts`
- tests: `e2e/**`
```

The setting `tests` says which files hold tests. A tool that lists the places in the code that cite a row uses it to tell a test that checks the row from the code that implements it. A pattern is written as code, so that a renderer shows its `*` as it is.

| ID | Requirement |
| --- | --- |
| <a id="FORM-specification-info"></a>FORM-specification-info | The index has at most one section named `Specification info`. Each item of a list in it gives the name of one of the settings `spec-spec`, `allow`, `max-cell-length` and `tests`, a colon and a value, and no setting other than `allow` and `tests` has two items |
| <a id="FORM-setting-version"></a>FORM-setting-version | The value of `spec-spec` is the version of this standard that the spec follows, such as `0.3` |
| <a id="FORM-setting-allow"></a>FORM-setting-allow | The value of `allow` is a relative path from the spec folder to a directory outside it that exists. A spec that allows several directories has an item for each |
| <a id="FORM-setting-cell-length"></a>FORM-setting-cell-length | The value of `max-cell-length` is a whole number of at least 1 |
| <a id="FORM-setting-tests"></a>FORM-setting-tests | The value of `tests` is a pattern for the files that hold tests. A spec with several patterns has an item for each |
| <a id="FORM-tests-pattern"></a>FORM-tests-pattern | In a pattern of `tests`, `*` stands for any characters other than `/`, `**` for any characters, and `?` for one character other than `/` |
| <a id="FORM-tests-match"></a>FORM-tests-match | A file holds tests when a pattern of `tests` matches its path from the directory that holds the spec folder, or a part of that path that follows a `/` and runs to its end |
| <a id="FORM-tests-default"></a>FORM-tests-default | A spec without `tests` uses the patterns `*.test.*`, `*.spec.*`, `*_test.*`, `*_spec.*`, `test_*`, `*Test.*`, `*Tests.*`, `test/**`, `tests/**` and `__tests__/**` |

## Paths

A spec says what the software does, so it does not depend on the code that implements it. In a repository that holds both, every path in a spec stays inside the spec folder. An `allow` setting names a directory outside the folder that the spec is allowed to use, such as a folder of modules shared by several specs. Without one, there are none.

| ID | Requirement |
| --- | --- |
| <a id="FORM-file-links"></a>FORM-file-links | A link to a file gives a relative path to a file that exists, spelt in the same upper and lower case as the file's name |
| <a id="FORM-path-allowed"></a>FORM-path-allowed | Every path in a module leads to a file in the spec folder, or to a file under a directory that an `allow` setting names ([FORM-setting-allow]) |
| <a id="FORM-source-link-refused"></a>FORM-source-link-refused | When a module in `spec/` links to `../src/limiter.ts`, and the index has no `allow` setting, the spec does not conform ([FORM-path-allowed]) |
| <a id="FORM-shared-module-allowed"></a>FORM-shared-module-allowed | When the index has the setting `allow` with the value `../shared`, and its contents link to `../shared/rate-limit.md`, `rate-limit.md` is a module of the spec ([FORM-path-allowed], [FORM-module-files]) |

## Headings and content

A module is ordinary Markdown. The authors choose its headings, their levels and their order, and what goes under them. A tool recognises a small set of things by their headings, wherever they are in a file, and checks only those: the three tables with IDs, a section named `Scope`, a section named `References`, and in the index a section named `Contents` and a section named `Specification info`.

A module is easiest to read when it begins with a title and a few sentences that say what it is for, and when each section holds everything about one subject: the text that explains it, its terms, its requirements and its open questions. The standard does not require this.

To draw a flow, a sequence of messages or a set of states, the preferred form is a [Mermaid](https://mermaid.js.org) diagram in a code block marked `mermaid`:

````markdown
```mermaid
stateDiagram-v2
    Unpaid --> Paid: the charge is accepted
    Unpaid --> Unpaid: the charge is declined
```
````

A Mermaid diagram is text. A person or an agent reads it as it is written, a change to it shows in a diff, and GitHub and most Markdown renderers draw it. An image suits what Mermaid cannot draw, such as a wireframe. A diagram is explanation, like all text outside the tables: what must be true of the software is written as rows.

| ID | Requirement |
| --- | --- |
| <a id="FORM-free-markdown"></a>FORM-free-markdown | A module holds any Markdown, under headings that the authors choose, at any levels and in any order |
| <a id="FORM-id-tables"></a>FORM-id-tables | An ID is declared only in a table of requirements, of terms or of open questions, and no other table has a heading `ID` |

## Scope sections

A Scope says what a builder does where the spec is silent ([Reading](reading.md)). It is a section named `Scope`, at any heading level, with a section named `Covers` and a section named `Leaves` one level below it. A Scope is not required. A Scope applies to the section that holds it, so a Scope directly under the title of a module applies to the whole module, and this one applies to Refunds:

```markdown
## Refunds

### Scope

#### Covers

- Which orders can be refunded

#### Leaves

- The wording of the refund email

### Rules

| ID | Requirement |
| --- | --- |
```

A Scope runs to the next heading at its own level or above. A table with IDs that follows a Scope therefore needs a heading before it, as `Rules` is here.

| ID | Requirement |
| --- | --- |
| <a id="FORM-scope-sections"></a>FORM-scope-sections | A section named `Scope` has, one level below its heading, one section named `Covers` and one named `Leaves`, and each holds text |
| <a id="FORM-scope-applies"></a>FORM-scope-applies | A Scope applies to the section under the nearest heading above it that has a higher level, or to the whole module when there is no such heading |
| <a id="FORM-scope-per-section"></a>FORM-scope-per-section | No two Scopes apply to the same section, or to the same whole module |
| <a id="FORM-scope-no-rows"></a>FORM-scope-no-rows | No row with an ID is declared inside a Scope |

## The index

The index lists the modules under a heading named `Contents`, as an ordinary Markdown table of contents: a list of links, nested as the authors like.

```markdown
## Contents

- [Links](links.md)
- [Management](manage.md)
  - [API](manage/api.md)
  - [Dashboard](manage/dashboard.md)
```

| ID | Requirement |
| --- | --- |
| <a id="FORM-contents-list"></a>FORM-contents-list | The index has a section named `Contents` that holds a list. Each item that begins with a link to a file names a module, and no file is listed twice |
| <a id="FORM-index-no-ids"></a>FORM-index-no-ids | The index declares no ID: every row with an ID is in a module |
| <a id="FORM-contents-lists-all"></a>FORM-contents-lists-all | Every Markdown file in the spec folder that declares an ID is listed in the contents of the index |

## Tables with IDs

A table is one of these three when it has exactly these headings. They can be under any heading, and a section can have more than one.

| Headings | Holds |
| --- | --- |
| `ID`, `Requirement` | Requirements |
| `Term`, `Meaning`, `ID` | Terms: words that the module gives a fixed meaning |
| `ID`, `Question`, `Until decided` | Open questions |

| ID | Requirement |
| --- | --- |
| <a id="FORM-requirements-table"></a>FORM-requirements-table | A table headed `ID`, `Requirement` has one row for each requirement |
| <a id="FORM-terms-table"></a>FORM-terms-table | A table headed `Term`, `Meaning`, `ID` has one row for each term |
| <a id="FORM-questions-table"></a>FORM-questions-table | A table headed `ID`, `Question`, `Until decided` has one row for each open question |
| <a id="FORM-cells-filled"></a>FORM-cells-filled | Every row of these tables has as many cells as the table has headings, and no cell is empty |
| <a id="FORM-cell-length"></a>FORM-cell-length | A cell of these tables holds at most 300 characters, or at most the number that the `max-cell-length` setting gives ([FORM-setting-cell-length]) |
| <a id="FORM-rows-stand-alone"></a>FORM-rows-stand-alone | A row is understood without the rows next to it |

A long cell usually holds more than one fact, and reads better as two rows. This is the reason for [FORM-cell-length].

Rows are quoted alone in tests and reports, so each one has to be a full sentence that needs no context. This is the reason for [FORM-rows-stand-alone].

## Requirements

A requirement is one sentence that says what is true of the software. A requirement that applies only in some case gives the case in the sentence: `When the card is declined, the customer is told ...`.

A requirement can also be a concrete case of other requirements, written so that a test can be made from it. It references the requirements that it is a case of: `When the customer pays for an unpaid order twice in one second, one charge is made ([PAY-charged-once])`.

| ID | Requirement |
| --- | --- |
| <a id="FORM-until-decided-cell"></a>FORM-until-decided-cell | The Until decided cell of an open question says what a builder does while the question is open |
| <a id="FORM-no-duplicate-facts"></a>FORM-no-duplicate-facts | A spec never states the same fact in two rows, where one could reference the other |
| <a id="FORM-no-soft-words"></a>FORM-no-soft-words | A requirement never uses `should`, `may`, `optional`, `optionally` or `recommended` |
| <a id="FORM-no-reasons-in-rows"></a>FORM-no-reasons-in-rows | A requirement gives no reason. A reason goes in the text of the section |
| <a id="FORM-soft-word-fails"></a>FORM-soft-word-fails | When a requirement says that a page `should` load quickly, the spec does not conform ([FORM-no-soft-words]) |

A requirement has one strength: the software meets it, or the software does not satisfy the spec. Some standards give a rule one of several strengths, most often with the key words `MUST`, `SHOULD` and `MAY` of RFC 2119. Those strengths suit a standard that many teams implement without being able to ask its authors, because a team can have a reason not to follow a rule that the authors did not foresee. A spec in this format is for one piece of software, and its builder can ask its authors.

In such a spec, a weaker strength has three costs:

- The builder has to guess how much the row matters. A builder that always follows the row has made it a requirement, and a builder that drops it when it is hard has made it nothing.
- The row cannot be judged. Software that does not meet it still satisfies the spec, so a verdict on the row says nothing about the software.
- The decision passes from the authors to the builder, and nothing records what the builder chose.

The common uses of a weaker strength each have a place of their own in a spec:

| A soft word is used to say | Where it goes |
| --- | --- |
| The builder is free to choose | `Leaves` in a Scope |
| The authors prefer something, and why | The text of the section, which adds no requirements |
| The authors have not decided | An open question, whose `Until decided` cell says what the builder does in the meantime |
| A rule has an exception | A requirement that gives the case in its sentence |

These are the reasons for [FORM-no-soft-words].

## IDs

An ID is a name, like the name of a function or a test. It says what the row is about, and it is what code, tests and other rows use to point at the row.

| ID | Requirement |
| --- | --- |
| <a id="FORM-id-shape"></a>FORM-id-shape | An ID is a key, a hyphen, and a name of one to five words joined by hyphens, as in `API-slug-taken` |
| <a id="FORM-key-shape"></a>FORM-key-shape | A key is two to twelve capital letters and digits, starting with a letter |
| <a id="FORM-module-key"></a>FORM-module-key | Every ID that a module declares has the same key, and no ID of another module has that key |
| <a id="FORM-id-name"></a>FORM-id-name | The name in an ID uses lower-case letters and digits only, and starts with a letter |
| <a id="FORM-id-anchor"></a>FORM-id-anchor | A row declares its ID in the cell under `ID`, as an anchor followed by the ID: `<a id="API-slug-taken"></a>API-slug-taken` |
| <a id="FORM-id-unique"></a>FORM-id-unique | An ID is declared by one row only |
| <a id="FORM-id-renamed-everywhere"></a>FORM-id-renamed-everywhere | The ID of a row changes only in a change that also changes every reference to it in the spec and every citation of it in the code and tests, and an ID that a row has had is never given to another row |

A Markdown renderer makes no anchor for a table row, so the row carries its own. This is the reason for [FORM-id-anchor].

The key shows which module a row is in wherever the ID is written: in another module, in code or in a commit. This is the reason for [FORM-module-key].

Code, tests and commits cite a row by its ID. If an ID changed in the spec alone, those citations would point at no row, and if it was given to another row, they would point at the wrong one. A rename that changes every reference and citation with the ID keeps them right. A commit made before the rename keeps the old ID, and the history in version control is the record of the IDs that rows have had and of the rows that were removed. This is the reason for [FORM-id-renamed-everywhere].

## References and link definitions

In a module, a reference is the ID of a row in square brackets, such as `[LINKS-owner-field]`. For a row of another module, a link definition at the end of the file gives the file that declares the ID:

```markdown
[LINKS-owner-field]: ../links.md#LINKS-owner-field
[LIMIT-limit]: ../rate-limit.md#LIMIT-limit
```

The link definitions work like imports in source code. A file can use a row of another module only if it has a link definition for that row, so the end of a file shows every row of another module that it relies on, and where each one is declared. A Markdown renderer also makes each of these references a link.

A reference to a row of the same file has no link definition. The row is in the file that the reader has open, and a renderer shows the reference as the ID in square brackets.

To point at a whole module, use an ordinary link, such as `[Rate limiting](../rate-limit.md)`.

| ID | Requirement |
| --- | --- |
| <a id="FORM-reference-form"></a>FORM-reference-form | A reference is an ID in square brackets, such as `[LINKS-owner-field]`, anywhere in a module outside code |
| <a id="FORM-reference-exists"></a>FORM-reference-exists | A reference names a row that a module of the spec declares |
| <a id="FORM-link-definitions"></a>FORM-link-definitions | A file has one link definition for each ID of another module that the file references: the relative path to the file that declares the ID, then `#` and the ID: `[LINKS-slug-length]: ../links.md#LINKS-slug-length` |
| <a id="FORM-no-local-definitions"></a>FORM-no-local-definitions | A file has no link definition for an ID that the file itself declares |
| <a id="FORM-no-bare-ids"></a>FORM-no-bare-ids | An ID is never written outside square brackets, code and the row that declares it |
| <a id="FORM-no-unused-definitions"></a>FORM-no-unused-definitions | A file has no link definition for an ID that the file does not reference |

A reader sees at the end of a file what it relies on from other modules, as with the imports in source code, and a checker can follow every reference without searching. This is the reason for [FORM-link-definitions], [FORM-no-local-definitions] and [FORM-no-unused-definitions].

A renderer does not show link definitions. A file can show the same information to a reader in a section named `References`, usually at its end: a list with an item for each other module that the file uses, which links to the module and references the rows used. The section is not required, and a formatter writes its list.

```markdown
## References

- [Links](../links.md): [LINKS-owner-field]
- [Rate limiting](../rate-limit.md): [LIMIT-limit]
```

| ID | Requirement |
| --- | --- |
| <a id="FORM-references-list"></a>FORM-references-list | A file has at most one section named `References`. The section references every row of another module that the rest of the file references, and no other row |

## What a spec leaves out

| ID | Requirement |
| --- | --- |
| <a id="FORM-no-work-status"></a>FORM-no-work-status | A spec never records the state of the work: what is done, in progress or planned |
| <a id="FORM-no-secrets"></a>FORM-no-secrets | A spec holds no secret, such as a password or a private key |

## A sample module

This is the file `payments.md` of a spec for a shop. Its index, `SPEC.md`, also lists `cart.md` and `shop.md`.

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

## Messages

| ID | Requirement |
| --- | --- |
| <a id="PAY-declined-message"></a>PAY-declined-message | When the card is declined, the customer is told `Your card was declined` |
| <a id="PAY-provider-down-message"></a>PAY-provider-down-message | When the provider cannot be reached, the customer is told `Try again in a minute` |

The checkout page shows the message above the card form:

```text
Your card was declined
[ Card number          ]
```

## References

- [Shop](shop.md): [SHOP-no-card-data]
- [Cart](cart.md): [CART-order-total]

[CART-order-total]: cart.md#CART-order-total
[SHOP-no-card-data]: shop.md#SHOP-no-card-data
````
