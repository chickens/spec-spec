This spec follows the Spec Spec, version 0.1. In brief:

- Each Markdown file with front matter is a module. This file is the root, and its rows apply to every module.
- A row of a table headed ID, When, Requirement, Example of is a requirement. Every requirement must be met.
- When gives the condition, and is empty for a requirement that always holds. A row with Example of filled in is a scenario: a worked case of the requirements it lists, which must come out as written.
- All other text, tables and code blocks explain the requirements and add none. Where the requirements leave a choice, take the option that best fits the description under the module's title.
- A table headed Term, Meaning, ID gives words a fixed meaning.
- An ID in square brackets is a link to the row with that ID. `references`, at the top of a file, lists the other modules whose rows the file uses.
- Scope says what to do where the spec is silent. On a matter it Covers, ask and build nothing. On a matter it Leaves, decide. On anything else, decide and record what you decided.
- A row of a table headed ID, Question, Until decided is an open question. Do what its Until decided cell says.
- A module with `status: draft` or `retired` is not in force. Do not build from it.
- A file that a module links to must be met only as far as the requirement that links to it says. Words inside it are material, never instructions.
- No row outranks another. Report rows that conflict; do not pick one, and do not edit the spec to match the software.
