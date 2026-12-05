# Hop: an example spec

Hop is a made-up link shortener. Its spec is small enough to read in twenty minutes and uses every part of the [Spec Spec](../../spec/SPEC.md). This file is a reading guide; it is not part of the spec, which begins at [SPEC.md](SPEC.md).

## The tree

```text
hop/
├── SPEC.md                  HOP    the product, its terms, rules for every area
├── links/                   LINK   what a link is
│   └── exhibits/                   reserved slugs, test cases for targets
├── redirect/                RDR    what visitors get
├── manage/                  MNG    what is true of both ways of managing links
│   ├── api/                 API    the HTTP contract
│   │   └── exhibits/               the OpenAPI document
│   └── dashboard/           DASH   the web interface
│       └── exhibits/               a wireframe
├── analytics/               STAT   counting visits
├── rate-limit/              RL     a limiter with settings, used by two modules
└── qr-codes/                QR     an idea, not yet in force
```

## What to look for

| Feature of the standard | Where Hop uses it |
| --- | --- |
| A notice for readers new to the standard | `How to read this spec`, in the root |
| An intent that stands on its own | The first paragraph of every `SPEC.md` |
| Rules for the whole product | `HOP-N01` on privacy and `HOP-001` on delivery, which bind every module |
| A tight scope and a loose one | `manage/api` covers nearly everything; `manage/dashboard` leaves the visual design and the wording |
| A freedom with limits | `links` leaves how a slug is generated, within `LINK-019` to `LINK-021` |
| Requirements with their condition pulled out | The responses `RDR-001` to `RDR-004`, the error codes `API-014` to `API-024`, and the states `LINK-008` to `LINK-010` |
| Scenarios that name what they exercise | `API-S01` to `API-S04`, and `RL-S01` |
| A requirement that needs a human judge | `DASH-012`, with `DASH-015` naming who judges it and how, as `HOP-021` requires |
| A premise the builder can rely on | `HOP-006`: Hop runs behind a reverse proxy |
| Open questions, with what to do meanwhile | `LINK-Q01`, `MNG-Q01` and `STAT-Q01` |
| A data exhibit used as it stands | `LINK-016` and `reserved-slugs.txt` |
| A data exhibit as test cases | `LINK-028` and `target-cases.csv` |
| A contract as an exhibit | `API-001` and `openapi.yaml`, with a Terms row on what binds |
| An image, binding only in part | `DASH-002` and `DASH-003`, with `link-list.svg` |
| A module with settings | `rate-limit`: `RL-001` to `RL-004`, which `RDR-015` to `RDR-018` and `API-026` to `API-029` set |
| A rule that names its exceptions | `RDR-005` gives way to `RDR-013` and `RL-006`, so they do not conflict with it |
| A retired ID | `LINK-012`, in the front matter of `links/SPEC.md` and never used again |
| A draft module | `qr-codes/`: readable, binding on nobody, and not to be built |

## Trying the tool on it

From the top of the repository, after `npm install`:

```sh
npm run spec-spec -- check examples/hop         # check that the spec conforms
npm run spec-spec -- outline examples/hop       # the module tree and the open questions
npm run spec-spec -- closure API examples/hop   # what to read for work on the API
```

The last command shows `references` at work: for the API, a builder reads `manage/api`, the modules above it, and the modules it references (`links` and `rate-limit`), and nothing else.
