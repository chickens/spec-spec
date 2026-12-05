---
key: STRUCT
uses: [STMT, SEM, REUSE]
---

# Structure

How a spec is laid out as files: which directories are modules, which files are documents and exhibits, and what each module declares about itself. All of it can be decided from file names and front matter.

## Modules

- **STRUCT-001** A *module* is a directory that directly contains a file named exactly `SPEC.md`, its *entry document*.
- **STRUCT-002** A *root* is a module whose front matter has the field `spec-spec`. A *spec* is one root and every module in the tree below it, apart from nested roots (STRUCT-003).
- **STRUCT-003** A root below another module starts a separate spec: neither it nor anything below it is part of the enclosing spec.
- **STRUCT-004** The root has no parent. Any other module's *parent* is the nearest module above it in the directory tree; the directories between need not be modules. A module's *ancestors* are its parent, its parent's parent and so on up to the root, and it is a *descendant* of each.
- **STRUCT-005** A module's *path* is its directory relative to the root's, written with `/`; the root's is `.`. Paths are for display only. Keys and IDs contain none, so a module can move without breaking a reference.

Moving a module does change its ancestors, and so what it inherits ([Meaning](../meaning/SPEC.md)).

```text
spec/                         root                     path "."
├── SPEC.md                   entry document of the root
├── glossary.spec.md          a further document of the root
├── exhibits/                 exhibits of the root
│   └── brand-colours.json
├── billing/                  module                   path "billing"
│   ├── SPEC.md
│   ├── exhibits/
│   │   └── invoice-sample.pdf
│   └── tax/                  module                   path "billing/tax"
│       └── SPEC.md
└── shared/                   not a module: it has no SPEC.md
    └── rate-limit/           module                   path "shared/rate-limit"
        └── SPEC.md
```

## Files

- **STRUCT-010** A module's *documents* are its entry document and every other file directly in its directory whose name ends in `.spec.md`. They are read in that order, the others by file name in ascending code-point order.
- **STRUCT-011** A document is UTF-8 Markdown: CommonMark 0.31.2, with tables as in GitHub Flavored Markdown 0.29-gfm. Binding content MUST NOT depend on other Markdown extensions or on raw HTML. Headings MUST begin with `#` and not be underlined, so that each is found by reading one line.
- **STRUCT-012** A module's *exhibits* are the files, at any depth, in the `exhibits` directory directly inside its directory. This overrides STRUCT-001: that directory is not a module, and nothing inside it is a module or a document.
- **STRUCT-013** A file whose name ends in `.spec.md` MUST be directly in a module's directory, unless it is an exhibit.
- **STRUCT-014** No other file is part of a spec, so a spec's files can be told by path alone: `SPEC.md`, `*.spec.md`, and everything under `exhibits/`.
- **STRUCT-015** An exhibit MAY be of any type. Open text formats such as SVG, CSV, JSON and YAML SHOULD be preferred, because changes to them can be reviewed line by line. An exhibit made from an editable source SHOULD have that source beside it.
- **STRUCT-016** Every exhibit MUST be present in a checkout of the repository at the spec's revision, directly or through large-file support.
- **STRUCT-017** A spec MUST NOT contain secrets, and its exhibits SHOULD NOT contain personal data about real people.
- **STRUCT-018** A relative link in a document MUST lead to a file that exists at the same revision.

## Front matter

- **STRUCT-020** An entry document MUST begin with *front matter*: a line of `---`, then YAML 1.2, then a line of `---`.

### STRUCT-021 Fields

The parsed front matter MUST be a mapping valid against the JSON Schema (draft 2020-12) in [front-matter.schema.json](exhibits/front-matter.schema.json), every keyword of which binds. The table summarises the fields; the statement cited beside each defines it.

| Field | Value | Meaning |
| --- | --- | --- |
| `spec-spec` | string, `MAJOR.MINOR` | Root only. Makes the module a root (STRUCT-002) and names the version of this standard the spec follows (CORE-031). |
| `key` | string | The module's key (STRUCT-022). Required. |
| `status` | `active`, `draft` or `retired` | Whether the module is in force (SEM-001). Default `active`. |
| `latitude` | `open` or `closed` | How silence is treated (SEM-032, SEM-033). Inherited; `open` if no ancestor sets it. |
| `owners` | list of strings | Who has authority over the module (SEM-050). Inherited. |
| `uses` | list of keys | The modules, other than ancestors and descendants, that the module depends on (STMT-043). |
| `version` | string | The version of the module's content (REUSE-004). Required in a portable module. |
| `portable` | `true` or `false` | Whether the module is written to be copied (REUSE-001). Default `false`. |
| `origin` | string | Where a copied module came from (REUSE-010). |
| `retired` | list of IDs | The IDs of statements removed from the module (STMT-005). |

- **STRUCT-022** A `key` is two to ten characters, an upper-case letter then upper-case letters and digits, and MUST be unique in the spec. It SHOULD NOT read, with a hyphen and a number after it, as some well-known identifier, as `UTF`, `SHA` and `ISO` would.
- **STRUCT-023** Front matter MAY contain other fields, each a string, a boolean or a list of strings. Names beginning with `x-` will never be defined by this standard and SHOULD be used for them.
- **STRUCT-024** Front matter SHOULD use only `name: value` lines and lists written as `[a, b]` or with one `- item` per line, so that the simplest parser reads it as a YAML parser would. A value that YAML would read as a number, such as the version `1.0`, MUST be quoted.
- **STRUCT-025** Front matter in a document that is not an entry document has no meaning.

## Title and purpose

- **STRUCT-030** After its front matter, an entry document MUST continue with a level-1 heading, the module's *title*, and then its *purpose*: prose that says what part of the software the module covers and what that part is for. The purpose ends at the next heading or the first statement.
- **STRUCT-031** A purpose MUST make sense to a reader who has read only the purposes of the module's ancestors, and SHOULD take under a minute to read.
- **STRUCT-032** A key, a title and a purpose make a complete module. Everything else is added only as far as the author wants to constrain the implementer.
- **STRUCT-033** A root's entry document SHOULD include, under the heading `How to read this spec`, a notice for readers who do not know this standard: that the spec follows it, at which version, and how it is read. The section in [reading-notice.md](exhibits/reading-notice.md) can be copied as it stands; its wording does not bind.

## Layout

Two layouts are common. The spec has its own directory, conventionally `spec/`, and survives a reorganisation of the code; or the root is the repository root, and each `SPEC.md` sits beside the code it describes.

- **STRUCT-040** Where a spec lives in its repository, apart from the code or beside it, is the author's choice.
- **STRUCT-041** The module tree SHOULD follow the lasting areas of the product, not the present shape of its code or teams, which change more often.
- **STRUCT-042** An entry document SHOULD link to each child module's entry document and to each further document of its own module, so that the tree can be walked from the root.
- **STRUCT-043** A document SHOULD be readable in one sitting: about 400 lines at most. A module that outgrows this is split into further documents or child modules.
