---
key: STRUCT
uses: [STMT, SEM, REUSE]
---

# Structure

How a spec is laid out as files: which directories are modules, which files are documents and exhibits, and what each module declares about itself. Everything in this module can be decided from file names and front matter, without reading a word of prose.

## Modules

- **STRUCT-001** A directory is a *module* if and only if it directly contains a file named `SPEC.md`, spelled exactly so. That file is the module's *entry document*.
- **STRUCT-002** A module whose front matter has the field `spec-spec` is a *root*. A spec is one root together with every module in the directory tree below it, except as STRUCT-003 provides.
- **STRUCT-003** A root found below another module starts a separate spec. Neither it nor anything below its directory is part of the enclosing spec.
- **STRUCT-004** The *parent* of a module other than the root is the module in the nearest enclosing directory that is a module; directories that are not modules MAY lie between the two. A module's *ancestors* are its parent, its parent's parent and so on up to the root, and a module is a *descendant* of each of its ancestors.
- **STRUCT-005** A module's *path* is the path of its directory relative to the root's directory, written with `/`; the root's path is `.`. Paths serve navigation and display only. Modules and statements are identified by keys and IDs, which contain no path, so that a module can be moved without breaking any reference to it.

Moving a module does change its ancestors, and with them what it inherits; see [Meaning](../meaning/SPEC.md).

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

- **STRUCT-010** The *documents* of a module are its entry document and every other file directly in the module's directory whose name ends in `.spec.md`. They are read in this order: the entry document, then the others in ascending order of file name, compared code point by code point.
- **STRUCT-011** A document is UTF-8 text in Markdown as CommonMark (version 0.31.2) defines it, with tables as GitHub Flavored Markdown (version 0.29-gfm) defines them. A document MUST NOT depend on any other Markdown extension, or on raw HTML, to convey binding content. Its headings MUST be written with leading `#` characters and not by underlining, so that every heading can be found by reading one line at a time.
- **STRUCT-012** The *exhibits* of a module are the files, at any depth, inside the directory named `exhibits` directly in the module's directory. Nothing inside an `exhibits` directory is a module or a document, whatever its name.
- **STRUCT-013** A file whose name ends in `.spec.md` MUST be located directly in a module's directory, unless it is an exhibit.
- **STRUCT-014** No other file is part of a spec. The files of a spec can therefore be told from their paths alone — `SPEC.md`, `*.spec.md`, and everything under `exhibits/` — which lets a repository guard exactly those files with its own review rules.
- **STRUCT-015** An exhibit MAY be of any type. Text formats with open specifications, such as SVG, CSV, JSON and YAML, SHOULD be preferred wherever they can carry the content, because changes to them can be reviewed line by line. Where an exhibit was produced from an editable source, the source SHOULD be kept beside it as a further exhibit.
- **STRUCT-016** Every exhibit MUST be present in a checkout of the repository at the revision of the spec, whether it is stored directly or through the repository's large-file support.
- **STRUCT-017** A spec is written to be copied and widely read. It MUST NOT contain credentials or other secrets, and its exhibits SHOULD NOT contain personal data about real people.
- **STRUCT-018** A link in a document whose destination is a relative path MUST lead to a file that exists at that revision of the repository.

## Front matter

- **STRUCT-020** An entry document MUST begin with *front matter*: a first line consisting of `---`, then YAML (version 1.2), then a line consisting of `---`.

### STRUCT-021 Fields

The front matter MUST be a mapping that is valid against the JSON Schema (draft 2020-12) in [front-matter.schema.json](exhibits/front-matter.schema.json). The schema describes the front matter once parsed and binds in every keyword. The table summarises the fields; each is defined by the statement cited beside it.

| Field | Value | Meaning |
| --- | --- | --- |
| `spec-spec` | string, `MAJOR.MINOR` | Makes the module a root (STRUCT-002) and names the version of this standard the spec follows (CORE-031). Present in the root only. |
| `key` | string | The module's key (STRUCT-022). Always required. |
| `status` | `active`, `draft` or `retired` | Whether the module is in force (SEM-001). Default `active`. |
| `latitude` | `open` or `closed` | How silence is treated (SEM-032, SEM-033). Inherited; `open` if no ancestor sets it. |
| `owners` | list of strings | Who has authority over the module (SEM-050). Inherited. |
| `uses` | list of keys | The modules, outside its own ancestors and descendants, that the module depends on (STMT-043). |
| `version` | string | The version of the module's content (REUSE-004). Required in a portable module. |
| `portable` | `true` or `false` | Whether the module is written to be copied (REUSE-001). Default `false`. |
| `origin` | string | Where a copied module came from (REUSE-010). |
| `retired` | list of IDs | The IDs of statements that have been removed from the module (STMT-005). |

- **STRUCT-022** A module's `key` is two to ten characters, an upper-case letter followed by upper-case letters and digits, and MUST be unique among the modules of the spec. A key SHOULD NOT be one that, followed by a hyphen and a number, reads as some other well-known identifier, such as `UTF`, `SHA` or `ISO`.
- **STRUCT-023** Front matter MAY contain fields that this standard does not define, provided that each value is a string, a boolean or a list of strings. Names beginning with `x-` will never be defined by any version of this standard and SHOULD be used for such fields.
- **STRUCT-024** Front matter SHOULD be written using only lines of the form `name: value` and lists written either as `[a, b]` or with one `- item` per line, so that the simplest parser reads it exactly as a full YAML parser would. A value that YAML would read as a number, such as the version `1.0`, MUST be quoted.
- **STRUCT-025** Front matter in a document other than an entry document has no meaning under this standard.

## Title and purpose

- **STRUCT-030** After its front matter, an entry document MUST continue with a level-1 heading, the module's *title*, and then the module's *purpose*: prose that says what part of the software the module covers and what that part is for. The purpose ends at the next heading or at the first statement, whichever comes first.
- **STRUCT-031** The purpose MUST make sense to a reader who has read the purposes of the module's ancestors and nothing else. It SHOULD take less than a minute to read.
- **STRUCT-032** A module is complete, as far as this standard is concerned, once it has a key, a title and a purpose. Statements, further documents, exhibits and child modules are added only as far as the author wants to constrain the implementer.
- **STRUCT-033** The entry document of a root SHOULD include, under a heading named `How to read this spec`, a notice for readers who do not know this standard: that the spec follows it, at which version, and how such a spec is read, in brief. The text of [reading-notice.md](exhibits/reading-notice.md) serves, and can be copied as it stands; its wording does not bind.

  Rationale: a spec will be handed to people and to models that have never seen this standard. A dozen lines at the root let them read it correctly anyway.

## Layout

Two layouts are common. In the first, the spec has a directory of its own, conventionally `spec/`, and its module tree is independent of the code. In the second, the root is the repository root and each module's `SPEC.md` sits in the source directory it describes. The first keeps working when an implementer reorganises the code; the second keeps spec and code side by side.

- **STRUCT-040** Where a spec lives in its repository, and whether its modules sit apart from the code or beside it, are the author's choice.
- **STRUCT-041** The module tree SHOULD follow the lasting divisions of the product — its areas of responsibility — rather than the present shape of its code or of the teams around it, both of which change more often than the product does.
- **STRUCT-042** An entry document SHOULD link to the entry document of each child module and to each further document of its own module, so that the whole tree can be walked by following links from the root.
- **STRUCT-043** A document SHOULD be short enough to read in one sitting: as a guide, no more than about 400 lines. A module that outgrows this is divided into further documents or into child modules.
