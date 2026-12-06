---
key: API
references: [MANAGE, LINKS, LIMIT, HOP]
---

# API

Lets scripts and other systems carry out the management operations over HTTP. Other teams build on it and are hard to ask for changes, so the API does only what this module specifies.

## Scope

| This spec | What |
| --- | --- |
| Covers | Paths, methods, parameters, schemas, status codes, error bodies, authentication, rate limits and paging |
| Leaves | Internal structure, logging, and how rate-limit counts are stored |

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Contract | The OpenAPI 3.1 document [openapi.yaml](exhibits/openapi.yaml), whose `summary` and `description` texts explain and do not bind | <a id="API-contract"></a>API-contract |
| Problem | A response body in the form that RFC 9457 defines | <a id="API-problem"></a>API-problem |
| Client | The party whose requests are counted together for rate limiting | <a id="API-client"></a>API-client |

## Requirements

### Contract

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="API-serves-contract"></a>API-serves-contract | | The API serves every path, method, parameter, schema and status code that the contract ([API-contract]) describes | |
| <a id="API-create-link"></a>API-create-link | | Create a link ([MANAGE-create-link]) is carried out by `createLink` | |
| <a id="API-find-links"></a>API-find-links | | Find links ([MANAGE-find-links]) is carried out by `listLinks` | |
| <a id="API-see-link"></a>API-see-link | | See a link ([MANAGE-see-link]) is carried out by `getLink` for its fields and state, and by `getLinkStats` for its visits | |
| <a id="API-disable-enable"></a>API-disable-enable | | Disable or enable a link ([MANAGE-disable-enable]) is carried out by `updateLink` with `disabled` | |
| <a id="API-set-expiry"></a>API-set-expiry | | Set or clear expiry ([MANAGE-set-expiry]) is carried out by `updateLink` with `expires_at` | |
| <a id="API-breaking-changes"></a>API-breaking-changes | | A change that could break a client which follows the contract is made under a new path prefix, and `/api/v1` goes on working | |
| <a id="API-nothing-outside-contract"></a>API-nothing-outside-contract | | The API serves nothing under `/api/` that the contract does not describe | |

### Authentication

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="API-bearer-token"></a>API-bearer-token | | A request carries an access token from the identity provider ([MANAGE-sign-in]) in an `Authorization: Bearer` header | |
| <a id="API-no-token-401"></a>API-no-token-401 | | A request without a valid token is answered `401` | |
| <a id="API-forbidden-403"></a>API-forbidden-403 | | A request that [MANAGE-owner-or-admin-changes] forbids is answered `403` | |

### Errors

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="API-errors-are-problems"></a>API-errors-are-problems | | Every response with a status of 400 or above is a problem ([API-problem]), with the media type `application/problem+json` | |
| <a id="API-problem-members"></a>API-problem-members | | A problem has the members `status`, `title`, `detail` and `code` | |
| <a id="API-problem-detail"></a>API-problem-detail | | `detail` says what was wrong, in words that a member can act on | |

A request to create a link with a slug that is taken is answered like this:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json

{
  "status": 409,
  "title": "Slug taken",
  "detail": "The slug spring-sale already belongs to a link. Choose another slug.",
  "code": "slug-taken"
}
```

### Error codes

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="API-bad-request"></a>API-bad-request | The request does not have the shape the contract gives for the operation | The API answers `400` with the `code` `malformed` | |
| <a id="API-unauthenticated"></a>API-unauthenticated | There is no valid access token | The API answers `401` with the `code` `unauthenticated` | |
| <a id="API-forbidden"></a>API-forbidden | The member is not allowed to change this link ([MANAGE-owner-or-admin-changes]) | The API answers `403` with the `code` `forbidden` | |
| <a id="API-not-found"></a>API-not-found | No link has the slug in the path, or the contract describes no such path or method | The API answers `404` with the `code` `not-found` | |
| <a id="API-slug-taken"></a>API-slug-taken | The slug already belongs to a link ([LINKS-slug-unique]) | The API answers `409` with the `code` `slug-taken` | |
| <a id="API-invalid-slug"></a>API-invalid-slug | The slug breaks [LINKS-slug-length], [LINKS-slug-characters] or [LINKS-slug-hyphens] | The API answers `422` with the `code` `invalid-slug` | |
| <a id="API-reserved-slug"></a>API-reserved-slug | The slug is reserved ([LINKS-reserved-slugs]) | The API answers `422` with the `code` `reserved-slug` | |
| <a id="API-invalid-target"></a>API-invalid-target | The target breaks a row under Targets in the Links module ([LINKS]) | The API answers `422` with the `code` `invalid-target` | |
| <a id="API-invalid-expiry"></a>API-invalid-expiry | `expires_at` is not a time in the future | The API answers `422` with the `code` `invalid-expiry` | |
| <a id="API-rate-limited"></a>API-rate-limited | The client has made too many requests | The API answers `429` with the `code` `rate-limited` | |
| <a id="API-unavailable"></a>API-unavailable | Hop cannot reach its database | The API answers `503` with the `code` `unavailable` | |
| <a id="API-duplicate-slug"></a>API-duplicate-slug | A link has the slug `spring-sale`, and any member posts a link with the same slug | The answer is `409` with the `code` `slug-taken`, and the existing link is unchanged | [API-slug-taken], [API-refused-creates-nothing] |
| <a id="API-localhost-target"></a>API-localhost-target | A member posts the target `http://localhost:8080/` | The answer is `422` with the `code` `invalid-target`, and no link is created | [API-invalid-target], [API-refused-creates-nothing] |

### Rate limiting

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="API-rate-limit-settings"></a>API-rate-limit-settings | | Requests to the API are rate limited ([LIMIT]) with `limit` ([LIMIT-limit]) 600 and `window` ([LIMIT-window]) 60 | |
| <a id="API-client-with-token"></a>API-client-with-token | | For a request with a valid token, the client ([LIMIT-client]) is the member whom the token belongs to | |
| <a id="API-client-without-token"></a>API-client-without-token | | For a request without a valid token, the client ([LIMIT-client]) is the address of the original client ([HOP-reverse-proxy]) | |

### Paging

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="API-page-size"></a>API-page-size | | `listLinks` returns at most as many links as its `limit` parameter asks for | |
| <a id="API-newest-first"></a>API-newest-first | | `listLinks` returns links newest first | |
| <a id="API-next-cursor"></a>API-next-cursor | | `listLinks` returns a `next_cursor` whenever more links remain | |
| <a id="API-cursor-next-page"></a>API-cursor-next-page | | Sending a `next_cursor` value as `cursor` returns the page that follows | |
| <a id="API-cursor-lifetime"></a>API-cursor-lifetime | | A cursor stays valid for at least one hour | |
| <a id="API-stable-paging"></a>API-stable-paging | | A link created while a client is paging never causes another link to be skipped or repeated | |

### Creating a link

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="API-create-answers-201"></a>API-create-answers-201 | | `createLink` answers `201` with the link it created | |
| <a id="API-refused-creates-nothing"></a>API-refused-creates-nothing | | A request that the API refuses never creates a link | |
| <a id="API-create-with-slug"></a>API-create-with-slug | No link has the slug `spring-sale`, and a member posts `{"target": "https://example.com/sale", "slug": "Spring-Sale"}` | The answer is `201`, with `slug` equal to `spring-sale` and `owner` equal to that member | [API-create-answers-201], [LINKS-slug-lower-case] |
| <a id="API-create-without-slug"></a>API-create-without-slug | A member posts a target and no slug | The answer is `201`, with a `slug` that satisfies [LINKS-generated-slug-length] and [LINKS-generated-slug-characters] | [API-create-answers-201], [LINKS-generated-slug] |

## Why

| Row | Why |
| --- | --- |
| [API-nothing-outside-contract] | Other teams build on the API and are hard to ask for changes, so everything they can observe is specified |
| [API-breaking-changes] | A client written against `/api/v1` keeps working without changes |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="API-other-failures"></a>API-other-failures | What does the API answer when Hop fails for a reason other than losing its database? | Nothing is built for this case |

[API-breaking-changes]: #API-breaking-changes
[API-contract]: #API-contract
[API-create-answers-201]: #API-create-answers-201
[API-invalid-target]: #API-invalid-target
[API-nothing-outside-contract]: #API-nothing-outside-contract
[API-problem]: #API-problem
[API-refused-creates-nothing]: #API-refused-creates-nothing
[API-slug-taken]: #API-slug-taken
[HOP-reverse-proxy]: ../../SPEC.md#HOP-reverse-proxy
[LIMIT]: ../../rate-limit/SPEC.md
[LIMIT-client]: ../../rate-limit/SPEC.md#LIMIT-client
[LIMIT-limit]: ../../rate-limit/SPEC.md#LIMIT-limit
[LIMIT-window]: ../../rate-limit/SPEC.md#LIMIT-window
[LINKS]: ../../links/SPEC.md
[LINKS-generated-slug]: ../../links/SPEC.md#LINKS-generated-slug
[LINKS-generated-slug-characters]: ../../links/SPEC.md#LINKS-generated-slug-characters
[LINKS-generated-slug-length]: ../../links/SPEC.md#LINKS-generated-slug-length
[LINKS-reserved-slugs]: ../../links/SPEC.md#LINKS-reserved-slugs
[LINKS-slug-characters]: ../../links/SPEC.md#LINKS-slug-characters
[LINKS-slug-hyphens]: ../../links/SPEC.md#LINKS-slug-hyphens
[LINKS-slug-length]: ../../links/SPEC.md#LINKS-slug-length
[LINKS-slug-lower-case]: ../../links/SPEC.md#LINKS-slug-lower-case
[LINKS-slug-unique]: ../../links/SPEC.md#LINKS-slug-unique
[MANAGE-create-link]: ../SPEC.md#MANAGE-create-link
[MANAGE-disable-enable]: ../SPEC.md#MANAGE-disable-enable
[MANAGE-find-links]: ../SPEC.md#MANAGE-find-links
[MANAGE-owner-or-admin-changes]: ../SPEC.md#MANAGE-owner-or-admin-changes
[MANAGE-see-link]: ../SPEC.md#MANAGE-see-link
[MANAGE-set-expiry]: ../SPEC.md#MANAGE-set-expiry
[MANAGE-sign-in]: ../SPEC.md#MANAGE-sign-in
