# Rationale

Why the standard is as it is. This document defines no statements and binds nothing; where it and a statement disagree, the statement is right.

## What a factory needs that a team did not

The tools that organise human teams (Azure DevOps, Jira, GitHub issues) are the nearest precedent for telling a capable worker what to build. They work because people carry what the tickets leave out: earlier decisions, a feel for the product, a colleague to ask.

A factory built on frontier models reads everything, works in parallel and does not tire. It also starts each piece of work knowing only what it is given, attends to a bounded amount at once, and fills a silence with a plausible answer. Each difference moves something into the spec.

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

- **The state of the work.** State, assignee, sprint and estimate describe the work, not the software, and go stale in days (SEM-052). The spec is the desired state, the software the actual state, and the factory closes the difference.
- **Sequence and priority.** Keywords say how strongly something is required, not what to build first. Ordering belongs to the factory and whoever directs it. To stage delivery, keep a module in `draft`.
- **Instructions to the factory.** Prompts, agent roles and model choices are the part most certain to change. They live with the factory.
- **A traceability matrix.** Tests and code cite statement IDs, and a search finds them (SEM-062). A matrix kept by hand would be wrong within weeks.
- **A map from modules to code.** Where a module's code lives is the implementer's business, and changes whenever the code is reorganised. Code points at the spec by citing IDs, and a spec that wants to sit beside its code can (STRUCT-040).
- **Types of statement.** Requirement, constraint, decision, assumption and acceptance criterion are not told apart. Strength, sub-statements, premises and asides express them all.

## How much to write

Each module stands on whichever rung suits it.

1. **Purpose only.** A title and a paragraph. Under open latitude the implementer decides the rest.
2. **Statements.** What must be true whatever else is decided.
3. **Sub-statements.** Cases that pin a statement down and can be checked one by one.
4. **Exhibits.** Exact material (a schema, a table of cases, a wireframe) where prose would be longer and less certain.
5. **Closed latitude.** Nothing material is left to decide: what is not written is not wanted.

A public API sits high and an internal screen low, and modules climb as decisions made during the work are ratified into statements.

## How a spec comes to be written

Two routes matter most. On both, a model is likely to write while a person decides.

**From a conversation.** A spec is valid from the first minute: a key, a title and a purpose make a module (STRUCT-032). Each decision becomes a statement. Each open question becomes a `TBD`, which keeps it in front of the owners and stops an implementer from guessing (SEM-035). Reasons go into `Rationale:` asides while they are fresh. An area still being argued over stays in `draft`.

**From software that exists.** A spec read out of code is an author's proposal, and binds nobody until the owners accept it (SEM-003). Code shows what the software does, not what was meant: a behaviour may be a decision, an accident or a bug. What the owners confirm becomes a statement. What nobody can vouch for becomes a `TBD` whose interim direction is to leave it as it is. No extraction is complete, so whatever the software already does on a matter the spec has never covered stays until somebody decides otherwise (SEM-038). Without that rule, the first change under a closed module could remove everything its author had overlooked.

Either way the owners decide what binds, and a factory does not rewrite the spec to match what it built (SEM-051).

## Choices that could have gone the other way

- **Markdown, not a data format.** Requirements held as records are easy for tools and hard for people: nobody reviews them well, and their schema ages. Prose with a few conventions is easy for people and models, and tools can still extract the structure. The price is conventions simple enough to apply by eye: three statement forms, each found by a line-by-line search (TOOL-005).
- **Keys and numbers, not paths or names.** IDs containing paths would break when the tree is reorganised, and IDs containing names would be renamed with the wording. A short key and an opaque number is what issue trackers settled on, and it makes every ID searchable.
- **A statement without a keyword is absolute.** Requiring `MUST` everywhere makes tables, definitions and descriptions of data awkward, and authors drop it anyway. A plain sentence means what it says (STMT-030); keywords are for saying something weaker.
- **No implied precedence.** "The more specific rule wins" is how organisation-wide rules are worn away by local exceptions. An exception that must name the statement it overrides stays in view of the rule's owners (SEM-042).
- **Dependencies are declared, not inferred.** A tool could work out what a module cites. Declaring it in `uses` puts a new dependency where a reviewer sees it, and tells an implementer what to read before it starts (STMT-042, TOOL-030).
- **Two latitudes, not a scale.** The middle steps of a finer scale (decide and report, propose, ask) describe how a factory and the owners talk, which is the factory's business. The spec settles whose decision a gap is, and there are two answers.
- **One reserved directory for exhibits.** If any file could be an exhibit, a spec's files could not be told from the rest of a repository. With one reserved name, a spec can be guarded, copied and checked by path (STRUCT-014).
- **A version in every spec.** A spec names the version of the standard it follows (CORE-031), as an OpenAPI document does, so nobody has to infer the rules from the content. It names `MAJOR.MINOR` and not `PATCH`, because a rewording must never be a reason to touch a spec.
- **Evidence in, process out.** Sub-statements and test data say what would show the work is right, and belong in the spec. How and when the evidence is gathered does not.
- **Written in its own format.** This standard is a spec in the format it defines, checked by the same rules. Where that proved awkward, the format was changed.
