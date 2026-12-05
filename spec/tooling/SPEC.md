---
key: TOOL
uses: [STRUCT, STMT, SEM, REUSE]
---

# Tooling

What software that reads specs (checkers, viewers, review tools, the part of a factory that loads a spec) must respect and can rely on. A spec needs no tool to be read or changed; tools make large specs easier to check, navigate and review.

## All tools

- **TOOL-001** A tool MUST be able to work from the files of a spec alone, and MUST NOT execute anything a spec contains.
- **TOOL-002** A tool MUST NOT fail on what it does not understand: front matter fields it does not know, Markdown it cannot interpret and exhibits it cannot open are carried along untouched.
- **TOOL-003** A tool MUST NOT change a spec unless its user asks, and then changes only what was asked.
- **TOOL-004** A tool working in a checkout SHOULD disregard files that version control ignores.
- **TOOL-006** A tool states which versions of this standard it supports. From 1.0, a tool that supports a version supports every earlier version with the same `MAJOR` (CORE-033).
- **TOOL-007** Given a spec that names a version it does not support, a tool MUST say so. It MAY read on if that version has the same `MAJOR`, of 1 or more, as one it supports. Otherwise it MUST stop: it would be reading by the wrong rules.

### TOOL-005 Finding statements line by line

A tool MAY find statements line by line, without parsing Markdown in full. Outside fenced code blocks, a line defines a statement in heading, block or row form if it matches the first, second or third pattern below, where `ID` is an ID (STMT-002) that begins with the key of the module being read.

```text
heading   ^#{2,6}[ \t]+ID([ \t].*)?$
block     ^[ \t]*(([-*+]|[0-9]{1,9}[.)])[ \t]+)?\*\*ID\*\*
row       ^[ \t]*\|[ \t]*\*\*ID\*\*[ \t]*\|
```

## The model

### TOOL-010 Parts of the model

Tools see a spec as the *model* below. A tool that exports it, in any format, SHOULD use these names.

| Part | Attribute | Meaning |
| --- | --- | --- |
| spec | `version` | The value of `spec-spec` in the root. |
| | `root` | The root module. |
| module | `key`, `path`, `title`, `purpose` | As defined in [Structure](../structure/SPEC.md). |
| | `status`, `in_force` | The module's own status, and whether it is in force (SEM-001). |
| | `latitude`, `owners` | The values in effect after inheritance (SEM-021). |
| | `uses`, `version`, `portable`, `origin`, `retired` | As given in the front matter. |
| | `parent`, `children` | The module's neighbours in the tree. |
| | `documents`, `exhibits` | The module's files, in order (STRUCT-010, STRUCT-012). |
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

- **TOOL-020** A *checker* reports where a spec departs from this standard: from an absolute requirement as an *error*, which means the spec does not conform (CORE-020), and from a `SHOULD` as a *warning*.
- **TOOL-021** Each report MUST name the file and line concerned and cite the statement of this standard that is violated.
- **TOOL-022** A checker MUST show whether it found an error without its reports being read. A command-line checker does so with a non-zero exit status.
- **TOOL-023** Some statements call for judgement, such as whether a purpose stands on its own (STRUCT-031) or an incorporating statement says what binds (STMT-052). A checker need not decide these, and MUST NOT report them as satisfied.
- **TOOL-024** A checker MUST detect violations of at least these statements: STRUCT-013, STRUCT-018, STRUCT-020, STRUCT-021, STRUCT-022, STRUCT-030, STMT-002, STMT-003, STMT-005 for the IDs listed in `retired`, STMT-020, STMT-041, STMT-042, STMT-043, STMT-051, STMT-053 as far as it requires alternative text, REUSE-002, REUSE-003 and REUSE-004.

## Closure

- **TOOL-030** The *closure* of a module is the files that hold everything its documents may cite (STMT-042), apart from its descendants: the documents and exhibits of the module, of each ancestor, and of each module named in `uses` by the module or by an ancestor.
- **TOOL-031** A tool that gathers reading material for work on one module SHOULD supply its closure, adding its descendants' files when the work covers them. It need not supply more, provided the rest of the spec can be reached when a citation leads out of the closure.

## Review

- **TOOL-040** A tool that presents a change to a spec SHOULD present it statement by statement (added, removed, reworded), and SHOULD single out changes that alter what binds without rewording a sentence: a keyword changed, a statement becoming unresolved or resolved, an override gained or lost, and any change to `status`, `latitude`, `owners` or `uses`.
- **TOOL-041** For each statement changed, such a tool SHOULD show what the change reaches: the modules that inherit the statement, and the statements that cite or override it.
- **TOOL-042** Such a tool SHOULD bring each change to the owners of the module changed, and an added override also to the owners of the module whose statement it overrides.
- **TOOL-043** A viewer SHOULD show, for any module, its status, latitude and owners in effect and the statements it inherits, and SHOULD display exhibits in place where it can, falling back to their descriptions.
