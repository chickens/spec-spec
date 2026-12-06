---
key: FORM
references:
  - reading.md
---

# Format

The files of a spec and what goes in them. A spec is written for people and checked by programs. People get sections arranged by subject, with any text, tables and examples that help. Programs get three kinds of table with fixed headings, an ID for every row in them, and references that can be followed and checked.

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Spec folder | The directory that holds a spec: the root, the other modules, and the files they link to | <a id="FORM-spec-folder"></a>FORM-spec-folder |
| Module | A Markdown file of a spec that begins with front matter, and the part of the software that the file covers | <a id="FORM-module"></a>FORM-module |
| Root | The module in the file `SPEC.md` at the top of the spec folder | <a id="FORM-root"></a>FORM-root |
| Row | A table row that declares an ID: a term, a requirement, a scenario or an open question | <a id="FORM-row"></a>FORM-row |
| Body | Everything in a module after its front matter | <a id="FORM-body"></a>FORM-body |
| Asset | A file that a module links to and that is not a module, such as an image, a schema or test data | <a id="FORM-asset"></a>FORM-asset |

## Files

A spec is a folder of Markdown files. The file names and the subdirectories are the authors' choice. Keeping assets in a directory named `assets` is a convention, and nothing checks it.

```text
spec/
├── SPEC.md            the root
├── cart.md            a module
├── payments.md        a module
├── admin/
│   └── reports.md     a module in a subdirectory
└── assets/
    └── receipt.png    an asset
```

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-root-file"></a>FORM-root-file | | A spec folder has a file named `SPEC.md` at its top, which is the root | |
| <a id="FORM-module-files"></a>FORM-module-files | | Every Markdown file in the spec folder that begins with front matter is a module, whatever its name and whichever directory it is in | |
| <a id="FORM-markdown"></a>FORM-markdown | | A module is UTF-8 text in GitHub Flavored Markdown | |

## Front matter

```yaml
---
spec-spec: "0.1"
key: SHOP
allow:
  - ../shared/spec
---
```

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-front-matter"></a>FORM-front-matter | | A module begins with front matter: YAML fields between two lines of `---` | |
| <a id="FORM-no-other-fields"></a>FORM-no-other-fields | | Front matter has no field other than `key`, `spec-spec`, `references`, `allow`, `status` and `retired` | |
| <a id="FORM-key-field"></a>FORM-key-field | | `key` is two to twelve capital letters and digits, starting with a letter, that no other module in the spec uses | |
| <a id="FORM-version-field"></a>FORM-version-field | In the root, and in no other module | `spec-spec` is the version of this standard that the spec follows, as a quoted string such as `"0.1"` | |
| <a id="FORM-status-field"></a>FORM-status-field | The module is a draft, or is retired | `status` is `draft` or `retired` | |
| <a id="FORM-retired-field"></a>FORM-retired-field | A row has been removed from the module | `retired` lists every ID that the module once declared and has since removed | |

The fields `references` and `allow` are covered under References and Paths in this module.

## Paths

A spec says what the software does, so it does not depend on the code that implements it. In a repository that holds both, every path in a spec stays inside the spec folder. The root can list directories outside the folder that the spec is allowed to use, such as a folder of modules shared by several specs. Without `allow`, there are none.

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-file-links"></a>FORM-file-links | | A link to a file gives a relative path to a file that exists, spelt in the same upper and lower case as the file's name | |
| <a id="FORM-path-allowed"></a>FORM-path-allowed | | Every path in a module leads to a file in the spec folder, or to a file under a directory that `allow` lists | |
| <a id="FORM-allow-field"></a>FORM-allow-field | In the root, and in no other module | `allow` lists directories outside the spec folder, each as a relative path from the spec folder to a directory that exists | |
| <a id="FORM-source-link-refused"></a>FORM-source-link-refused | A module in `spec/` links to `../src/limiter.ts`, and the root has no `allow` | The spec does not conform | [FORM-path-allowed] |
| <a id="FORM-shared-module-allowed"></a>FORM-shared-module-allowed | The root has `allow: [../shared]`, and a module lists `../shared/rate-limit.md` in `references` | The spec conforms, and `rate-limit.md` is a module of the spec | [FORM-path-allowed], [FORM-outside-modules] |

## Body

The body is arranged by subject. Each `##` section covers one subject and holds everything about it: the text that explains it, examples, the terms it defines, its requirements and its open questions. A section can then be read alone, and moved to another module in one piece.

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-title"></a>FORM-title | | The body begins with one `#` heading, which is the module's title | |
| <a id="FORM-description"></a>FORM-description | | The description follows the title: plain prose that says what the module is for | |
| <a id="FORM-sections"></a>FORM-sections | | After the description come sections, each a `##` heading, with names and an order that the authors choose | |
| <a id="FORM-free-content"></a>FORM-free-content | | A section holds any Markdown: text, lists, code blocks, images, tables and headings below `##` | |
| <a id="FORM-id-tables"></a>FORM-id-tables | | An ID is declared only in a table of requirements, of terms or of open questions, and no other table has a heading `ID` | |

## Fixed sections

Three section names are fixed. They hold what applies to a whole module or a whole spec.

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-root-has-how-to-read"></a>FORM-root-has-how-to-read | | The root, and only the root, has a section named `How to read this spec` | |
| <a id="FORM-how-to-read-text"></a>FORM-how-to-read-text | | How to read this spec holds the text of [how-to-read.md](assets/how-to-read.md), word for word, with the version that the root names | |
| <a id="FORM-root-has-scope"></a>FORM-root-has-scope | | The root has a section named `Scope` | |
| <a id="FORM-scope-table"></a>FORM-scope-table | | A section named `Scope` holds a table headed `This spec`, `What`, with a row `Covers` and a row `Leaves` | |
| <a id="FORM-modules-table"></a>FORM-modules-table | | The root, and only the root, has a section named `Modules`, with a table headed `Module`, `About`, whose rows each begin with a link to a module | |
| <a id="FORM-modules-lists-all"></a>FORM-modules-lists-all | | The Modules table has one row for every module of the spec other than the root | |

## Tables with IDs

A table is one of these three when it has exactly these headings. They can be in any section, and a section can have more than one.

| Headings | Holds |
| --- | --- |
| `ID`, `When`, `Requirement`, `Example of` | Requirements and scenarios |
| `Term`, `Meaning`, `ID` | Terms: words that the module gives a fixed meaning |
| `ID`, `Question`, `Until decided` | Open questions |

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-requirements-table"></a>FORM-requirements-table | | A table headed `ID`, `When`, `Requirement`, `Example of` has one row for each requirement and each scenario | |
| <a id="FORM-terms-table"></a>FORM-terms-table | | A table headed `Term`, `Meaning`, `ID` has one row for each term | |
| <a id="FORM-questions-table"></a>FORM-questions-table | | A table headed `ID`, `Question`, `Until decided` has one row for each open question | |
| <a id="FORM-cells-filled"></a>FORM-cells-filled | | Every row of these tables has as many cells as the table has headings, and no cell is empty except under `When` and `Example of` | |
| <a id="FORM-cell-length"></a>FORM-cell-length | | A cell of these tables holds at most 200 characters | |
| <a id="FORM-rows-stand-alone"></a>FORM-rows-stand-alone | | A row is understood without the rows next to it | |

A long cell usually holds more than one fact, and reads better as two rows. This is the reason for [FORM-cell-length].

Rows are quoted alone in tests and reports, so each one has to be a full sentence that needs no context. This is the reason for [FORM-rows-stand-alone].

## Requirements and scenarios

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-when-cell"></a>FORM-when-cell | | The When cell of a requirement gives the condition under which its Requirement cell holds, and is empty for a requirement that always holds | |
| <a id="FORM-scenario-row"></a>FORM-scenario-row | | A requirement with its Example of cell filled in is a scenario: its When cell gives a case, and its Requirement cell gives what happens in that case | |
| <a id="FORM-example-of-cell"></a>FORM-example-of-cell | | The Example of cell of a scenario references at least one requirement that the scenario tests | |
| <a id="FORM-until-decided-cell"></a>FORM-until-decided-cell | | The Until decided cell of an open question says what a builder does while the question is open | |
| <a id="FORM-no-duplicate-facts"></a>FORM-no-duplicate-facts | | A spec never states the same fact in two rows, where one could reference the other | |
| <a id="FORM-no-soft-words"></a>FORM-no-soft-words | | A requirement never uses `should`, `may`, `optional`, `optionally` or `recommended` | |
| <a id="FORM-no-reasons-in-rows"></a>FORM-no-reasons-in-rows | | A requirement gives no reason. A reason goes in the text of the section | |
| <a id="FORM-soft-word-fails"></a>FORM-soft-word-fails | A requirement says that a page `should` load quickly | The spec does not conform | [FORM-no-soft-words] |

A soft word leaves the builder to guess how much the row matters. This is the reason for [FORM-no-soft-words].

## IDs

An ID is a name, like the name of a function or a test. It says what the row is about, and it is what code, tests and other rows use to point at the row.

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-id-shape"></a>FORM-id-shape | | An ID is the module's key, a hyphen, and a name of one to five words joined by hyphens, as in `API-slug-taken` | |
| <a id="FORM-id-name"></a>FORM-id-name | | The name in an ID uses lower-case letters and digits only, and starts with a letter | |
| <a id="FORM-id-anchor"></a>FORM-id-anchor | | A row declares its ID in the cell under `ID`, as an anchor followed by the ID: `<a id="API-slug-taken"></a>API-slug-taken` | |
| <a id="FORM-id-unique"></a>FORM-id-unique | | An ID is declared by one row only | |
| <a id="FORM-removed-is-retired"></a>FORM-removed-is-retired | | When a row is removed, its ID is added to `retired` ([FORM-retired-field]) | |
| <a id="FORM-ids-never-change"></a>FORM-ids-never-change | | The ID of a row never changes, and a retired ID is never given to another row | |
| <a id="FORM-removed-row-retired"></a>FORM-removed-row-retired | An author removes the row `API-slug-taken` from a module with the key `API` | The spec conforms only if `retired` in that module lists `API-slug-taken`, and no row declares it | [FORM-removed-is-retired], [FORM-ids-never-change] |

A Markdown renderer makes no anchor for a table row, so the row carries its own. This is the reason for [FORM-id-anchor].

## References

References work like imports in source code. A module can use a row of another module only if it lists that module's file in `references`. Nothing is found by searching the folder, and listing one module does not give access to the modules that it lists. Two modules can list each other.

```yaml
---
key: API
references:
  - ../links.md
  - ../rate-limit.md
---
```

In the body, a reference is the ID in square brackets. The link definitions at the end of the file make each one a link that a Markdown renderer follows. To point at a whole module, use an ordinary link, such as `[Rate limiting](../rate-limit.md)`.

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-reference-form"></a>FORM-reference-form | | A reference is an ID in square brackets, such as `[LINKS-owner-field]`, anywhere in the body outside code | |
| <a id="FORM-reference-exists"></a>FORM-reference-exists | | A reference names a row that a module of the spec declares | |
| <a id="FORM-references-field"></a>FORM-references-field | The body references a row of another module | `references` lists the path of every other module whose rows the body references, and no other path | |
| <a id="FORM-references-paths"></a>FORM-references-paths | | A path in `references` is relative to the file that holds it, leads to a module other than that file, and is listed once | |
| <a id="FORM-outside-modules"></a>FORM-outside-modules | | A module outside the spec folder is a module of the spec when a module of the spec lists it in `references` | |
| <a id="FORM-link-definitions"></a>FORM-link-definitions | | A file has one link definition for each ID that its body references: the path to the file that declares the ID, then `#` and the ID: `[LINKS-slug-length]: ../links.md#LINKS-slug-length` | |
| <a id="FORM-local-link-definition"></a>FORM-local-link-definition | | The link definition for an ID that the same file declares gives `#` and the ID alone: `[API-slug-taken]: #API-slug-taken` | |
| <a id="FORM-no-reference-to-draft"></a>FORM-no-reference-to-draft | | A row of a module in force ([READ-module-in-force]) references no row of a module that is not in force | |
| <a id="FORM-no-bare-ids"></a>FORM-no-bare-ids | | An ID is never written outside square brackets, code and the row that declares it | |
| <a id="FORM-no-unused-definitions"></a>FORM-no-unused-definitions | | A file has no link definition for an ID that its body does not reference | |
| <a id="FORM-cross-module-reference"></a>FORM-cross-module-reference | The body of `manage/api.md` references `[LINKS-owner-field]`, a row of `links.md` | The spec conforms only if `references` in `manage/api.md` lists `../links.md`, and the file has `[LINKS-owner-field]: ../links.md#LINKS-owner-field` | [FORM-references-field], [FORM-link-definitions] |
| <a id="FORM-unlisted-module-fails"></a>FORM-unlisted-module-fails | `api.md` lists `links.md`, `links.md` lists `owners.md`, and the body of `api.md` references a row of `owners.md` | The spec does not conform until `api.md` lists `owners.md` itself | [FORM-references-field] |

A reader sees at the top of a file what it relies on, as with the imports in source code. This is the reason for [FORM-references-field].

## What a spec leaves out

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-no-work-status"></a>FORM-no-work-status | | A spec never records the state of the work: what is done, in progress or planned | |
| <a id="FORM-no-secrets"></a>FORM-no-secrets | | A spec holds no secret, such as a password or a private key | |

## A sample module

This is the file `payments.md` of a spec for a shop. Its root is `SPEC.md`, with the key `SHOP`, and `cart.md` is another module.

````markdown
---
key: PAY
references:
  - SPEC.md
  - cart.md
---

# Payments

Takes payment for an order. A wrong charge costs more than a slow one, so correctness comes first.

## Scope

| This spec | What |
| --- | --- |
| Covers | Which payments are accepted, what the customer is told, and what is stored |
| Leaves | The payment provider's library, logging, and retries |

## Charging

The customer pays by card. The payment provider makes the charge, and tells Shop whether it was accepted.

| Term | Meaning | ID |
| --- | --- | --- |
| Charge | One attempt to take the total of an order from a card | <a id="PAY-charge"></a>PAY-charge |

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="PAY-charged-once"></a>PAY-charged-once | | An order is charged once, for its total ([CART-order-total]) | |
| <a id="PAY-declined-unpaid"></a>PAY-declined-unpaid | | A charge that the card issuer declines leaves the order unpaid | |
| <a id="PAY-no-card-numbers"></a>PAY-no-card-numbers | | A card number is never stored ([SHOP-no-card-data]) | |
| <a id="PAY-double-payment"></a>PAY-double-payment | The customer pays for an unpaid order twice in one second | One charge is made | [PAY-charged-once] |

A double charge has to be found and refunded by hand. This is the reason for [PAY-charged-once].

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-refunds"></a>PAY-refunds | Are refunds made from here? | No refund is built |

## Messages

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="PAY-declined-message"></a>PAY-declined-message | The card is declined | The customer is told `Your card was declined` | |
| <a id="PAY-provider-down-message"></a>PAY-provider-down-message | The provider cannot be reached | The customer is told `Try again in a minute` | |

The checkout page shows the message above the card form:

```text
Your card was declined
[ Card number          ]
```

[CART-order-total]: cart.md#CART-order-total
[PAY-charged-once]: #PAY-charged-once
[SHOP-no-card-data]: SPEC.md#SHOP-no-card-data
````

[FORM-cell-length]: #FORM-cell-length
[FORM-id-anchor]: #FORM-id-anchor
[FORM-ids-never-change]: #FORM-ids-never-change
[FORM-link-definitions]: #FORM-link-definitions
[FORM-no-soft-words]: #FORM-no-soft-words
[FORM-outside-modules]: #FORM-outside-modules
[FORM-path-allowed]: #FORM-path-allowed
[FORM-references-field]: #FORM-references-field
[FORM-removed-is-retired]: #FORM-removed-is-retired
[FORM-retired-field]: #FORM-retired-field
[FORM-rows-stand-alone]: #FORM-rows-stand-alone
[READ-module-in-force]: reading.md#READ-module-in-force
