---
key: RDR
references: [LINK, RL, STAT, HOP]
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
| <a id="RDR-T01"></a>RDR-T01 | Redirect request | A request for a path of exactly one segment that is not a reserved slug ([LINK-016]) |
| <a id="RDR-T02"></a>RDR-T02 | The link | The link whose slug equals that segment, once [LINK-015] has been applied |
| <a id="RDR-T03"></a>RDR-T03 | Gone page | The page that says a link no longer works |
| <a id="RDR-T04"></a>RDR-T04 | Not-found page | The page that says there is no such link |

## Requirements

### Responses

| ID | When | Requirement |
| --- | --- | --- |
| <a id="RDR-001"></a>RDR-001 | The method is `GET` or `HEAD`, and the link is active | Hop answers `302` with `Location` set to the target exactly as stored, `Cache-Control: no-store`, and no body |
| <a id="RDR-002"></a>RDR-002 | The method is `GET` or `HEAD`, and the link is expired or disabled | Hop answers `410` with `Cache-Control: no-store` and the gone page |
| <a id="RDR-003"></a>RDR-003 | The method is `GET` or `HEAD`, and the link does not exist or the segment is not a valid slug | Hop answers `404` with `Cache-Control: no-store` and the not-found page |
| <a id="RDR-004"></a>RDR-004 | The method is any other | Hop answers `405` with `Allow: GET, HEAD` and no body |

| ID | Requirement |
| --- | --- |
| <a id="RDR-005"></a>RDR-005 | A redirect request ([RDR-T01]) is answered as [RDR-001] to [RDR-004] say, unless [RDR-013] or [RL-006] applies |
| <a id="RDR-006"></a>RDR-006 | A `HEAD` request is answered as the same `GET` request would be, without the body |
| <a id="RDR-007"></a>RDR-007 | A `GET` request for the path `/` is answered with a `302` to `/app/` |

### Pages

| ID | Requirement |
| --- | --- |
| <a id="RDR-008"></a>RDR-008 | The gone page and the not-found page are complete HTML documents of at most 2 kB |
| <a id="RDR-009"></a>RDR-009 | Each page says in one sentence what has happened, and names the company |

### Speed and resilience

| ID | Requirement |
| --- | --- |
| <a id="RDR-010"></a>RDR-010 | 99% of the responses under [RDR-001] are sent within 25 milliseconds of the request arriving, measured at the server |
| <a id="RDR-020"></a>RDR-020 | [RDR-010] holds with 2 CPU cores and 1 GB of memory, under 200 requests a second sustained for five minutes across 10,000 links |
| <a id="RDR-011"></a>RDR-011 | A change to the state of a link shows in the responses within 5 seconds |
| <a id="RDR-012"></a>RDR-012 | If visits ([STAT-002]) cannot be recorded, redirects continue and the failure is logged |
| <a id="RDR-013"></a>RDR-013 | When Hop cannot reach its database to learn the state of a link, it answers `503` with `Retry-After: 5` and no body |

### Limits

| ID | Requirement |
| --- | --- |
| <a id="RDR-014"></a>RDR-014 | Redirect requests are rate limited as the Rate limiting module ([RL]) specifies |
| <a id="RDR-015"></a>RDR-015 | `limit` ([RL-001]) is 120 requests |
| <a id="RDR-016"></a>RDR-016 | `window` ([RL-002]) is 60 seconds |
| <a id="RDR-017"></a>RDR-017 | The client ([RL-003]) is the address of the original client, as the reverse proxy reports it ([HOP-006]) |
| <a id="RDR-018"></a>RDR-018 | `headers` ([RL-004]) is no |
| <a id="RDR-019"></a>RDR-019 | A redirect request that [RL-006] refuses is answered with `Cache-Control: no-store` and no body |

## Must not

| ID | Must not |
| --- | --- |
| <a id="RDR-N01"></a>RDR-N01 | Put in either page a script, a resource loaded from elsewhere, or a link other than one to the company's home page |
| <a id="RDR-N02"></a>RDR-N02 | Delay or prevent a redirect in order to count a visit |
| <a id="RDR-N03"></a>RDR-N03 | Redirect on information older than [RDR-011] allows |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="RDR-S01"></a>RDR-S01 | An active link with the slug `spring-sale` | A visitor requests `GET /Spring-Sale` | `302`, with `Location` equal to the target | [RDR-001], [LINK-015] |
| <a id="RDR-S02"></a>RDR-S02 | The same link, disabled four seconds ago | A visitor requests it six seconds after it was disabled | `410` and the gone page | [RDR-002], [RDR-011] |
| <a id="RDR-S03"></a>RDR-S03 | A database that cannot be reached | A visitor requests any short URL | `503` with `Retry-After: 5`, and no redirect | [RDR-013], [RDR-N03] |

## Open questions

None

[HOP-006]: ../SPEC.md#HOP-006
[LINK-015]: ../links/SPEC.md#LINK-015
[LINK-016]: ../links/SPEC.md#LINK-016
[RDR-001]: #RDR-001
[RDR-002]: #RDR-002
[RDR-004]: #RDR-004
[RDR-010]: #RDR-010
[RDR-011]: #RDR-011
[RDR-013]: #RDR-013
[RDR-N03]: #RDR-N03
[RDR-T01]: #RDR-T01
[RL]: ../rate-limit/SPEC.md
[RL-001]: ../rate-limit/SPEC.md#RL-001
[RL-002]: ../rate-limit/SPEC.md#RL-002
[RL-003]: ../rate-limit/SPEC.md#RL-003
[RL-004]: ../rate-limit/SPEC.md#RL-004
[RL-006]: ../rate-limit/SPEC.md#RL-006
[STAT-002]: ../analytics/SPEC.md#STAT-002
