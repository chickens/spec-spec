# Hop: an example spec

Hop is a fictional link shortener. Its spec takes about twenty minutes to read and uses every feature of the [Spec Spec](../../spec/SPEC.md). This file is a guide to the example. It is not part of the spec. The spec starts at [SPEC.md](SPEC.md).

## Modules

```text
hop/
├── SPEC.md                  HOP        requirements for the whole product
├── links/                   LINKS      what a link is
│   └── exhibits/                   reserved slugs, test cases for targets
├── redirect/                REDIRECT   what visitors get
├── manage/                  MANAGE     requirements shared by the API and the dashboard
│   ├── api/                 API        the HTTP contract
│   │   └── exhibits/               the OpenAPI document
│   └── dashboard/           DASHBOARD  the web interface
│       └── exhibits/               a wireframe
├── stats/                   STATS      counting visits
├── rate-limit/              LIMIT      a limiter with settings, used by two modules
└── qr-codes/                QR         a draft, not built
```

## Where to find each feature

| Feature | Where Hop uses it |
| --- | --- |
| Instructions for readers who do not know the standard | The `How to read this spec` section in the root module. The CLI generates it |
| Description | The first paragraph of every `SPEC.md` |
| Keys that are words | `REDIRECT-001` and `LIMIT-002` show which module they belong to |
| Requirements for the whole product | `HOP-N01` (privacy) and `HOP-001` (delivery) are in the root module, so they apply to every module |
| A narrow Scope and a wide one | `manage/api` covers almost everything. `manage/dashboard` leaves the visual design and the wording to the builder |
| A choice left to the builder, with limits | `links` leaves slug generation to the builder, but `LINKS-019` to `LINKS-021` constrain the result |
| Requirements with a `When` column | The responses `REDIRECT-001` to `REDIRECT-004`, the error codes `API-014` to `API-024`, and the states `LINKS-008` to `LINKS-010` |
| Must-nots written as full sentences | `LINKS-N01` ("A link is never deleted") and `HOP-N02` |
| Scenarios that list the rows they test | `API-S01` to `API-S04`, and `LIMIT-S01` |
| Reasons in a separate section | The Why sections. For example, `REDIRECT-001` explains why a redirect is a `302`, and `HOP-N01` explains why Hop stores nothing about visitors |
| A reference to a term | `API-001` links to the term `API-T01` (the contract) |
| A requirement that a person must judge | `DASHBOARD-012`. `DASHBOARD-015` says who judges it and how, as `HOP-021` requires |
| An assumption the builder can rely on | `HOP-006`: Hop runs behind a reverse proxy |
| Open questions | `LINKS-Q01`, `MANAGE-Q01` and `STATS-Q01` |
| A data file used directly by the software | `LINKS-016` and `reserved-slugs.txt` |
| A data file of test cases | `LINKS-028` and `target-cases.csv` |
| An API contract as an exhibit | `API-001` and `openapi.yaml`. The term `API-T01` says which parts of the file must be met |
| An image, of which only some aspects must be met | `DASHBOARD-002`, `DASHBOARD-003` and `DASHBOARD-014`, with `link-list.svg` |
| A reusable module with settings | `rate-limit` defines its settings as terms (`LIMIT-T03` to `LIMIT-T06`). `REDIRECT-014` and `API-025` each give values for them |
| A requirement that names its exceptions | `REDIRECT-005` names `REDIRECT-013` and `LIMIT-002` as exceptions, so the three rows do not conflict |
| A retired ID | `LINKS-012` is listed under `retired` in the front matter of `links/SPEC.md`. It is never reused |
| A draft module | `qr-codes/`. It adds no requirements and is not built |

## Run the CLI on it

Run `npm install` at the top of the repository, then:

```sh
npm run spec-spec -- check examples/hop         # validate the spec
npm run spec-spec -- outline examples/hop       # print the module tree and the open questions
npm run spec-spec -- show API examples/hop      # print every requirement that applies to the API
npm run spec-spec -- closure API examples/hop   # list the files needed to work on the API
```

The last two commands show what `references` is for. To work on the API, a builder needs only `manage/api`, its parent modules, and the rows it references in `links` and `rate-limit`.
