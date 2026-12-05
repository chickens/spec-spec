## How to read this spec

This spec follows the Spec Spec, version 0.1. For a reader who does not know that standard, these are its rules in brief.

- A directory with a `SPEC.md` is a *module*. A module inherits everything in the modules above it, up to the root.
- A passage labelled with an ID, such as `ABC-012`, is a *statement*. Statements bind, and so does the purpose given under each module's title. All other text is context that explains them.
- A statement is an absolute requirement unless it says `SHOULD` (follow it unless there is a reason not to, and record the reason) or `MAY` (a freedom).
- A statement marked `TBD` is undecided. Follow the interim direction it gives; if it gives none, ask the module's owners.
- `latitude` in a module's front matter says what to do where the spec is silent. Under `open`, use judgement and keep a record. Under `closed`, ask the owners, and add nothing that the spec does not call for.
- What existing software already does, and the spec has never mentioned, stays as it is until someone decides otherwise.
- Files under `exhibits/` bind only as far as the statement that links to them says.
- Report contradictions and other defects to the owners. Do not settle them silently, and do not edit the spec to match the software.
