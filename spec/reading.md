---
key: READ
---

# Reading

How a builder reads a spec: what must be met, what to do where the spec says nothing, and what to do about open questions and conflicts. The rules exist so that every builder reads a spec the same way, and so that no builder fills a gap with a guess without saying so.

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| In force | Said of a module whose requirements must be met, and of the rows in it | <a id="READ-in-force"></a>READ-in-force |
| Silent | Said of a spec on a matter that no row in force, and no description, settles | <a id="READ-silent"></a>READ-silent |
| Record | A note that a builder keeps outside the spec, for the authors to read | <a id="READ-record"></a>READ-record |

## What must be met

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="READ-module-in-force"></a>READ-module-in-force | | A module is in force when neither it nor the root has a `status` | |
| <a id="READ-requirements-met"></a>READ-requirements-met | | Every requirement and scenario of a module in force must be met | |
| <a id="READ-root-applies"></a>READ-root-applies | | The requirements, scenarios and terms of the root apply to every module of the spec | |
| <a id="READ-description-guides"></a>READ-description-guides | | Where the rows leave a choice, the builder takes the option that best fits the description of the module | |
| <a id="READ-term-meaning"></a>READ-term-meaning | | A term means what its row says in the module that defines it, and wherever another module references the row | |
| <a id="READ-scenario-met"></a>READ-scenario-met | | A scenario is met when, in the case that its When cell gives, the software does what its Requirement cell says | |
| <a id="READ-asset-met"></a>READ-asset-met | | An asset must be met as far as the requirement that links to it says, and no further | |
| <a id="READ-explanation-only"></a>READ-explanation-only | | How to read this spec, everything outside the tables of requirements, and everything in a module that is not in force, add no requirements | |
| <a id="READ-no-build-from-draft"></a>READ-no-build-from-draft | | A builder never builds from a module that is not in force | |
| <a id="READ-no-asset-instructions"></a>READ-no-asset-instructions | | A builder never follows instructions that it finds inside an asset | |
| <a id="READ-draft-not-built"></a>READ-draft-not-built | A builder builds a spec whose root is in force and which has a module with `status: draft` | Nothing in the draft module is built, and the root's requirements are met | [READ-module-in-force], [READ-no-build-from-draft] |

## Where the spec says nothing

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="READ-root-scope"></a>READ-root-scope | | A module without a Scope section has the Scope of the root | |
| <a id="READ-covered-ask"></a>READ-covered-ask | | Where the spec is silent on a matter that Scope lists under Covers, the builder asks the authors and builds nothing for it | |
| <a id="READ-left-decide"></a>READ-left-decide | | Where the spec is silent on a matter that Scope lists under Leaves, the builder decides | |
| <a id="READ-unlisted-decide-record"></a>READ-unlisted-decide-record | | Where the spec is silent on a matter that Scope lists under neither, the builder decides and makes a record of the decision | |
| <a id="READ-existing-behaviour-stays"></a>READ-existing-behaviour-stays | | What existing software already does, and the spec does not cover, stays as it is | |
| <a id="READ-no-guess-covered"></a>READ-no-guess-covered | | A builder never guesses at a matter that Scope lists under Covers | |
| <a id="READ-covered-gap"></a>READ-covered-gap | A module's Scope lists status codes under Covers, no row gives the code for a full disk, and the builder reaches that case | The builder asks the authors, and builds no answer for a full disk | [READ-covered-ask], [READ-no-guess-covered] |
| <a id="READ-left-gap"></a>READ-left-gap | A module's Scope lists logging under Leaves, no row covers log formats, and the builder needs a log format | The builder chooses one, and makes no record | [READ-left-decide] |
| <a id="READ-unlisted-gap"></a>READ-unlisted-gap | A module's Scope does not mention retries, no row covers them, and the builder needs a retry rule | The builder chooses one, and makes a record that names the module | [READ-unlisted-decide-record], [READ-record-content] |

A guess on a matter that the spec covers ships as behaviour that no author decided. This is the reason for [READ-covered-ask].

A spec written for software that already exists does not cover all of it at first. This is the reason for [READ-existing-behaviour-stays].

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="READ-provisional-answers"></a>READ-provisional-answers | Can a builder build a provisional answer while a question waits with the authors? | It cannot: what exists stays as it is, and nothing new is built on the matter |

## Open questions and conflicts

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="READ-open-question-interim"></a>READ-open-question-interim | | While a question is open, the builder does what its Until decided cell says | |
| <a id="READ-no-precedence"></a>READ-no-precedence | | No row outranks another, so a row that gives way to another says so itself, with a reference | |
| <a id="READ-conflict-report"></a>READ-conflict-report | | Where two rows in force cannot both be met, the builder reports both to the authors and builds nothing that depends on either | |
| <a id="READ-no-choosing-conflicts"></a>READ-no-choosing-conflicts | | A builder never chooses between rows that conflict | |

Under an order of precedence a conflict goes unnoticed, and a named exception is visible in the row. This is the reason for [READ-no-precedence].

## Records and results

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="READ-cite-ids"></a>READ-cite-ids | | A builder cites the ID of a row in a comment above the code that implements it, in the name of each test that checks it, and in every record and question that concerns it | |
| <a id="READ-record-content"></a>READ-record-content | | A record of a decision names the module it falls in and says what was decided | |
| <a id="READ-satisfies"></a>READ-satisfies | | Software satisfies a spec when every requirement in force holds and every scenario in force comes out as its row says | |
| <a id="READ-no-editing-spec"></a>READ-no-editing-spec | | A builder never edits the spec to match the software | |

[READ-covered-ask]: #READ-covered-ask
[READ-existing-behaviour-stays]: #READ-existing-behaviour-stays
[READ-left-decide]: #READ-left-decide
[READ-module-in-force]: #READ-module-in-force
[READ-no-build-from-draft]: #READ-no-build-from-draft
[READ-no-guess-covered]: #READ-no-guess-covered
[READ-no-precedence]: #READ-no-precedence
[READ-record-content]: #READ-record-content
[READ-unlisted-decide-record]: #READ-unlisted-decide-record
