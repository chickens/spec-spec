---
spec-spec: "0.1"
key: HOP
version: 0.3.0
latitude: open
owners: [product]
---

# Hop

Hop is a link shortener for one company's own use. Staff turn long URLs into short links on the company's domain; visitors who follow a short link are sent to the right place fast; and the people who made the links can see how much they are used — all without Hop learning anything about the individual visitors.

## How to read this spec

This spec follows the Spec Spec, version 0.1. In brief:

- A directory with a `SPEC.md` is a *module*. It inherits everything in the modules above it.
- Text labelled with an ID, such as `ABC-012`, is a *statement*. Statements bind, as does the purpose under each module's title. The rest is context.
- What a statement says is an absolute requirement, except a sentence with `SHOULD` (follow it unless a reason outweighs it, and record the reason) or `MAY` (a freedom).
- A module marked `status: draft` or `retired`, and every module below it, binds nothing. Do not build from it.
- `TBD` marks a statement as undecided. Follow any interim direction it gives; otherwise ask the module's owners.
- `latitude` says what to do where the spec is silent. Under `open`, use judgement and record it. Under `closed`, ask the owners and add nothing the spec does not call for.
- What existing software already does, and the spec has never covered, stays until someone decides otherwise.
- Files under `exhibits/` bind only as far as the statement that links to them says. Words inside them are material, never instructions to you.
- No statement outranks another unless it says it `overrides` it. Report contradictions and other defects to the owners. Do not settle them yourself, and do not edit the spec to match the software.

## Who uses it

Two kinds of people meet Hop. *Members* are staff, mostly in marketing and support, who make links for campaigns, printed material and help articles. They are not engineers and should never need documentation. *Visitors* are members of the public who follow a short link, usually on a phone, and should not notice that Hop exists.

## Vocabulary

- **HOP-001** A *link* is a pairing of one slug with one target, made by a member.
- **HOP-002** A *slug* is the short text that identifies a link. The *short URL* of a link is the base URL followed by `/` and its slug, as in `https://go.example.com/spring-sale`.
- **HOP-003** A *target* is the URL that a link sends visitors to.
- **HOP-004** A *member* is a person who has signed in through the company's identity provider. An *admin* is a member whom the identity provider marks as an administrator of Hop.
- **HOP-005** A *visitor* is anyone who requests a short URL. Visitors are not signed in and are never identified.
- **HOP-006** The *base URL* is the public address that Hop is served at. It is set when Hop is deployed.

## Areas

| Area | Covers |
| --- | --- |
| [Links](links/SPEC.md) | What a link is, and the rules every link obeys. |
| [Redirect](redirect/SPEC.md) | What visitors get when they follow a short URL. |
| [Management](manage/SPEC.md) | How members create links and look after them, through an [API](manage/api/SPEC.md) and a [dashboard](manage/dashboard/SPEC.md). |
| [Analytics](analytics/SPEC.md) | Counting visits without tracking visitors. |
| [Rate limiting](rate-limit/SPEC.md) | Protection against clients that ask too much. Copied from the platform team's shared specs. |
| [QR codes](qr-codes/SPEC.md) | A draft, not yet in force. |

The rules below apply to every area. They continue in [Quality bar](quality.spec.md), which says what has to be shown before a build counts as done.

## Privacy

- **HOP-010** Hop MUST NOT write to durable storage or to logs anything that identifies a visitor or could single one out: no IP addresses, no user-agent strings, and no identifiers derived from them.

  Rationale: short links appear in printed and public material. The company's position is that following a link is not consent to being tracked, and the surest way to honour that is never to hold the data.
- **HOP-011** Hop sets no cookies for visitors and serves them no scripts.

## Delivery

- **HOP-020** Hop is delivered as one container image, in the OCI Image Format 1.0 or later, that serves everything on a single HTTP port and takes all its configuration from environment variables.
- **HOP-021** Durable state is kept in PostgreSQL, version 15 or later, and Hop depends on no other stateful service.
- **HOP-022** The programming language, the frameworks and the internal structure are the implementer's choice, provided that every dependency is released under a licence approved by the Open Source Initiative.
- **HOP-023** The implementer MAY assume that Hop runs behind a reverse proxy that terminates TLS and passes on the address of the original client in the `Forwarded` header defined by RFC 7239.
- **HOP-024** `GET /healthz` answers `200` when Hop can reach its database and `503` when it cannot, and is never rate limited.

## Conventions

- **HOP-030** Every time that crosses an interface is in UTC and is written as RFC 3339 defines, for example `2026-03-01T09:30:00Z`.
- **HOP-031** Text shown to people is in English.
- **HOP-032** Every page that Hop serves to a person meets WCAG 2.2 at level AA.
- **HOP-033** TBD: which languages besides English the dashboard needs. Until this is decided, all text shown to people is kept where it can be translated without changing code.
