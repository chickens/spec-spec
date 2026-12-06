# Redirect

What a visitor gets when they follow a short URL. This is the only part of Hop that the public uses, on every kind of device and network, so its behaviour is specified exactly, and it must be fast and keep working when other parts of Hop fail.

## Scope

### Covers

- The status, headers and body of every response
- How fast and how fresh a redirect is

### Leaves

- The wording and appearance of the gone page and the not-found page

## Responses

Hop recognises a redirect request by its path alone. It then answers by the method of the request and the state of the link.

| Term | Meaning | ID |
| --- | --- | --- |
| Redirect request | A request for a path of exactly one segment that is not a reserved slug ([LINKS-reserved-slugs]) | <a id="REDIRECT-redirect-request"></a>REDIRECT-redirect-request |
| The link | The link ([HOP-link]) whose slug ([HOP-slug]) equals the segment of a redirect request ([REDIRECT-redirect-request]), once [LINKS-slug-lower-case] has been applied | <a id="REDIRECT-the-link"></a>REDIRECT-the-link |

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-active-302"></a>REDIRECT-active-302 | When the method is `GET` or `HEAD`, and the link ([REDIRECT-the-link]) is active ([LINKS-active-state]), Hop answers `302` with `Location` set to the target exactly as stored ([LINKS-target-stored-as-given]), `Cache-Control: no-store`, and no body |
| <a id="REDIRECT-gone-410"></a>REDIRECT-gone-410 | When the method is `GET` or `HEAD`, and the link ([REDIRECT-the-link]) is expired ([LINKS-expired-state]) or disabled ([LINKS-disabled-state]), Hop answers `410` with `Cache-Control: no-store` and the gone page ([REDIRECT-gone-page]) |
| <a id="REDIRECT-missing-404"></a>REDIRECT-missing-404 | When the method is `GET` or `HEAD`, and the link ([REDIRECT-the-link]) does not exist or the segment is not a valid slug, Hop answers `404` with `Cache-Control: no-store` and the not-found page ([REDIRECT-not-found-page]) |
| <a id="REDIRECT-other-method-405"></a>REDIRECT-other-method-405 | For a method other than `GET` and `HEAD`, Hop answers `405` with `Allow: GET, HEAD` and no body |
| <a id="REDIRECT-responses-apply"></a>REDIRECT-responses-apply | A redirect request ([REDIRECT-redirect-request]) is answered as the rows under Responses in this module say, unless [REDIRECT-database-down-503] or [LIMIT-refuse-at-limit] applies |
| <a id="REDIRECT-head-as-get"></a>REDIRECT-head-as-get | A `HEAD` request is answered as the same `GET` request would be, without the body |
| <a id="REDIRECT-root-to-app"></a>REDIRECT-root-to-app | A `GET` request for the path `/` is answered with a `302` to `/app/` |
| <a id="REDIRECT-mixed-case-request"></a>REDIRECT-mixed-case-request | When an active link has the slug `spring-sale`, and a visitor requests `GET /Spring-Sale`, the answer is `302` to the link's target ([REDIRECT-active-302], [LINKS-slug-lower-case]) |
| <a id="REDIRECT-disabled-link-request"></a>REDIRECT-disabled-link-request | When a member disables a link, and a visitor ([HOP-visitor]) requests its short URL ([HOP-short-url]) six seconds later, the answer is `410` and the gone page ([REDIRECT-gone-410], [REDIRECT-state-change-delay]) |

A temporary, uncached redirect means every visit reaches Hop, where it can be counted, and a disabled link stops working at once. This is the reason for [REDIRECT-active-302].

## Pages

A visitor who cannot be redirected gets one of two pages. Both are small enough to load on a poor connection.

| Term | Meaning | ID |
| --- | --- | --- |
| Gone page | The page that says a link no longer works | <a id="REDIRECT-gone-page"></a>REDIRECT-gone-page |
| Not-found page | The page that says there is no such link | <a id="REDIRECT-not-found-page"></a>REDIRECT-not-found-page |

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-small-html-pages"></a>REDIRECT-small-html-pages | The gone page ([REDIRECT-gone-page]) and the not-found page ([REDIRECT-not-found-page]) are complete HTML documents of at most 2 kB |
| <a id="REDIRECT-page-wording"></a>REDIRECT-page-wording | The gone page ([REDIRECT-gone-page]) and the not-found page ([REDIRECT-not-found-page]) each say in one sentence what has happened, and name the company |
| <a id="REDIRECT-plain-pages"></a>REDIRECT-plain-pages | Neither the gone page ([REDIRECT-gone-page]) nor the not-found page ([REDIRECT-not-found-page]) contains a script, a resource loaded from elsewhere, or a link other than one to the company's home page |

## Speed and resilience

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-state-change-delay"></a>REDIRECT-state-change-delay | A change to the state of a link shows in the responses to redirect requests ([REDIRECT-redirect-request]) within 5 seconds |
| <a id="REDIRECT-counting-never-delays"></a>REDIRECT-counting-never-delays | Counting a visit never delays or prevents a redirect |
| <a id="REDIRECT-no-stale-redirects"></a>REDIRECT-no-stale-redirects | Hop never redirects on information older than [REDIRECT-state-change-delay] allows |
| <a id="REDIRECT-response-time"></a>REDIRECT-response-time | When Hop has 2 CPU cores and 1 GB of memory, under 200 requests a second sustained for five minutes across 10,000 links, 99% of the responses under [REDIRECT-active-302] are sent within 25 milliseconds of the request arriving, measured at the server |
| <a id="REDIRECT-redirect-without-counting"></a>REDIRECT-redirect-without-counting | When visits ([STATS-visit-definition]) cannot be recorded, redirects continue and the failure is logged |
| <a id="REDIRECT-database-down-503"></a>REDIRECT-database-down-503 | When Hop cannot reach its database to learn the state of a link, Hop answers `503` with `Retry-After: 5` and no body |
| <a id="REDIRECT-database-down-request"></a>REDIRECT-database-down-request | When the database cannot be reached, and a visitor requests any short URL, the answer is `503` with `Retry-After: 5`, and no redirect ([REDIRECT-database-down-503], [REDIRECT-no-stale-redirects]) |

The count matters to the company and not to the visitor, so a visitor never waits for it. This is the reason for [REDIRECT-counting-never-delays].

## Limits

| ID | Requirement |
| --- | --- |
| <a id="REDIRECT-rate-limit-settings"></a>REDIRECT-rate-limit-settings | Redirect requests are rate limited ([Rate limiting](rate-limit.md)) with `limit` ([LIMIT-limit]) 120, `window` ([LIMIT-window]) 60 and `headers` ([LIMIT-headers]) off |
| <a id="REDIRECT-client-address"></a>REDIRECT-client-address | The client ([LIMIT-client]) of a redirect request is the address of the original client, as the reverse proxy reports it ([HOP-reverse-proxy]) |
| <a id="REDIRECT-limited-response"></a>REDIRECT-limited-response | A redirect request that [LIMIT-refuse-at-limit] refuses is answered with `Cache-Control: no-store` and no body |

A visitor's browser does not use the rate limit headers, so a redirect leaves them out. This is the reason for [REDIRECT-rate-limit-settings].

## References

- [Product](product.md): [HOP-link], [HOP-reverse-proxy], [HOP-short-url], [HOP-slug], [HOP-visitor]
- [Links](links.md): [LINKS-active-state], [LINKS-disabled-state], [LINKS-expired-state], [LINKS-reserved-slugs], [LINKS-slug-lower-case], [LINKS-target-stored-as-given]
- [Rate limiting](rate-limit.md): [LIMIT-client], [LIMIT-headers], [LIMIT-limit], [LIMIT-refuse-at-limit], [LIMIT-window]
- [Analytics](stats.md): [STATS-visit-definition]

[HOP-link]: product.md#HOP-link
[HOP-reverse-proxy]: product.md#HOP-reverse-proxy
[HOP-short-url]: product.md#HOP-short-url
[HOP-slug]: product.md#HOP-slug
[HOP-visitor]: product.md#HOP-visitor
[LIMIT-client]: rate-limit.md#LIMIT-client
[LIMIT-headers]: rate-limit.md#LIMIT-headers
[LIMIT-limit]: rate-limit.md#LIMIT-limit
[LIMIT-refuse-at-limit]: rate-limit.md#LIMIT-refuse-at-limit
[LIMIT-window]: rate-limit.md#LIMIT-window
[LINKS-active-state]: links.md#LINKS-active-state
[LINKS-disabled-state]: links.md#LINKS-disabled-state
[LINKS-expired-state]: links.md#LINKS-expired-state
[LINKS-reserved-slugs]: links.md#LINKS-reserved-slugs
[LINKS-slug-lower-case]: links.md#LINKS-slug-lower-case
[LINKS-target-stored-as-given]: links.md#LINKS-target-stored-as-given
[REDIRECT-active-302]: #REDIRECT-active-302
[REDIRECT-counting-never-delays]: #REDIRECT-counting-never-delays
[REDIRECT-database-down-503]: #REDIRECT-database-down-503
[REDIRECT-gone-410]: #REDIRECT-gone-410
[REDIRECT-gone-page]: #REDIRECT-gone-page
[REDIRECT-no-stale-redirects]: #REDIRECT-no-stale-redirects
[REDIRECT-not-found-page]: #REDIRECT-not-found-page
[REDIRECT-rate-limit-settings]: #REDIRECT-rate-limit-settings
[REDIRECT-redirect-request]: #REDIRECT-redirect-request
[REDIRECT-state-change-delay]: #REDIRECT-state-change-delay
[REDIRECT-the-link]: #REDIRECT-the-link
[STATS-visit-definition]: stats.md#STATS-visit-definition
