---
key: STATS
references: [REDIRECT, API, DASHBOARD, HOP]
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
| <a id="STATS-T01"></a>STATS-T01 | Day | A UTC calendar day |

## Requirements

### Counting

| ID | Requirement |
| --- | --- |
| <a id="STATS-001"></a>STATS-001 | For every link, Hop keeps the number of visits on each day |
| <a id="STATS-002"></a>STATS-002 | A visit is one `GET` request answered under [REDIRECT-001], and no other request is a visit |
| <a id="STATS-003"></a>STATS-003 | A visit appears in the counts within 60 seconds |
| <a id="STATS-004"></a>STATS-004 | In normal running, the count for any day is right to within 1% |
| <a id="STATS-005"></a>STATS-005 | After a crash, at most 60 seconds of visits are lost |
| <a id="STATS-006"></a>STATS-006 | Visits made by automated agents that announce themselves as such are left out of the counts |
| <a id="STATS-007"></a>STATS-007 | Daily counts are kept for 400 days and are then removed |

### Reading the counts

| ID | Requirement |
| --- | --- |
| <a id="STATS-008"></a>STATS-008 | Counts are read through `getLinkStats` in the API ([API-004]) and shown in the dashboard ([DASHBOARD-007]) |
| <a id="STATS-009"></a>STATS-009 | The answer has one entry for each day of the range asked for, including the days with no visits |
| <a id="STATS-010"></a>STATS-010 | Unless both its first and its last day are given, the range is the 30 days that end with the current day |

## Must not

| ID | Must not |
| --- | --- |
| <a id="STATS-N01"></a>STATS-N01 | A visit is never counted twice |
| <a id="STATS-N02"></a>STATS-N02 | Hop keeps nothing about a request that it examined to recognise an automated agent ([HOP-N01]) |

## Why

| Row | Why |
| --- | --- |
| [STATS-006] | Counts that include crawlers say nothing about whether a link is working for the company |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="STATS-Q01"></a>STATS-Q01 | Is the site that a visit came from recorded, as a host name only? | Nothing about where a visit came from is recorded |
| <a id="STATS-Q02"></a>STATS-Q02 | Can members export counts as a file? | No export is built |

[API-004]: ../manage/api/SPEC.md#API-004
[DASHBOARD-007]: ../manage/dashboard/SPEC.md#DASHBOARD-007
[HOP-N01]: ../SPEC.md#HOP-N01
[REDIRECT-001]: ../redirect/SPEC.md#REDIRECT-001
[STATS-006]: #STATS-006
