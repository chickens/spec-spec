# Spec Spec cheat sheet

What to ask your agent for. Each prompt is a starting point: replace the parts in `<angle brackets>`.

## Set up, once per project

1. **Give your agent the guide.** Copy [GUIDE.md](GUIDE.md) into your repository, for example as `docs/spec-spec-guide.md`. It is the standard on one page, and the prompts below lean on it.
2. **Tell your agent about it.** Add this to its instruction file (`AGENTS.md`, `CLAUDE.md` or the like):

   ```markdown
   ## Spec

   The spec for this project is in `spec/` and follows the Spec Spec, version 0.1.
   Before you read or change it, read `docs/spec-spec-guide.md`.

   - The spec says what the software must be. Change the spec first, then the code.
   - Never edit the spec to match the code. Propose the change and ask me.
   - Cite statement IDs, such as `PAY-12`, in tests, commit messages and questions.
   - Run `spec-spec check` after every change to the spec.
   ```

3. **Install the checker.** It needs Node 22.18 or later. It is not on npm yet, so build it from this repository:

   ```sh
   git clone https://github.com/chickens/spec-spec.git && cd spec-spec
   npm install
   npm pack --workspace packages/spec-spec
   npm install --global ./spec-spec-0.1.0.tgz
   ```

Then start with **A new project** or **Code you already have**.

## Start

### A new project

```text
Let's write a spec for <what you are building>, in spec/. Follow "Writing a
spec with someone" in the guide. Interview me, one question at a time: first
the purpose, then the areas of the product as modules with a purpose each.
Write a statement only for what I have decided, and a TBD for what I have not.
Check the spec as you go, and finish with the list of TBDs.
```

You get a valid spec from the first answer, and a list of what is still open.

### An idea you are still weighing

```text
I'm thinking about <idea>. Don't write statements yet. Sketch it as modules,
each with a key, a title and a purpose, and under each the questions I would
have to answer before it could be built. Say which modules you would make
closed, and why.
```

When the sketch is right: `Add it to the spec as draft modules.` A draft binds nothing and is not built.

### Code you already have

```text
Write a spec for this codebase in spec/. Follow "Writing a spec for software
that already exists" in the guide. First show me the module tree, with purposes
only, and wait. Then take <area> first: state what is plainly intended, and
for anything whose intent you cannot tell, write a TBD that leaves the
behaviour as it is. Change no code. Finish with the TBDs for me to answer.
```

You get a proposal. Nothing in it binds until you accept it, and whatever it does not mention stays as it is.

## Build

### Build from the spec

```text
Build <module KEY, or everything in force> from spec/. Follow "Building from a
spec" in the guide. Read `spec-spec closure <KEY>` first. Cite statement IDs in
the tests and code you write. Do not edit the spec. Log in <docs/spec-log.md>,
by ID, every gap you settle, every SHOULD you depart from and every defect you
find. Finish with what you built, statement by statement, and your questions
for the owners.
```

### Change something

```text
I want <change>. Change the spec first: show me the diff to spec/ and wait.
Keep existing IDs, give new statements new numbers, and retire the IDs of
statements you remove. When I approve, build it and update the tests that
cite the statements you touched.
```

### Fix a bug

```text
<What happens, and what you expected.> First tell me what the spec says should
happen, with IDs. If the software breaks a statement, fix the software and add
a test that cites it. If the spec is silent or wrong, stop and propose a
change to the spec.
```

### Check the code against the spec

```text
Compare the code with <module KEY> in spec/. For each statement in force, say
whether it is met (and by which test or code), not met, or impossible to tell.
Then list what the software does in this area that the spec does not call for.
Change nothing.
```

## Look after the spec

### Review a change

```text
Review the changes to spec/ on <branch>. Follow "Changing a spec" in the guide.
Go statement by statement: added, removed, reworded. Single out anything that
changes what binds in a few characters: a keyword, a TBD, an override, status,
latitude, owners, uses. For each, say which modules inherit it and which
statements cite it. Run the checker.
```

### Answer the open questions

```text
Run `spec-spec outline` and take me through the unresolved statements, one at
a time: what is undecided, the options, and what each would mean for the
software. When I decide, replace the TBD with the decision under the same ID,
and put the reason in a Rationale aside.
```

### Keep what the agent decided

```text
Go through <docs/spec-log.md>. For each gap you settled, ask me whether to
keep your answer. Write the ones I keep into the spec as statements, in the
modules they belong to.
```

### Tighten an area

```text
Make <module KEY> exact enough to close. List the questions it leaves open
that a user or another system could notice, and ask me each one. Write my
answers as statements, with Given/when/then cases at the edges, then set
`latitude: closed`.
```

### Reuse a module

```text
Copy the module at <path or URL> into our spec at spec/<place>. Follow
"Reusing a module" in the guide: record its origin, leave its files as they
are, and set its parameters and where it applies in statements of our own.
```

To offer one of yours: `Make <module KEY> portable, and tell me what it needs from a spec that copies it.`

### Ask the spec a question

```text
What does the spec say about <topic>? Answer from spec/ only, citing IDs.
Say where it is silent, and what the latitude there means.
```

### Move to a new version of the standard

```text
Our spec follows Spec Spec <0.1>. Read what changed in <0.2>, in
spec/changes.spec.md of the Spec Spec repository, and list what affects us.
Propose the edits, change `spec-spec` in our root, replace our copy of the
guide, and run the checker.
```

The root names the version a spec follows, so nothing changes until you move it.

## Commands

```sh
spec-spec check          # is the spec well formed? Run it after every change
spec-spec outline        # the module tree, and every open TBD
spec-spec closure PAY    # the files to read for work on one module
spec-spec export         # the whole spec as JSON
```

Run them from your repository: they find `spec/` themselves.

## The format at a glance

| You write | It means |
| --- | --- |
| A directory with a `SPEC.md` | A module: one area of the product. It inherits from the modules above it. |
| The paragraph under the `#` title | The purpose. It binds. |
| `- **PAY-12** …` | A statement: it binds, and its ID is for life. Also written as a `### PAY-12 Title` heading or a table row. |
| A plain sentence | An absolute requirement. |
| `SHOULD` | Do it unless a reason outweighs it, and record the reason. |
| `MAY` | A freedom. |
| `TBD` | Undecided. The agent follows the interim direction, or asks. |
| `- **PAY-12.1** Given … when … then …` | A case of `PAY-12` that can be checked. |
| `Rationale:` | An aside. It explains and does not bind. |
| `latitude: open` or `closed` | Where the spec is silent, the agent decides and records it, or asks you. |
| `status: draft` | Not in force. Nothing in it is built. |
| `owners: [payments]` | Who accepts changes and answers questions. |
| `uses: [LEDGER]` | The other modules this one cites. |
| `overrides PAY-12` | This statement wins over `PAY-12` where they conflict. Nothing else does. |
| `exhibits/` | Images, schemas and data. They bind only as far as the statement that links to them says. |

More: the [guide](GUIDE.md), a [worked example](examples/hop/README.md), and the [standard](spec/SPEC.md).
