# Rate limiting

Caps how many requests one client can make to a protected surface in a period of time, so that a client that asks too much, by accident or on purpose, cannot degrade the service for other clients. A module that protects a surface references this one and gives a value for each setting.

## Scope

### Covers

- When a request is refused
- What the responses carry

### Leaves

- How requests are counted, within [LIMIT-upper-bound] and [LIMIT-lower-bound]
- Whether counts survive a restart

## Settings

Another module puts some of its requests under the limiter, and gives a value for each setting.

| Term | Meaning | ID |
| --- | --- | --- |
| Protected surface | The requests that another module puts under this limiter | <a id="LIMIT-protected-surface"></a>LIMIT-protected-surface |
| `limit` | A setting: the number of requests a client can make in one window, a whole number of at least 1, which each protected surface sets | <a id="LIMIT-limit"></a>LIMIT-limit |
| `window` | A setting: the length of the window in seconds, a whole number from 1 to 3,600, which is 60 unless a protected surface sets it | <a id="LIMIT-window"></a>LIMIT-window |
| `client` | A setting: the rule by which a request is attributed to a client, which each protected surface sets | <a id="LIMIT-client"></a>LIMIT-client |
| `headers` | A setting: whether responses carry the headers of [LIMIT-remaining-header] and [LIMIT-reset-header], which is on unless a protected surface turns it off | <a id="LIMIT-headers"></a>LIMIT-headers |

## Counting and refusing

The limiter keeps a count for each client. Once the count reaches `limit`, it refuses that client's requests until enough earlier requests are more than `window` seconds old.

| Term | Meaning | ID |
| --- | --- | --- |
| Limiter | The part of the software that counts and refuses requests | <a id="LIMIT-limiter"></a>LIMIT-limiter |

| ID | Requirement |
| --- | --- |
| <a id="LIMIT-counts-per-client"></a>LIMIT-counts-per-client | For each client ([LIMIT-client]), the limiter ([LIMIT-limiter]) counts the requests that client has made to the protected surface ([LIMIT-protected-surface]) in the last `window` ([LIMIT-window]) seconds |
| <a id="LIMIT-refuse-at-limit"></a>LIMIT-refuse-at-limit | A request that arrives when its client's count ([LIMIT-counts-per-client]) has reached `limit` ([LIMIT-limit]) is refused with the status `429` |
| <a id="LIMIT-retry-after"></a>LIMIT-retry-after | A refused request carries a `Retry-After` header that gives, in whole seconds, how long it will be before a request from that client would be accepted |
| <a id="LIMIT-refused-not-counted"></a>LIMIT-refused-not-counted | The limiter ([LIMIT-limiter]) never counts a request that it refused |
| <a id="LIMIT-fourth-request-refused"></a>LIMIT-fourth-request-refused | When `limit` is 3 and `window` is 60, and a client makes four requests within one second, the first three are accepted, and the fourth is answered `429` with a `Retry-After` between 1 and 60 ([LIMIT-refuse-at-limit], [LIMIT-retry-after]) |
| <a id="LIMIT-refused-not-counted-case"></a>LIMIT-refused-not-counted-case | When `limit` is 3 and `window` is 60, and a client makes four requests within one second and a fifth 60 seconds after its first, the fifth is accepted ([LIMIT-counts-per-client], [LIMIT-refused-not-counted]) |

A refused request is answered like this:

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 30
```

## Accuracy

A limiter can count every request exactly, or estimate the count to save memory. These rows give the error an estimate can have.

| ID | Requirement |
| --- | --- |
| <a id="LIMIT-upper-bound"></a>LIMIT-upper-bound | No client is allowed more than 1.1 times `limit` ([LIMIT-limit]) requests in any period of `window` ([LIMIT-window]) seconds |
| <a id="LIMIT-lower-bound"></a>LIMIT-lower-bound | No client is refused while its true count is below 0.9 times `limit` ([LIMIT-limit]) |
| <a id="LIMIT-forget-clients"></a>LIMIT-forget-clients | What the limiter ([LIMIT-limiter]) knows about a client is discarded no later than two windows ([LIMIT-window]) after that client's last request |

An approximate count can be kept in memory, which is cheap. This is the reason for [LIMIT-upper-bound] and [LIMIT-lower-bound].

## Headers

With `limit` at 3 and `headers` on, the second request from a client in a window is answered with headers like these:

```http
HTTP/1.1 200 OK
RateLimit-Remaining: 1
RateLimit-Reset: 42
```

| ID | Requirement |
| --- | --- |
| <a id="LIMIT-remaining-header"></a>LIMIT-remaining-header | When `headers` ([LIMIT-headers]) is on, every response, accepted or refused, carries `RateLimit-Remaining`, the requests the client has left in the window |
| <a id="LIMIT-reset-header"></a>LIMIT-reset-header | When `headers` ([LIMIT-headers]) is on, every response, accepted or refused, carries `RateLimit-Reset`, the seconds until the count next falls |

## Failure

| ID | Requirement |
| --- | --- |
| <a id="LIMIT-fail-open"></a>LIMIT-fail-open | When the limiter ([LIMIT-limiter]) itself fails, requests are let through and the failure is logged |

When the limiter fails, letting requests through does less harm than refusing them all. This is the reason for [LIMIT-fail-open].

[LIMIT-client]: #LIMIT-client
[LIMIT-counts-per-client]: #LIMIT-counts-per-client
[LIMIT-fail-open]: #LIMIT-fail-open
[LIMIT-headers]: #LIMIT-headers
[LIMIT-limit]: #LIMIT-limit
[LIMIT-limiter]: #LIMIT-limiter
[LIMIT-lower-bound]: #LIMIT-lower-bound
[LIMIT-protected-surface]: #LIMIT-protected-surface
[LIMIT-refuse-at-limit]: #LIMIT-refuse-at-limit
[LIMIT-refused-not-counted]: #LIMIT-refused-not-counted
[LIMIT-remaining-header]: #LIMIT-remaining-header
[LIMIT-reset-header]: #LIMIT-reset-header
[LIMIT-retry-after]: #LIMIT-retry-after
[LIMIT-upper-bound]: #LIMIT-upper-bound
[LIMIT-window]: #LIMIT-window
