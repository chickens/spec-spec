---
key: TOOL
uses: [STRUCT, STMT, SEM, REUSE]
---

# Tooling

What software that reads specs — checkers, viewers, review tools, and the part of a factory that loads a spec for an implementer — must respect and can rely on. A spec needs no tool to be read or changed; tools exist to make large specs easier to check, to find one's way around, and to review.

## All tools

- **TOOL-001** A tool MUST be able to do its work from the files of a spec alone, and MUST NOT execute anything a spec contains.
- **TOOL-002** A tool MUST NOT fail on what it does not understand: front matter fields it does not know, Markdown it cannot interpret and exhibits it cannot open are carried along untouched.
- **TOOL-003** A tool MUST NOT change a spec unless its user asks it to, and then changes only what was asked.
- **TOOL-004** A tool working in a checkout SHOULD disregard files that version control ignores.
- **TOOL-006** A tool states which versions of this standard it supports. From version 1.0 onward, a tool that supports a version MUST also accept every spec that names an earlier version with the same `MAJOR` (CORE-033).
- **TOOL-007** Given a spec that names a version the tool does not support, the tool MUST say so. It MAY go on to read the spec if the version named has the same `MAJOR`, of 1 or more, as a version it supports. Otherwise it MUST stop: it would be reading the spec by the wrong rules.

### TOOL-005 Finding statements line by line

A tool MAY find statements line by line, without parsing Markdown in full. Outside fenced code blocks, a line defines a statement in heading form if it matches the first pattern below, in block form if it matches the second, and in row form if it matches the third, where `ID` stands for an ID (STMT-002) that begins with the key of the module being read.

```text
heading   ^#{2,6}[ \t]+ID([ \t].*)?$
block     ^[ \t]*(([-*+]|[0-9]{1,9}[.)])[ \t]+)?\*\*ID\*\*
row       ^[ \t]*\|[ \t]*\*\*ID\*\*[ \t]*\|
```

## The model

### TOOL-010 Parts of the model

Tools see a spec as the *model* set out below. A tool that exports the model, in any format, SHOULD use these names.

| Part | Attribute | Meaning |
| --- | --- | --- |
| spec | `version` | The value of `spec-spec` in the root. |
| | `root` | The root module. |
| module | `key`, `path`, `title`, `purpose` | As defined in [Structure](../structure/SPEC.md). |
| | `status`, `in_force` | The module's own status, and whether it is in force (SEM-001). |
| | `latitude`, `owners` | The values in effect after inheritance (SEM-021). |
| | `uses`, `version`, `portable`, `origin`, `retired` | As given in the front matter. |
| | `parent`, `children` | The module's neighbours in the tree. |
| | `documents`, `exhibits` | The files of the module, in order (STRUCT-010, STRUCT-012). |
| | `statements` | The statements its documents define. |
| statement | `id`, `title`, `form` | `form` is `heading`, `block` or `row`. |
| | `module`, `document`, `line` | Where the statement is defined. |
| | `text` | As defined by STMT-014. |
| | `keywords`, `unresolved` | The keywords in its text (STMT-030), and whether it is unresolved (STMT-031). |
| | `parent` | For a sub-statement, the ID of its parent. |
| | `cites`, `overrides`, `incorporates` | The IDs it cites, the IDs it overrides, and the exhibits it incorporates. |
| exhibit | `path`, `module` | The file, and the module it belongs to. |
| | `incorporated_by` | The statements that incorporate it; empty if it is linked only from context. |

## Checkers

- **TOOL-020** A *checker* examines a spec and reports where it fails to conform (CORE-020). It reports a violation of a statement at the strength of `MUST` as an *error*, and a violation of a statement at the strength of `SHOULD` as a *warning*.
- **TOOL-021** Each report MUST name the file and line concerned and cite the ID of the statement of this standard that is violated.
- **TOOL-022** A checker MUST make it possible to tell, without reading its reports, whether it found an error. A command-line checker does so with a non-zero exit status.
- **TOOL-023** Some statements about specs call for judgement, such as whether a purpose can be understood on its own (STRUCT-031) or whether an incorporating statement says what binds (STMT-052). A checker need not decide these, and MUST NOT report them as satisfied.
- **TOOL-024** A checker MUST detect violations of at least these statements: STRUCT-013, STRUCT-018, STRUCT-020, STRUCT-021, STRUCT-022, STRUCT-030, STMT-002, STMT-003, STMT-005, STMT-020, STMT-041, STMT-042, STMT-043, STMT-051, STMT-053 as far as it requires alternative text, REUSE-002, REUSE-003 and REUSE-004.

## Closure

- **TOOL-030** The *closure* of a module is the set of files that hold everything its documents are allowed to cite (STMT-042), apart from its own descendants: the documents and exhibits of the module, of each of its ancestors, and of each module named in the `uses` field of the module or of one of its ancestors.
- **TOOL-031** A tool that assembles reading material for work on one module SHOULD supply that module's closure, and add the files of its descendants when the work covers them. It need not supply more, provided that the rest of the spec can still be reached when a citation inside the closure leads out of it.

## Review

- **TOOL-040** A tool that presents a change to a spec SHOULD present it statement by statement — statements added, removed and reworded — and SHOULD single out the changes that alter what binds without rewording a sentence: a change of keyword, a statement becoming unresolved or resolved, an override gained or lost, and any change to `status`, `latitude`, `owners` or `uses`.
- **TOOL-041** For each statement changed, such a tool SHOULD show what the change reaches: the modules that inherit the statement, and the statements that cite or override it.
- **TOOL-042** Such a tool SHOULD bring each change to the owners of the module changed, and a change that adds an override also to the owners of the module whose statement is overridden.
- **TOOL-043** A viewer SHOULD show, for any module, its status, latitude and owners as they are in effect and the statements it inherits, and SHOULD display exhibits in place where it can, falling back to their descriptions where it cannot.
