---
key: REUSE
uses: [STRUCT, STMT, SEM]
---

# Reuse

How a module is written so that it can be copied from one spec into another and mean the same thing there, and how the spec that receives it adapts it without editing it.

## Portable modules

- **REUSE-001** A module is *portable* when its front matter has `portable: true`. Portability covers the module together with all its descendants: what is copied is the module's directory.
- **REUSE-002** The documents of a portable module and of its descendants MUST cite only statements defined in that directory, or in modules named in a `uses` field in that directory. Every module so named MUST itself be portable, and travels with the module that uses it.
- **REUSE-003** A link in those documents MUST NOT lead to a file outside the portable module's directory. Links to addresses outside the repository are unaffected.
- **REUSE-004** A portable module MUST have a `version`. The version SHOULD have the form `MAJOR.MINOR.PATCH` and change as follows: MAJOR when an implementation that satisfied the previous version might not satisfy the new one; MINOR when the change only adds freedoms, options, or parameters that have defaults; PATCH when only the wording changes and the meaning does not.
- **REUSE-005** A portable module SHOULD set its own `latitude` and not leave it to be inherited, so that it is read the same way wherever it lands.
- **REUSE-006** Whatever a portable module needs from the spec it is copied into MUST be stated in the module itself: values to be supplied are parameters (REUSE-007), and other expectations are premises (SEM-014) or statements about the host.
- **REUSE-007** A *parameter* is a statement, under a heading named `Parameters`, that names a value the receiving spec supplies. It gives the name in a code span, what the value means, its unit and permitted range, and its default if it has one. A receiving spec sets a parameter in a statement of its own that cites the parameter's ID and gives the value.

## Copying

- **REUSE-010** A portable module is reused by copying its directory to any place in the receiving spec's tree, along with any module it uses that the receiving spec lacks. The copy SHOULD record in its `origin` field where it came from and at what version or revision.
- **REUSE-011** If the key of a copied module is already taken in the receiving spec, the copy is given a new key, and every ID in the copied files that used the old key is changed to match. The `origin` field SHOULD then note the original key.
- **REUSE-012** A receiving spec SHOULD adapt a copied module from outside — by setting its parameters, by saying where it applies (SEM-022), and by overriding single statements (STMT-044) — and SHOULD NOT edit the copied files beyond `origin` and a change of key, so that a later version can replace the copy whole.
- **REUSE-013** Once copied, a module inherits from its new ancestors like any other module (SEM-020). A conflict between what it inherits and what it says is a conflict like any other (SEM-042).
