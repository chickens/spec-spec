# Format

The files of a spec and what goes in them. A spec is written for people and checked by programs. People get sections arranged by subject, with any text, tables and examples that help. Programs get three kinds of table with fixed headings, an ID for every row in them, and references that can be followed and checked.

## Scope

### Covers

- The files of a spec folder
- The layout of a module
- The tables with IDs, the IDs, and the references between rows

### Leaves

- What a spec says
- How authors arrange the text of a section
- How a spec is displayed

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Spec folder | The directory that holds a spec: the index, the modules, and the files they link to | <a id="FORM-spec-folder"></a>FORM-spec-folder |
| Module | A file that the index lists, and the part of the software that the file covers | <a id="FORM-module"></a>FORM-module |
| Index | The file `SPEC.md` at the top of the spec folder, which says what the spec is for and lists its modules | <a id="FORM-index"></a>FORM-index |
| Row | A table row that declares an ID: a term, a requirement or an open question | <a id="FORM-row"></a>FORM-row |
| Key | The capital letters and digits before the first hyphen of an ID, such as `API` in `API-slug-taken` | <a id="FORM-key"></a>FORM-key |
| Asset | A file that a module links to and that is not a module, such as an image, a schema or test data | <a id="FORM-asset"></a>FORM-asset |

## Files

A spec is a folder of Markdown files. The index, `SPEC.md`, lists the modules, and is where a reader starts. It is not a module: every requirement is in a module, and every module has the same form. The file names and the subdirectories are the authors' choice. Keeping assets in a directory named `assets` is a convention, and nothing checks it.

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
| <a id="FORM-no-front-matter"></a>FORM-no-front-matter | A module has no front matter: it begins with its title |

## Config file

A spec folder can have a config file, `.spec-config.json`, at its top. It holds the settings of the spec that belong to no module. A spec without the file, or without one of its members, uses the values that this standard gives. A spec that names no version is checked against the newest version that the checker supports.

```json
{
  "spec-spec": "0.1",
  "allow": ["../shared/spec"],
  "max-cell-length": 400
}
```

| ID | Requirement |
| --- | --- |
| <a id="FORM-config-file"></a>FORM-config-file | A spec folder has at most one config file, named `.spec-config.json`, at its top: one JSON object with no member other than `spec-spec`, `allow` and `max-cell-length` |
| <a id="FORM-config-version"></a>FORM-config-version | `spec-spec` in the config file is the version of this standard that the spec follows, as a string such as `"0.1"` |
| <a id="FORM-config-allow"></a>FORM-config-allow | `allow` in the config file lists directories outside the spec folder, each as a relative path from the spec folder to a directory that exists |
| <a id="FORM-config-cell-length"></a>FORM-config-cell-length | `max-cell-length` in the config file is a whole number of at least 1 |

## Paths

A spec says what the software does, so it does not depend on the code that implements it. In a repository that holds both, every path in a spec stays inside the spec folder. The config file can list directories outside the folder that the spec is allowed to use, such as a folder of modules shared by several specs. Without it, there are none.

| ID | Requirement |
| --- | --- |
| <a id="FORM-file-links"></a>FORM-file-links | A link to a file gives a relative path to a file that exists, spelt in the same upper and lower case as the file's name |
| <a id="FORM-path-allowed"></a>FORM-path-allowed | Every path in a module leads to a file in the spec folder, or to a file under a directory that `allow` in the config file lists ([FORM-config-allow]) |
| <a id="FORM-source-link-refused"></a>FORM-source-link-refused | When a module in `spec/` links to `../src/limiter.ts`, and the spec has no config file, the spec does not conform ([FORM-path-allowed]) |
| <a id="FORM-shared-module-allowed"></a>FORM-shared-module-allowed | When the config file has `"allow": ["../shared"]` and the index lists `../shared/rate-limit.md`, `rate-limit.md` is a module of the spec ([FORM-path-allowed], [FORM-module-files]) |

## Title and sections

A module is arranged by subject. Each `##` section covers one subject and holds everything about it: the text that explains it, examples, the terms it defines, its requirements and its open questions. A section can then be read alone, and moved to another module in one piece.

| ID | Requirement |
| --- | --- |
| <a id="FORM-title"></a>FORM-title | A module begins with one `#` heading, which is its title |
| <a id="FORM-description"></a>FORM-description | The description follows the title: plain prose that says what the module is for |
| <a id="FORM-sections"></a>FORM-sections | After the description come sections, each a `##` heading, with names and an order that the authors choose |
| <a id="FORM-free-content"></a>FORM-free-content | A section holds any Markdown: text, lists, code blocks, images, tables and headings below `##` |
| <a id="FORM-id-tables"></a>FORM-id-tables | An ID is declared only in a table of requirements, of terms or of open questions, and no other table has a heading `ID` |

## Scope and the index

One section name is fixed. Every module has a section named `Scope`, which says what a builder does where the module is silent. The index lists the modules in a section named `Contents`. The list is nested in the same way as the directories that hold the files, so it shows where each module is:

```markdown
## Contents

- [Links](links.md): what a link is
- [Management](manage.md): how members look after links
- manage/
  - [API](manage/api.md): the HTTP interface
```

| ID | Requirement |
| --- | --- |
| <a id="FORM-module-has-scope"></a>FORM-module-has-scope | Every module has a section named `Scope` |
| <a id="FORM-scope-sections"></a>FORM-scope-sections | A section named `Scope` has one section headed `### Covers` and one headed `### Leaves`, and each holds text |
| <a id="FORM-contents-list"></a>FORM-contents-list | The index has a section named `Contents` that holds a list, in which every item either begins with a link to the file of a module or is the name of a directory ending in `/`, and no file is listed twice |
| <a id="FORM-contents-nesting"></a>FORM-contents-nesting | The item for a module is nested under the items that name the directories its file is in, in order, and under no other directory item, so a file at the top of the spec folder is under none |
| <a id="FORM-index-form"></a>FORM-index-form | The index begins with a `#` title and a description of what the spec is for, as a module does |
| <a id="FORM-index-no-ids"></a>FORM-index-no-ids | The index declares no ID: every row with an ID is in a module |
| <a id="FORM-contents-lists-all"></a>FORM-contents-lists-all | Every Markdown file in the spec folder that declares an ID is listed in the contents of the index |

## Tables with IDs

A table is one of these three when it has exactly these headings. They can be in any section, and a section can have more than one.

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
| <a id="FORM-cell-length"></a>FORM-cell-length | A cell of these tables holds at most 300 characters, or at most the number that the config file gives as `max-cell-length` ([FORM-config-cell-length]) |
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

A soft word leaves the builder to guess how much the row matters. This is the reason for [FORM-no-soft-words].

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
| <a id="FORM-ids-never-change"></a>FORM-ids-never-change | The ID of a row never changes, and the ID of a removed row is never given to another row |

A Markdown renderer makes no anchor for a table row, so the row carries its own. This is the reason for [FORM-id-anchor].

The key shows which module a row is in wherever the ID is written: in another module, in code or in a commit. This is the reason for [FORM-module-key].

Code, tests and commits cite a row by its ID. If an ID changed, or was given to another row, those citations would point at the wrong row. The history in version control is the record of the rows that were removed. This is the reason for [FORM-ids-never-change].

## References

In a module, a reference is the ID of a row in square brackets, such as `[LINKS-owner-field]`. At the end of the file, a link definition gives the file that declares the ID:

```markdown
[LINKS-owner-field]: ../links.md#LINKS-owner-field
[LIMIT-limit]: ../rate-limit.md#LIMIT-limit
```

The link definitions work like imports in source code. A file can use a row of another module only if it has a link definition for that row, so the end of a file shows every row it relies on and where each one is declared. A Markdown renderer also makes each reference a link. To point at a whole module, use an ordinary link, such as `[Rate limiting](../rate-limit.md)`.

| ID | Requirement |
| --- | --- |
| <a id="FORM-reference-form"></a>FORM-reference-form | A reference is an ID in square brackets, such as `[LINKS-owner-field]`, anywhere in a module outside code |
| <a id="FORM-reference-exists"></a>FORM-reference-exists | A reference names a row that a module of the spec declares |
| <a id="FORM-link-definitions"></a>FORM-link-definitions | A file has one link definition for each ID that the file references: the relative path to the file that declares the ID, then `#` and the ID: `[LINKS-slug-length]: ../links.md#LINKS-slug-length` |
| <a id="FORM-local-link-definition"></a>FORM-local-link-definition | The link definition for an ID that the same file declares gives `#` and the ID alone: `[API-slug-taken]: #API-slug-taken` |
| <a id="FORM-no-bare-ids"></a>FORM-no-bare-ids | An ID is never written outside square brackets, code and the row that declares it |
| <a id="FORM-no-unused-definitions"></a>FORM-no-unused-definitions | A file has no link definition for an ID that the file does not reference |

A reader sees at the end of a file what it relies on, as with the imports in source code, and a checker can follow every reference without searching. This is the reason for [FORM-link-definitions] and [FORM-no-unused-definitions].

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

[CART-order-total]: cart.md#CART-order-total
[PAY-charged-once]: #PAY-charged-once
[SHOP-no-card-data]: shop.md#SHOP-no-card-data
````

[FORM-cell-length]: #FORM-cell-length
[FORM-config-allow]: #FORM-config-allow
[FORM-config-cell-length]: #FORM-config-cell-length
[FORM-id-anchor]: #FORM-id-anchor
[FORM-ids-never-change]: #FORM-ids-never-change
[FORM-link-definitions]: #FORM-link-definitions
[FORM-module-files]: #FORM-module-files
[FORM-module-key]: #FORM-module-key
[FORM-no-soft-words]: #FORM-no-soft-words
[FORM-no-unused-definitions]: #FORM-no-unused-definitions
[FORM-path-allowed]: #FORM-path-allowed
[FORM-rows-stand-alone]: #FORM-rows-stand-alone
