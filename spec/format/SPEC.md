---
key: FORM
references: [READ]
---

# Format

The files of a spec and what goes in them. The format is strict on purpose: a spec is read by programs as well as people, so everything that binds sits in a table row with an ID, every reference is a link that can be followed and checked, and a file says at its top which other modules it relies on. A [sample module](exhibits/example.md) shows all of it at once.

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Module | A directory that holds a `SPEC.md`, and the part of the software that file covers | <a id="FORM-module"></a>FORM-module |
| Row | A table row that declares an ID: a term, a requirement, a scenario or an open question | <a id="FORM-row"></a>FORM-row |
| Body | Everything in a `SPEC.md` after its front matter | <a id="FORM-body"></a>FORM-body |
| Exhibit | A file in a module's `exhibits` directory, such as an image, a schema or test data | <a id="FORM-exhibit"></a>FORM-exhibit |

## Requirements

### Files

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-directory-tree"></a>FORM-directory-tree | | A spec is a directory tree, and a module is a directory in it that holds a file named `SPEC.md` | |
| <a id="FORM-root"></a>FORM-root | | The root is the one module that is inside no other module | |
| <a id="FORM-parent"></a>FORM-parent | | A module's parent is the nearest module whose directory contains it | |
| <a id="FORM-other-files"></a>FORM-other-files | | Every other file that a module relies on is an exhibit of that module | |
| <a id="FORM-markdown"></a>FORM-markdown | | `SPEC.md` is UTF-8 text in GitHub Flavored Markdown | |
| <a id="FORM-file-links"></a>FORM-file-links | | An inline link to a file gives a relative path to a file that exists | |
| <a id="FORM-no-module-in-exhibits"></a>FORM-no-module-in-exhibits | | A module is never inside an `exhibits` directory | |

### Front matter

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-front-matter"></a>FORM-front-matter | | `SPEC.md` begins with front matter: YAML fields between two lines of `---` | |
| <a id="FORM-no-other-fields"></a>FORM-no-other-fields | | Front matter has no field other than `key`, `spec-spec`, `references`, `status` and `retired` | |
| <a id="FORM-key-field"></a>FORM-key-field | | `key` is two to twelve capital letters and digits, starting with a letter, that no other module in the spec uses | |
| <a id="FORM-version-field"></a>FORM-version-field | In the root, and in no other module | `spec-spec` is the version of this standard that the spec follows, as a quoted string such as `"0.1"` | |
| <a id="FORM-references-field"></a>FORM-references-field | The body references another module | `references` lists the key of every other module that the body references ([FORM-reference-form]), and no other key | |
| <a id="FORM-status-field"></a>FORM-status-field | The module is a draft, or is retired | `status` is `draft` or `retired` | |
| <a id="FORM-retired-field"></a>FORM-retired-field | A row has been removed from the module | `retired` lists every ID that the module once declared and has since removed | |
| <a id="FORM-cross-module-reference"></a>FORM-cross-module-reference | The body of a module `API` in `manage/api` references `[LINKS-owner-field]`, a row of a module `LINKS` in `links` | The spec conforms only if `references` in `API` lists `LINKS`, and the file has `[LINKS-owner-field]: ../../links/SPEC.md#LINKS-owner-field` | [FORM-references-field], [FORM-link-definitions] |

### Body

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-title"></a>FORM-title | | The body begins with one `#` heading, which is the module's title | |
| <a id="FORM-description"></a>FORM-description | | The description follows the title: plain prose that says what the module is for | |
| <a id="FORM-section-order"></a>FORM-section-order | | After the description come sections, each a `##` heading, each at most once, in this order: How to read this spec, Scope, Modules, Terms, Requirements, Why, Open questions | |
| <a id="FORM-section-content"></a>FORM-section-content | | Scope, Modules, Terms, Why and Open questions each hold only what the rows under Sections in this module give for them, and no other text | |
| <a id="FORM-cells-filled"></a>FORM-cells-filled | | Every row of a table has as many cells as the table has headings, and no cell is empty except under `When` and `Example of` | |
| <a id="FORM-cell-length"></a>FORM-cell-length | | A cell holds at most 200 characters | |
| <a id="FORM-rows-stand-alone"></a>FORM-rows-stand-alone | | A row is understood without the rows next to it | |

### Sections

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-how-to-read-text"></a>FORM-how-to-read-text | | How to read this spec holds the text of [how-to-read.md](exhibits/how-to-read.md), word for word, with the version that the root names | |
| <a id="FORM-scope-table"></a>FORM-scope-table | | Scope holds a table headed `This spec`, `What`, with a row `Covers` and a row `Leaves` | |
| <a id="FORM-modules-table"></a>FORM-modules-table | | Modules holds a table headed `Module`, `About`, with one row for each child module, whose first cell is a reference to the child | |
| <a id="FORM-terms-table"></a>FORM-terms-table | | Terms holds a table headed `Term`, `Meaning`, `ID`, with one row for each word that the module gives a fixed meaning | |
| <a id="FORM-requirements-table"></a>FORM-requirements-table | | Requirements holds tables headed `ID`, `When`, `Requirement`, `Example of`, with one row for each requirement and each scenario | |
| <a id="FORM-requirements-groups"></a>FORM-requirements-groups | | `###` headings in Requirements group the tables by subject | |
| <a id="FORM-requirements-text"></a>FORM-requirements-text | | Requirements also holds paragraphs and code blocks outside its tables, which explain the rows | |
| <a id="FORM-why-table"></a>FORM-why-table | | Why holds a table headed `Row`, `Why`, with one row for each reason, whose first cell references the rows that the reason explains | |
| <a id="FORM-questions-table"></a>FORM-questions-table | | Open questions holds a table headed `ID`, `Question`, `Until decided`, or the single word `None` | |
| <a id="FORM-root-has-scope"></a>FORM-root-has-scope | | The root has a Scope section | |
| <a id="FORM-parent-has-modules"></a>FORM-parent-has-modules | | A module with children has a Modules section | |
| <a id="FORM-always-open-questions"></a>FORM-always-open-questions | | Every module has an Open questions section | |
| <a id="FORM-root-has-how-to-read"></a>FORM-root-has-how-to-read | | The root, and only the root, has a How to read this spec section | |

### Rows

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-when-cell"></a>FORM-when-cell | | The When cell of a requirement gives the condition under which its Requirement cell holds, and is empty for a requirement that always holds | |
| <a id="FORM-scenario-row"></a>FORM-scenario-row | | A row of Requirements with its Example of cell filled in is a scenario: its When cell gives a case, and its Requirement cell gives what happens in that case | |
| <a id="FORM-example-of-cell"></a>FORM-example-of-cell | | The Example of cell of a scenario references at least one requirement that the scenario tests | |
| <a id="FORM-until-decided-cell"></a>FORM-until-decided-cell | | The Until decided cell of an open question says what a builder does while the question is open | |
| <a id="FORM-no-duplicate-facts"></a>FORM-no-duplicate-facts | | A spec never states the same fact in two rows, where one could reference the other | |
| <a id="FORM-no-soft-words"></a>FORM-no-soft-words | | A requirement never uses `should`, `may`, `optional`, `optionally` or `recommended` | |
| <a id="FORM-no-reasons-in-rows"></a>FORM-no-reasons-in-rows | | A requirement gives no reason, which belongs in Why | |
| <a id="FORM-soft-word-fails"></a>FORM-soft-word-fails | A requirement says that a page `should` load quickly | The spec does not conform | [FORM-no-soft-words] |

### IDs

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-id-shape"></a>FORM-id-shape | | An ID is the module's key, a hyphen, and a name of one to five words joined by hyphens, as in `API-slug-taken` | |
| <a id="FORM-id-name"></a>FORM-id-name | | The name in an ID uses lower-case letters and digits only, and starts with a letter | |
| <a id="FORM-id-anchor"></a>FORM-id-anchor | | A row declares its ID in the cell under `ID`, as an anchor followed by the ID: `<a id="API-slug-taken"></a>API-slug-taken` | |
| <a id="FORM-id-unique"></a>FORM-id-unique | | An ID is declared by one row only | |
| <a id="FORM-removed-is-retired"></a>FORM-removed-is-retired | | When a row is removed, its ID is added to `retired` ([FORM-retired-field]) | |
| <a id="FORM-ids-never-change"></a>FORM-ids-never-change | | The ID of a row never changes, and a retired ID is never given to another row | |
| <a id="FORM-removed-row-retired"></a>FORM-removed-row-retired | An author removes the row `API-slug-taken` from a module `API` | The spec conforms only if `retired` in `API` lists `API-slug-taken`, and no row declares it | [FORM-removed-is-retired], [FORM-ids-never-change] |

### References

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-reference-form"></a>FORM-reference-form | | A reference is an ID or a module's key in square brackets, such as `[LINKS-owner-field]` or `[LIMIT]`, anywhere in the body outside code | |
| <a id="FORM-reference-exists"></a>FORM-reference-exists | | A reference names a row or a module that is in the spec | |
| <a id="FORM-link-definitions"></a>FORM-link-definitions | | A file has one link definition for each ID that its body references: the path to the `SPEC.md` that declares the ID, then `#` and the ID: `[LINKS-slug-length]: ../links/SPEC.md#LINKS-slug-length` | |
| <a id="FORM-local-link-definition"></a>FORM-local-link-definition | | The link definition for an ID that the same file declares gives `#` and the ID alone: `[API-slug-taken]: #API-slug-taken` | |
| <a id="FORM-key-link-definition"></a>FORM-key-link-definition | | The link definition for a module's key gives the relative path to that module's `SPEC.md`: `[LIMIT]: ../rate-limit/SPEC.md` | |
| <a id="FORM-no-reference-to-draft"></a>FORM-no-reference-to-draft | | A row of a module in force ([READ-module-in-force]) references no row of a module that is not in force | |
| <a id="FORM-no-bare-ids"></a>FORM-no-bare-ids | | An ID is never written outside square brackets, code and the row that declares it | |
| <a id="FORM-no-unused-definitions"></a>FORM-no-unused-definitions | | A file has no link definition for an ID or a key that its body does not reference | |

### What a spec leaves out

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="FORM-no-work-status"></a>FORM-no-work-status | | A spec never records the state of the work: what is done, in progress or planned | |
| <a id="FORM-no-secrets"></a>FORM-no-secrets | | A spec holds no secret, such as a password or a private key | |

## Why

| Row | Why |
| --- | --- |
| [FORM-references-field] | A reader sees at the top of a file what it relies on, as with the imports in source code |
| [FORM-cell-length] | A long cell usually holds more than one fact, and reads better as two rows |
| [FORM-id-anchor] | A Markdown renderer makes no anchor for a table row, so the row carries its own |
| [FORM-no-soft-words] | A soft word leaves the builder to guess how much the row matters |
| [FORM-rows-stand-alone] | Rows are quoted alone in tests and reports, so each one has to be a full sentence that needs no context |

## Open questions

None

[FORM-cell-length]: #FORM-cell-length
[FORM-id-anchor]: #FORM-id-anchor
[FORM-ids-never-change]: #FORM-ids-never-change
[FORM-link-definitions]: #FORM-link-definitions
[FORM-no-soft-words]: #FORM-no-soft-words
[FORM-reference-form]: #FORM-reference-form
[FORM-references-field]: #FORM-references-field
[FORM-removed-is-retired]: #FORM-removed-is-retired
[FORM-retired-field]: #FORM-retired-field
[FORM-rows-stand-alone]: #FORM-rows-stand-alone
[READ-module-in-force]: ../reading/SPEC.md#READ-module-in-force
