# Spec Spec cheat sheet

Prompts to give your agent for common tasks. Replace the parts in `<angle brackets>`.

## Set up, once per project

1. **Give your agent the guide.** Copy [GUIDE.md](GUIDE.md), which is also a file in each release, into your repository, for example as `docs/spec-spec-guide.md`. It is a one-page summary of the standard, and the prompts below refer to it.
2. **Tell your agent about it.** Add this to its instruction file (`AGENTS.md`, `CLAUDE.md` or the like):

   ```markdown
   ## Spec

   The spec for this project is in `spec/` and follows the Spec Spec, version 0.1.
   Before you read or change it, read `docs/spec-spec-guide.md`.

   - The spec says what the software must be. Change the spec first, then the code.
   - Never edit the spec to match the code. Propose the change and ask me.
   - Cite row IDs, such as `PAY-charged-once`: in a comment above the code that
     implements the row, in the name of each test that checks it, and in questions.
   - Run `spec-spec format` after every change to the spec.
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
the purpose, then the areas of the product as modules with a description each.
Write a row only for what I have decided, and an open question for what I have
not. Run `spec-spec format` as you go, and finish with the open questions.
```

The spec is valid from the first answer onwards. The agent finishes with a list of undecided questions.

### An idea you are still weighing

```text
I'm thinking about <idea>. Don't write requirements yet. Sketch it as modules,
each with a key, a title and a description, and under each the questions I would
have to answer before it could be built. Say what each module's Scope would
decide, and what it would leave.
```

When the sketch is right: `Add it to the spec as draft modules.` A draft module adds no requirements and is not built.

### Code you already have

```text
Write a spec for this codebase in spec/. Follow "Writing a spec for software
that already exists" in the guide. First show me the list of modules, with descriptions
only, and wait. Then take <area> first: write rows for what is plainly
intended. Where you cannot tell whether a behaviour is intended, write an open question
that leaves the behaviour as it is. Change no code. Finish with the open
questions for me to answer.
```

The result is a proposal. It has no effect until you accept it. Behaviour it does not mention stays unchanged.

## Build

### Build from the spec

```text
Build <module KEY, or everything in force> from spec/. Follow "Building from a
spec" in the guide. Read what `spec-spec show <KEY>` prints first.
Cite each row ID in a comment above the code that implements it and in the
name of each test that checks it. Write a test for every scenario. Do
not edit the spec. Record in <docs/spec-log.md> every decision the spec left to
you outside its Scope, and every conflict you find. Finish with what you built,
row by row, and your questions for me.
```

### Change something

```text
I want <change>. Change the spec first: show me the diff to spec/ and wait.
Keep existing IDs, give new rows new IDs, and retire the IDs of rows you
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
Judge the code against <module KEY> in spec/. Follow "Judging an implementation
against a spec" in the guide. Start from `spec-spec coverage <src and tests>`,
which lists each row with the places that cite it. For each row, read the code
at its citations and give one verdict: met, not met or cannot tell, with the
file and line that shows it. Report rows that nothing cites as not shown.
Then list what the software does in this area that the spec does not call for.
Change nothing.
```

## Maintain the spec

### Review a change

```text
Review the changes to spec/ on <branch>. Follow "Changing a spec" in the guide.
Run `spec-spec check --since <main>`, which fails if a removed row was not retired.
Go row by row: added, removed, reworded. Point out small edits that change the
requirements: a status, a Scope row, a reworded row that kept its ID, an open question
that became a requirement. For each, say which rows
reference it. Run `spec-spec check`.
```

### Answer the open questions

```text
List the open questions in spec/ and take me through them, one at a
time: what is undecided, the options, and what each would mean for the
software. When I decide, write the decision as requirements, with my reason
in the text beside them, remove the question, and retire its ID.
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
system could notice, and ask me each one. Write my answers as requirements, with
scenarios for the edge cases, and add what is now settled to Covers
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

The root module names the version the spec follows. Nothing changes until you update it.

## Commands

```sh
spec-spec check          # validate the spec
spec-spec check --since main   # also fail if a row removed since main is not in `retired`
spec-spec format         # write anchors and link definitions into the spec files, then validate
spec-spec show PAY       # print every requirement that applies to one module
spec-spec coverage src   # list each row with the places in the code and tests that cite it
spec-spec build out      # write the whole spec as one Markdown file, plus the files it links to
```

Run them from anywhere in your repository. The CLI finds `spec/` itself.

## The format at a glance

| You write | It means |
| --- | --- |
| A Markdown file in `spec/` that begins with front matter | A module: one area of the product. `SPEC.md` is the root, and its requirements apply to every module. |
| `key: PAY` | The module's key, a short word. Every ID in the module starts with it. |
| `references:` with a list of paths | The other modules whose rows this file uses, like imports at the top of a source file. |
| The paragraph under the `#` title | The description: what the module is for. The agent uses it to make choices that the rows do not cover. |
| `## Scope`, with `Covers` and `Leaves` | What the agent does when the spec does not answer a question. Under `Covers`: ask you. Under `Leaves`: decide. Otherwise: decide and record the decision. |
| A `##` section with a name you choose | One subject. It holds the text, examples, tables and requirements for that subject. |
| A table headed `ID`, `When`, `Requirement`, `Example of` | Requirements. Each row is something that must be true. `When` gives the condition, and is empty if the row always applies. |
| A row with `Example of` filled in, such as `PAY-double-payment` | A scenario: a concrete test case. `When` gives the case, `Requirement` gives the result, and `Example of` references the rows it tests. |
| A table headed `Term`, `Meaning`, `ID` | Terms. Each row gives a word a fixed meaning. |
| A table headed `ID`, `Question`, `Until decided` | Open questions. The agent does what `Until decided` says. |
| Any other text, table or code block | Explanation, examples and reasons. They add no requirements. |
| `[CART-order-total]` | A reference, and a link, to that row. |
| `status: draft` | Not in force. Nothing in it is built. |
| `retired: [PAY-gift-cards]` | IDs of rows that were removed. They are never used again. |
| `assets/` | Images, schemas and data. A file must be met only to the extent that the requirement linking to it says so. |
| `allow:` in the root, with a list of directories | Directories outside `spec/` that the spec can link to. Without it, a link that leaves `spec/` is an error, so the spec cannot depend on the code. |

Every requirement and scenario is a table row. A cell has at most 200 characters. Give each new row an ID of its own, such as `PAY-charged-once`. `spec-spec format` generates the anchors and link definitions.

More: the [guide](GUIDE.md), a [worked example](examples/hop/README.md), and the [standard](spec/SPEC.md).
