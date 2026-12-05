---
key: REDIRECT
references: [LINKS, LIMIT, STATS, HOP]
---

# Redirect

What a visitor gets when they follow a short URL. This is the part of Hop that the public touches, on every kind of device and network, so its behaviour is fixed exactly, and it is required to be fast and to keep working when other parts of Hop do not.

## Scope

| This spec | What |
| --- | --- |
| Covers | The status, headers and body of every response, and how fast and how fresh a redirect is |
| Leaves | The wording and appearance of the gone page and the not-found page |

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="REDIRECT-T01"></a>REDIRECT-T01 | Redirect request | A request for a path of exactly one segment that is not a reserved slug ([LINKS-016]) |
| <a id="REDIRECT-T02"></a>REDIRECT-T02 | The link | The link whose slug equals the segment of a redirect request, once [LINKS-015] has been applied |
| <a id="REDIRECT-T03"></a>REDIRECT-T03 | Gone page | The page that says a link no longer works |
| <a id="REDIRECT-T04"></a>REDIRECT-T04 | Not-found page | The page that says there is no such link |

## Requirements

### Responses

| ID | When | Requirement |
| --- | --- | --- |
| <a id="REDIRECT-001"></a>REDIRECT-001 | The method is `GET` or `HEAD`, and the link is active | Hop answers `302` with `Location` set to the target exactly as stored, `Cache-Control: no-store`, and no body |
| <a id="REDIRECT-002"></a>REDIRECT-002 | The method is `GET` or `HEAD`, and the link is expired or disabled | Hop answers `410` with `Cache-Control: no-store` and the gone page |
| <a id="REDIRECT-003"></a>REDIRECT-003 | The method is `GET` or `HEAD`, and the link does not exist or the segment is not a valid slug | Hop answers `404` with `Cache-Control: no-store` and the not-found page |
| <a id="REDIRECT-004"></a>REDIRECT-004 | The method is any other | Hop answers `405` with `Allow: GET, HEAD` and no body |

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-005"></a>REDIRECT-005 | A redirect request ([REDIRECT-T01]) is answered as [REDIRECT-001] to [REDIRECT-004] say, unless [REDIRECT-013] or [LIMIT-002] applies |
| <a id="REDIRECT-006"></a>REDIRECT-006 | A `HEAD` request is answered as the same `GET` request would be, without the body |
| <a id="REDIRECT-007"></a>REDIRECT-007 | A `GET` request for the path `/` is answered with a `302` to `/app/` |

### Pages

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-008"></a>REDIRECT-008 | The gone page and the not-found page are complete HTML documents of at most 2 kB |
| <a id="REDIRECT-009"></a>REDIRECT-009 | The gone page and the not-found page each say in one sentence what has happened, and name the company |

### Speed and resilience

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-011"></a>REDIRECT-011 | A change to the state of a link shows in the responses to redirect requests within 5 seconds |

| ID | When | Requirement |
| --- | --- | --- |
| <a id="REDIRECT-010"></a>REDIRECT-010 | Hop has 2 CPU cores and 1 GB of memory, under 200 requests a second sustained for five minutes across 10,000 links | 99% of the responses under [REDIRECT-001] are sent within 25 milliseconds of the request arriving, measured at the server |
| <a id="REDIRECT-012"></a>REDIRECT-012 | Visits ([STATS-002]) cannot be recorded | Redirects continue and the failure is logged |
| <a id="REDIRECT-013"></a>REDIRECT-013 | Hop cannot reach its database to learn the state of a link | Hop answers `503` with `Retry-After: 5` and no body |

### Limits

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-014"></a>REDIRECT-014 | Redirect requests are rate limited ([LIMIT]) with `limit` ([LIMIT-T03]) 120, `window` ([LIMIT-T04]) 60 and `headers` ([LIMIT-T06]) off |
| <a id="REDIRECT-015"></a>REDIRECT-015 | The client ([LIMIT-T05]) of a redirect request is the address of the original client, as the reverse proxy reports it ([HOP-006]) |
| <a id="REDIRECT-016"></a>REDIRECT-016 | A redirect request that [LIMIT-002] refuses is answered with `Cache-Control: no-store` and no body |

## Must not

| ID | Must not |
| --- | --- |
| <a id="REDIRECT-N01"></a>REDIRECT-N01 | Neither the gone page nor the not-found page contains a script, a resource loaded from elsewhere, or a link other than one to the company's home page |
| <a id="REDIRECT-N02"></a>REDIRECT-N02 | Counting a visit never delays or prevents a redirect |
| <a id="REDIRECT-N03"></a>REDIRECT-N03 | Hop never redirects on information older than [REDIRECT-011] allows |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="REDIRECT-S01"></a>REDIRECT-S01 | An active link with the slug `spring-sale` | A visitor requests `GET /Spring-Sale` | `302`, with `Location` equal to the target | [REDIRECT-001], [LINKS-015] |
| <a id="REDIRECT-S02"></a>REDIRECT-S02 | A link with the slug `spring-sale` that a member has disabled | A visitor requests `GET /spring-sale` six seconds after it was disabled | `410` and the gone page | [REDIRECT-002], [REDIRECT-011] |
| <a id="REDIRECT-S03"></a>REDIRECT-S03 | A database that cannot be reached | A visitor requests any short URL | `503` with `Retry-After: 5`, and no redirect | [REDIRECT-013], [REDIRECT-N03] |

## Why

| Row | Why |
| --- | --- |
| [REDIRECT-001] | A temporary, uncached redirect means every visit reaches Hop, where it can be counted, and a disabled link stops working at once |
| [REDIRECT-014] | A visitor's browser has no use for the rate limit headers, and a redirect says nothing it does not need to |
| [REDIRECT-N02] | Visitors came for the target, and the count is the company's concern, not theirs |

## Open questions

None

[HOP-006]: ../SPEC.md#HOP-006
[LIMIT]: ../rate-limit/SPEC.md
[LIMIT-002]: ../rate-limit/SPEC.md#LIMIT-002
[LIMIT-T03]: ../rate-limit/SPEC.md#LIMIT-T03
[LIMIT-T04]: ../rate-limit/SPEC.md#LIMIT-T04
[LIMIT-T05]: ../rate-limit/SPEC.md#LIMIT-T05
[LIMIT-T06]: ../rate-limit/SPEC.md#LIMIT-T06
[LINKS-015]: ../links/SPEC.md#LINKS-015
[LINKS-016]: ../links/SPEC.md#LINKS-016
[REDIRECT-001]: #REDIRECT-001
[REDIRECT-002]: #REDIRECT-002
[REDIRECT-004]: #REDIRECT-004
[REDIRECT-011]: #REDIRECT-011
[REDIRECT-013]: #REDIRECT-013
[REDIRECT-014]: #REDIRECT-014
[REDIRECT-N02]: #REDIRECT-N02
[REDIRECT-N03]: #REDIRECT-N03
[REDIRECT-T01]: #REDIRECT-T01
[STATS-002]: ../stats/SPEC.md#STATS-002
