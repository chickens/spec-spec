# API

Lets scripts and other systems carry out the management operations over HTTP. Other teams build on it and are hard to ask for changes, so the API does only what this module specifies.

## Scope

### Covers

- Paths, methods, parameters and schemas
- Status codes and error bodies
- Authentication, rate limits and paging

### Leaves

- Internal structure
- Logging
- How rate-limit counts are stored

## Contract

The API is described by one OpenAPI document. The rows here say which parts of it must be met, and which operation of it carries out each management operation.

| Term | Meaning | ID |
| --- | --- | --- |
| Contract | The OpenAPI 3.1 document [openapi.yaml](../assets/openapi.yaml), whose `summary` and `description` texts explain and do not bind | <a id="API-contract"></a>API-contract |

| ID | Requirement |
| --- | --- |
| <a id="API-serves-contract"></a>API-serves-contract | The API serves every path, method, parameter, schema and status code that the contract ([API-contract]) describes |
| <a id="API-create-link"></a>API-create-link | Create a link ([MANAGE-create-link]) is carried out by `createLink` |
| <a id="API-find-links"></a>API-find-links | Find links ([MANAGE-find-links]) is carried out by `listLinks` |
| <a id="API-see-link"></a>API-see-link | See a link ([MANAGE-see-link]) is carried out by `getLink` for its fields and state, and by `getLinkStats` for its visits |
| <a id="API-disable-enable"></a>API-disable-enable | Disable or enable a link ([MANAGE-disable-enable]) is carried out by `updateLink` with `disabled` |
| <a id="API-set-expiry"></a>API-set-expiry | Set or clear expiry ([MANAGE-set-expiry]) is carried out by `updateLink` with `expires_at` |
| <a id="API-breaking-changes"></a>API-breaking-changes | A change that could break a client which follows the contract ([API-contract]) is made under a new path prefix, and `/api/v1` goes on working |
| <a id="API-nothing-outside-contract"></a>API-nothing-outside-contract | The API serves nothing under `/api/` that the contract ([API-contract]) does not describe |

Other teams build on the API and are hard to ask for changes, so everything they can observe is specified. This is the reason for [API-nothing-outside-contract].

A client written against `/api/v1` keeps working without changes. This is the reason for [API-breaking-changes].

## Authentication

| ID | Requirement |
| --- | --- |
| <a id="API-bearer-token"></a>API-bearer-token | A request carries an access token from the identity provider ([MANAGE-sign-in]) in an `Authorization: Bearer` header |
| <a id="API-no-token-401"></a>API-no-token-401 | A request without a valid token is answered `401` |
| <a id="API-forbidden-403"></a>API-forbidden-403 | A request that [MANAGE-owner-or-admin-changes] forbids is answered `403` |

## Errors

Every error has the same form, so a client can handle all of them with one piece of code.

| Term | Meaning | ID |
| --- | --- | --- |
| Problem | A response body in the form that RFC 9457 defines | <a id="API-problem"></a>API-problem |

| ID | Requirement |
| --- | --- |
| <a id="API-errors-are-problems"></a>API-errors-are-problems | Every response with a status of 400 or above is a problem ([API-problem]), with the media type `application/problem+json` |
| <a id="API-problem-members"></a>API-problem-members | A problem ([API-problem]) has the members `status`, `title`, `detail` and `code` |
| <a id="API-problem-detail"></a>API-problem-detail | `detail` says what was wrong, in words that a member can act on |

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

A client tells errors apart by the `code` member. Each row gives one case, its status and its `code`.

| ID | Requirement |
| --- | --- |
| <a id="API-bad-request"></a>API-bad-request | When the request does not have the shape the contract ([API-contract]) gives for the operation, the API answers `400` with the `code` `malformed` |
| <a id="API-unauthenticated"></a>API-unauthenticated | When there is no valid access token, the API answers `401` with the `code` `unauthenticated` |
| <a id="API-forbidden"></a>API-forbidden | When the member is not allowed to change this link ([MANAGE-owner-or-admin-changes]), the API answers `403` with the `code` `forbidden` |
| <a id="API-not-found"></a>API-not-found | When no link has the slug in the path, or the contract ([API-contract]) describes no such path or method, the API answers `404` with the `code` `not-found` |
| <a id="API-slug-taken"></a>API-slug-taken | When the slug already belongs to a link ([LINKS-slug-unique]), the API answers `409` with the `code` `slug-taken` |
| <a id="API-invalid-slug"></a>API-invalid-slug | When the slug breaks [LINKS-slug-length], [LINKS-slug-characters] or [LINKS-slug-hyphens], the API answers `422` with the `code` `invalid-slug` |
| <a id="API-reserved-slug"></a>API-reserved-slug | When the slug is reserved ([LINKS-reserved-slugs]), the API answers `422` with the `code` `reserved-slug` |
| <a id="API-invalid-target"></a>API-invalid-target | When the target breaks a requirement under Targets in [Links](../links.md), the API answers `422` with the `code` `invalid-target` |
| <a id="API-invalid-expiry"></a>API-invalid-expiry | When `expires_at` is not a time in the future, the API answers `422` with the `code` `invalid-expiry` |
| <a id="API-rate-limited"></a>API-rate-limited | When the client ([API-client]) has made too many requests ([LIMIT-refuse-at-limit]), the API answers `429` with the `code` `rate-limited` |
| <a id="API-unavailable"></a>API-unavailable | When Hop cannot reach its database, the API answers `503` with the `code` `unavailable` |
| <a id="API-duplicate-slug"></a>API-duplicate-slug | When a member posts a link with a slug that a link already has, the answer is `409` with the `code` `slug-taken`, and the existing link is unchanged ([API-slug-taken], [API-refused-creates-nothing]) |
| <a id="API-localhost-target"></a>API-localhost-target | When a member posts the target `http://localhost:8080/`, the answer is `422` with the `code` `invalid-target`, and no link is created ([API-invalid-target], [API-refused-creates-nothing]) |

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="API-other-failures"></a>API-other-failures | What does the API answer when Hop fails for a reason other than losing its database? | Nothing is built for this case |

## Rate limiting

| Term | Meaning | ID |
| --- | --- | --- |
| Client | The party whose requests are counted together for rate limiting | <a id="API-client"></a>API-client |

| ID | Requirement |
| --- | --- |
| <a id="API-rate-limit-settings"></a>API-rate-limit-settings | Requests to the API are rate limited ([Rate limiting](../rate-limit.md)) with `limit` ([LIMIT-limit]) 600 and `window` ([LIMIT-window]) 60 |
| <a id="API-client-with-token"></a>API-client-with-token | For a request with a valid token, the client ([LIMIT-client]) is the member ([HOP-member]) whom the token belongs to |
| <a id="API-client-without-token"></a>API-client-without-token | For a request without a valid token, the client ([LIMIT-client]) is the address of the original client ([HOP-reverse-proxy]) |

## Operations

The rows here add to what the contract says about single operations.

### Listing links

| ID | Requirement |
| --- | --- |
| <a id="API-page-size"></a>API-page-size | `listLinks` returns at most as many links as its `limit` parameter asks for |
| <a id="API-newest-first"></a>API-newest-first | `listLinks` returns links newest first |
| <a id="API-next-cursor"></a>API-next-cursor | `listLinks` returns a `next_cursor` whenever more links remain |
| <a id="API-cursor-next-page"></a>API-cursor-next-page | Sending a `next_cursor` value as `cursor` returns the page that follows |
| <a id="API-cursor-lifetime"></a>API-cursor-lifetime | A cursor stays valid for at least one hour |
| <a id="API-stable-paging"></a>API-stable-paging | A link created while a client is paging never causes another link to be skipped or repeated |

### Creating a link

| ID | Requirement |
| --- | --- |
| <a id="API-create-answers-201"></a>API-create-answers-201 | `createLink` answers `201` with the link it created |
| <a id="API-refused-creates-nothing"></a>API-refused-creates-nothing | A request that the API refuses never creates a link |
| <a id="API-create-with-slug"></a>API-create-with-slug | When no link has the slug `spring-sale`, and a member posts `{"target": "https://example.com/sale", "slug": "Spring-Sale"}`, the answer is `201`, with `slug` equal to `spring-sale` and `owner` equal to that member ([API-create-answers-201], [LINKS-slug-lower-case]) |
| <a id="API-create-without-slug"></a>API-create-without-slug | When a member posts a target and no slug, the answer is `201`, with a `slug` that satisfies [LINKS-generated-slug-length] and [LINKS-generated-slug-characters] ([API-create-answers-201], [LINKS-generated-slug]) |

## References

- [Product](../product.md): [HOP-member], [HOP-reverse-proxy]
- [Links](../links.md): [LINKS-generated-slug], [LINKS-generated-slug-characters], [LINKS-generated-slug-length], [LINKS-reserved-slugs], [LINKS-slug-characters], [LINKS-slug-hyphens], [LINKS-slug-length], [LINKS-slug-lower-case], [LINKS-slug-unique]
- [Rate limiting](../rate-limit.md): [LIMIT-client], [LIMIT-limit], [LIMIT-refuse-at-limit], [LIMIT-window]
- [Management](../manage.md): [MANAGE-create-link], [MANAGE-disable-enable], [MANAGE-find-links], [MANAGE-owner-or-admin-changes], [MANAGE-see-link], [MANAGE-set-expiry], [MANAGE-sign-in]

[API-breaking-changes]: #API-breaking-changes
[API-client]: #API-client
[API-contract]: #API-contract
[API-create-answers-201]: #API-create-answers-201
[API-invalid-target]: #API-invalid-target
[API-nothing-outside-contract]: #API-nothing-outside-contract
[API-problem]: #API-problem
[API-refused-creates-nothing]: #API-refused-creates-nothing
[API-slug-taken]: #API-slug-taken
[HOP-member]: ../product.md#HOP-member
[HOP-reverse-proxy]: ../product.md#HOP-reverse-proxy
[LIMIT-client]: ../rate-limit.md#LIMIT-client
[LIMIT-limit]: ../rate-limit.md#LIMIT-limit
[LIMIT-refuse-at-limit]: ../rate-limit.md#LIMIT-refuse-at-limit
[LIMIT-window]: ../rate-limit.md#LIMIT-window
[LINKS-generated-slug]: ../links.md#LINKS-generated-slug
[LINKS-generated-slug-characters]: ../links.md#LINKS-generated-slug-characters
[LINKS-generated-slug-length]: ../links.md#LINKS-generated-slug-length
[LINKS-reserved-slugs]: ../links.md#LINKS-reserved-slugs
[LINKS-slug-characters]: ../links.md#LINKS-slug-characters
[LINKS-slug-hyphens]: ../links.md#LINKS-slug-hyphens
[LINKS-slug-length]: ../links.md#LINKS-slug-length
[LINKS-slug-lower-case]: ../links.md#LINKS-slug-lower-case
[LINKS-slug-unique]: ../links.md#LINKS-slug-unique
[MANAGE-create-link]: ../manage.md#MANAGE-create-link
[MANAGE-disable-enable]: ../manage.md#MANAGE-disable-enable
[MANAGE-find-links]: ../manage.md#MANAGE-find-links
[MANAGE-owner-or-admin-changes]: ../manage.md#MANAGE-owner-or-admin-changes
[MANAGE-see-link]: ../manage.md#MANAGE-see-link
[MANAGE-set-expiry]: ../manage.md#MANAGE-set-expiry
[MANAGE-sign-in]: ../manage.md#MANAGE-sign-in
