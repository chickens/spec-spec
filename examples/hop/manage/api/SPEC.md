---
key: API
latitude: closed
owners: [platform]
uses: [RL]
---

# API

The HTTP interface through which scripts and other systems carry out the management operations. Other teams build on it and cannot easily be asked to change, so it is specified as a contract: what is not written here is not there.

## Contract

- **API-001** The API is exactly what [openapi.yaml](exhibits/openapi.yaml) describes, together with the response headers that API-020 calls for. That file is an OpenAPI 3.1 document, and it binds in every path, method, parameter, schema and status code. Its `summary` and `description` texts explain and do not bind. Hop serves nothing under `/api/` that the document does not describe.

### API-002 Operations

Each management operation (MNG-010) is carried out by the operations of the contract named here.

| ID | Management operation | Contract operation |
| --- | --- | --- |
| **API-002.1** | Create a link (MNG-010.1) | `createLink` |
| **API-002.2** | Find links (MNG-010.2) | `listLinks` |
| **API-002.3** | See a link (MNG-010.3) | `getLink` for its fields and state, `getLinkStats` for its visits |
| **API-002.4** | Disable or enable a link (MNG-010.4) | `updateLink`, with `disabled` |
| **API-002.5** | Set or clear expiry (MNG-010.5) | `updateLink`, with `expires_at` |

- **API-003** A request is authenticated by an access token from the identity provider (MNG-001), sent in an `Authorization: Bearer` header. A request without a valid token is answered `401`, and a request that MNG-002 forbids is answered `403`.

## Errors

### API-010 Problem responses

Every response with a status of 400 or above has the media type `application/problem+json` and the form that RFC 9457 defines, with the members `status`, `title` and `detail`, and a further member `code` that takes one of the values in this table. `detail` says, in words that a member can act on, what was wrong (MNG-011).

| ID | `code` | Status | When |
| --- | --- | --- | --- |
| **API-010.1** | `malformed` | `400` | The request does not have the shape the contract gives for the operation: its body is not JSON, or a parameter or member is missing, unknown or of the wrong type. |
| **API-010.2** | `unauthenticated` | `401` | There is no valid access token (API-003). |
| **API-010.3** | `forbidden` | `403` | The member may not change this link (MNG-002). |
| **API-010.4** | `not-found` | `404` | No link has the slug in the path, or the contract describes no such path or method. |
| **API-010.5** | `slug-taken` | `409` | The slug already belongs to a link (LINK-003). |
| **API-010.6** | `invalid-slug` | `422` | The slug breaks LINK-010. |
| **API-010.7** | `reserved-slug` | `422` | The slug is reserved (LINK-013). |
| **API-010.8** | `invalid-target` | `422` | The target breaks LINK-020, LINK-022 or LINK-023. |
| **API-010.9** | `invalid-expiry` | `422` | `expires_at` is not a time in the future. |
| **API-010.10** | `rate-limited` | `429` | The client has made too many requests (API-020). |
| **API-010.11** | `unavailable` | `503` | Hop cannot reach its database. |

## Behaviour

- **API-020** Requests to the API are rate limited as [Rate limiting](../../rate-limit/SPEC.md) specifies. The client (RL-003) is the member whom the access token belongs to or, without a valid token, the address of the original client (HOP-023). `limit` (RL-001) is 600, and `window` (RL-002) is 60.
- **API-021** `listLinks` returns at most as many links as its `limit` parameter asks for, newest first, and a `next_cursor` whenever more remain. Sending that value as `cursor` returns the page that follows. A cursor stays valid for at least one hour, and a link created while a client is paging never causes another link to be skipped or repeated.
- **API-022** The path prefix `/api/v1` is permanent. A change that could break a client which follows this contract is made under a new prefix, and `/api/v1` goes on working.

### API-030 Creating a link

`createLink` creates a link as MNG-010.1 describes and answers `201` with the link, or refuses as API-010 describes and creates nothing.

- **API-030.1** Given a member, and no link with the slug `spring-sale`, when the member posts `{"target": "https://example.com/sale", "slug": "Spring-Sale"}`, then the response is `201`, its `slug` is `spring-sale`, and its `owner` is that member.
- **API-030.2** Given a link with the slug `spring-sale`, when any member posts a link with the same slug, then the response is `409` with the `code` `slug-taken`, and the existing link is unchanged.
- **API-030.3** Given a member who posts a target and no slug, then the response is `201`, and its `slug` satisfies LINK-014.1 and LINK-014.2.
- **API-030.4** Given a member who posts the target `http://localhost:8080/`, then the response is `422` with the `code` `invalid-target`, and no link is created.
