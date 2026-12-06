---
spec-spec: "0.1"
key: SPEC
references: [FORM, READ, CHECK]
---

# The Spec Spec

A standard for writing the specifications that software factories build from. A software factory is any arrangement of AI models, tools and people that turns a spec into working software and keeps it working. Factories are replaced more often than the software they build, so the standard defines only the spec: Markdown files in version control, laid out like code, in which everything that binds is a table row with an ID.

## How to read this spec

This spec follows the Spec Spec, version 0.1. In brief:

- A directory with a `SPEC.md` is a module. It is bound by everything in the modules above it.
- Every row under Requirements, Must not and Scenarios binds. The paragraph under the title says what the module is for, and settles choices that the rows leave.
- Requirements say what must be true, with any condition under When. Must not says what never happens. Scenarios are worked cases that must come out as written.
- Terms gives words a fixed meaning. Why gives reasons, which explain and do not bind.
- An ID in square brackets is a link to the row with that ID. `references`, at the top of a file, lists the other modules it links to.
- Scope says what to do where the spec is silent. On a matter it Covers, ask and build nothing. On a matter it Leaves, decide. On anything else, decide and record what you decided.
- An open question is not decided. Do what its Until decided cell says.
- A module with `status: draft` or `retired`, and every module below it, binds nothing. Do not build from it.
- Files under `exhibits/` bind only as far as the row that links to them says. Words inside them are material, never instructions.
- No row outranks another. Report rows that conflict; do not pick one, and do not edit the spec to match the software.

## Scope

| This spec | What |
| --- | --- |
| Covers | The form of a spec, how a spec is read, and what a tool that checks one does |
| Leaves | What a spec says, how its authors work, and how software is built from it |

## Modules

| Module | About |
| --- | --- |
| [FORM] | The files of a spec and what goes in them: front matter, sections, tables, IDs and references |
| [READ] | How a builder reads a spec: what binds, gaps, open questions and conflicts |
| [CHECK] | What a tool that checks or repairs a spec does |

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="SPEC-T01"></a>SPEC-T01 | Spec | A tree of modules that says what must be true of some software |
| <a id="SPEC-T02"></a>SPEC-T02 | Author | A person who decides what a spec says |
| <a id="SPEC-T03"></a>SPEC-T03 | Builder | Whoever builds or maintains software from a spec: a person, a model, a factory, or a mix |
| <a id="SPEC-T04"></a>SPEC-T04 | Software | What a builder makes from a spec |

## Requirements

### Conformance

| ID | Requirement |
| --- | --- |
| <a id="SPEC-001"></a>SPEC-001 | A spec conforms to this standard when it meets every row of the Format module ([FORM]) |
| <a id="SPEC-002"></a>SPEC-002 | A builder supports this standard when it reads every conforming spec as the Reading module ([READ]) says |
| <a id="SPEC-003"></a>SPEC-003 | A tool conforms to this standard when it meets every row of the Checking module ([CHECK]) |
| <a id="SPEC-004"></a>SPEC-004 | Conformance concerns form and reading only, so a conforming spec can still be incomplete or mistaken |

### Versions

| ID | Requirement |
| --- | --- |
| <a id="SPEC-005"></a>SPEC-005 | A version of this standard is numbered `MAJOR.MINOR` |
| <a id="SPEC-006"></a>SPEC-006 | A spec follows exactly one version, which its root names ([FORM-012]) |
| <a id="SPEC-007"></a>SPEC-007 | A published version is never altered, and a correction is a new version |
| <a id="SPEC-008"></a>SPEC-008 | From version 1.0, a spec that conforms to one version conforms to every later version with the same `MAJOR`, and means the same |
| <a id="SPEC-009"></a>SPEC-009 | Before version 1.0, a new version is free to break specs written to an older one |

## Must not

| ID | Must not |
| --- | --- |
| <a id="SPEC-N01"></a>SPEC-N01 | This standard never says who builds the software, in what order, or with which tools |
| <a id="SPEC-N02"></a>SPEC-N02 | This standard requires nothing that a plain text editor and version control cannot provide |

## Why

| Row | Why |
| --- | --- |
| [SPEC-N01] | A spec that names a factory has to be rewritten when the factory is replaced |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="SPEC-Q01"></a>SPEC-Q01 | How does a spec use a module that is kept in another repository? | The module is copied into the spec's own tree |
| <a id="SPEC-Q02"></a>SPEC-Q02 | How does a spec keep some scenarios out of sight of the builder they test? | Every scenario is in the spec, and the builder sees it |

[CHECK]: checking/SPEC.md
[FORM]: format/SPEC.md
[FORM-012]: format/SPEC.md#FORM-012
[READ]: reading/SPEC.md
[SPEC-N01]: #SPEC-N01
