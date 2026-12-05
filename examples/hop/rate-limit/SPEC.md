---
key: LIMIT
---

# Rate limiting

Caps how many requests one client can make to a protected surface in a period of time, so that a client that asks too much, by accident or on purpose, cannot spoil the service for the others. A module that protects a surface references this one and gives a value for each setting.

## Scope

| This spec | What |
| --- | --- |
| Covers | When a request is refused, and what the responses carry |
| Leaves | How requests are counted, within [LIMIT-006] and [LIMIT-007], and whether counts survive a restart |

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="LIMIT-T01"></a>LIMIT-T01 | Protected surface | The requests that another module puts under this limiter |
| <a id="LIMIT-T02"></a>LIMIT-T02 | Limiter | The part of the software that counts and refuses requests |
| <a id="LIMIT-T03"></a>LIMIT-T03 | `limit` | A setting: the number of requests a client can make in one window, a whole number of at least 1, which each protected surface sets |
| <a id="LIMIT-T04"></a>LIMIT-T04 | `window` | A setting: the length of the window in seconds, a whole number from 1 to 3,600, which is 60 unless a protected surface sets it |
| <a id="LIMIT-T05"></a>LIMIT-T05 | `client` | A setting: the rule by which a request is attributed to a client, which each protected surface sets |
| <a id="LIMIT-T06"></a>LIMIT-T06 | `headers` | A setting: whether responses carry the headers of [LIMIT-004] and [LIMIT-005], which is on unless a protected surface turns it off |

## Requirements

| ID | Requirement |
| --- | --- |
| <a id="LIMIT-001"></a>LIMIT-001 | For each client, the limiter counts the requests that client has made to the protected surface in the last `window` seconds |
| <a id="LIMIT-002"></a>LIMIT-002 | A request that arrives when its client's count has reached `limit` is refused with the status `429` |
| <a id="LIMIT-003"></a>LIMIT-003 | A refused request carries a `Retry-After` header that gives, in whole seconds, how long it will be before a request from that client would be accepted |
| <a id="LIMIT-006"></a>LIMIT-006 | No client is allowed more than 1.1 times `limit` requests in any period of `window` seconds |
| <a id="LIMIT-007"></a>LIMIT-007 | No client is refused while its true count is below 0.9 times `limit` |
| <a id="LIMIT-008"></a>LIMIT-008 | What the limiter knows about a client is discarded no later than two windows after that client's last request |

| ID | When | Requirement |
| --- | --- | --- |
| <a id="LIMIT-004"></a>LIMIT-004 | `headers` is on | Every response, accepted or refused, carries `RateLimit-Remaining`, the requests the client has left in the window |
| <a id="LIMIT-005"></a>LIMIT-005 | `headers` is on | Every response, accepted or refused, carries `RateLimit-Reset`, the seconds until the count next falls |
| <a id="LIMIT-009"></a>LIMIT-009 | The limiter itself fails | Requests are let through and the failure is logged |

## Must not

| ID | Must not |
| --- | --- |
| <a id="LIMIT-N01"></a>LIMIT-N01 | The limiter never counts a request that it refused |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="LIMIT-S01"></a>LIMIT-S01 | A `limit` of 3 and a `window` of 60 | A client makes four requests within one second | The first three are accepted, and the fourth is answered `429` with a `Retry-After` between 1 and 60 | [LIMIT-002], [LIMIT-003] |
| <a id="LIMIT-S02"></a>LIMIT-S02 | A `limit` of 3, a `window` of 60, and a client that made four requests within one second | That client makes a request 60 seconds after its first | The request is accepted | [LIMIT-001], [LIMIT-N01] |

## Why

| Row | Why |
| --- | --- |
| [LIMIT-006], [LIMIT-007] | Letting the count be a little out allows it to be kept cheaply, in memory |
| [LIMIT-009] | A broken limiter is a smaller harm than a protected surface that it has taken down |

## Open questions

None

[LIMIT-001]: #LIMIT-001
[LIMIT-002]: #LIMIT-002
[LIMIT-003]: #LIMIT-003
[LIMIT-004]: #LIMIT-004
[LIMIT-005]: #LIMIT-005
[LIMIT-006]: #LIMIT-006
[LIMIT-007]: #LIMIT-007
[LIMIT-009]: #LIMIT-009
[LIMIT-N01]: #LIMIT-N01
