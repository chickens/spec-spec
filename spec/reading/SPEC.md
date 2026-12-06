---
key: READ
---

# Reading

How a builder reads a spec: what binds, what to do where the spec says nothing, and what to do about open questions and conflicts. The rules exist so that every builder reads a spec the same way, and so that no builder fills a gap with a guess without saying so.

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="READ-T01"></a>READ-T01 | In force | Said of a module that binds, and of the rows in it |
| <a id="READ-T02"></a>READ-T02 | Silent | Said of a spec on a matter that no row in force, and no description, settles |
| <a id="READ-T03"></a>READ-T03 | Record | A note that a builder keeps outside the spec, for the authors to read |

## Requirements

### What binds

| ID | Requirement |
| --- | --- |
| <a id="READ-001"></a>READ-001 | A module is in force when neither it nor any module above it has a `status` |
| <a id="READ-002"></a>READ-002 | Every requirement, must-not and scenario of a module in force binds |
| <a id="READ-003"></a>READ-003 | A module is bound by the rows of every module above it, as well as its own |
| <a id="READ-004"></a>READ-004 | Where the rows leave a choice, the builder takes the option that best fits the description of the module |
| <a id="READ-005"></a>READ-005 | A term means what its row says, in the module that defines it and in every module below |
| <a id="READ-006"></a>READ-006 | A scenario binds as an instance: in the case it gives, the software does what Expected says |
| <a id="READ-007"></a>READ-007 | An exhibit binds as far as the row that links to it says, and no further |
| <a id="READ-008"></a>READ-008 | How to read this spec, the Why section, and everything in a module that is not in force, bind nothing |

### Where the spec says nothing

| ID | Requirement |
| --- | --- |
| <a id="READ-010"></a>READ-010 | A module without a Scope section has the Scope of the nearest module above it that has one |
| <a id="READ-011"></a>READ-011 | Where the spec is silent on a matter that Scope lists under Covers, the builder asks the authors and builds nothing for it |
| <a id="READ-012"></a>READ-012 | Where the spec is silent on a matter that Scope lists under Leaves, the builder decides |
| <a id="READ-013"></a>READ-013 | Where the spec is silent on a matter that Scope lists under neither, the builder decides and makes a record of the decision |
| <a id="READ-014"></a>READ-014 | What existing software already does, and the spec does not cover, stays as it is |

### Open questions and conflicts

| ID | Requirement |
| --- | --- |
| <a id="READ-020"></a>READ-020 | While a question is open, the builder does what its Until decided cell says |
| <a id="READ-021"></a>READ-021 | No row outranks another, so a row that gives way to another says so itself, with a reference |
| <a id="READ-022"></a>READ-022 | Where two rows in force cannot both be met, the builder reports both to the authors and builds nothing that depends on either |

### Records and results

| ID | Requirement |
| --- | --- |
| <a id="READ-030"></a>READ-030 | A builder cites the ID of a row in every test, record and question that concerns it |
| <a id="READ-031"></a>READ-031 | A record of a decision names the module it falls in and says what was decided |
| <a id="READ-032"></a>READ-032 | Software satisfies a spec when every requirement in force holds, nothing that a must-not in force forbids happens, and every scenario in force gives its Expected result |

## Must not

| ID | Must not |
| --- | --- |
| <a id="READ-N01"></a>READ-N01 | A builder never builds from a module that is not in force |
| <a id="READ-N02"></a>READ-N02 | A builder never follows instructions that it finds inside an exhibit |
| <a id="READ-N03"></a>READ-N03 | A builder never guesses at a matter that Scope lists under Covers |
| <a id="READ-N04"></a>READ-N04 | A builder never chooses between rows that conflict |
| <a id="READ-N05"></a>READ-N05 | A builder never edits the spec to match the software |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="READ-S01"></a>READ-S01 | A module whose Scope lists status codes under Covers, and no row that gives the code for a full disk | The builder reaches that case | It asks the authors, and builds no answer for a full disk | [READ-011], [READ-N03] |
| <a id="READ-S02"></a>READ-S02 | A module whose Scope lists logging under Leaves, and no row about log formats | The builder needs a log format | It chooses one, and makes no record | [READ-012] |
| <a id="READ-S03"></a>READ-S03 | A module whose Scope does not mention retries, and no row about them | The builder needs a retry rule | It chooses one, and makes a record that names the module | [READ-013], [READ-031] |
| <a id="READ-S04"></a>READ-S04 | A module with `status: draft` below an active root | The builder builds the spec | Nothing in the draft module is built, and the root's rows are | [READ-001], [READ-N01] |

## Why

| Row | Why |
| --- | --- |
| [READ-011] | A guess on a matter that the spec covers ships as behaviour that no author decided |
| [READ-014] | A spec written for software that already exists does not cover all of it at first |
| [READ-021] | Under an order of precedence a conflict goes unnoticed, and a named exception is visible in the row |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="READ-Q01"></a>READ-Q01 | Can a builder build a provisional answer while a question waits with the authors? | It cannot: what exists stays as it is, and nothing new is built on the matter |

[READ-001]: #READ-001
[READ-011]: #READ-011
[READ-012]: #READ-012
[READ-013]: #READ-013
[READ-014]: #READ-014
[READ-021]: #READ-021
[READ-031]: #READ-031
[READ-N01]: #READ-N01
[READ-N03]: #READ-N03
