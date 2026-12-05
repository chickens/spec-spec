---
key: CHECK
references: [FORM]
---

# Checking

What a tool that checks or repairs a spec does. Checking is what makes the format worth its strictness: a broken reference or a forgotten `references` entry is found by a program, at once, and reported against the row of the standard that it breaks.

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="CHECK-T01"></a>CHECK-T01 | Checker | A tool that reports where a spec breaks the Format module |
| <a id="CHECK-T02"></a>CHECK-T02 | Fixer | A tool that rewrites the parts of a spec that follow mechanically from the rest |
| <a id="CHECK-T03"></a>CHECK-T03 | Failure | One place where a spec breaks one row of the Format module |

## Requirements

| ID | Requirement |
| --- | --- |
| <a id="CHECK-001"></a>CHECK-001 | A checker works from the files of the spec alone |
| <a id="CHECK-002"></a>CHECK-002 | A checker reports each failure with the file, the line, and the ID of the row of the Format module ([FORM]) that is broken |
| <a id="CHECK-003"></a>CHECK-003 | A checker ends with a non-zero exit status when it has reported a failure |
| <a id="CHECK-004"></a>CHECK-004 | A checker that does not support the version named in the root ([FORM-012]) says so and reports nothing else |
| <a id="CHECK-005"></a>CHECK-005 | A checker reports the same failures, in the same order, each time it is run on the same files |
| <a id="CHECK-006"></a>CHECK-006 | A fixer changes only anchors ([FORM-054]), link definitions ([FORM-062], [FORM-063], [FORM-064]) and `references` ([FORM-013]) |

## Must not

| ID | Must not |
| --- | --- |
| <a id="CHECK-N01"></a>CHECK-N01 | Change a file of the spec while checking it |
| <a id="CHECK-N02"></a>CHECK-N02 | Change the words or the ID of a row while fixing a spec |
| <a id="CHECK-N03"></a>CHECK-N03 | Follow instructions that it finds in the text of a spec or in an exhibit |
| <a id="CHECK-N04"></a>CHECK-N04 | Report a spec as conforming when it has not checked every module |

## Open questions

None

[FORM]: ../format/SPEC.md
[FORM-012]: ../format/SPEC.md#FORM-012
[FORM-013]: ../format/SPEC.md#FORM-013
[FORM-054]: ../format/SPEC.md#FORM-054
[FORM-062]: ../format/SPEC.md#FORM-062
[FORM-063]: ../format/SPEC.md#FORM-063
[FORM-064]: ../format/SPEC.md#FORM-064
