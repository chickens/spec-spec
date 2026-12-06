---
key: REDIRECT
references: [LINKS, LIMIT, STATS, HOP]
---

# Redirect

What a visitor gets when they follow a short URL. This is the only part of Hop that the public uses, on every kind of device and network, so its behaviour is specified exactly, and it must be fast and keep working when other parts of Hop fail.

## Scope

| This spec | What |
| --- | --- |
| Covers | The status, headers and body of every response, and how fast and how fresh a redirect is |
| Leaves | The wording and appearance of the gone page and the not-found page |

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="REDIRECT-redirect-request"></a>REDIRECT-redirect-request | Redirect request | A request for a path of exactly one segment that is not a reserved slug ([LINKS-reserved-slugs]) |
| <a id="REDIRECT-the-link"></a>REDIRECT-the-link | The link | The link whose slug equals the segment of a redirect request, once [LINKS-slug-lower-case] has been applied |
| <a id="REDIRECT-gone-page"></a>REDIRECT-gone-page | Gone page | The page that says a link no longer works |
| <a id="REDIRECT-not-found-page"></a>REDIRECT-not-found-page | Not-found page | The page that says there is no such link |

## Requirements

### Responses

| ID | When | Requirement |
| --- | --- | --- |
| <a id="REDIRECT-active-302"></a>REDIRECT-active-302 | The method is `GET` or `HEAD`, and the link is active | Hop answers `302` with `Location` set to the target exactly as stored, `Cache-Control: no-store`, and no body |
| <a id="REDIRECT-gone-410"></a>REDIRECT-gone-410 | The method is `GET` or `HEAD`, and the link is expired or disabled | Hop answers `410` with `Cache-Control: no-store` and the gone page |
| <a id="REDIRECT-missing-404"></a>REDIRECT-missing-404 | The method is `GET` or `HEAD`, and the link does not exist or the segment is not a valid slug | Hop answers `404` with `Cache-Control: no-store` and the not-found page |
| <a id="REDIRECT-other-method-405"></a>REDIRECT-other-method-405 | The method is any other | Hop answers `405` with `Allow: GET, HEAD` and no body |

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-responses-apply"></a>REDIRECT-responses-apply | A redirect request ([REDIRECT-redirect-request]) is answered as the rows under Responses in this module say, unless [REDIRECT-database-down-503] or [LIMIT-refuse-at-limit] applies |
| <a id="REDIRECT-head-as-get"></a>REDIRECT-head-as-get | A `HEAD` request is answered as the same `GET` request would be, without the body |
| <a id="REDIRECT-root-to-app"></a>REDIRECT-root-to-app | A `GET` request for the path `/` is answered with a `302` to `/app/` |

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="REDIRECT-mixed-case-request"></a>REDIRECT-mixed-case-request | An active link with the slug `spring-sale` | A visitor requests `GET /Spring-Sale` | `302`, with `Location` equal to the target | [REDIRECT-active-302], [LINKS-slug-lower-case] |
| <a id="REDIRECT-disabled-link-request"></a>REDIRECT-disabled-link-request | A link with the slug `spring-sale` that a member has disabled | A visitor requests `GET /spring-sale` six seconds after it was disabled | `410` and the gone page | [REDIRECT-gone-410], [REDIRECT-state-change-delay] |

### Pages

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-small-html-pages"></a>REDIRECT-small-html-pages | The gone page and the not-found page are complete HTML documents of at most 2 kB |
| <a id="REDIRECT-page-wording"></a>REDIRECT-page-wording | The gone page and the not-found page each say in one sentence what has happened, and name the company |
| <a id="REDIRECT-plain-pages"></a>REDIRECT-plain-pages | Neither the gone page nor the not-found page contains a script, a resource loaded from elsewhere, or a link other than one to the company's home page |

### Speed and resilience

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-state-change-delay"></a>REDIRECT-state-change-delay | A change to the state of a link shows in the responses to redirect requests within 5 seconds |
| <a id="REDIRECT-counting-never-delays"></a>REDIRECT-counting-never-delays | Counting a visit never delays or prevents a redirect |
| <a id="REDIRECT-no-stale-redirects"></a>REDIRECT-no-stale-redirects | Hop never redirects on information older than [REDIRECT-state-change-delay] allows |

| ID | When | Requirement |
| --- | --- | --- |
| <a id="REDIRECT-response-time"></a>REDIRECT-response-time | Hop has 2 CPU cores and 1 GB of memory, under 200 requests a second sustained for five minutes across 10,000 links | 99% of the responses under [REDIRECT-active-302] are sent within 25 milliseconds of the request arriving, measured at the server |
| <a id="REDIRECT-redirect-without-counting"></a>REDIRECT-redirect-without-counting | Visits ([STATS-visit-definition]) cannot be recorded | Redirects continue and the failure is logged |
| <a id="REDIRECT-database-down-503"></a>REDIRECT-database-down-503 | Hop cannot reach its database to learn the state of a link | Hop answers `503` with `Retry-After: 5` and no body |

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="REDIRECT-database-down-request"></a>REDIRECT-database-down-request | A database that cannot be reached | A visitor requests any short URL | `503` with `Retry-After: 5`, and no redirect | [REDIRECT-database-down-503], [REDIRECT-no-stale-redirects] |

### Limits

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-rate-limit-settings"></a>REDIRECT-rate-limit-settings | Redirect requests are rate limited ([LIMIT]) with `limit` ([LIMIT-limit]) 120, `window` ([LIMIT-window]) 60 and `headers` ([LIMIT-headers]) off |
| <a id="REDIRECT-client-address"></a>REDIRECT-client-address | The client ([LIMIT-client]) of a redirect request is the address of the original client, as the reverse proxy reports it ([HOP-reverse-proxy]) |
| <a id="REDIRECT-limited-response"></a>REDIRECT-limited-response | A redirect request that [LIMIT-refuse-at-limit] refuses is answered with `Cache-Control: no-store` and no body |

## Why

| Row | Why |
| --- | --- |
| [REDIRECT-active-302] | A temporary, uncached redirect means every visit reaches Hop, where it can be counted, and a disabled link stops working at once |
| [REDIRECT-rate-limit-settings] | A visitor's browser does not use the rate limit headers, so a redirect leaves them out |
| [REDIRECT-counting-never-delays] | The count matters to the company and not to the visitor, so a visitor never waits for it |

## Open questions

None

[HOP-reverse-proxy]: ../SPEC.md#HOP-reverse-proxy
[LIMIT]: ../rate-limit/SPEC.md
[LIMIT-client]: ../rate-limit/SPEC.md#LIMIT-client
[LIMIT-headers]: ../rate-limit/SPEC.md#LIMIT-headers
[LIMIT-limit]: ../rate-limit/SPEC.md#LIMIT-limit
[LIMIT-refuse-at-limit]: ../rate-limit/SPEC.md#LIMIT-refuse-at-limit
[LIMIT-window]: ../rate-limit/SPEC.md#LIMIT-window
[LINKS-reserved-slugs]: ../links/SPEC.md#LINKS-reserved-slugs
[LINKS-slug-lower-case]: ../links/SPEC.md#LINKS-slug-lower-case
[REDIRECT-active-302]: #REDIRECT-active-302
[REDIRECT-counting-never-delays]: #REDIRECT-counting-never-delays
[REDIRECT-database-down-503]: #REDIRECT-database-down-503
[REDIRECT-gone-410]: #REDIRECT-gone-410
[REDIRECT-no-stale-redirects]: #REDIRECT-no-stale-redirects
[REDIRECT-rate-limit-settings]: #REDIRECT-rate-limit-settings
[REDIRECT-redirect-request]: #REDIRECT-redirect-request
[REDIRECT-state-change-delay]: #REDIRECT-state-change-delay
[STATS-visit-definition]: ../stats/SPEC.md#STATS-visit-definition
