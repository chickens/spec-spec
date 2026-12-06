# Hop: an example spec

Hop is a fictional link shortener. Its spec takes about twenty minutes to read and uses every feature of the [Spec Spec](../../spec/SPEC.md). This file is a guide to the example. It is not part of the spec. The spec starts at [SPEC.md](SPEC.md).

## Modules

```text
hop/
├── SPEC.md               HOP        requirements for the whole product
├── links.md              LINKS      what a link is
├── redirect.md           REDIRECT   what visitors get
├── rate-limit.md         LIMIT      a limiter with settings, used by two modules
├── stats.md              STATS      counting visits
├── qr-codes.md           QR         a draft, not built
├── manage.md             MANAGE     requirements shared by the API and the dashboard
├── manage/
│   ├── api.md            API        the HTTP contract
│   └── dashboard.md      DASHBOARD  the web interface
└── assets/                          reserved slugs, test cases, the OpenAPI document, a wireframe
```

The file names and the `manage/` subdirectory are a choice. The CLI treats every Markdown file with front matter as a module, wherever it is.

## Where to find each feature

| Feature | Where Hop uses it |
| --- | --- |
| Instructions for readers who do not know the standard | The `How to read this spec` section in the root module. The CLI generates it |
| Description | The first paragraph of every module |
| Sections by subject | `links.md` has a section each for Fields, States, Slugs, Targets and Lifetime. Each holds its requirements, the reasons for them and its open questions |
| IDs that are names | `REDIRECT-active-302` and `LIMIT-refuse-at-limit` say which module they belong to and what they are about |
| Requirements for the whole product | `HOP-no-visitor-data` (privacy) and `HOP-container-image` (delivery) are in the root, so they apply to every module |
| A narrow Scope and a wide one | `manage/api.md` covers almost everything. `manage/dashboard.md` leaves the visual design and the wording to the builder |
| A choice left to the builder, with limits | `links.md` leaves slug generation to the builder, but `LINKS-generated-slug-length`, `LINKS-generated-slug-characters` and `LINKS-generated-slug-unguessable` constrain the result |
| Requirements with a condition under `When` | The responses in `redirect.md` (such as `REDIRECT-active-302`), the error codes in `manage/api.md` (such as `API-slug-taken`), and the states in `links.md` (such as `LINKS-expired-state`) |
| Requirements that forbid something | `LINKS-never-deleted` ("A link is never deleted") and `HOP-no-visitor-cookies`, each in the section for its subject |
| Scenarios in the same table as the requirements they test | `API-duplicate-slug` under Error codes in `manage/api.md`, and `LIMIT-fourth-request-refused` in `rate-limit.md` |
| Text and examples beside the requirements | The `429` response in `rate-limit.md`, and the error body under Errors in `manage/api.md` |
| Reasons | The sentence after a table that ends "This is the reason for" and a reference. For example, Responses in `redirect.md` says why a redirect is a `302`, and Privacy in the root says why Hop stores nothing about visitors |
| A reference to a term | `API-serves-contract` links to the term `API-contract` (the contract) |
| A requirement that a person must judge | `DASHBOARD-first-link-in-one-minute`. `DASHBOARD-first-link-judge` says who judges it and how, as `HOP-human-judged-rows` requires |
| An assumption the builder can rely on | `HOP-reverse-proxy`: Hop runs behind a reverse proxy |
| Open questions, in the section they are about | `LINKS-change-target` under Targets, `MANAGE-script-tokens` under Access, and `STATS-referrer` under Counting |
| `references` as imports | `manage/api.md` lists `../SPEC.md`, `../links.md`, `../manage.md` and `../rate-limit.md`, and references rows of those four modules only |
| A link to a whole module | `REDIRECT-rate-limit-settings` links to `rate-limit.md` |
| A data file used directly by the software | `LINKS-reserved-slugs` and `reserved-slugs.txt` |
| A data file of test cases | `LINKS-target-cases` and `target-cases.csv` |
| An API contract as an asset | `API-serves-contract` and `openapi.yaml`. The term `API-contract` says which parts of the file must be met |
| An image, of which only some aspects must be met | `DASHBOARD-link-list-first`, `DASHBOARD-wireframe-not-binding` and `DASHBOARD-wireframe-regions`, with `link-list.svg` |
| A reusable module with settings | `rate-limit.md` defines its settings as terms (`LIMIT-limit`, `LIMIT-window`, `LIMIT-client` and `LIMIT-headers`). `REDIRECT-rate-limit-settings` and `API-rate-limit-settings` each give values for them |
| A requirement that names its exceptions | `REDIRECT-responses-apply` names `REDIRECT-database-down-503` and `LIMIT-refuse-at-limit` as exceptions, so the three rows do not conflict |
| A retired ID | `LINKS-slug-mixed-case` is listed under `retired` in the front matter of `links.md`. It is never reused |
| A draft module | `qr-codes.md`. It adds no requirements and is not built |

## Run the CLI on it

Run `npm install` at the top of the repository, then:

```sh
npm run spec-spec -- check examples/hop         # validate the spec
npm run spec-spec -- show API examples/hop      # print every requirement that applies to the API
npm run spec-spec -- build out examples/hop     # write the whole spec as one file into out/
```

`show` prints what `references` is for. To work on the API, a builder needs only `manage/api.md`, the root, and the rows it references in `links.md`, `manage.md` and `rate-limit.md`.
