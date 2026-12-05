# Hop: an example spec

Hop is a made-up link shortener. Its spec is small enough to read in twenty minutes and uses most parts of the [Spec Spec](../../spec/SPEC.md). This file is a reading guide; it is not part of the spec, which begins at [SPEC.md](SPEC.md).

## The tree

```text
hop/
├── SPEC.md                  HOP    the product, its vocabulary, rules for every area
├── quality.spec.md                 a second document of the root: what "done" means
├── links/                   LINK   what a link is                        closed
│   └── exhibits/                   reserved slugs, test cases for targets
├── redirect/                RDR    what visitors get                     closed
├── manage/                  MNG    what is true of both ways of managing links
│   ├── api/                 API    the HTTP contract                     closed
│   │   └── exhibits/               the OpenAPI document
│   └── dashboard/           DASH   the web interface                     open
│       └── exhibits/               a wireframe
├── analytics/               STAT   counting visits                       open
├── rate-limit/              RL     copied in from elsewhere              closed, portable
└── qr-codes/                QR     an idea, not yet in force             draft
```

## What to look for

| Feature of the standard | Where Hop uses it |
| --- | --- |
| A notice for readers new to the standard | `How to read this spec`, in the root. |
| A purpose that stands on its own | The first paragraph of every `SPEC.md`. |
| Rules for the whole product | `HOP-010` on privacy and `HOP-020` on delivery, in the root; every area inherits them. |
| A module that spans several files | The root continues in `quality.spec.md`. |
| Closed and open areas side by side | `manage/api` is `closed`: anything unspecified has to be asked about. `manage/dashboard` inherits `open` from the root: the implementer decides and records. |
| A freedom handed over inside a closed module | `LINK-014`: how slugs are generated is the implementer's choice, within three limits. |
| Sub-statements as checkable cases | `RL-011.1` and `API-030.1`, written as "Given … when … then …". |
| Statements as table rows | `RDR-001.1` to `RDR-001.4`, and the error table under `API-010`. |
| A requirement that needs a human judge | `DASH-010` names who judges it and how. |
| A premise the implementer may rely on | `HOP-023`: Hop runs behind a reverse proxy. |
| Known gaps, with interim direction | `LINK-030`, `STAT-020` and `MNG-013`. |
| A known gap with none | `STAT-021`: nothing is built until the owners decide. |
| A data exhibit used as it stands | `LINK-013` and `reserved-slugs.txt`. |
| A data exhibit as test cases | `LINK-024` and `target-cases.csv`. |
| A contract as an exhibit | `API-001` and `openapi.yaml`, with a sentence on what binds. |
| An image, binding only in part | `DASH-002` and `link-list.svg`: the regions bind, the styling does not. |
| A diagram as context | The state diagram in `links/SPEC.md`: it illustrates `LINK-002` and binds nothing. |
| A module copied from another spec | `rate-limit/`: `portable: true`, a version, an origin, and parameters. |
| Setting a copied module's parameters | `RDR-020` and `API-020` each set `limit`, `window` and the client for their own surface. |
| A rule that names its exceptions | `RDR-001` gives way to `RDR-013` and `RL-011`, so they do not conflict with it. |
| Overriding one statement of a copied module | `RDR-021` overrides `RL-012` for redirects, without editing the copy. |
| A retired ID | `LINK-012`, listed in the front matter of `links/SPEC.md` and never reused. |
| A draft module | `qr-codes/`: readable, binding on nobody, and not to be built. |
| Reasons beside rules | The `Rationale:` asides under `HOP-010`, `LINK-003`, `RDR-001` and `RDR-021`. |

## Trying the tools on it

From the top of the repository, after `npm install`:

```sh
npm run spec-spec -- check examples/hop         # check that the spec conforms
npm run spec-spec -- outline examples/hop       # the module tree, with latitude, owners and what is undecided
npm run spec-spec -- closure API examples/hop   # what to read for work on the API
```

The last command shows local reasoning at work: to work on the API, an implementer needs the root, `manage/`, `links/`, `analytics/`, `rate-limit/` and `manage/api/` itself, and opens the rest only where a citation leads there.
