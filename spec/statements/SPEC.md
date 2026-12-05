---
key: STMT
uses: [STRUCT, SEM, TOOL]
---

# Statements

How the binding content of a spec is written: what a statement is, how it is identified, the forms it takes in a document, the keywords that set its strength, and how statements point at one another and at exhibits.

## Identity

- **STMT-001** A *statement* is a passage of a document that one of the forms STMT-010, STMT-011 or STMT-012 gives an *ID*. Every other part of a document is context.
- **STMT-002** An ID is the key of the module whose document defines the statement, a hyphen, and a number of one or more decimal digits: for example `PAY-12` in the module whose key is `PAY`. The ID of a sub-statement (STMT-020) adds a full stop and a further number for each level, as in `PAY-12.3`.
- **STMT-003** Each ID MUST be defined exactly once in a spec. IDs are compared character by character, and a module MUST NOT define two IDs that differ only in leading zeros.
- **STMT-004** An ID belongs to one statement for life. It stays with the statement when the statement is reworded or moved to another document of its module, and it MUST NOT be given to a different statement, even after the first has been removed. A statement that moves to another module takes a new ID there.
- **STMT-005** When a statement is removed, its ID SHOULD be added to the `retired` field of its module. An ID listed there MUST belong to that module and MUST NOT be defined or cited.
- **STMT-006** Numbers carry no meaning. They need not be consecutive or follow the order of the document, so authors working in parallel MAY take numbers from separate ranges.

## Forms

A statement is written in one of three forms. All three put the ID where a reader, or a search for the ID, finds it at once.

- **STMT-010** *Heading form.* A heading of level 2 to 6, written with leading `#` characters, whose text starts with the ID followed by a space or the end of the line. Any further text of the heading is the statement's *title*. The statement extends to whichever comes first: the next heading of the same or a shallower level, the next statement that is not among its sub-statements or theirs, or the end of the document.
- **STMT-011** *Block form.* A paragraph or list item that starts with the ID between pairs of asterisks, which renders it in bold. The statement extends to the end of that paragraph or list item, including anything nested in the list item.
- **STMT-012** *Row form.* A table row whose first cell holds only the ID between pairs of asterisks. The statement is that row, read under the table's header row.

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

- **STMT-013** Text inside a fenced code block or a code span neither defines nor cites a statement, and a keyword there is not a keyword.
- **STMT-014** The *text* of a statement is the content of its extent, less any other statement defined inside that extent and less its asides (STMT-032).

## Sub-statements

- **STMT-020** A statement whose ID is another statement's ID followed by a full stop and a number is a *sub-statement* of that statement, its *parent*. The parent MUST be defined in the same module, and a sub-statement SHOULD be written inside its parent's extent or directly after it.
- **STMT-021** Sub-statements are for the particular cases, conditions and examples that an author wants to bind and to be able to cite one by one. A sub-statement that describes a checkable case SHOULD take the form "Given … when … then …".

## Keywords

- **STMT-030** The keywords of CORE-010, in a statement's text, set the strength of what the statement says. A statement whose text contains none of them, and which is not unresolved (STMT-031), states an absolute requirement, exactly as if it had said `MUST`.
- **STMT-031** The word `TBD`, in capitals, in a statement's text makes the statement *unresolved*: it marks a matter that the authors know to be undecided. An unresolved statement SHOULD say what is undecided, and MAY give *interim direction* to be followed until the matter is decided.
- **STMT-032** Within a statement's extent, a paragraph or block quote that begins with `Rationale:`, `Note:` or `Example:`, with or without emphasis on that label, is an *aside*. An aside is context: it explains or illustrates the statement and adds nothing to what the statement requires. An example that is meant to bind is written as a sub-statement instead.
- **STMT-033** A keyword of CORE-010, or `TBD`, SHOULD NOT appear in capitals outside the text of a statement, where it has no force: a requirement written as context binds nobody.

## References

- **STMT-040** A *citation* is any occurrence of a statement's ID in a document other than the one that defines it. Text that has the shape of an ID but does not begin with the key of a module of the spec, such as `UTF-8`, is not a citation.
- **STMT-041** Every citation MUST name a statement that is defined in the spec. A document of a module in force SHOULD NOT cite a statement of a module that is not in force (SEM-001).
- **STMT-042** The modules *in scope* for a module are the module itself, its ancestors, its descendants, and every module named in the `uses` field of the module or of one of its ancestors. A module's documents MUST cite only statements of modules that are in scope for it.

  Rationale: with this rule, everything a module's documents cite is found in a set of files that can be worked out from front matter alone (TOOL-030), however large the spec around it.
- **STMT-043** `uses` lists the keys of the modules, other than its ancestors and descendants, that a module depends on: those whose statements it cites and those whose statements apply to its subject matter. Each key MUST be the key of a module of the spec. Two modules MAY use each other.
- **STMT-044** A statement *overrides* another when its text contains the word `overrides` directly followed by the other statement's ID. What an override does is defined by SEM-041.

## Exhibits

- **STMT-050** A statement *incorporates* an exhibit by containing, in its text, a Markdown link or image whose destination is the exhibit.
- **STMT-051** A link to an exhibit MUST be a relative path that leads to an existing exhibit of the same module. To rely on an exhibit of another module, a document cites the statement that incorporates it.
- **STMT-052** A statement that incorporates an exhibit MUST say what the exhibit is and which aspects of it bind. For a picture of a screen, for instance, it says whether the arrangement, the wording, the colours or the exact dimensions are meant.
- **STMT-053** An exhibit that cannot be read as text MUST be described in words where it is linked — for an image, in the alternative text of the link — well enough that a reader who cannot open it knows what it shows.
- **STMT-054** An exhibit that is linked only from context illustrates and does not bind. An exhibit that no document links to SHOULD be removed.
- **STMT-055** A spec MAY rely on material outside itself only by naming a published document precisely enough to identify one exact text: its title or number together with its version, edition or date. Anything else the spec depends on MUST be in the spec, as text or as an exhibit. Every other link to outside material is context.

## Writing statements

- **STMT-060** A statement SHOULD say one thing, so that it can be satisfied, checked, cited and changed on its own.
- **STMT-061** A statement SHOULD describe the software as it is to be, in the present tense, and not the work of getting there: "An expired link answers with `410`", not "Add expiry handling".
- **STMT-062** A statement SHOULD describe what can be observed from outside the implementation — behaviour, interfaces, data, measurable qualities — unless the author means to constrain how the software is built.
- **STMT-063** A quantity SHOULD be given with its unit, its bound and the conditions under which it is measured.
- **STMT-064** A term of the domain SHOULD be defined once, in a statement that shows the term in italics, in the module that owns the idea, and SHOULD be used with that meaning wherever that module is in scope.
- **STMT-065** Where a requirement cannot be decided by a test or a measurement, the statement SHOULD say who judges it, or by what rubric.
- **STMT-066** A statement SHOULD give its reason in a `Rationale:` aside whenever the reason is not obvious, so that an implementer facing a case the author did not foresee can still serve the intent.
