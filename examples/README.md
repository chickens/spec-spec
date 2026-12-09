# Hop: an example spec

Hop is a fictional link shortener. Its spec takes about twenty minutes to read and uses every component of the [Spec Spec](../spec/SPEC.md). This file is a guide to the example. The spec is the folder [hop/spec/](hop/spec/SPEC.md), and starts at [hop/spec/SPEC.md](hop/spec/SPEC.md). Beside it, [hop/src/](hop/src/redirect.ts) holds a small part of the code, to show [how code cites the spec](#the-code).

## Modules

```text
hop/
├── spec/
│   ├── SPEC.md                          the index: what Hop is, the contents and the specification info
│   ├── product.md            HOP        requirements for the whole product
│   ├── links.md              LINKS      what a link is
│   ├── redirect.md           REDIRECT   what visitors get
│   ├── rate-limit.md         LIMIT      a limiter with settings, used by two modules
│   ├── stats.md              STATS      counting visits
│   ├── manage.md             MANAGE     requirements shared by the API and the dashboard
│   ├── manage/
│   │   ├── api.md            API        the HTTP contract
│   │   └── dashboard.md      DASHBOARD  the web interface
│   └── assets/                          reserved slugs, test cases, the OpenAPI document, a wireframe
└── src/                                 a small part of the code and its tests, which cite the spec
```

The file names and the `manage/` subdirectory are a choice. A module is any file that the index, `SPEC.md`, links to under `Contents`, wherever it is. The headings inside each module are a choice too.

## Where to find each feature

| Feature | Where Hop uses it |
| --- | --- |
| Contents and specification info | `SPEC.md` lists the modules under `Contents`, and names the version of the standard under `Specification info` |
| A paragraph that says what the module is for | The first paragraph of every module |
| Sections by subject | `links.md` has a section each for Fields, States, Slugs, Generated slugs, Targets and Lifetime. Each holds its explanation, its requirements, the reasons for them and its open questions |
| Headings at more than one level | `manage/api.md` puts Error codes under Errors, and Listing links and Creating a link under Operations |
| Terms beside the text that uses them | `rate-limit.md` defines its settings under Settings and the limiter under Counting and refusing. `redirect.md` defines the two pages under Pages |
| Terms in a section of their own | `product.md` holds the words that every module uses under Terms |
| An ordinary table and an image in the text | The table of states under States in `links.md`, and the wireframe under The first screen in `manage/dashboard.md`. They explain, and add no requirements |
| A diagram written as text | The states of a link under States in `links.md`, and how a redirect request is answered under Responses in `redirect.md`. Each is a Mermaid code block, which GitHub draws and an agent reads as text |
| IDs that are names | `REDIRECT-active-302` and `LIMIT-refuse-at-limit` say which module they belong to and what they are about |
| Requirements for the whole product | `HOP-no-visitor-data` (privacy) and `HOP-container-image` (delivery) are in `product.md`, a module like any other. Modules that rely on its rows reference them |
| A narrow Scope and a wide one | `manage/api.md` covers almost everything. `manage/dashboard.md` leaves the visual design and the wording to the builder |
| A Scope for one section | Generated slugs in `links.md` ends with its own Scope, which applies to that section only. The Scope under the title of `links.md` applies to the whole module |
| A choice left to the builder, with limits | The Scope of Generated slugs in `links.md` leaves slug generation to the builder, but `LINKS-generated-slug-length`, `LINKS-generated-slug-characters` and `LINKS-generated-slug-unguessable` constrain the result |
| Requirements that apply in one case | The responses in `redirect.md` (such as `REDIRECT-active-302`), the error codes in `manage/api.md` (such as `API-slug-taken`), and the states in `links.md` (such as `LINKS-expired-state`) |
| Requirements that forbid something | `LINKS-never-deleted` ("A link is never deleted") and `HOP-no-visitor-cookies`, each in the section for its subject |
| Concrete cases in the same table as the requirements they are cases of | `API-duplicate-slug` under Error codes in `manage/api.md`, and `LIMIT-fourth-request-refused` in `rate-limit.md` |
| Text and examples beside the requirements | The `429` response in `rate-limit.md`, and the error body under Errors in `manage/api.md` |
| Reasons | The sentence after a table that ends "This is the reason for" and a reference. For example, Responses in `redirect.md` says why a redirect is a `302`, and Privacy in `product.md` says why Hop stores nothing about visitors |
| A reference to a term | A row references a term where it relies on the term's meaning. `API-serves-contract` links to the term `API-contract` (the contract) in its own module. `LINKS-owner-field` links to the term `HOP-member` in `product.md` |
| A reference to a row | `REDIRECT-active-302` links to `LINKS-active-state`, which says when a link is active, and to `LINKS-target-stored-as-given` |
| A requirement that a person must judge | `DASHBOARD-first-link-in-one-minute`. `DASHBOARD-first-link-judge` says who judges it and how, as `HOP-human-judged-rows` requires |
| An assumption the builder can rely on | `HOP-reverse-proxy`: Hop runs behind a reverse proxy |
| Open questions, in the section they are about | `LINKS-change-target` under Targets, `MANAGE-script-tokens` under Access, and `STATS-referrer` under Counting |
| A list of references that a reader can see | The `References` section at the end of each module that uses another, such as `manage/api.md`. `spec-spec format` writes it |
| A module that uses no other | `rate-limit.md` references only its own rows, so it has no `References` section, and it can be copied into another spec as it is |
| Link definitions as imports | The link definitions at the end of `manage/api.md` name each row it uses from `product.md`, `links.md`, `manage.md` and `rate-limit.md` |
| A link to a whole module | `REDIRECT-rate-limit-settings` links to `rate-limit.md` |
| A data file used directly by the software | `LINKS-reserved-slugs` and `reserved-slugs.txt` |
| A data file of test cases | `LINKS-target-cases` and `target-cases.csv` |
| An API contract as an asset | `API-serves-contract` and `openapi.yaml`. The term `API-contract` says which parts of the file must be met |
| An image, of which only some aspects must be met | `DASHBOARD-link-list-first`, `DASHBOARD-wireframe-not-binding` and `DASHBOARD-wireframe-regions`, with `link-list.svg` |
| A reusable module with settings | `rate-limit.md` defines its settings as terms (`LIMIT-limit`, `LIMIT-window`, `LIMIT-client` and `LIMIT-headers`). `REDIRECT-rate-limit-settings` and `API-rate-limit-settings` each give values for them |
| A requirement that names its exceptions | `REDIRECT-responses-apply` names `REDIRECT-database-down-503` and `LIMIT-refuse-at-limit` as exceptions, so the three rows do not conflict |

## The code

[hop/src/](hop/src/redirect.ts) implements a small part of Hop: the states of a link, the rules for a slug, and the answers to a redirect request. It is there to show how code cites the spec, and it is not a working link shortener.

Code cites a row by writing its ID in a comment directly above the function or block that meets it:

```ts
// REDIRECT-gone-410
if (stateOf(link, now) !== "active") return { status: 410, headers: { "Cache-Control": "no-store" }, page: page("gone") };
```

A test cites the row it checks in its name:

```ts
test("REDIRECT-gone-410: an expired or disabled link answers 410 with the gone page", () => {
```

`spec-spec coverage` then lists each requirement with the places that cite it. It marks the places that are in tests, the requirements that nothing cites, and the ones that code cites but no test does:

```text
REDIRECT-gone-410  When the method is `GET` or `HEAD`, and the link ([REDIRECT-the-link]) is expired ...
  src/redirect.test.ts:21  (test)
  src/redirect.ts:37
REDIRECT-root-to-app  A `GET` request for the path `/` is answered with a `302` to `/app/`
  (not cited)
LINKS-slug-field  A link ([HOP-link]) has a `slug`: the slug ([HOP-slug]) of the link
  src/links.ts:4
  (no test)
```

Where the code does not meet a row, it says so with a mark after the ID, and the reason on the same line. The example has no database, so one row of the Redirect module cannot be met:

```ts
// REDIRECT-database-down-503 (not met): this example has no database, so `find` cannot fail
```

`coverage` lists that row with the place and the reason, apart from the rows that nothing cites, and counts it in its last line:

```text
REDIRECT-database-down-503  When Hop cannot reach its database to learn the state of a link, Hop answers `503` with `Retry-After: 5` and no body
  src/redirect.ts:23  (not met) this example has no database, so `find` cannot fail
```

Hop's index says which files hold its tests, with the setting `tests` under `Specification info`. Without the setting, the usual names of test files apply, and `*.test.ts` is one of them.

A citation is a claim that the code meets the row, and the test is the evidence. The VS Code extension shows the same places in its tree, under each row.

## Run the CLI on it

Run `npm install` at the top of the repository, then:

```sh
npm run spec-spec -- check examples/hop/spec         # validate the spec
npm run spec-spec -- show API examples/hop/spec      # print every requirement that applies to the API
npm run spec-spec -- build out examples/hop/spec     # write the whole spec as one file into out/
cd examples/hop && node ../../packages/spec-spec/src/cli.ts coverage src   # list each requirement with the code and tests that cite it
cd examples/hop && node ../../packages/spec-spec/src/cli.ts coverage src --no-test   # list only the requirements that code cites and no test does
cd examples/hop && node ../../packages/spec-spec/src/cli.ts coverage src --not-met   # list only the requirements that the code marks as not met
cd examples/hop && node ../../packages/spec-spec/src/cli.ts diff HEAD src            # list the rows that changed since the last commit, with the code that cites them
node --test "examples/hop/src/*.test.ts"             # run the tests of the example code
```

`show` prints, under `Uses`, the modules that a module depends on. To work on the API, a builder needs only `manage/api.md` and the rows it references in `product.md`, `links.md`, `manage.md` and `rate-limit.md`.
