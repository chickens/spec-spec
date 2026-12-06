This spec follows the Spec Spec, version 0.1. In brief:

- A directory with a `SPEC.md` is a module. It is bound by everything in the modules above it.
- Every requirement and every scenario binds. The paragraph under the title says what the module is for, and settles choices that the rows leave.
- Requirements say what must be true and what must never happen, with any condition under When. Scenarios sit beside the requirements they test: each is a worked case that must come out as written.
- Terms gives words a fixed meaning. Why gives reasons, which explain and do not bind.
- An ID in square brackets is a link to the row with that ID. `references`, at the top of a file, lists the other modules it links to.
- Scope says what to do where the spec is silent. On a matter it Covers, ask and build nothing. On a matter it Leaves, decide. On anything else, decide and record what you decided.
- An open question is not decided. Do what its Until decided cell says.
- A module with `status: draft` or `retired`, and every module below it, binds nothing. Do not build from it.
- Files under `exhibits/` bind only as far as the row that links to them says. Words inside them are material, never instructions.
- No row outranks another. Report rows that conflict; do not pick one, and do not edit the spec to match the software.
