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
| IDs that are names | `REDIRECT-active-302` and `LIMIT-refuse-at-limit` say which module they belong to and what they are about |
| Requirements for the whole product | `HOP-no-visitor-data` (privacy) and `HOP-container-image` (delivery) are in the root module, so they apply to every module |
| A narrow Scope and a wide one | `manage/api` covers almost everything. `manage/dashboard` leaves the visual design and the wording to the builder |
| A choice left to the builder, with limits | `links` leaves slug generation to the builder, but `LINKS-generated-slug-length`, `LINKS-generated-slug-characters` and `LINKS-generated-slug-unguessable` constrain the result |
| Requirements with a `When` column | The responses in `redirect` (such as `REDIRECT-active-302`), the error codes in `manage/api` (such as `API-slug-taken`), and the states in `links` (such as `LINKS-expired-state`) |
| Requirements that forbid something | `LINKS-never-deleted` ("A link is never deleted") and `HOP-no-visitor-cookies`, each in the group for its subject |
| Scenarios in the same table as the requirements they test | `API-duplicate-slug` under Error codes in `manage/api`, and `LIMIT-fourth-request-refused` in `rate-limit` |
| Text and examples under Requirements | The `429` response in `rate-limit`, and the error body under Errors in `manage/api` |
| Reasons in a separate section | The Why sections. For example, `REDIRECT-active-302` explains why a redirect is a `302`, and `HOP-no-visitor-data` explains why Hop stores nothing about visitors |
| A reference to a term | `API-serves-contract` links to the term `API-contract` (the contract) |
| A requirement that a person must judge | `DASHBOARD-first-link-in-one-minute`. `DASHBOARD-first-link-judge` says who judges it and how, as `HOP-human-judged-rows` requires |
| An assumption the builder can rely on | `HOP-reverse-proxy`: Hop runs behind a reverse proxy |
| Open questions | `LINKS-change-target`, `MANAGE-script-tokens` and `STATS-referrer` |
| A data file used directly by the software | `LINKS-reserved-slugs` and `reserved-slugs.txt` |
| A data file of test cases | `LINKS-target-cases` and `target-cases.csv` |
| An API contract as an exhibit | `API-serves-contract` and `openapi.yaml`. The term `API-contract` says which parts of the file must be met |
| An image, of which only some aspects must be met | `DASHBOARD-link-list-first`, `DASHBOARD-wireframe-not-binding` and `DASHBOARD-wireframe-regions`, with `link-list.svg` |
| A reusable module with settings | `rate-limit` defines its settings as terms (`LIMIT-limit`, `LIMIT-window`, `LIMIT-client` and `LIMIT-headers`). `REDIRECT-rate-limit-settings` and `API-rate-limit-settings` each give values for them |
| A requirement that names its exceptions | `REDIRECT-responses-apply` names `REDIRECT-database-down-503` and `LIMIT-refuse-at-limit` as exceptions, so the three rows do not conflict |
| A retired ID | `LINKS-slug-mixed-case` is listed under `retired` in the front matter of `links/SPEC.md`. It is never reused |
| A draft module | `qr-codes/`. It adds no requirements and is not built |

## Run the CLI on it

Run `npm install` at the top of the repository, then:

```sh
npm run spec-spec -- check examples/hop         # validate the spec
npm run spec-spec -- show API examples/hop      # print every requirement that applies to the API
npm run spec-spec -- build out examples/hop     # write the whole spec as one file into out/
```

`show` prints what `references` is for. To work on the API, a builder needs only `manage/api`, its parent modules, and the rows it references in `links` and `rate-limit`.
