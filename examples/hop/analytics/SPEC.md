---
key: STAT
references: [RDR, API, DASH, HOP]
---

# Analytics

Tells members how much their links are used, and nothing about who used them. The counts exist to answer one question, whether a link is working for the company, and anything that would need a visitor to be recognised from one request to the next is out of the question for good.

## Scope

| This spec | What |
| --- | --- |
| Covers | What counts as a visit, how exact and how fresh the counts are, and how long they are kept |
| Leaves | How automated agents are recognised, and how counts are stored |

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="STAT-T01"></a>STAT-T01 | Day | A UTC calendar day |

## Requirements

### Counting

| ID | Requirement |
| --- | --- |
| <a id="STAT-001"></a>STAT-001 | For every link, Hop keeps the number of visits on each day |
| <a id="STAT-002"></a>STAT-002 | A visit is one `GET` request answered under [RDR-001], and no other request is a visit |
| <a id="STAT-003"></a>STAT-003 | A visit appears in the counts within 60 seconds |
| <a id="STAT-004"></a>STAT-004 | In normal running, the count for any day is right to within 1% |
| <a id="STAT-005"></a>STAT-005 | After a crash, at most 60 seconds of visits are lost |
| <a id="STAT-006"></a>STAT-006 | Visits made by automated agents that announce themselves as such are left out of the counts |
| <a id="STAT-007"></a>STAT-007 | Daily counts are kept for 400 days and are then removed |

### Reading the counts

| ID | Requirement |
| --- | --- |
| <a id="STAT-008"></a>STAT-008 | Counts are read through `getLinkStats` in the API ([API-004]) and shown in the dashboard ([DASH-007]) |
| <a id="STAT-009"></a>STAT-009 | The answer has one entry for each day of the range asked for, including the days with no visits |
| <a id="STAT-010"></a>STAT-010 | Unless both its first and its last day are given, the range is the 30 days that end with the current day |

## Must not

| ID | Must not |
| --- | --- |
| <a id="STAT-N01"></a>STAT-N01 | Count a visit twice |
| <a id="STAT-N02"></a>STAT-N02 | Keep anything about a request that it examined to recognise an automated agent ([HOP-N01]) |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="STAT-Q01"></a>STAT-Q01 | Is the site that a visit came from recorded, as a host name only? | Nothing about where a visit came from is recorded |
| <a id="STAT-Q02"></a>STAT-Q02 | Can members export counts as a file? | No export is built |

[API-004]: ../manage/api/SPEC.md#API-004
[DASH-007]: ../manage/dashboard/SPEC.md#DASH-007
[HOP-N01]: ../SPEC.md#HOP-N01
[RDR-001]: ../redirect/SPEC.md#RDR-001
