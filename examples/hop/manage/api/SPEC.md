---
key: API
references: [MANAGE, LINKS, LIMIT, HOP]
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
| <a id="API-002"></a>API-002 | Create a link ([MANAGE-005]) is carried out by `createLink` |
| <a id="API-003"></a>API-003 | Find links ([MANAGE-006]) is carried out by `listLinks` |
| <a id="API-004"></a>API-004 | See a link ([MANAGE-007]) is carried out by `getLink` for its fields and state, and by `getLinkStats` for its visits |
| <a id="API-005"></a>API-005 | Disable or enable a link ([MANAGE-008]) is carried out by `updateLink` with `disabled` |
| <a id="API-006"></a>API-006 | Set or clear expiry ([MANAGE-009]) is carried out by `updateLink` with `expires_at` |
| <a id="API-007"></a>API-007 | A change that could break a client which follows the contract is made under a new path prefix, and `/api/v1` goes on working |

### Authentication

| ID | Requirement |
| --- | --- |
| <a id="API-008"></a>API-008 | A request carries an access token from the identity provider ([MANAGE-002]) in an `Authorization: Bearer` header |
| <a id="API-009"></a>API-009 | A request without a valid token is answered `401` |
| <a id="API-010"></a>API-010 | A request that [MANAGE-004] forbids is answered `403` |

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
| <a id="API-016"></a>API-016 | The member is not allowed to change this link ([MANAGE-004]) | The API answers `403` with the `code` `forbidden` |
| <a id="API-017"></a>API-017 | No link has the slug in the path, or the contract describes no such path or method | The API answers `404` with the `code` `not-found` |
| <a id="API-018"></a>API-018 | The slug already belongs to a link ([LINKS-017]) | The API answers `409` with the `code` `slug-taken` |
| <a id="API-019"></a>API-019 | The slug breaks [LINKS-011], [LINKS-013] or [LINKS-014] | The API answers `422` with the `code` `invalid-slug` |
| <a id="API-020"></a>API-020 | The slug is reserved ([LINKS-016]) | The API answers `422` with the `code` `reserved-slug` |
| <a id="API-021"></a>API-021 | The target breaks a row from [LINKS-022] to [LINKS-027] | The API answers `422` with the `code` `invalid-target` |
| <a id="API-022"></a>API-022 | `expires_at` is not a time in the future | The API answers `422` with the `code` `invalid-expiry` |
| <a id="API-023"></a>API-023 | The client has made too many requests | The API answers `429` with the `code` `rate-limited` |
| <a id="API-024"></a>API-024 | Hop cannot reach its database | The API answers `503` with the `code` `unavailable` |

### Rate limiting

| ID | Requirement |
| --- | --- |
| <a id="API-025"></a>API-025 | Requests to the API are rate limited ([LIMIT]) with `limit` ([LIMIT-T03]) 600 and `window` ([LIMIT-T04]) 60 |
| <a id="API-028"></a>API-028 | For a request with a valid token, the client ([LIMIT-T05]) is the member whom the token belongs to |
| <a id="API-029"></a>API-029 | For a request without a valid token, the client ([LIMIT-T05]) is the address of the original client ([HOP-006]) |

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
| <a id="API-N01"></a>API-N01 | The API serves nothing under `/api/` that the contract does not describe |
| <a id="API-N02"></a>API-N02 | A link created while a client is paging never causes another link to be skipped or repeated |
| <a id="API-N03"></a>API-N03 | A request that the API refuses never creates a link |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="API-S01"></a>API-S01 | A member, and no link with the slug `spring-sale` | The member posts `{"target": "https://example.com/sale", "slug": "Spring-Sale"}` | `201`, with `slug` equal to `spring-sale` and `owner` equal to that member | [API-035], [LINKS-015] |
| <a id="API-S02"></a>API-S02 | A link with the slug `spring-sale` | Any member posts a link with the same slug | `409` with the `code` `slug-taken`, and the existing link unchanged | [API-018], [API-N03] |
| <a id="API-S03"></a>API-S03 | A member | The member posts a target and no slug | `201`, with a `slug` that satisfies [LINKS-019] and [LINKS-020] | [API-035], [LINKS-018] |
| <a id="API-S04"></a>API-S04 | A member | The member posts the target `http://localhost:8080/` | `422` with the `code` `invalid-target`, and no link created | [API-021], [API-N03] |

## Why

| Row | Why |
| --- | --- |
| [API-N01] | Other teams build on the API and cannot easily be asked to change, so nothing reaches them by accident |
| [API-007] | A client written against `/api/v1` goes on working for as long as its owner needs |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="API-Q01"></a>API-Q01 | What does the API answer when Hop fails for a reason other than losing its database? | Nothing is built for this case |

[API-007]: #API-007
[API-018]: #API-018
[API-021]: #API-021
[API-035]: #API-035
[API-N01]: #API-N01
[API-N03]: #API-N03
[API-T01]: #API-T01
[API-T02]: #API-T02
[HOP-006]: ../../SPEC.md#HOP-006
[LIMIT]: ../../rate-limit/SPEC.md
[LIMIT-T03]: ../../rate-limit/SPEC.md#LIMIT-T03
[LIMIT-T04]: ../../rate-limit/SPEC.md#LIMIT-T04
[LIMIT-T05]: ../../rate-limit/SPEC.md#LIMIT-T05
[LINKS-011]: ../../links/SPEC.md#LINKS-011
[LINKS-013]: ../../links/SPEC.md#LINKS-013
[LINKS-014]: ../../links/SPEC.md#LINKS-014
[LINKS-015]: ../../links/SPEC.md#LINKS-015
[LINKS-016]: ../../links/SPEC.md#LINKS-016
[LINKS-017]: ../../links/SPEC.md#LINKS-017
[LINKS-018]: ../../links/SPEC.md#LINKS-018
[LINKS-019]: ../../links/SPEC.md#LINKS-019
[LINKS-020]: ../../links/SPEC.md#LINKS-020
[LINKS-022]: ../../links/SPEC.md#LINKS-022
[LINKS-027]: ../../links/SPEC.md#LINKS-027
[MANAGE-002]: ../SPEC.md#MANAGE-002
[MANAGE-004]: ../SPEC.md#MANAGE-004
[MANAGE-005]: ../SPEC.md#MANAGE-005
[MANAGE-006]: ../SPEC.md#MANAGE-006
[MANAGE-007]: ../SPEC.md#MANAGE-007
[MANAGE-008]: ../SPEC.md#MANAGE-008
[MANAGE-009]: ../SPEC.md#MANAGE-009
