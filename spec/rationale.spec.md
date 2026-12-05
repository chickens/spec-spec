# Rationale

This document explains the thinking behind the standard. It defines no statements and binds nothing; where it and a statement disagree, the statement is right.

## What a factory needs that a team did not

The tools that organise human teams — Azure DevOps, Jira, GitHub issues, and the practices around them — are the nearest precedent for telling a capable worker what to build. They work because people carry what the tickets leave out: the memory of earlier decisions, a feel for what the product is, the option of asking the person at the next desk. A work item can be a title and three lines because the rest is in somebody's head.

A factory built on frontier models is a different kind of worker. It reads quickly and completely, works in parallel and does not tire. It also starts each piece of work knowing only what it is given, can attend to a bounded amount at once, and fills a silence with a plausible answer unless it has been told whose silence it is. Each difference moves something into the spec.

| Because an implementer… | …the spec |
| --- | --- |
| starts with no memory of the project | carries its own context: purpose, rationale and vocabulary |
| can attend to a limited amount at once | is modular, and each module declares what else has to be read with it |
| fills gaps with plausible answers | says what silence means (latitude) and marks the gaps already known (`TBD`) |
| works in parallel with others | gives every binding statement a stable ID to report against |
| can check its own work | states the evidence: sub-statements, test data, thresholds |
| can satisfy the letter of a check and miss its point | makes the statement, not its examples, the measure (SEM-016) |
| generalises from reasons | keeps the reasons next to the rules |
| may be replaced next year | says nothing about how the work is done |

## What was kept from the tools that organise teams

Most of what those tools do well has a counterpart here.

| In tools for teams | In a spec |
| --- | --- |
| Area path, component | The module tree, which follows the product's areas |
| Organisation-wide policy, definition of done | Statements in the root, inherited by every module |
| Epic, feature, story | Module, statement, sub-statement |
| Description | Purpose and context |
| Acceptance criteria | Sub-statements, usually in the form "Given … when … then …" |
| Work item number, such as `PROJ-123` | Statement ID, such as `KEY-123` |
| Area owner, code owners, required reviewers | `owners` |
| "Use your judgement" and "check with me first" | `latitude: open` and `latitude: closed` |
| Spike, "needs refinement", open question | `TBD` |
| Must-have, should-have, could-have | `MUST`, `SHOULD`, `MAY` |
| Attachments | Exhibits |
| Links between items | Citations, `uses`, overrides |
| Templates and shared standards | Portable modules |
| Wiki pages, decision records | Context and `Rationale:` asides |

## What was left out

- **The state of the work.** State, assignee, sprint, estimate and board column all describe the work and not the software, and all of them go stale within days. A spec holds none of them (SEM-052). The model is the declarative one familiar from infrastructure: the spec is the desired state, the software is the actual state, and the factory's job is to close the difference.
- **Sequence and priority.** `MUST`, `SHOULD` and `MAY` say how strongly something is required, not what to build first. Ordering belongs to the factory and to whoever directs it. To stage delivery, keep a module in `draft` until it is wanted.
- **Instructions to the factory.** Prompts, agent roles, model choices, tool configuration and working practices are the part most certain to change, and they live with the factory.
- **A traceability matrix.** Tests and code cite statement IDs, and a search finds them (SEM-062). A matrix kept by hand would be wrong within weeks.
- **A type system for statements.** There is no formal distinction between requirement, constraint, decision, assumption and acceptance criterion. Strength, sub-statements, premises and `Rationale:` asides express all of them, and a classification would mostly produce arguments about classification.

## How much to write

The standard does not ask for any particular level of detail. It gives a ladder and lets each module stand on whichever rung suits it.

1. **Purpose only.** A title and a paragraph. Under open latitude the implementer decides everything else.
2. **Statements.** The things that must be true whatever else is decided.
3. **Sub-statements.** Particular cases that pin a statement down and can be checked one by one.
4. **Exhibits.** Exact material — a schema, a table of cases, a wireframe — where prose would be longer and less certain.
5. **Closed latitude.** The declaration that nothing material is left to decide: what is not written is not wanted.

A spec seldom stands on one rung. A public API sits high and an internal screen sits low, and modules climb as decisions made during the work are ratified into statements.

## How a spec comes to be written

A spec is seldom typed out by one author in one sitting. Two routes matter most, and on both a model is likely to do the writing while a person decides. The format asks nothing special of either; the rules it already has were shaped with both in mind.

**From a conversation.** Someone has an idea and works it out by talking it through, with colleagues or with a model. A spec is valid from the first minute of that conversation, because a key, a title and a purpose make a complete module (STRUCT-032). Each thing decided becomes a statement. Each thing raised and left undecided becomes a `TBD`, which keeps the question in front of the owners and stops an implementer from guessing the answer (SEM-035). Reasons go into `Rationale:` asides while they are fresh, and options that were weighed and dropped stay behind as context, where they save the next reader from proposing them again. An area that is still being argued over is kept in `draft` until it is agreed. The spec becomes exact only where decisions have actually been made.

**From software that exists.** Someone has a product and no spec, and reads one out of the code, the tests and the behaviour of the running product. What comes out is an author's proposal, and it binds nobody until the owners accept it (SEM-003). This matters because code shows what the software does and cannot show what was meant: any one behaviour may be a decision, an accident or a bug. Behaviour that the owners confirm becomes a statement. Behaviour that nobody can vouch for becomes a `TBD` whose interim direction is to leave it as it is. And because no extraction is complete, the standard protects what the spec failed to capture: whatever the software already does on a matter the spec has never covered stays until somebody decides otherwise (SEM-038). Without that rule, the first change made under a closed module would be entitled to remove everything its author had overlooked.

The same division of labour holds on both routes. Whoever drafts the words, the owners decide what binds, and a factory that later builds from the spec does not rewrite it to match what it built (SEM-051).

## Choices that could have gone the other way

- **Markdown, not a data format.** Requirements held as records in YAML or in a database are easy for tools and hard for people: nobody reviews them well, and their schema ages. Prose with a few conventions is easy for people and for models, and tools can still extract the structure. The price is that the conventions have to be simple enough to apply by eye, which is why there are only three statement forms and why each can be found with a line-by-line search (TOOL-005).
- **Keys and numbers, not paths or names.** IDs that contained paths would break when the tree is reorganised, and IDs that contained names would tempt authors to rename them when the wording changed. A short key and an opaque number is what issue trackers settled on for the same reasons, and it makes every ID a token that can be searched for across a repository.
- **A statement without a keyword is absolute.** Requiring `MUST` in every statement makes tables, definitions and descriptions of data awkward to write, and authors drop it anyway. Under STMT-030 the plain declarative sentence means what it says, and keywords are needed only to say something weaker.
- **No implied precedence.** "The more specific rule wins" is how organisation-wide rules are quietly worn away by local exceptions. Requiring an exception to name the statement it overrides keeps every exception in view of the people who own the rule (SEM-042).
- **Two latitudes, not a scale.** A finer scale — decide, decide and report, propose, ask — was considered. Its middle steps describe how a factory and the owners talk to each other, which is the factory's business. What the spec has to settle is whose decision a gap is, and there are only two answers.
- **One reserved directory for exhibits.** If any file could be an exhibit, the files of a spec could not be told from the rest of a repository. With one reserved name, a spec can be guarded, copied and checked by path (STRUCT-014).
- **A version in every spec.** Like an OpenAPI document, a spec names the version of the standard it follows (CORE-031), so that no tool or implementer has to infer the rules from the content. It names `MAJOR.MINOR` and not `PATCH`, because a revision of wording must never be a reason to touch a spec.
- **Evidence in, process out.** Sub-statements and test data say what would show that the work is right, and they belong in the spec. How and when that evidence is gathered does not.
- **Written in its own format.** This standard is a spec in the format it defines, and is checked by the same rules as any other. Where that proved awkward, the format was changed.
