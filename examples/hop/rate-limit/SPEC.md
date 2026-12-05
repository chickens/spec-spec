---
key: RL
---

# Rate limiting

Caps how many requests one client can make to a protected surface in a period of time, so that a client that asks too much, by accident or on purpose, cannot spoil the service for the others. A module that protects a surface references this one and gives a value for each setting.

## Scope

| This spec | What |
| --- | --- |
| Covers | When a request is refused, and what the responses carry |
| Leaves | How requests are counted, within [RL-009] and [RL-010], and whether counts survive a restart |

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="RL-T01"></a>RL-T01 | Protected surface | The requests that another module puts under this limiter |
| <a id="RL-T02"></a>RL-T02 | Limiter | The part of the software that counts and refuses requests |

## Requirements

### Settings

| ID | Requirement |
| --- | --- |
| <a id="RL-001"></a>RL-001 | `limit` is the number of requests a client can make in one window: a whole number of at least 1, with no default |
| <a id="RL-002"></a>RL-002 | `window` is the length of the window in seconds: a whole number from 1 to 3,600, with a default of 60 |
| <a id="RL-003"></a>RL-003 | `client` is the rule by which a request is attributed to a client, with no default |
| <a id="RL-004"></a>RL-004 | `headers` says whether responses carry the headers of [RL-008] and [RL-013]: yes or no, with a default of yes |
| <a id="RL-014"></a>RL-014 | A module that protects a surface gives a value for every setting that has no default |

### Behaviour

| ID | Requirement |
| --- | --- |
| <a id="RL-005"></a>RL-005 | For each client, the limiter counts the requests that client has made to the protected surface in the last `window` seconds |
| <a id="RL-006"></a>RL-006 | A request that arrives when its client's count has reached `limit` is refused with the status `429` |
| <a id="RL-007"></a>RL-007 | A refused request carries a `Retry-After` header that gives, in whole seconds, how long it will be before a request from that client would be accepted |
| <a id="RL-008"></a>RL-008 | Where `headers` is yes, every response, accepted or refused, carries `RateLimit-Remaining`, the requests the client has left in the window |
| <a id="RL-013"></a>RL-013 | Where `headers` is yes, every response, accepted or refused, carries `RateLimit-Reset`, the seconds until the count next falls |
| <a id="RL-009"></a>RL-009 | No client is allowed more than 1.1 times `limit` requests in any period of `window` seconds |
| <a id="RL-010"></a>RL-010 | No client is refused while its true count is below 0.9 times `limit` |
| <a id="RL-011"></a>RL-011 | If the limiter itself fails, requests are let through and the failure is logged |
| <a id="RL-012"></a>RL-012 | What the limiter knows about a client is discarded no later than two windows after that client's last request |

## Must not

| ID | Must not |
| --- | --- |
| <a id="RL-N01"></a>RL-N01 | Count a request that it refused |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="RL-S01"></a>RL-S01 | A `limit` of 3 and a `window` of 60 | A client makes four requests within one second | The first three are accepted, and the fourth is answered `429` with a `Retry-After` between 1 and 60 | [RL-006], [RL-007] |
| <a id="RL-S02"></a>RL-S02 | The same client | It makes another request 60 seconds after its first | That request is accepted | [RL-005], [RL-N01] |

## Open questions

None

[RL-005]: #RL-005
[RL-006]: #RL-006
[RL-007]: #RL-007
[RL-008]: #RL-008
[RL-009]: #RL-009
[RL-010]: #RL-010
[RL-013]: #RL-013
[RL-N01]: #RL-N01
