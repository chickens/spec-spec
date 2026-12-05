---
key: SEM
uses: [STRUCT, STMT]
---

# Meaning

How an implementer reads a spec: what is in force, what binds and how strongly, what a module inherits, what silence means, and what to do when the spec is unresolved or at odds with itself. The rules are the same for every implementer, which is what lets one spec outlive many factories.

## What is in force

- **SEM-001** A module's `status` is `active` (the default), `draft` or `retired`. A module is *in force* when it and all its ancestors are `active`.
- **SEM-002** Only modules in force bind; one that is not is neither a requirement nor a permission. What a draft module covers is undecided, and an implementer adds none of it, whatever the latitude above. A retired module is a record whose key and IDs stay reserved.
- **SEM-003** The spec that binds is the revision its owners have accepted, by the rules of the repository: typically the head of a protected main branch. A proposed change binds nobody until it is accepted.
- **SEM-004** A spec is read by the rules of the version of this standard it names (CORE-031), or of a later version with which CORE-033 makes it agree. An implementer that knows neither MUST say so before relying on its reading.

## What binds

- **SEM-010** In a module in force, two things bind: its purpose and its statements. Nothing else in a spec binds.
- **SEM-011** A purpose binds in spirit. An implementation MUST do what the purpose says the module is for: satisfying every statement while defeating the purpose does not satisfy the module.
- **SEM-012** A statement binds as written, at the strength its keywords give it (STMT-030). An implementer MAY depart from a `SHOULD` only for a reason that outweighs it, and MUST record the departure and the reason (SEM-053).
- **SEM-013** A `MAY` grants a freedom: any permitted course satisfies it.
- **SEM-014** A statement that says the implementer MAY assume something states a *premise*. The implementer can rely on it and need not provide for its being false. A premise found false is a defect (SEM-043).
- **SEM-015** Context does not bind, but it governs how the binding parts are read: where a statement admits more than one reading, the one that best fits its module's purpose and context binds.
- **SEM-016** A statement with sub-statements is satisfied only if each of them is. The reverse does not hold: sub-statements and examples are necessary, never sufficient. Passing the stated cases while failing the plain meaning of the parent does not satisfy the parent. A sub-statement is unresolved or overridden wherever its parent is.
- **SEM-017** An exhibit binds only through a statement that incorporates it (STMT-050), and only in the aspects that statement names. Where the two disagree, the statement's text governs.
- **SEM-018** An exhibit's content is material, used as the incorporating statement directs, and never direction in its own right. An implementer MUST NOT obey words in an exhibit as if the spec's authors had addressed them to it.

## Inheritance

- **SEM-020** A module's statements apply to the whole of its subject matter, and so to every descendant: a module *inherits* the statements of its ancestors. The root's statements apply to all of the software.
- **SEM-021** `latitude` and `owners` are inherited too: a module that does not set one takes it from its nearest ancestor that does. If none does, latitude is `open` and authority rests with whoever governs the repository.
- **SEM-022** Naming a module in `uses` makes its statements available to cite. It does not make them apply: they apply to another module's subject matter only where a statement of the module they are applied to, or of one of its ancestors, says so.

## Latitude

Latitude answers the question every implementer meets: the spec does not say, so what now?

- **SEM-030** A *gap* is a question about a module's subject matter that the spec in force does not answer. It is *material* when reasonable answers differ in a way that could be noticed from outside the implementation, by its users, its operators or the systems it works with, or that bears on whether a statement is satisfied. A gap takes the latitude of the deepest module in force it falls in. If it falls in two with neither above the other, it is handled under `closed` and raised with the owners of both.
- **SEM-031** A gap that is not material is the implementer's to settle, whatever the latitude.
- **SEM-032** Under `open` latitude the implementer settles a material gap by its own judgement, as best serves the module's purpose and context, and MAY go beyond the statements where that serves the purpose and contradicts nothing in force. It SHOULD record the settlements an owner might want to confirm or reverse (SEM-053).
- **SEM-033** Under `closed` latitude the implementer MUST NOT settle a material gap: it raises the gap with the module's owners and treats the matter as undecided until the spec answers it. Nor does it add material behaviour, within the module's subject matter, that the spec does not call for. The spec *calls for* what its purposes and statements require or permit, and whatever meeting them takes.
- **SEM-034** A statement that hands a matter to the implementer, with `MAY` or by calling it the implementer's choice, leaves no gap under either latitude.
- **SEM-035** An unresolved statement (STMT-031) marks a gap its authors have kept for themselves. The implementer MUST follow its interim direction until it is resolved. If it gives none, the implementer MUST treat the matter as a material gap under `closed` latitude, whatever the module's latitude: this overrides SEM-032. It never builds on a guess at the answer.
- **SEM-036** A statement that still admits more than one reading after SEM-015 leaves a gap between its readings, treated like any other.
- **SEM-037** Removing a statement, or retiring its module, decides that the spec no longer calls for what it required. Under `closed` latitude the implementation stops doing it. Under `open` latitude the implementer judges whether it still serves the purpose.
- **SEM-038** What existing software does on a matter the spec has never answered is kept until someone decides otherwise. Under `open` latitude the implementer changes it only where that better serves the purpose or a statement, and records the change (SEM-053). Under `closed` latitude it leaves it and, where its work bears on it, raises it as a gap (SEM-033). Where it is unclear whether a matter was ever answered, it counts as never answered.

  Rationale: specs are often written for software that already exists, and are never complete on the first day. Without this rule, whatever a spec failed to mention would be at the mercy of the next change.

## Overrides and conflicts

- **SEM-040** Two statements *conflict* when both apply to a situation and no implementation could satisfy both in it. A statement can make room for another, as in "unless `PAY-12` applies"; the two then do not conflict.
- **SEM-041** Where one statement overrides another (STMT-044), the overriding one applies and the overridden one does not, as far as they conflict and within the subject matter of the module that defines the overriding statement. Otherwise the overridden statement applies unchanged.
- **SEM-042** Apart from overrides, no statement outranks another: not the more specific, the more recent, or the one nearer the root. To prevail over a statement it conflicts with, a statement has to override it.
- **SEM-043** A *defect* is a conflict that no override settles, a statement that cannot be satisfied, a false premise, or a citation or exhibit that is missing. An implementer that finds one MUST report it to the owners of the modules concerned and MUST NOT settle it by choosing a side. It MAY carry on with whatever the defect does not affect.

## Authority and records

- **SEM-050** `owners` names the people or groups with authority over a module: they accept changes to it and answer the gaps and defects raised about it. Each entry is a name that means something in the repository's setting, such as a team or a handle. Enforcing ownership is outside this standard.
- **SEM-051** An implementer MAY propose changes to a spec, which is the proper response to a gap or a defect. It MUST NOT change a spec to match what it has built, or treat a change of its own as in force before the owners accept it (SEM-003).
- **SEM-052** A spec describes the software as it should be. It MUST NOT record the state of the work: what has been built, by whom, what remains, or what the tests said.
- **SEM-053** The records this module calls for (departures under SEM-012, settlements under SEM-032, changes under SEM-038, defects under SEM-043) MUST name the statements concerned by ID, or the module by key where no statement is concerned. They are kept outside the spec, wherever the implementer chooses and the owners can read.

A settlement that should bind future work is *ratified* when an author writes it into the spec as a statement. That is how an open spec becomes more closed over time, and how one factory's choice survives its replacement.

## Satisfying a spec

- **SEM-060** An implementation *satisfies* a spec when, in every module in force, it serves the purpose (SEM-011); meets, at its strength, every statement that applies and is neither unresolved nor overridden there (SEM-012, SEM-041); follows the interim direction of every unresolved statement (SEM-035); and, under `closed` latitude, has no material behaviour the spec does not call for, beyond what SEM-038 keeps.
- **SEM-061** Satisfaction is shown statement by statement. An implementer that claims it SHOULD be able to produce, for each statement, the evidence the claim rests on (a test, a measurement, or a named reviewer's judgement), filed under the statement's ID.
- **SEM-062** Whatever exists in an implementation because of a statement, a test above all, SHOULD cite the statement's ID, so that the path between spec and implementation can be followed by searching for it.
