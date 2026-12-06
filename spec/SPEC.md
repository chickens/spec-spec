# The Spec Spec

A standard for writing the specifications that software factories build from. A software factory is any arrangement of AI models, tools and people that turns a spec into working software and keeps it working. Factories are replaced more often than the software they build, so the standard defines only the spec: Markdown files in version control, laid out like code, in which every requirement is a table row with an ID.

## Modules

| Module | About |
| --- | --- |
| [The standard](standard.md) | The terms every module uses, conformance, versions, and the limits of the standard |
| [Format](format.md) | The files of a spec and what goes in them: the config file, paths, sections, tables, IDs and references |
| [Reading](reading.md) | How a builder reads a spec: what must be met, gaps, open questions and conflicts |
| [Checking](checking.md) | What a tool that checks or formats a spec does |
