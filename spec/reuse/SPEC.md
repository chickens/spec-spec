---
key: REUSE
uses: [STRUCT, STMT, SEM]
---

# Reuse

How a module is written so that it can be copied from one spec into another and mean the same there, and how the receiving spec adapts it without editing it.

## Portable modules

- **REUSE-001** A module is *portable* when its front matter has `portable: true`. Portability covers its descendants too: what is copied is the module's directory.
- **REUSE-002** The documents of a portable module and its descendants MUST cite only statements defined in its directory, or in modules named by a `uses` field there. Each module so named MUST itself be portable, and travels with the module that uses it.
- **REUSE-003** A link in those documents MUST NOT lead to a file outside that directory. Links to addresses outside the repository are unaffected.
- **REUSE-004** A portable module MUST have a `version`, which SHOULD have the form `MAJOR.MINOR.PATCH`. `MAJOR` changes when an implementation that satisfied the last version might not satisfy the new one, `MINOR` when a change only adds freedoms, options or parameters with defaults, and `PATCH` when only wording changes.
- **REUSE-005** A portable module SHOULD set its own `latitude`, so that it reads the same wherever it lands.
- **REUSE-006** Whatever a portable module needs from the receiving spec MUST be stated in the module: values as parameters (REUSE-007), other expectations as premises (SEM-014) or as statements about the receiving spec.
- **REUSE-007** A *parameter* is a statement, under a heading named `Parameters`, that names a value the receiving spec supplies: its name in a code span, its meaning, unit and permitted range, and any default. The receiving spec sets it in a statement of its own that cites the parameter's ID and gives the value, and MAY set it differently for each place the module applies. A parameter left with neither value nor default is a defect (SEM-043).

## Copying

- **REUSE-010** A portable module is reused by copying its directory anywhere in the receiving spec's tree, with any module it uses that the receiving spec lacks. The copy SHOULD record in `origin` where it came from and at what version or revision.
- **REUSE-011** If the copy's key is taken in the receiving spec, it takes a new key, and every ID in the copied files changes to match. `origin` SHOULD then note the original key.
- **REUSE-012** A receiving spec SHOULD adapt a copied module from outside: by setting its parameters, saying where it applies (SEM-022) and overriding single statements (STMT-044). It SHOULD NOT edit the copied files beyond `origin`, `owners` and a change of key, so that a later version can replace the copy whole.
- **REUSE-013** Once copied, a module inherits from its new ancestors like any other (SEM-020), and a conflict between what it inherits and what it says is a conflict like any other (SEM-042).
