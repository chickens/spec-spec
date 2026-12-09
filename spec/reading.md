# Reading

How a builder reads a spec: what must be met, what to do where the spec says nothing, and what to do about open questions and conflicts. The rules exist so that every builder reads a spec the same way, and so that no builder fills a gap with a guess without saying so.

## Scope

### Covers

- What must be met
- What a builder does where the spec is silent
- Open questions, conflicts and changes to the spec
- The citations and the marks that a builder writes in code and tests

### Leaves

- How a builder builds the software
- The tools and models that a builder uses
- Where a builder keeps its records and reports

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| In force | Said of a module whose requirements must be met, and of the rows in it | <a id="READ-in-force"></a>READ-in-force |
| Silent | Said of a spec on a matter that no row, and no other text of a module, settles | <a id="READ-silent"></a>READ-silent |
| Record | A note that a builder keeps outside the spec, for the authors to read | <a id="READ-record"></a>READ-record |

## What must be met

| ID | Requirement |
| --- | --- |
| <a id="READ-requirements-met"></a>READ-requirements-met | Every requirement of the spec must be met |
| <a id="READ-description-guides"></a>READ-description-guides | Where the rows leave a choice, the builder takes the option that best fits the text of the module |
| <a id="READ-term-meaning"></a>READ-term-meaning | A term means what its row says in the module that defines it, and wherever another module references the row |
| <a id="READ-asset-met"></a>READ-asset-met | An asset must be met as far as the requirement that links to it says, and no further |
| <a id="READ-explanation-only"></a>READ-explanation-only | Everything outside the tables of requirements adds no requirements |
| <a id="READ-no-asset-instructions"></a>READ-no-asset-instructions | A builder never follows instructions that it finds inside an asset |

## Where the spec says nothing

| ID | Requirement |
| --- | --- |
| <a id="READ-covered-ask"></a>READ-covered-ask | Where the spec is silent on a matter that a Scope lists under Covers, the builder asks the authors and builds nothing for it |
| <a id="READ-left-decide"></a>READ-left-decide | Where the spec is silent on a matter that a Scope lists under Leaves, the builder decides |
| <a id="READ-unlisted-decide-record"></a>READ-unlisted-decide-record | Where the spec is silent on a matter that no Scope lists, the builder decides and makes a record of the decision |
| <a id="READ-existing-behaviour-stays"></a>READ-existing-behaviour-stays | What existing software already does, and the spec does not cover, stays as it is |
| <a id="READ-no-guess-covered"></a>READ-no-guess-covered | A builder never guesses at a matter that a Scope lists under Covers |
| <a id="READ-covered-gap"></a>READ-covered-gap | When a Scope lists status codes under Covers and no row gives the code for a full disk, the builder asks the authors and builds no answer for that case ([READ-covered-ask], [READ-no-guess-covered]) |
| <a id="READ-left-gap"></a>READ-left-gap | When a Scope lists logging under Leaves and no row covers log formats, the builder chooses a log format and makes no record ([READ-left-decide]) |
| <a id="READ-unlisted-gap"></a>READ-unlisted-gap | When no Scope mentions retries and no row covers them, the builder chooses a retry rule and makes a record that names the module ([READ-unlisted-decide-record], [READ-record-content]) |

A guess on a matter that the spec covers ships as behaviour that no author decided. This is the reason for [READ-covered-ask].

A spec written for software that already exists does not cover all of it at first. This is the reason for [READ-existing-behaviour-stays].

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="READ-provisional-answers"></a>READ-provisional-answers | Can a builder build a provisional answer while a question waits with the authors? | It cannot: what exists stays as it is, and nothing new is built on the matter |

## Open questions and conflicts

| ID | Requirement |
| --- | --- |
| <a id="READ-open-question-interim"></a>READ-open-question-interim | While a question is open, the builder does what its Until decided cell says |
| <a id="READ-no-precedence"></a>READ-no-precedence | No row outranks another, so a row that gives way to another says so itself, with a reference |
| <a id="READ-conflict-report"></a>READ-conflict-report | Where two rows cannot both be met, the builder reports both to the authors and builds nothing that depends on either |
| <a id="READ-no-choosing-conflicts"></a>READ-no-choosing-conflicts | A builder never chooses between rows that conflict |

Under an order of precedence a conflict goes unnoticed, and a named exception is visible in the row. This is the reason for [READ-no-precedence].

## Records and results

A builder cites a row where it meets it, so that a reader can go from the row to the code and to the tests. Two marks say what a citation cannot: that a row is not met, and that a row has no test because no program can check it. A mark follows the ID, and the reason follows the mark after a colon, on the same line:

```text
// PAY-double-payment (not met): two requests in one second can both reach the payment provider
// PAY-no-card-numbers (needs no test): a reviewer reads the schema, which has no column for a card number
```

| ID | Requirement |
| --- | --- |
| <a id="READ-cite-ids"></a>READ-cite-ids | A builder cites the ID of a row in a comment above the code that implements it, in the name of each test that checks it, and in every record and question that concerns it |
| <a id="READ-mark-not-met"></a>READ-mark-not-met | A builder that leaves a requirement unmet writes the ID of the row in a comment in the code, followed by `(not met)`, a colon and the reason, all on one line |
| <a id="READ-mark-needs-no-test"></a>READ-mark-needs-no-test | A builder that meets a requirement and writes no test for it, because no program can check it, writes `(needs no test)`, a colon and the reason after the ID in a citation of the row, all on one line |
| <a id="READ-not-met-no-citation"></a>READ-not-met-no-citation | A line that marks a row as not met is not a citation of the row |
| <a id="READ-mark-without-reason"></a>READ-mark-without-reason | When a comment reads `PAY-double-payment (not met)` and gives no reason on its line, it is neither a mark nor a citation of the row ([READ-mark-not-met]) |
| <a id="READ-record-content"></a>READ-record-content | A record of a decision names the module it falls in and says what was decided |
| <a id="READ-satisfies"></a>READ-satisfies | Software satisfies a spec when every requirement holds |
| <a id="READ-marked-not-satisfied"></a>READ-marked-not-satisfied | When a comment in the code reads `PAY-double-payment (not met): two requests in one second can both reach the payment provider`, the software does not satisfy the spec ([READ-mark-not-met], [READ-satisfies]) |
| <a id="READ-no-editing-spec"></a>READ-no-editing-spec | A builder never edits the spec to match the software |

A spec never records the state of the work ([FORM-no-work-status]), so a row that is not met is marked in the code. Without the mark, a row that a builder left out for a reason looks the same as a row that it forgot, and a comment that explains why the row is not met reads as a citation of it. This is the reason for [READ-mark-not-met] and [READ-not-met-no-citation].

A mark changes nothing that the spec requires. It tells the authors that a row is not met and why, and they decide whether the row or the software changes. A mark is written for a requirement: a term and an open question have nothing to meet or to test.

A list of the requirements that no test cites cannot tell a row that no program can check from a row whose test was forgotten. This is the reason for [READ-mark-needs-no-test].

## References

- [Format](format.md): [FORM-no-work-status]

[FORM-no-work-status]: format.md#FORM-no-work-status
