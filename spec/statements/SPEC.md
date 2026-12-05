---
key: STMT
uses: [STRUCT, SEM, TOOL]
---

# Statements

How binding content is written: what a statement is, how it is identified, the forms it takes, the keywords that set its strength, and how statements refer to one another and to exhibits.

## Identity

- **STMT-001** A *statement* is a passage of a document given an *ID* by one of the forms STMT-010, STMT-011 or STMT-012. Everything else in a document, apart from a module's purpose (STRUCT-030), is *context*.
- **STMT-002** An ID is the key of the module that defines the statement, a hyphen, and a number of one or more digits, as in `PAY-12`. A sub-statement's ID (STMT-020) adds a full stop and a number for each level, as in `PAY-12.3`.
- **STMT-003** An ID MUST be defined exactly once in a spec. IDs are compared character by character, and a module MUST NOT define two that differ only in leading zeros.
- **STMT-004** An ID is for life. It survives rewording and a move within its module, and MUST NOT be given to another statement, even after its own is removed. A statement moved to another module takes a new ID.
- **STMT-005** The ID of a removed statement MUST be listed in its module's `retired` field. An ID listed there MUST belong to that module and MUST NOT be defined or cited.
- **STMT-006** Numbers carry no meaning and need not be consecutive or in order, so authors working in parallel MAY take them from separate ranges.

## Forms

A statement takes one of three forms. Each puts the ID where a reader, or a search, finds it at once.

- **STMT-010** *Heading form.* A heading of level 2 to 6 that begins with the ID, alone or followed by a space and the statement's *title*. The statement runs to the next heading of the same or a shallower level, the next statement that is not one of its sub-statements or theirs, or the end of the document, whichever comes first.
- **STMT-011** *Block form.* A line that begins with the ID in bold, between pairs of asterisks, after at most indentation and a list marker. The statement runs to the end of the paragraph or list item that line is in, including anything nested in it.
- **STMT-012** *Row form.* A table row, written with its leading `|`, whose first cell holds only the ID in bold. The statement is that row, read under the table's header.

```markdown
### PAY-12 Refund window

A customer can ask for a refund within 30 days of payment.

- **PAY-12.1** Given a payment made 30 days ago, when the customer asks for a
  refund, then the refund is accepted.
- **PAY-12.2** Given a payment made 31 days ago, when the customer asks for a
  refund, then it is refused with the reason `window-closed`.

- **PAY-13** Refunds are paid to the original payment method.

| ID | Refusal reason | Shown to the customer as |
| --- | --- | --- |
| **PAY-14** | `window-closed` | "Refunds are available for 30 days after payment." |
```

- **STMT-013** Text in a fenced code block or a code span neither defines nor cites a statement, and a keyword there is not a keyword.
- **STMT-014** A statement's *extent* runs from the line that defines it to where its form says it ends. Its *text* is its extent, less any statement defined inside it and less its asides (STMT-032).

## Sub-statements

- **STMT-020** A statement whose ID is another's plus a full stop and a number is a *sub-statement* of that statement, its *parent*. The parent MUST be defined in the same module, and the sub-statement SHOULD be written inside it or directly after it.
- **STMT-021** Sub-statements bind the cases, conditions and examples an author wants to cite one by one. A checkable case SHOULD take the form "Given … when … then …".

## Keywords

- **STMT-030** The keywords of CORE-010 set the strength of what a statement says, each for the sentence it is in. What a statement says without one is an absolute requirement, as if it said `MUST`.
- **STMT-031** `TBD`, in capitals, makes a statement *unresolved*: its authors know the matter is undecided. The statement SHOULD say what is undecided. Whatever else it says is *interim direction*, followed until the matter is decided (SEM-035).
- **STMT-032** A paragraph or block quote within a statement's extent that begins `Rationale:`, `Note:` or `Example:`, with or without emphasis, is an *aside*. An aside is context. An example meant to bind is written as a sub-statement.
- **STMT-033** A keyword of CORE-010, or `TBD`, SHOULD NOT appear in capitals outside a statement's text, where it has no force.

## References

- **STMT-040** A *citation* is text shaped like an ID and beginning with a module's key, outside front matter and code (STMT-013), that does not define a statement there. `UTF-8`, for one, is not a citation. A range such as `PAY-10` to `PAY-16` SHOULD NOT be used: IDs have no order (STMT-006), and it cites only its two ends.
- **STMT-041** A citation MUST name a statement defined in the spec. A module in force SHOULD NOT cite a statement of a module that is not (SEM-001).
- **STMT-042** The modules *in scope* for a module are itself, its ancestors, its descendants, and every module named in `uses` by it or by an ancestor. A module's documents MUST cite only statements of modules in scope.

  Rationale: what a module cites is then found in files that can be worked out from front matter alone (TOOL-030), however large the spec.
- **STMT-043** `uses` lists the keys of the modules, other than ancestors and descendants, that a module depends on: those it cites and those whose statements apply to its subject matter. Each MUST be the key of a module of the spec. Two modules MAY use each other.
- **STMT-044** A statement *overrides* another when its text contains `overrides` directly followed by the other's ID. SEM-041 defines the effect.

## Exhibits

- **STMT-050** A statement *incorporates* an exhibit by linking to it, as a Markdown link or image, in its text.
- **STMT-051** A link to an exhibit MUST be a relative path to an existing exhibit of the same module. To rely on another module's exhibit, a document cites the statement that incorporates it.
- **STMT-052** A statement that incorporates an exhibit MUST say what the exhibit is and which aspects of it bind: for a picture of a screen, whether the arrangement, the wording, the colours or the dimensions.
- **STMT-053** An exhibit that cannot be read as text MUST be described where it is linked (for an image, in the alternative text), well enough that a reader who cannot open it knows what it shows.
- **STMT-054** An exhibit linked only from context illustrates and does not bind. An exhibit that nothing links to SHOULD be removed.
- **STMT-055** A spec relies on an outside document only by naming it precisely enough to identify one exact text: its title or number with its version, edition or date. An outside product or service is named with the versions accepted. Anything else a spec depends on MUST be in the spec, as text or as an exhibit. Other links to outside material are context.

## Writing statements

- **STMT-060** A statement SHOULD say one thing, so that it can be satisfied, checked, cited and changed on its own.
- **STMT-061** A statement SHOULD describe the software as it is to be, in the present tense, not the work of getting there: "An expired link answers with `410`", not "Add expiry handling".
- **STMT-062** A statement SHOULD describe what can be observed from outside (behaviour, interfaces, data, measurable qualities), unless the author means to constrain how the software is built.
- **STMT-063** A quantity SHOULD have its unit, its bound and the conditions under which it is measured.
- **STMT-064** A term SHOULD be defined once, in italics, in a statement of the module that owns the idea, and used with that meaning wherever that module is in scope.
- **STMT-065** Where no test or measurement can decide a requirement, the statement SHOULD say who judges it, or by what rubric.
- **STMT-066** A statement SHOULD give its reason in a `Rationale:` aside when the reason is not obvious, so that an implementer facing an unforeseen case can still serve the intent.
