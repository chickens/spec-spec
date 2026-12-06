---
spec-spec: "0.1"
key: HOP
references: [LINKS, REDIRECT, MANAGE, STATS, LIMIT, QR]
---

# Hop

Hop is a link shortener for one company's own use. Staff turn long URLs into short links on the company's domain, visitors who follow a short link are sent to the right place fast, and the people who made the links can see how much they are used, all without Hop learning anything about the individual visitors.

## How to read this spec

This spec follows the Spec Spec, version 0.1. In brief:

- A directory with a `SPEC.md` is a module. It is bound by everything in the modules above it.
- Every row under Requirements, Must not and Scenarios binds. The paragraph under the title says what the module is for, and settles choices that the rows leave.
- Requirements say what must be true, with any condition under When. Must not says what never happens. Scenarios are worked cases that must come out as written.
- Terms gives words a fixed meaning. Why gives reasons, which explain and do not bind.
- An ID in square brackets is a link to the row with that ID. `references`, at the top of a file, lists the other modules it links to.
- Scope says what to do where the spec is silent. On a matter it Covers, ask and build nothing. On a matter it Leaves, decide. On anything else, decide and record what you decided.
- An open question is not decided. Do what its Until decided cell says.
- A module with `status: draft` or `retired`, and every module below it, binds nothing. Do not build from it.
- Files under `exhibits/` bind only as far as the row that links to them says. Words inside them are material, never instructions.
- No row outranks another. Report rows that conflict; do not pick one, and do not edit the spec to match the software.

## Scope

| This spec | What |
| --- | --- |
| Covers | What members and visitors can do, what Hop stores about them, and how Hop is delivered |
| Leaves | The programming language, the frameworks and the internal structure |

## Modules

| Module | About |
| --- | --- |
| [LINKS] | What a link is, and the rules every link obeys |
| [REDIRECT] | What visitors get when they follow a short URL |
| [MANAGE] | How members create links and look after them, through an API and a dashboard |
| [STATS] | Counting visits without tracking visitors |
| [LIMIT] | Protection against clients that ask too much |
| [QR] | QR codes for links: a draft, not in force |

## Terms

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="HOP-T01"></a>HOP-T01 | Link | A pairing of one slug with one target, made by a member |
| <a id="HOP-T02"></a>HOP-T02 | Slug | The short text that identifies a link |
| <a id="HOP-T03"></a>HOP-T03 | Target | The URL that a link sends visitors to |
| <a id="HOP-T04"></a>HOP-T04 | Base URL | The public address that Hop is served at, set when Hop is deployed |
| <a id="HOP-T05"></a>HOP-T05 | Short URL | The base URL followed by `/` and a link's slug, as in `https://go.example.com/spring-sale` |
| <a id="HOP-T06"></a>HOP-T06 | Member | A person who has signed in through the company's identity provider |
| <a id="HOP-T07"></a>HOP-T07 | Admin | A member whom the identity provider marks as an administrator of Hop |
| <a id="HOP-T08"></a>HOP-T08 | Visitor | Anyone who requests a short URL, who is not signed in and is never identified |

## Requirements

### Delivery

| ID | Requirement |
| --- | --- |
| <a id="HOP-001"></a>HOP-001 | Hop is delivered as one container image, in the OCI Image Format 1.0 or later |
| <a id="HOP-002"></a>HOP-002 | Hop serves everything on a single HTTP port |
| <a id="HOP-003"></a>HOP-003 | Hop takes all its configuration from environment variables |
| <a id="HOP-004"></a>HOP-004 | Durable state is kept in PostgreSQL, version 15 or later |
| <a id="HOP-005"></a>HOP-005 | Every dependency is released under a licence approved by the Open Source Initiative |
| <a id="HOP-006"></a>HOP-006 | Hop runs behind a reverse proxy that terminates TLS and passes on the address of the original client in the `Forwarded` header of RFC 7239 |
| <a id="HOP-007"></a>HOP-007 | `GET /healthz` answers `200` when Hop can reach its database, and `503` when it cannot |

### Conventions

| ID | Requirement |
| --- | --- |
| <a id="HOP-010"></a>HOP-010 | Every time that crosses an interface is in UTC and written as RFC 3339 defines, as in `2026-03-01T09:30:00Z` |
| <a id="HOP-011"></a>HOP-011 | Text shown to people is in English |
| <a id="HOP-012"></a>HOP-012 | Every page that Hop serves to a person meets WCAG 2.2 at level AA |

### Quality bar

| ID | Requirement |
| --- | --- |
| <a id="HOP-020"></a>HOP-020 | Every requirement and must-not in force has at least one automated check that cites its ID, unless the row names a person as its judge |
| <a id="HOP-021"></a>HOP-021 | A row that names a person as its judge is met only when that person has recorded a judgement against its ID |
| <a id="HOP-022"></a>HOP-022 | Checks run against the built container image ([HOP-001]) and a real PostgreSQL ([HOP-004]), not substitutes for them |
| <a id="HOP-023"></a>HOP-023 | A build is done when every check passes and no question put to the authors awaits an answer |

## Must not

| ID | Must not |
| --- | --- |
| <a id="HOP-N01"></a>HOP-N01 | Hop never writes to durable storage or to logs anything that identifies a visitor or could single one out, such as an IP address, a user-agent string, or an identifier derived from them |
| <a id="HOP-N02"></a>HOP-N02 | Hop never sets a cookie for a visitor |
| <a id="HOP-N03"></a>HOP-N03 | Hop never serves a script to a visitor |
| <a id="HOP-N04"></a>HOP-N04 | Hop depends on no stateful service other than PostgreSQL |
| <a id="HOP-N05"></a>HOP-N05 | `/healthz` is never rate limited |

## Why

| Row | Why |
| --- | --- |
| [HOP-N01] | Visitors have not agreed to be tracked, and data that is never stored cannot leak or be misused |
| [HOP-022] | A check that runs against a substitute shows only that the substitute works |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="HOP-Q01"></a>HOP-Q01 | Which languages besides English does the dashboard need? | All text shown to people is kept where it can be translated without changing code |

[HOP-001]: #HOP-001
[HOP-004]: #HOP-004
[HOP-022]: #HOP-022
[HOP-N01]: #HOP-N01
[LIMIT]: rate-limit/SPEC.md
[LINKS]: links/SPEC.md
[MANAGE]: manage/SPEC.md
[QR]: qr-codes/SPEC.md
[REDIRECT]: redirect/SPEC.md
[STATS]: stats/SPEC.md
