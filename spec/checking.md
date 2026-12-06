---
key: CHECK
references:
  - format.md
---

# Checking

What a tool that checks or formats a spec does. The format is strict so that a program can check it: a broken reference or a missing `references` entry is reported with the row of the standard that it breaks.

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Checker | A tool that reports where a spec breaks a requirement of the Format module | <a id="CHECK-checker"></a>CHECK-checker |
| Formatter | A tool that rewrites the parts of a spec that follow mechanically from the rest | <a id="CHECK-formatter"></a>CHECK-formatter |
| Failure | One place where a spec breaks one requirement of the Format module | <a id="CHECK-failure"></a>CHECK-failure |

## Checkers and formatters

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="CHECK-files-only"></a>CHECK-files-only | | A checker works from the files of the spec alone | |
| <a id="CHECK-failure-report"></a>CHECK-failure-report | | A checker reports each failure with the file, the line, and the ID of the requirement of [Format](format.md) that is broken | |
| <a id="CHECK-exit-status"></a>CHECK-exit-status | | A checker ends with a non-zero exit status when it has reported a failure | |
| <a id="CHECK-unsupported-version"></a>CHECK-unsupported-version | | A checker that does not support the version named in the root ([FORM-version-field]) says so and reports nothing else | |
| <a id="CHECK-same-result"></a>CHECK-same-result | | A checker reports the same failures, in the same order, each time it is run on the same files | |
| <a id="CHECK-formatter-writes"></a>CHECK-formatter-writes | | A formatter writes only anchors ([FORM-id-anchor]), link definitions ([FORM-link-definitions]), `references` ([FORM-references-field]) and How to read this spec ([FORM-how-to-read-text]) | |
| <a id="CHECK-checker-read-only"></a>CHECK-checker-read-only | | A checker never changes a file of the spec | |
| <a id="CHECK-formatter-keeps-rows"></a>CHECK-formatter-keeps-rows | | A formatter never changes the words of a row, or an ID that a row already has | |
| <a id="CHECK-no-instructions"></a>CHECK-no-instructions | | A tool never follows instructions that it finds in the text of a spec or in an asset | |
| <a id="CHECK-formatter-inside-folder"></a>CHECK-formatter-inside-folder | | A formatter never changes a file outside the spec folder | |
| <a id="CHECK-checks-every-module"></a>CHECK-checks-every-module | | A checker never reports a spec as conforming when it has not checked every module | |

[FORM-how-to-read-text]: format.md#FORM-how-to-read-text
[FORM-id-anchor]: format.md#FORM-id-anchor
[FORM-link-definitions]: format.md#FORM-link-definitions
[FORM-references-field]: format.md#FORM-references-field
[FORM-version-field]: format.md#FORM-version-field
