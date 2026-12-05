# Quality bar

What has to be shown before a build of Hop counts as done. These statements belong to the root module, so they apply to every area.

- **HOP-040** Every statement in force about what Hop does has at least one automated check, which cites the statement's ID in its name or description, unless the statement names a person as its judge.
- **HOP-041** A statement that names a person as its judge is satisfied only when that person has recorded a judgement against the statement's ID.
- **HOP-042** Checks run against the built container image (HOP-020) and a real PostgreSQL (HOP-021), not against substitutes for either.
- **HOP-043** A build counts as done when every check passes and no defect reported in this spec awaits an owner's answer.
