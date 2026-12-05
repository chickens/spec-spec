# Changes to the Spec Spec

## 0.2

A new format. A spec written to 0.1 has to be rewritten to follow it.

- Everything that binds is a table row with an ID, in a fixed set of sections: Requirements, Must not, Scenarios and Open questions.
- IDs are flat and show their kind: `PAY-012`, `PAY-N01`, `PAY-S01`, `PAY-Q01`. Sub-statements such as `PAY-012.1` are gone.
- A reference is an ID or a key in square brackets, and is a link to the row. A checker can find every one.
- `references` in the front matter lists the modules a file references, and replaces `uses`.
- A Scope section, with `Decides` and `Leaves`, replaces `latitude`.
- `SHOULD` and `MAY` are gone: a row is a requirement, or it is not in the spec.
- `TBD` statements are now rows under Open questions, each with what to do until it is decided.
- Removed: `owners`, `overrides`, asides such as `Rationale:`, extra `*.spec.md` documents, and the Reuse module with `portable`, `version` and `origin`.
- The tool has a new command, `spec-spec fix`, which writes anchors, link definitions and `references`.

## 0.1

The first draft.
