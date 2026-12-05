---
spec-spec: "0.1"
key: CORE
version: 0.1.0
latitude: closed
---

# The Spec Spec

The Spec Spec is a standard for writing the specifications that software factories build from. A software factory is any arrangement of AI models, tools and people that turns a specification into working software and keeps it working. Factories will keep changing shape, so this standard fixes only the specification: a tree of plain-text modules, kept in version control, in which authors say what must be true of the software, how much freedom the implementer has where they have said nothing, and what would show that the work is right. A spec written this way can be handed to a factory that does not exist yet.

## How to read this spec

This standard is itself a spec in the format it defines, at version 0.1, and is read by its own rules. The modules listed under [Contents](#contents) set them out in full. In brief:

- A directory with a `SPEC.md` is a *module*. A module inherits everything in the modules above it, up to the root.
- A passage labelled with an ID, such as `ABC-012`, is a *statement*. Statements bind, and so does the purpose given under each module's title. All other text is context that explains them.
- A statement is an absolute requirement unless it says `SHOULD` (follow it unless there is a reason not to, and record the reason) or `MAY` (a freedom).
- A statement marked `TBD` is undecided. Follow the interim direction it gives; if it gives none, ask the module's owners.
- `latitude` in a module's front matter says what to do where the spec is silent. Under `open`, use judgement and keep a record. Under `closed`, ask the owners, and add nothing that the spec does not call for.
- What existing software already does, and the spec has never mentioned, stays as it is until someone decides otherwise.
- Files under `exhibits/` bind only as far as the statement that links to them says.
- Report contradictions and other defects to the owners. Do not settle them silently, and do not edit the spec to match the software.

## Principles

These explain why the standard is shaped as it is. They are context: the rules are in the statements that follow and in the modules listed under [Contents](#contents).

1. **Plain text first.** A spec can be read with a text editor, compared line by line, and reviewed in any version control system. Its structure rests on a handful of conventions over Markdown, not on a schema that tools have to keep up with.
2. **The software, not the factory.** A spec says what must be true of the software and what would show it. It does not say who does the work, in what order, or with which models, prompts and tools. That is what lets the factory change while the spec stays put.
3. **State, not tasks.** A spec describes the software as it should be, in the present tense. The work to be done is the difference between the spec and the software; the history is the version control log.
4. **Everything binding has an address.** Each binding statement carries an identifier that is never changed or reused, so that reviews, tests, reports and other statements can point at it for as long as the spec lives.
5. **Local reasoning.** A module can be understood from itself, its ancestors and the modules it names. Large specs can therefore be read in parts — by people with limited time and by models with limited context — and worked on in parallel.
6. **Honest about gaps.** No spec is complete. Authors say how silence is to be treated and mark the gaps they already know about, so that the implementer never has to guess which omissions were deliberate.
7. **Reasons travel with rules.** Purpose and rationale are part of the spec, because a capable implementer generalises better from a reason than from a rule.
8. **Detail is the author's choice.** A module can be one paragraph of intent or an exact contract with test data. Both are valid, and the format makes the difference visible instead of forcing either.

## Terms

- **CORE-001** A *spec* is a tree of modules, kept as files in a version-controlled repository, that together say what one piece of software must be.
- **CORE-002** A *module* is one node of that tree: a directory that covers one part of the software and holds the documents and exhibits that describe it. The part of the software a module covers, including everything its descendants cover, is its *subject matter*.
- **CORE-003** A *statement* is a passage of a document that has been given an identifier. Statements are the binding content of a spec.
- **CORE-004** *Context* is everything in a spec's documents that is not a statement. Context explains; it does not bind.
- **CORE-005** An *exhibit* is a file attached to a module that is not one of its documents — an image, a data set, a schema, a recording — so that statements can point at things that words describe badly.
- **CORE-006** An *author* writes or changes a spec. An *owner* is a person or group with the authority to accept changes to a module. An *implementer* is whoever or whatever builds and maintains software from a spec: a software factory, a single model, a person, or any mixture of them. An *implementation* is the software an implementer produces. A *tool* is software that reads specs.

## Keywords

- **CORE-010** In this standard, and in every spec that conforms to it, the words `MUST`, `MUST NOT`, `REQUIRED`, `SHALL`, `SHALL NOT`, `SHOULD`, `SHOULD NOT`, `RECOMMENDED`, `NOT RECOMMENDED`, `MAY` and `OPTIONAL` have the meanings given in BCP 14 (RFC 2119 as updated by RFC 8174) when, and only when, they appear in capitals in a statement.

## Conformance

- **CORE-020** A spec *conforms* to this standard when it satisfies every statement of this standard that is about specs or their parts: modules, documents, front matter, statements and exhibits.
- **CORE-021** A tool *conforms* to this standard when it satisfies the statements of [Tooling](tooling/SPEC.md) that apply to tools of its kind.
- **CORE-022** An implementer *supports* this standard when it reads every conforming spec as [Meaning](meaning/SPEC.md) requires. Whether an implementation satisfies a particular spec is defined by SEM-060.
- **CORE-023** Conformance is about form and reading only. A conforming spec can still be incomplete, mistaken or unwise, and this standard has nothing to say about whether the software it describes is worth building.

## Versions of this standard

- **CORE-030** Each version of this standard has a number of the form `MAJOR.MINOR.PATCH`, which is the `version` of this module. `MAJOR.MINOR` identifies what the standard requires. `PATCH` counts revisions of its wording that change nothing it requires.
- **CORE-031** A spec follows exactly one version of this standard and names it, as `MAJOR.MINOR`, in the `spec-spec` field of its root (STRUCT-021). It moves to another version by changing that field, together with whatever the other version requires of it.
- **CORE-032** A change to this standard raises `MAJOR` when a spec that conformed before the change might not conform after it, or might be read differently by an implementer. It raises `MINOR` when it adds to what a spec can say and leaves every existing spec conforming and read as before. It raises `PATCH` when it changes wording only.
- **CORE-033** From version 1.0 onward, a spec that conforms to one version therefore conforms to every later version with the same `MAJOR`, and means the same under it. While `MAJOR` is 0 the standard is a draft: a change of `MINOR` MAY do what would otherwise call for a change of `MAJOR`, and no such promise is made.
- **CORE-034** A published version is never altered; a correction is a new version. Each published version is marked in the repository of this standard by a tag of the form `vMAJOR.MINOR.PATCH`, and is described in [Changes](changes.spec.md), which says of every change whether it affects specs, tools or implementers.
- **CORE-035** The IDs of this standard's statements are kept from version to version, as STMT-004 requires of any spec. A statement of this standard can therefore be cited by its ID alone, and the citation stays good across versions.

## Open questions

- **CORE-040** TBD: whether a statement can be marked so that it cannot be overridden. Until this is decided, every statement can be overridden as SEM-041 describes.
- **CORE-041** TBD: a file format in which tools exchange the model defined in TOOL-010. Until this is decided, tools that export the model use the names given there.
- **CORE-042** TBD: how a spec can depend on a module kept in another repository without copying it. Until this is decided, modules are reused only by copying, as [Reuse](reuse/SPEC.md) describes.

## Contents

Read in this order.

| Module | Key | What it settles |
| --- | --- | --- |
| [Structure](structure/SPEC.md) | STRUCT | How a spec is laid out as files: modules, documents, exhibits, front matter. |
| [Statements](statements/SPEC.md) | STMT | How binding content is written, identified and cross-referenced. |
| [Meaning](meaning/SPEC.md) | SEM | How an implementer reads a spec: what binds, inheritance, latitude, conflicts. |
| [Reuse](reuse/SPEC.md) | REUSE | How a module is written to be copied from one spec into another. |
| [Tooling](tooling/SPEC.md) | TOOL | What checkers, viewers and review tools must respect and can rely on. |

Two further documents belong to this module and contain no statements. [Rationale](rationale.spec.md) explains the choices behind the standard and how it relates to the tools that organise human teams today. [Changes](changes.spec.md) lists what changed in each published version.
