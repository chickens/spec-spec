---
key: RDR
latitude: closed
owners: [platform]
uses: [LINK, RL, STAT]
---

# Redirect

What a visitor gets when they follow a short URL. This is the part of Hop that the public touches, on every kind of device and network, so its behaviour is fixed exactly, and it is required to be fast and to keep working when other parts of Hop do not.

## Responses

### RDR-001 Outcomes

A request for a path of exactly one segment that is not a reserved slug (LINK-013) is answered according to this table, unless RDR-013 or RL-011 applies. "The link" is the link whose slug equals the segment once LINK-011 has been applied. A `HEAD` request is answered as the same `GET` request would be, without the body.

| ID | Method | The link | Status | Headers | Body |
| --- | --- | --- | --- | --- | --- |
| **RDR-001.1** | `GET`, `HEAD` | is active | `302` | `Location`: the target, exactly as stored. `Cache-Control: no-store`. | None |
| **RDR-001.2** | `GET`, `HEAD` | is expired or disabled | `410` | `Cache-Control: no-store` | The gone page (RDR-002) |
| **RDR-001.3** | `GET`, `HEAD` | does not exist, or the segment is not a valid slug (LINK-010) | `404` | `Cache-Control: no-store` | The not-found page (RDR-002) |
| **RDR-001.4** | Any other | is in any state, or does not exist | `405` | `Allow: GET, HEAD` | None |

Rationale: a temporary, uncached redirect means that every visit reaches Hop, where it can be counted, and that a link which is disabled or expires stops working at once instead of living on in browser caches.

- **RDR-002** The gone page and the not-found page are complete HTML documents of at most 2 kB. Each says in one sentence what has happened, names the company, and contains no scripts, no resources loaded from elsewhere, and no link other than one to the company's home page. Their wording and appearance are the implementer's choice.
- **RDR-003** A `GET` request for the path `/` is answered with a `302` to `/app/`.

## Speed and resilience

- **RDR-010** A redirect is fast. Measured at the server, with Hop given 2 CPU cores and 1 GB of memory, under 200 requests a second sustained for five minutes across 10,000 different links, 99% of the responses under RDR-001.1 are sent within 25 milliseconds of the request arriving.
- **RDR-011** A change to a link — being disabled, being enabled, reaching its expiry — shows in the responses under RDR-001 within 5 seconds.
- **RDR-012** Counting a visit (STAT-002) never delays or prevents a redirect. If visits cannot be recorded, redirects continue and the failure is logged.
- **RDR-013** When Hop cannot learn the state of a link because its database cannot be reached, it answers `503` with `Retry-After: 5` and no body, and does not redirect on information older than RDR-011 allows.

## Limits

- **RDR-020** Requests under RDR-001 are rate limited as [Rate limiting](../rate-limit/SPEC.md) specifies. The client (RL-003) is the address of the original client, as the reverse proxy reports it (HOP-023). `limit` (RL-001) is 120, and `window` (RL-002) is 60.
- **RDR-021** This statement overrides RL-012: no response to a request under RDR-001, refused or not, carries `RateLimit-Remaining` or `RateLimit-Reset`.

  Rationale: a visitor's browser has no use for these headers, and a redirect should say nothing that it does not need to say.
- **RDR-022** A request under RDR-001 that RL-011 refuses is answered with `Cache-Control: no-store` and no body.
