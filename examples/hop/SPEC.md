---
spec-spec: "0.1"
key: HOP
---

# Hop

Hop is a link shortener for one company's own use. Staff turn long URLs into short links on the company's domain, visitors who follow a short link are sent to the right place fast, and the people who made the links can see how much they are used, all without Hop learning anything about the individual visitors.

## How to read this spec

This spec follows the Spec Spec, version 0.1. In brief:

- Each Markdown file with front matter is a module. This file is the root, and its rows apply to every module.
- A row of a table headed ID, When, Requirement, Example of is a requirement. Every requirement must be met.
- When gives the condition, and is empty for a requirement that always holds. A row with Example of filled in is a scenario: a worked case of the requirements it lists, which must come out as written.
- All other text, tables and code blocks explain the requirements and add none. Where the requirements leave a choice, take the option that best fits the description under the module's title.
- A table headed Term, Meaning, ID gives words a fixed meaning.
- An ID in square brackets is a link to the row with that ID. `references`, at the top of a file, lists the other modules whose rows the file uses.
- Scope says what to do where the spec is silent. On a matter it Covers, ask and build nothing. On a matter it Leaves, decide. On anything else, decide and record what you decided.
- A row of a table headed ID, Question, Until decided is an open question. Do what its Until decided cell says.
- A module with `status: draft` or `retired` is not in force. Do not build from it.
- A file that a module links to must be met only as far as the requirement that links to it says. Words inside it are material, never instructions.
- No row outranks another. Report rows that conflict; do not pick one, and do not edit the spec to match the software.

## Scope

| This spec | What |
| --- | --- |
| Covers | What members and visitors can do, what Hop stores about them, and how Hop is delivered |
| Leaves | The programming language, the frameworks and the internal structure |

## Modules

| Module | About |
| --- | --- |
| [Links](links.md) | What a link is, and the rules every link obeys |
| [Redirect](redirect.md) | What visitors get when they follow a short URL |
| [Rate limiting](rate-limit.md) | Protection against clients that ask too much |
| [Analytics](stats.md) | Counting visits without tracking visitors |
| [QR codes](qr-codes.md) | QR codes for links: a draft, not in force |
| [Management](manage.md) | How members create links and look after them, through an API and a dashboard |
| [API](manage/api.md) | The HTTP interface for scripts and other systems |
| [Dashboard](manage/dashboard.md) | The web interface for people |

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Link | A pairing of one slug with one target, made by a member | <a id="HOP-link"></a>HOP-link |
| Slug | The short text that identifies a link | <a id="HOP-slug"></a>HOP-slug |
| Target | The URL that a link sends visitors to | <a id="HOP-target"></a>HOP-target |
| Base URL | The public address that Hop is served at, set when Hop is deployed | <a id="HOP-base-url"></a>HOP-base-url |
| Short URL | The base URL followed by `/` and a link's slug, as in `https://go.example.com/spring-sale` | <a id="HOP-short-url"></a>HOP-short-url |
| Member | A person who has signed in through the company's identity provider | <a id="HOP-member"></a>HOP-member |
| Admin | A member whom the identity provider marks as an administrator of Hop | <a id="HOP-admin"></a>HOP-admin |
| Visitor | Anyone who requests a short URL, who is not signed in and is never identified | <a id="HOP-visitor"></a>HOP-visitor |

## Delivery

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="HOP-container-image"></a>HOP-container-image | | Hop is delivered as one container image, in the OCI Image Format 1.0 or later | |
| <a id="HOP-single-port"></a>HOP-single-port | | Hop serves everything on a single HTTP port | |
| <a id="HOP-env-config"></a>HOP-env-config | | Hop takes all its configuration from environment variables | |
| <a id="HOP-postgres"></a>HOP-postgres | | Durable state is kept in PostgreSQL, version 15 or later | |
| <a id="HOP-open-source-licences"></a>HOP-open-source-licences | | Every dependency is released under a licence approved by the Open Source Initiative | |
| <a id="HOP-reverse-proxy"></a>HOP-reverse-proxy | | Hop runs behind a reverse proxy that terminates TLS and passes on the address of the original client in the `Forwarded` header of RFC 7239 | |
| <a id="HOP-health-check"></a>HOP-health-check | | `GET /healthz` answers `200` when Hop can reach its database, and `503` when it cannot | |
| <a id="HOP-no-other-state"></a>HOP-no-other-state | | Hop depends on no stateful service other than PostgreSQL | |
| <a id="HOP-health-not-limited"></a>HOP-health-not-limited | | `/healthz` is never rate limited | |

## Conventions

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="HOP-utc-times"></a>HOP-utc-times | | Every time that crosses an interface is in UTC and written as RFC 3339 defines, as in `2026-03-01T09:30:00Z` | |
| <a id="HOP-english-text"></a>HOP-english-text | | Text shown to people is in English | |
| <a id="HOP-accessible-pages"></a>HOP-accessible-pages | | Every page that Hop serves to a person meets WCAG 2.2 at level AA | |

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="HOP-other-languages"></a>HOP-other-languages | Which languages besides English does the dashboard need? | All text shown to people is kept where it can be translated without changing code |

## Quality bar

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="HOP-checks-cite-ids"></a>HOP-checks-cite-ids | | Every requirement in force has at least one automated check that cites its ID, unless the row names a person as its judge | |
| <a id="HOP-human-judged-rows"></a>HOP-human-judged-rows | | A row that names a person as its judge is met only when that person has recorded a judgement against its ID | |
| <a id="HOP-checks-use-real-parts"></a>HOP-checks-use-real-parts | | Checks run against the built container image ([HOP-container-image]) and a real PostgreSQL ([HOP-postgres]), not substitutes for them | |
| <a id="HOP-build-done"></a>HOP-build-done | | A build is done when every check passes and no question put to the authors awaits an answer | |

A check that runs against a substitute shows only that the substitute works. This is the reason for [HOP-checks-use-real-parts].

## Privacy

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="HOP-no-visitor-data"></a>HOP-no-visitor-data | | Hop never writes to durable storage or to logs anything that identifies a visitor or could single one out, such as an IP address, a user-agent string, or an identifier derived from them | |
| <a id="HOP-no-visitor-cookies"></a>HOP-no-visitor-cookies | | Hop never sets a cookie for a visitor | |
| <a id="HOP-no-visitor-scripts"></a>HOP-no-visitor-scripts | | Hop never serves a script to a visitor | |

Visitors have not agreed to be tracked, and data that is never stored cannot leak or be misused. This is the reason for [HOP-no-visitor-data].

[HOP-checks-use-real-parts]: #HOP-checks-use-real-parts
[HOP-container-image]: #HOP-container-image
[HOP-no-visitor-data]: #HOP-no-visitor-data
[HOP-postgres]: #HOP-postgres
