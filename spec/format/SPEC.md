---
key: FORM
references: [READ]
---

# Format

The files of a spec and what goes in them. The format is strict on purpose: a spec is read by programs as well as people, so everything that binds sits in a table row with an ID, every reference is a link that can be followed and checked, and a file says at its top which other modules it relies on. A [sample module](exhibits/example.md) shows all of it at once.

## Terms

| Term | Meaning |
| --- | --- |
| Module | A directory that holds a `SPEC.md`, and the part of the software that file covers |
| Row | A table row that declares an ID |
| Body | Everything in a `SPEC.md` after its front matter |
| Exhibit | A file in a module's `exhibits` directory, such as an image, a schema or test data |

## Requirements

### Files

| ID | Requirement |
| --- | --- |
| <a id="FORM-001"></a>FORM-001 | A spec is a directory tree, and a module is a directory in it that holds a file named `SPEC.md` |
| <a id="FORM-002"></a>FORM-002 | The root is the one module that is inside no other module |
| <a id="FORM-003"></a>FORM-003 | A module's parent is the nearest module whose directory contains it |
| <a id="FORM-004"></a>FORM-004 | Every other file that a module relies on is an exhibit of that module |
| <a id="FORM-005"></a>FORM-005 | `SPEC.md` is UTF-8 text in GitHub Flavored Markdown |
| <a id="FORM-006"></a>FORM-006 | An inline link to a file gives a relative path to a file that exists |

### Front matter

| ID | Requirement |
| --- | --- |
| <a id="FORM-010"></a>FORM-010 | `SPEC.md` begins with front matter: YAML fields between two lines of `---` |
| <a id="FORM-016"></a>FORM-016 | Front matter has no field other than the five that [FORM-011] to [FORM-015] define |

| ID | Field | Value | Present |
| --- | --- | --- | --- |
| <a id="FORM-011"></a>FORM-011 | `key` | Two to eight capital letters and digits, starting with a letter, that no other module in the spec uses | In every module |
| <a id="FORM-012"></a>FORM-012 | `spec-spec` | The version of this standard that the spec follows, as a quoted string such as `"0.1"` | In the root, and in no other module |
| <a id="FORM-013"></a>FORM-013 | `references` | A list of the key of every other module that the body references ([FORM-060]), and of no other key | When the body references another module |
| <a id="FORM-014"></a>FORM-014 | `status` | `active`, `draft` or `retired` | When the status is not `active` |
| <a id="FORM-015"></a>FORM-015 | `retired` | A list of every ID that the module once declared and has since removed | When there is such an ID |

### Body

| ID | Requirement |
| --- | --- |
| <a id="FORM-020"></a>FORM-020 | The body begins with one `#` heading, which is the module's title |
| <a id="FORM-021"></a>FORM-021 | The intent follows the title: plain prose that says what the module is for |
| <a id="FORM-022"></a>FORM-022 | After the intent come sections: `##` headings named as [FORM-030] to [FORM-037] name them, in that order, each at most once |
| <a id="FORM-023"></a>FORM-023 | A section other than How to read this spec holds only what its row here describes, and no other text |
| <a id="FORM-024"></a>FORM-024 | Every row of a table has as many cells as the table has headings, and no cell is empty |
| <a id="FORM-025"></a>FORM-025 | A cell holds at most 200 characters |

### Sections

| ID | Section | Holds | Present |
| --- | --- | --- | --- |
| <a id="FORM-030"></a>FORM-030 | How to read this spec | Prose that sums up the reading rules for someone who has not read this standard, and binds nothing | In the root only |
| <a id="FORM-031"></a>FORM-031 | Scope | A table headed `This spec`, `What`, with a row `Decides` and a row `Leaves` | In the root, and wherever a module's scope differs from its parent's |
| <a id="FORM-032"></a>FORM-032 | Modules | A table headed `Module`, `Covers`, with one row for each child module, whose first cell is a reference to the child | When the module has children |
| <a id="FORM-033"></a>FORM-033 | Terms | A table headed `Term`, `Meaning` | When the module defines terms |
| <a id="FORM-034"></a>FORM-034 | Requirements | Tables whose first heading is `ID`, with one row for each thing that must be true, and `###` headings that name groups of tables | When the module requires anything |
| <a id="FORM-035"></a>FORM-035 | Must not | A table headed `ID`, `Region` and a third heading that says who must not, with one row for each thing that must never happen | When there is such a thing |
| <a id="FORM-036"></a>FORM-036 | Scenarios | A table headed `ID`, `Given`, `When`, `Expected`, `Exercises`, with one row for each worked case | When the module has worked cases |
| <a id="FORM-037"></a>FORM-037 | Open questions | A table headed `ID`, `Question`, `Until decided`, or the single word `None` | In every module |

### Rows

| ID | Requirement |
| --- | --- |
| <a id="FORM-040"></a>FORM-040 | The headings of a Requirements table are chosen so that each row reads as one complete statement |
| <a id="FORM-041"></a>FORM-041 | The Exercises cell of a scenario references at least one requirement or must-not that the scenario tests |
| <a id="FORM-042"></a>FORM-042 | The Until decided cell of an open question says what a builder does while the question is open |
| <a id="FORM-043"></a>FORM-043 | The Region cell of a must-not names the part of the module that the row guards |

### IDs

| ID | A row in | Has an ID made of the module's key, a hyphen, and |
| --- | --- | --- |
| <a id="FORM-050"></a>FORM-050 | Requirements | Three or more digits, as in `API-018` |
| <a id="FORM-051"></a>FORM-051 | Must not | `N` and two or more digits, as in `API-N01` |
| <a id="FORM-052"></a>FORM-052 | Scenarios | `S` and two or more digits, as in `API-S01` |
| <a id="FORM-053"></a>FORM-053 | Open questions | `Q` and two or more digits, as in `API-Q01` |

| ID | Requirement |
| --- | --- |
| <a id="FORM-054"></a>FORM-054 | A row declares its ID in its first cell, as an anchor followed by the ID: `<a id="API-018"></a>API-018` |
| <a id="FORM-055"></a>FORM-055 | An ID is declared by one row only |
| <a id="FORM-056"></a>FORM-056 | When a row is removed, its ID is added to `retired` ([FORM-015]) |

### References

| ID | Requirement |
| --- | --- |
| <a id="FORM-060"></a>FORM-060 | A reference is an ID or a module's key in square brackets, such as `[LINK-003]` or `[RL]`, anywhere in the body outside code |
| <a id="FORM-061"></a>FORM-061 | A reference names a row or a module that is in the spec |
| <a id="FORM-062"></a>FORM-062 | For each ID that its body references, a file has one link definition, which gives the relative path to the `SPEC.md` that declares the ID, then `#` and the ID: `[LINK-003]: ../links/SPEC.md#LINK-003` |
| <a id="FORM-063"></a>FORM-063 | The link definition for an ID that the same file declares gives `#` and the ID alone: `[API-018]: #API-018` |
| <a id="FORM-064"></a>FORM-064 | The link definition for a module's key gives the relative path to that module's `SPEC.md`: `[RL]: ../rate-limit/SPEC.md` |
| <a id="FORM-065"></a>FORM-065 | A row of a module in force ([READ-001]) references no row of a module that is not in force |

## Must not

| ID | Region | A spec must not |
| --- | --- | --- |
| <a id="FORM-N01"></a>FORM-N01 | Rows | State the same fact in two rows, where one could reference the other |
| <a id="FORM-N02"></a>FORM-N02 | Rows | Use `should`, `may`, `optional`, `optionally` or `recommended` in a requirement or a must-not |
| <a id="FORM-N03"></a>FORM-N03 | Rows | Record the state of the work: what is done, in progress or planned |
| <a id="FORM-N04"></a>FORM-N04 | Rows | Explain a decision at length, in a row or beside one |
| <a id="FORM-N05"></a>FORM-N05 | Files | Hold a secret, such as a password or a private key |
| <a id="FORM-N06"></a>FORM-N06 | IDs | Change the ID of a row, or give a retired ID to another row |
| <a id="FORM-N07"></a>FORM-N07 | References | Write an ID outside square brackets, code and the row that declares it |
| <a id="FORM-N08"></a>FORM-N08 | References | Have a link definition for an ID or a key that its body does not reference |
| <a id="FORM-N09"></a>FORM-N09 | Files | Place a module inside an `exhibits` directory |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="FORM-S01"></a>FORM-S01 | A module `API` in `manage/api`, a module `LINK` in `links`, and `[LINK-003]` in the body of `API` | The spec is checked | It conforms only if `references` in `API` lists `LINK`, and the file has `[LINK-003]: ../../links/SPEC.md#LINK-003` | [FORM-013], [FORM-062] |
| <a id="FORM-S02"></a>FORM-S02 | A module `API` whose row `API-018` an author removes | The spec is checked | It conforms only if `retired` in `API` lists `API-018`, and no row declares it | [FORM-056], [FORM-N06] |
| <a id="FORM-S03"></a>FORM-S03 | A requirement that says a page `should` load quickly | The spec is checked | It does not conform | [FORM-N02] |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="FORM-Q01"></a>FORM-Q01 | Can the anchor in a row's first cell be left out, where the Markdown renderer makes one for it? | Every row has its anchor |

[FORM-011]: #FORM-011
[FORM-013]: #FORM-013
[FORM-015]: #FORM-015
[FORM-030]: #FORM-030
[FORM-037]: #FORM-037
[FORM-056]: #FORM-056
[FORM-060]: #FORM-060
[FORM-062]: #FORM-062
[FORM-N02]: #FORM-N02
[FORM-N06]: #FORM-N06
[READ-001]: ../reading/SPEC.md#READ-001
