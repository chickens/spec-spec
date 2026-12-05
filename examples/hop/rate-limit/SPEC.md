---
key: RL
version: 2.1.0
portable: true
latitude: closed
owners: [platform]
origin: "https://git.example.com/platform/specs/tree/v2.1.0/rate-limit"
---

# Rate limiting

Caps how many requests one client can make to a protected surface in a period of time, so that a client that asks too much — by accident or on purpose — cannot spoil the service for the others. It is written to be copied into any spec whose software answers HTTP requests.

## What the host supplies

A spec that copies this module says which of its surfaces are protected, and sets the parameters below for each of them.

## Parameters

- **RL-001** `limit` is the number of requests a client may make in one window: a whole number of at least 1. It has no default; the host sets it.
- **RL-002** `window` is the length of the window in seconds: a whole number from 1 to 3,600. The default is 60.
- **RL-003** `client` is the rule by which the host attributes a request to a client, for example by credential or by network address. It has no default; the host sets it.

## Behaviour

- **RL-010** For each client, the limiter counts the requests that client has made to the protected surface in the last `window` seconds.
- **RL-011** A request that arrives when its client's count has reached `limit` is refused with the status `429` and a `Retry-After` header that gives, in whole seconds, how long it will be before a request from that client would be accepted. A refused request is not counted.
  - **RL-011.1** Given a `limit` of 3 and a `window` of 60, when a client makes four requests within one second, then the first three are accepted and the fourth is answered `429` with a `Retry-After` between 1 and 60.
  - **RL-011.2** Given the same client, when it makes another request 60 seconds after its first, then that request is accepted.
- **RL-012** Every response to a request on a protected surface, accepted or refused, carries two headers: `RateLimit-Remaining`, the number of requests the client has left in the window, and `RateLimit-Reset`, the number of seconds until the count next falls.
- **RL-013** How requests are counted is the implementer's choice, and the count MAY be approximate, provided that no client is ever allowed more than 1.1 times `limit` requests in any period of `window` seconds, and that no client is refused while its true count is below 0.9 times `limit`.
- **RL-014** Counts MAY be kept in memory only, and MAY be lost when the software restarts.
- **RL-015** If the limiter itself fails, requests are let through and the failure is logged: a broken limiter never takes the protected surface down with it.
- **RL-016** What the limiter knows about a client is discarded no later than two windows after that client's last request.
