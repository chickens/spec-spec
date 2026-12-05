---
key: API
references: [MNG, LINK, RL, HOP]
---

# API

Lets scripts and other systems carry out the management operations over HTTP. Other teams build on it and cannot easily be asked to change, so what is not written here is not there.

## Scope

| This spec | What |
| --- | --- |
| Covers | Paths, methods, parameters, schemas, status codes, error bodies, authentication, rate limits and paging |
| Leaves | Internal structure, logging, and how rate-limit counts are stored |

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="API-T01"></a>API-T01 | Contract | The OpenAPI 3.1 document [openapi.yaml](exhibits/openapi.yaml), whose `summary` and `description` texts explain and do not bind |
| <a id="API-T02"></a>API-T02 | Problem | A response body in the form that RFC 9457 defines |
| <a id="API-T03"></a>API-T03 | Client | The party whose requests are counted together for rate limiting |

## Requirements

### Contract

| ID | Requirement |
| --- | --- |
| <a id="API-001"></a>API-001 | The API serves every path, method, parameter, schema and status code that the contract ([API-T01]) describes |
| <a id="API-002"></a>API-002 | Create a link ([MNG-005]) is carried out by `createLink` |
| <a id="API-003"></a>API-003 | Find links ([MNG-006]) is carried out by `listLinks` |
| <a id="API-004"></a>API-004 | See a link ([MNG-007]) is carried out by `getLink` for its fields and state, and by `getLinkStats` for its visits |
| <a id="API-005"></a>API-005 | Disable or enable a link ([MNG-008]) is carried out by `updateLink` with `disabled` |
| <a id="API-006"></a>API-006 | Set or clear expiry ([MNG-009]) is carried out by `updateLink` with `expires_at` |
| <a id="API-007"></a>API-007 | A change that could break a client which follows the contract is made under a new path prefix, and `/api/v1` goes on working |

### Authentication

| ID | Requirement |
| --- | --- |
| <a id="API-008"></a>API-008 | A request carries an access token from the identity provider ([MNG-002]) in an `Authorization: Bearer` header |
| <a id="API-009"></a>API-009 | A request without a valid token is answered `401` |
| <a id="API-010"></a>API-010 | A request that [MNG-004] forbids is answered `403` |

### Errors

| ID | Requirement |
| --- | --- |
| <a id="API-011"></a>API-011 | Every response with a status of 400 or above is a problem ([API-T02]), with the media type `application/problem+json` |
| <a id="API-012"></a>API-012 | A problem has the members `status`, `title`, `detail` and `code` |
| <a id="API-013"></a>API-013 | `detail` says what was wrong, in words that a member can act on |

### Error codes

| ID | When | Requirement |
| --- | --- | --- |
| <a id="API-014"></a>API-014 | The request does not have the shape the contract gives for the operation | The API answers `400` with the `code` `malformed` |
| <a id="API-015"></a>API-015 | There is no valid access token | The API answers `401` with the `code` `unauthenticated` |
| <a id="API-016"></a>API-016 | The member is not allowed to change this link ([MNG-004]) | The API answers `403` with the `code` `forbidden` |
| <a id="API-017"></a>API-017 | No link has the slug in the path, or the contract describes no such path or method | The API answers `404` with the `code` `not-found` |
| <a id="API-018"></a>API-018 | The slug already belongs to a link ([LINK-017]) | The API answers `409` with the `code` `slug-taken` |
| <a id="API-019"></a>API-019 | The slug breaks [LINK-011], [LINK-013] or [LINK-014] | The API answers `422` with the `code` `invalid-slug` |
| <a id="API-020"></a>API-020 | The slug is reserved ([LINK-016]) | The API answers `422` with the `code` `reserved-slug` |
| <a id="API-021"></a>API-021 | The target breaks a row from [LINK-022] to [LINK-027] | The API answers `422` with the `code` `invalid-target` |
| <a id="API-022"></a>API-022 | `expires_at` is not a time in the future | The API answers `422` with the `code` `invalid-expiry` |
| <a id="API-023"></a>API-023 | The client has made too many requests | The API answers `429` with the `code` `rate-limited` |
| <a id="API-024"></a>API-024 | Hop cannot reach its database | The API answers `503` with the `code` `unavailable` |

### Rate limiting

| ID | Requirement |
| --- | --- |
| <a id="API-025"></a>API-025 | Requests to the API are rate limited as the Rate limiting module ([RL]) specifies |
| <a id="API-026"></a>API-026 | `limit` ([RL-001]) is 600 requests |
| <a id="API-027"></a>API-027 | `window` ([RL-002]) is 60 seconds |
| <a id="API-028"></a>API-028 | For a request with a valid token, the client ([RL-003]) is the member whom the token belongs to |
| <a id="API-029"></a>API-029 | For a request without a valid token, the client is the address of the original client ([HOP-006]) |

### Paging

| ID | Requirement |
| --- | --- |
| <a id="API-030"></a>API-030 | `listLinks` returns at most as many links as its `limit` parameter asks for |
| <a id="API-031"></a>API-031 | `listLinks` returns links newest first |
| <a id="API-032"></a>API-032 | `listLinks` returns a `next_cursor` whenever more links remain |
| <a id="API-033"></a>API-033 | Sending a `next_cursor` value as `cursor` returns the page that follows |
| <a id="API-034"></a>API-034 | A cursor stays valid for at least one hour |

### Creating a link

| ID | Requirement |
| --- | --- |
| <a id="API-035"></a>API-035 | `createLink` answers `201` with the link it created |

## Must not

| ID | Must not |
| --- | --- |
| <a id="API-N01"></a>API-N01 | Serve anything under `/api/` that the contract does not describe |
| <a id="API-N02"></a>API-N02 | Skip or repeat a link because another was created while a client was paging |
| <a id="API-N03"></a>API-N03 | Create a link when it refuses the request |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="API-S01"></a>API-S01 | A member, and no link with the slug `spring-sale` | The member posts `{"target": "https://example.com/sale", "slug": "Spring-Sale"}` | `201`, with `slug` equal to `spring-sale` and `owner` equal to that member | [API-035], [LINK-015] |
| <a id="API-S02"></a>API-S02 | A link with the slug `spring-sale` | Any member posts a link with the same slug | `409` with the `code` `slug-taken`, and the existing link unchanged | [API-018], [API-N03] |
| <a id="API-S03"></a>API-S03 | A member | The member posts a target and no slug | `201`, with a `slug` that satisfies [LINK-019] and [LINK-020] | [API-035], [LINK-018] |
| <a id="API-S04"></a>API-S04 | A member | The member posts the target `http://localhost:8080/` | `422` with the `code` `invalid-target`, and no link created | [API-021], [API-N03] |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="API-Q01"></a>API-Q01 | What does the API answer when Hop fails for a reason other than losing its database? | Nothing is built for this case |

[API-018]: #API-018
[API-021]: #API-021
[API-035]: #API-035
[API-N03]: #API-N03
[API-T01]: #API-T01
[API-T02]: #API-T02
[HOP-006]: ../../SPEC.md#HOP-006
[LINK-011]: ../../links/SPEC.md#LINK-011
[LINK-013]: ../../links/SPEC.md#LINK-013
[LINK-014]: ../../links/SPEC.md#LINK-014
[LINK-015]: ../../links/SPEC.md#LINK-015
[LINK-016]: ../../links/SPEC.md#LINK-016
[LINK-017]: ../../links/SPEC.md#LINK-017
[LINK-018]: ../../links/SPEC.md#LINK-018
[LINK-019]: ../../links/SPEC.md#LINK-019
[LINK-020]: ../../links/SPEC.md#LINK-020
[LINK-022]: ../../links/SPEC.md#LINK-022
[LINK-027]: ../../links/SPEC.md#LINK-027
[MNG-002]: ../SPEC.md#MNG-002
[MNG-004]: ../SPEC.md#MNG-004
[MNG-005]: ../SPEC.md#MNG-005
[MNG-006]: ../SPEC.md#MNG-006
[MNG-007]: ../SPEC.md#MNG-007
[MNG-008]: ../SPEC.md#MNG-008
[MNG-009]: ../SPEC.md#MNG-009
[RL]: ../../rate-limit/SPEC.md
[RL-001]: ../../rate-limit/SPEC.md#RL-001
[RL-002]: ../../rate-limit/SPEC.md#RL-002
[RL-003]: ../../rate-limit/SPEC.md#RL-003
