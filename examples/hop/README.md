# Hop: an example spec

Hop is a made-up link shortener. Its spec is small enough to read in twenty minutes and uses every part of the [Spec Spec](../../spec/SPEC.md). This file is a reading guide; it is not part of the spec, which begins at [SPEC.md](SPEC.md).

## The tree

```text
hop/
├── SPEC.md                  HOP        the product, its terms, rules for every area
├── links/                   LINKS      what a link is
│   └── exhibits/                   reserved slugs, test cases for targets
├── redirect/                REDIRECT   what visitors get
├── manage/                  MANAGE     what is true of both ways of managing links
│   ├── api/                 API        the HTTP contract
│   │   └── exhibits/               the OpenAPI document
│   └── dashboard/           DASHBOARD  the web interface
│       └── exhibits/               a wireframe
├── stats/                   STATS      counting visits
├── rate-limit/              LIMIT      a limiter with settings, used by two modules
└── qr-codes/                QR         an idea, not yet in force
```

## What to look for

| Feature of the standard | Where Hop uses it |
| --- | --- |
| A notice for readers new to the standard | `How to read this spec`, in the root, which the CLI writes |
| An intent that stands on its own | The first paragraph of every `SPEC.md` |
| Keys that are words | `REDIRECT-001` and `LIMIT-002` say where they come from |
| Rules for the whole product | `HOP-N01` on privacy and `HOP-001` on delivery, which bind every module |
| A tight scope and a loose one | `manage/api` covers nearly everything; `manage/dashboard` leaves the visual design and the wording |
| A choice left to the builder, within limits | `links` leaves how a slug is generated, within `LINKS-019` to `LINKS-021` |
| Requirements with their condition pulled out | The responses `REDIRECT-001` to `REDIRECT-004`, the error codes `API-014` to `API-024`, and the states `LINKS-008` to `LINKS-010` |
| Must-nots that read correctly alone | `LINKS-N01`, "A link is never deleted", and `HOP-N02` |
| Scenarios that name what they exercise | `API-S01` to `API-S04`, and `LIMIT-S01` |
| Reasons kept apart from rules | The Why sections: why a redirect is a `302`, under `REDIRECT-001`, and why nothing about visitors is kept, under `HOP-N01` |
| Terms that can be referenced | `API-001` links to the contract, `API-T01` |
| A requirement that needs a human judge | `DASHBOARD-012`, with `DASHBOARD-015` naming who judges it and how, as `HOP-021` requires |
| A premise the builder can rely on | `HOP-006`: Hop runs behind a reverse proxy |
| Open questions, with what to do meanwhile | `LINKS-Q01`, `MANAGE-Q01` and `STATS-Q01` |
| A data exhibit used as it stands | `LINKS-016` and `reserved-slugs.txt` |
| A data exhibit as test cases | `LINKS-028` and `target-cases.csv` |
| A contract as an exhibit | `API-001` and `openapi.yaml`, with the term `API-T01` on what binds |
| An image, binding only in part | `DASHBOARD-002`, `DASHBOARD-003` and `DASHBOARD-014`, with `link-list.svg` |
| A module with settings | `rate-limit` defines its settings as terms, `LIMIT-T03` to `LIMIT-T06`, and `REDIRECT-014` and `API-025` each set them in one row |
| A rule that names its exceptions | `REDIRECT-005` gives way to `REDIRECT-013` and `LIMIT-002`, so they do not conflict with it |
| A retired ID | `LINKS-012`, in the front matter of `links/SPEC.md` and never used again |
| A draft module | `qr-codes/`: readable, binding on nobody, and not to be built |

## Trying the CLI on it

From the top of the repository, after `npm install`:

```sh
npm run spec-spec -- check examples/hop         # check that the spec conforms
npm run spec-spec -- outline examples/hop       # the module tree and the open questions
npm run spec-spec -- show API examples/hop      # everything that binds the API
npm run spec-spec -- closure API examples/hop   # the files to read for work on the API
```

The last two show what `references` is for: for the API, a builder needs `manage/api`, the modules above it, and the rows it references in `links` and `rate-limit`, and nothing else.
