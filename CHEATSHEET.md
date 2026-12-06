# Spec Spec cheat sheet

What to ask your agent for. Each prompt is a starting point: replace the parts in `<angle brackets>`.

## Set up, once per project

1. **Give your agent the guide.** Copy [GUIDE.md](GUIDE.md), which is also a file in each release, into your repository, for example as `docs/spec-spec-guide.md`. It is the standard on one page, and the prompts below lean on it.
2. **Tell your agent about it.** Add this to its instruction file (`AGENTS.md`, `CLAUDE.md` or the like):

   ```markdown
   ## Spec

   The spec for this project is in `spec/` and follows the Spec Spec, version 0.1.
   Before you read or change it, read `docs/spec-spec-guide.md`.

   - The spec says what the software must be. Change the spec first, then the code.
   - Never edit the spec to match the code. Propose the change and ask me.
   - Cite row IDs, such as `PAY-012`, in tests, commit messages and questions.
   - Run `spec-spec fix` after every change to the spec.
   - Where the spec is silent, look at Scope: ask me about what it Covers.
   ```

3. **Install the spec-spec CLI.** Each [release](https://github.com/chickens/spec-spec/releases) has it as one file for macOS, Linux and Windows, which needs nothing else installed:

   ```sh
   gh release download --repo chickens/spec-spec --pattern install.sh --output - | sh
   ```

   That puts it in `~/.local/bin`. With Node 22.18 or later you can install the npm package from the release instead:

   ```sh
   gh release download --repo chickens/spec-spec --pattern 'spec-spec-*.tgz'
   npm install --global ./spec-spec-*.tgz
   ```

Then start with **A new project** or **Code you already have**.

## Start

### A new project

```text
Let's write a spec for <what you are building>, in spec/. Follow "Writing a
spec with someone" in the guide. Interview me, one question at a time: first
the purpose, then the areas of the product as modules with an intent each.
Write a row only for what I have decided, and an open question for what I have
not. Run `spec-spec fix` as you go, and finish with the open questions.
```

You get a valid spec from the first answer, and a list of what is still open.

### An idea you are still weighing

```text
I'm thinking about <idea>. Don't write requirements yet. Sketch it as modules,
each with a key, a title and an intent, and under each the questions I would
have to answer before it could be built. Say what each module's Scope would
decide, and what it would leave.
```

When the sketch is right: `Add it to the spec as draft modules.` A draft binds nothing and is not built.

### Code you already have

```text
Write a spec for this codebase in spec/. Follow "Writing a spec for software
that already exists" in the guide. First show me the module tree, with intents
only, and wait. Then take <area> first: write rows for what is plainly
intended, and for anything whose intent you cannot tell, write an open question
that leaves the behaviour as it is. Change no code. Finish with the open
questions for me to answer.
```

You get a proposal. Nothing in it binds until you accept it, and whatever it does not mention stays as it is.

## Build

### Build from the spec

```text
Build <module KEY, or everything in force> from spec/. Follow "Building from a
spec" in the guide. Read what `spec-spec show <KEY>` prints first.
Cite row IDs in the tests you write, and write a test for every scenario. Do
not edit the spec. Record in <docs/spec-log.md> every decision the spec left to
you outside its Scope, and every conflict you find. Finish with what you built,
row by row, and your questions for me.
```

### Change something

```text
I want <change>. Change the spec first: show me the diff to spec/ and wait.
Keep existing IDs, give new rows new numbers, and retire the IDs of rows you
remove. When I approve, build it and update the tests that cite the rows you
touched.
```

### Fix a bug

```text
<What happens, and what you expected.> First tell me what the spec says should
happen, with IDs. If the software breaks a row, fix the software and add
a test that cites it. If the spec is silent or wrong, stop and propose a
change to the spec.
```

### Check the code against the spec

```text
Compare the code with <module KEY> in spec/. For each row in force, say
whether it is met (and by which test or code), not met, or impossible to tell.
Start from `spec-spec coverage <src and tests>`, which lists the rows nothing cites.
Then list what the software does in this area that the spec does not call for.
Change nothing.
```

## Maintain the spec

### Review a change

```text
Review the changes to spec/ on <branch>. Follow "Changing a spec" in the guide.
Start from `spec-spec diff <main>`, which lists them by ID.
Go row by row: added, removed, reworded. Single out anything that changes
what binds in a few characters: a status, a Scope row, a reworded row that kept
its ID, an open question that became a requirement. For each, say which modules
are below it and which rows reference it. Run `spec-spec check`.
```

### Answer the open questions

```text
Run `spec-spec outline` and take me through the open questions, one at a
time: what is undecided, the options, and what each would mean for the
software. When I decide, write the decision as requirements, with my reason
under Why, remove the question, and retire its ID.
```

### Keep what the agent decided

```text
Go through <docs/spec-log.md>. For each gap you settled, ask me whether to
keep your answer. Write the ones I keep into the spec as rows, in the modules
they belong to. For the ones I don't care about, add the matter to Leaves.
```

### Tighten an area

```text
Make <module KEY> exact. List what it leaves unsaid that a user or another
system could notice, and ask me each one. Write my answers as requirements and
must-nots, with scenarios for the edge cases, and add what is now settled to Covers
in its Scope.
```

### Ask the spec a question

```text
What does the spec say about <topic>? Answer from spec/ only, citing IDs.
Say where it is silent, and what Scope says to do there.
```

### Move to a new version of the standard

```text
Our spec follows Spec Spec <0.1>. Read version <0.2> of the standard, in the
Spec Spec repository, and list what affects us.
Propose the edits, change `spec-spec` in our root, replace our copy of the
guide, and run `spec-spec check`.
```

The root names the version a spec follows, so nothing changes until you move it.

## Commands

```sh
spec-spec check          # does the spec follow the standard?
spec-spec fix            # number new rows, write anchors, links and references, then check
spec-spec outline        # the module tree, and every open question
spec-spec show PAY       # everything that binds one module: hand this to an agent
spec-spec closure PAY    # the files to read for work on one module
spec-spec coverage src   # where code and tests cite rows, and the rows nothing cites
spec-spec diff main      # what changed since a git revision, row by row
spec-spec compile out    # the whole spec as one Markdown file, with its exhibits
spec-spec export         # the whole spec as JSON
```

Run them from your repository: they find `spec/` themselves.

## The format at a glance

| You write | It means |
| --- | --- |
| A directory with a `SPEC.md` | A module: one area of the product. It is bound by the modules above it. |
| `key: PAY` | The module's key, a short word. Every ID in the module starts with it. |
| `references: [SHOP, CART]` | The other modules this file references, like imports at the top of a source file. |
| The paragraph under the `#` title | The intent. It settles the choices that the rows leave. |
| `## Scope`, with `Covers` and `Leaves` | Where the spec is silent: ask about what it covers, choose freely what it leaves, and choose and record the rest. |
| `## Terms`, row `PAY-T01` | A word with a fixed meaning in this module and the ones below it. |
| `## Requirements`, row `PAY-012` | Something that must be true. The table is `ID`, `Requirement`, with a `When` column between them where rows hold under a condition. |
| `## Must not`, row `PAY-N01` | Something that never happens, in any situation, written as a full sentence: "A card number is never stored". |
| `## Why` | A reason for a row. It explains and does not bind. |
| `## Scenarios`, row `PAY-S01` | A worked case: given, when, expected, and the rows it exercises. |
| `## Open questions`, row `PAY-Q01` | Undecided. The agent does what `Until decided` says. |
| `[CART-004]` | A reference, and a link, to that row. `[CART]` references a module. |
| `status: draft` | Not in force. Nothing in it is built. |
| `retired: [PAY-007]` | IDs of rows that were removed. They are never used again. |
| `exhibits/` | Images, schemas and data. They bind only as far as the row that links to them says. |

Everything that binds is a table row, with at most 200 characters to a cell. You write the rows, with `?` for a new ID; `spec-spec fix` numbers them and writes the anchors and links.

More: the [guide](GUIDE.md), a [worked example](examples/hop/README.md), and the [standard](spec/SPEC.md).
