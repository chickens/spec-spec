---
spec-spec: "0.1"
key: SPEC
references:
  - format.md
---

# The Spec Spec

A standard for writing the specifications that software factories build from. A software factory is any arrangement of AI models, tools and people that turns a spec into working software and keeps it working. Factories are replaced more often than the software they build, so the standard defines only the spec: Markdown files in version control, laid out like code, in which every requirement is a table row with an ID.

## Scope

| This spec | What |
| --- | --- |
| Covers | The form of a spec, how a spec is read, and what a tool that checks one does |
| Leaves | What a spec says, how its authors work, and how software is built from it |

## Modules

| Module | About |
| --- | --- |
| [Format](format.md) | The files of a spec and what goes in them: front matter, paths, sections, tables, IDs and references |
| [Reading](reading.md) | How a builder reads a spec: what must be met, gaps, open questions and conflicts |
| [Checking](checking.md) | What a tool that checks or formats a spec does |

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Spec | A set of modules that says what must be true of some software | <a id="SPEC-spec"></a>SPEC-spec |
| Author | A person who decides what a spec says | <a id="SPEC-author"></a>SPEC-author |
| Builder | Whoever builds or maintains software from a spec: a person, a model, a factory, or a mix | <a id="SPEC-builder"></a>SPEC-builder |
| Software | What a builder makes from a spec | <a id="SPEC-software"></a>SPEC-software |

## Conformance

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="SPEC-spec-conforms"></a>SPEC-spec-conforms | | A spec conforms to this standard when it meets every requirement of [Format](format.md) | |
| <a id="SPEC-builder-supports"></a>SPEC-builder-supports | | A builder supports this standard when it reads every conforming spec as [Reading](reading.md) says | |
| <a id="SPEC-tool-conforms"></a>SPEC-tool-conforms | | A tool conforms to this standard when it meets every requirement of [Checking](checking.md) | |
| <a id="SPEC-conformance-limits"></a>SPEC-conformance-limits | | Conformance concerns form and reading only, so a conforming spec can still be incomplete or mistaken | |

## Versions

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="SPEC-version-number"></a>SPEC-version-number | | A version of this standard is numbered `MAJOR.MINOR` | |
| <a id="SPEC-one-version"></a>SPEC-one-version | | A spec follows exactly one version, which its root names ([FORM-version-field]) | |
| <a id="SPEC-versions-fixed"></a>SPEC-versions-fixed | | A published version is never altered, and a correction is a new version | |
| <a id="SPEC-compatible-from-1"></a>SPEC-compatible-from-1 | | From version 1.0, a spec that conforms to one version conforms to every later version with the same `MAJOR`, and means the same | |
| <a id="SPEC-breaking-before-1"></a>SPEC-breaking-before-1 | | Before version 1.0, a new version is free to break specs written to an older one | |

## Limits of the standard

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="SPEC-no-factory"></a>SPEC-no-factory | | This standard never says who builds the software, in what order, or with which tools | |
| <a id="SPEC-plain-text-only"></a>SPEC-plain-text-only | | This standard requires nothing that a plain text editor and version control cannot provide | |

A spec that names a factory has to be rewritten when the factory is replaced. This is the reason for [SPEC-no-factory].

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="SPEC-external-modules"></a>SPEC-external-modules | How does a spec use a module that is kept in another repository? | The module is copied into the spec folder, or kept in a directory that `allow` lists ([FORM-allow-field]) |
| <a id="SPEC-hidden-scenarios"></a>SPEC-hidden-scenarios | How does a spec keep some scenarios out of sight of the builder they test? | Every scenario is in the spec, and the builder sees it |

[FORM-allow-field]: format.md#FORM-allow-field
[FORM-version-field]: format.md#FORM-version-field
[SPEC-no-factory]: #SPEC-no-factory
