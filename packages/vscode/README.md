# Spec Spec for VS Code

Editor support for specs written in the [Spec Spec](https://github.com/chickens/spec-spec) format. It uses the same code as the `spec-spec` CLI, so the editor and `spec-spec check` report the same problems.

## What it does

| Feature | What you see |
| --- | --- |
| Checking as you type | Each place where the spec breaks the standard is underlined and listed in the Problems panel, with the ID of the rule it breaks, such as `FORM-reference-exists`. Every spec in the workspace is checked, including files that are not open |
| Spec tree | The **Spec Spec** icon in the activity bar opens a tree of each spec in the workspace: its modules, their sections and their rows. Under each row are the places in the spec that reference it, then the places in the code and tests that cite it. Selecting a module, a section, a row or a reference opens the Markdown preview at that row, and the second button on the item opens the Markdown itself. Selecting a citation opens the code |
| Add a row from the tree | The first button on a row adds a row of the same kind after the last row of its table. On a section or a module it adds a row to the last table in it. The Markdown opens with the new row written, and its ID and cells ready to type over |
| Move a row in the tree | Drag a row onto another row of its kind in the same module, and it takes that place in the table: after the row when you drag it down, before the row when you drag it up. Dropped on a section or a module, it goes to the end of the last table of its kind there. Several selected rows move together and keep their order. A row stays in its module, because its ID has the key of the module |
| Right-click menu | An item of the tree has a menu: **Add a row**, **New module…**, **New folder…**, **Rename the key…** on a module, **Rename the ID…** on a row, and **Open the Markdown** |
| New module, new folder | **New module…** asks for a title, writes a file named after it beside the module you picked, with a title, a paragraph to replace and a Scope, adds it to the contents of `SPEC.md` after that module, and opens it. **New folder…** asks for the name of a folder first and puts the module in it, because a folder of a spec holds modules. The two buttons at the top of the tree do the same at the top of the spec folder |
| Rename a key or an ID | **Rename the key…** on a module, such as `LINKS` to `HREFS`, changes every ID of the module in one step: where each row is declared, each reference in every file of the spec, the link definitions and the lists under `References`, and each citation in the code and tests. **Rename the ID…** on a row does the same for one row, and so does **Rename Symbol** (F2) on an ID in the spec or in code. A name that is taken or has the wrong shape is refused. This is the rename that the standard allows: one that changes every reference and citation with the ID. Commits and files outside the workspace that name the old ID are not changed |
| Requirements that no code cites | In the tree, a requirement that no file outside the spec cites has an empty circle in the colour of a warning, and its text starts with `not cited`. The same circle is on its section, its module and its spec, so you can follow it down the tree, and each of them shows how many requirements are not cited. A requirement that is cited has a green tick, and so does a section, a module or a spec whose requirements are all cited |
| Requirements that no test cites | A citation in a file that holds tests has a flask. A requirement that code cites but no test does has a blue half circle, and its text starts with `no test`. The half circle is on each item above it that has nothing uncited, with the number of such requirements. Which files hold tests is the setting `tests` of the spec, in `SPEC.md` under `Specification info`, or the usual names of test files without it. Tests are not required: a spec is marked this way only once a test cites one of its rows |
| Requirements that the code marks as not met | A comment in the code with the ID of a requirement, then `(not met)`, a colon and the reason, says that the software does not meet the row. In the tree the requirement has a struck circle, its text starts with `not met`, and the place of the mark is under it with the same circle. The mark is not a citation, and the row is not counted as `not cited`. Each item above it shows how many requirements are not met. A citation with `(needs no test)`, a colon and a reason stands for the test: the requirement is not marked `no test`. A mark with no reason, or on a term or an open question, has a warning sign, and counts as neither |
| Rows that changed since a revision | A row whose words differ from what they were at a git revision, while its ID stayed, has `changed` at the start of its text, and the items above it show how many rows changed. Its tooltip, and the box that opens when you point at its ID in the spec or in code, say what the row was. The places under the row are the code and tests that were written against the old words. The revision is the setting `spec-spec.compareWith`, which is `HEAD` at first, so the rows you changed since the last commit are marked. A new row is not marked |
| Files that cite nothing | The view **Files that cite nothing**, under the tree, lists each file beside a spec in which no line cites a row: code that the spec does not account for, or code that lacks a citation. Its title shows how many of the files that were searched are listed. Selecting a file opens it. A file leaves the list as soon as it cites a row |
| Drag from the tree | Drag a row into a file and hold Shift as you drop it. In a file of the spec it is written as a reference, such as `[LINKS-slug-unique]`. Its link definition, and its entry in the list under `References` if the file has that section, are written in the same change, so one undo takes back all of it. In code it is written as a citation: the ID in a comment when you drop it on an empty line, and the ID alone when you drop it inside a line, such as in the name of a test. A module or a section dragged into a file of the spec is written as a link to the module |
| Drag into a chat | Drag any item of the tree into an AI chat, such as Copilot Chat or Claude Code, to attach its file: the module for a row, a section or a reference, and the code file for a citation. An item is dragged as its file is from the Explorer, so a chat that takes a file from there takes it from the tree. Dropped on the editor area without Shift, it opens the file at the line of the item |
| References | Type `[`, or a key and a hyphen such as `LINKS-`, to get a list of every ID with the text of its row. Picking one writes the reference in brackets. Its link definition, and its entry in the list under `References` if the file has that section, are written at once |
| Tables | Type `\|` at the start of an empty line and pick a requirements, terms or open questions table. It is written with its headings and a first row whose ID starts with the key of the module |
| Rows | Press Enter at the end of a row to start the next row. Press Enter again on a row with nothing filled in to end the table. Typing the headings of a table yourself and pressing Enter writes the rest |
| Add commands | **Spec Spec: Add a requirement**, **Add a term** and **Add an open question** add a row to the table of that kind in the section you are in, or start the table where the cursor is |
| Sections | Type `#` and pick `Scope`, which is written with `Covers` and `Leaves`, or `References`, whose list is written for you. In `SPEC.md`, `Contents` and `Specification info` are offered too |
| Kept up to date | The anchors of IDs, the list under `References` and the link definitions are written shortly after you stop typing, and when the file is saved. The line that the cursor is on waits until the cursor leaves it |
| Built spec, read only | A folder whose `SPEC.md` was written by `spec-spec build` is read as a spec too, for a project that has the one file and not the modules. The tree shows its modules, sections and rows with the citations in the code and tests beside it, and hover, go to definition, find references, go to a row and the preview work, each leading into the built file. The spec is marked `read only` in the tree and the status bar. Nothing writes to the file: the menus offer only **Open the Markdown**, and a command that would change it says to change the modules it was built from |
| Hover | Point at an ID to see its row: the requirement, the term and its meaning, or the open question and what to do until it is decided |
| Go to definition | Go from an ID to the row that declares it |
| Find references | List every place in the spec that references a row, and every place in the code and tests that cites it |
| Go to a row | The command **Spec Spec: Go to a row** lists every row of the spec. Type an ID or some words of a row to find it, and it opens in the preview. **Go to Symbol in Workspace** finds rows too |
| Status bar | The number of rows, open questions and problems in the spec of the file you are in. Select it to go to a row |
| Faint anchors | The anchor of each ID, `<a id="..."></a>`, is shown faintly in the editor, so that a row reads as its ID and its text |
| Preview | In the Markdown preview, an ID in its row is kept on one line, and a reference to a row is shown as a label. Point at the label to see the row, and select it to go there. A reference to a row of the same file has no link definition, and the preview makes it a link to the row |
| Formatting | The command **Spec Spec: Format the spec** writes the anchors, the lists under `References` and the link definitions of every file of the spec and saves them, as `spec-spec format` does. **Format Document** does it for one file |
| Quick fix | A problem that formatting puts right, such as a missing link definition, offers the format command as its fix |

Hover, go to definition and find references also work on an ID in code and tests, where rows are cited: in a comment above a function, or in the name of a test.

The extension finds the spec as the CLI does: a folder with `SPEC.md` at its top, at or above the file, or in a `spec` directory beside it.

## Settings

| Setting | Values |
| --- | --- |
| `spec-spec.update` | When the anchors, the list under `References` and the link definitions of a file are written. `asYouType` (the default): shortly after you stop typing, and when the file is saved. `onSave`: when the file is saved. `never`: only when you format the file or the spec |
| `spec-spec.open` | What the tree and Go to a row open for a place in the spec. `preview` (the default): the Markdown preview, at the row. `source`: the Markdown file in the editor |
| `spec-spec.compareWith` | The git revision that the rows of a spec are compared with, such as `HEAD` (the default), `main` or a tag. A row whose words changed since then is marked `changed`. Empty compares with nothing. A message says so when git cannot read a revision that you set here |
| `spec-spec.citations.exclude` | A glob pattern for more files and folders that are not searched for citations. The default is `**/{node_modules,dist,build,out,target,vendor,coverage}/**` |

The tree and Find References search the files of the workspace for IDs. A citation counts for the spec that its file sits beside. Markdown files outside the spec are not searched, and neither are `node_modules`, `dist`, files and folders whose name starts with a dot, and files over 1 MB. The command **Spec Spec: Refresh the tree** searches again, and reads the revision from git again. The extension also reads it again when git moves to another commit: after a commit, a checkout, a merge or a reset. A revision that moves without one of these, such as `origin/main` after a fetch, is read again by the command. The view of files that cite nothing lists the same files that are searched, apart from files that are not text.

## Install

The extension is not in the Marketplace. Download `spec-spec-vscode-<version>.vsix` from a release, then:

```sh
code --install-extension spec-spec-vscode-<version>.vsix
```

## With markdownlint

The markdownlint extension reports every row and paragraph of more than 80 characters (`MD013`), the anchor of every ID as inline HTML (`MD033`), and the `Covers` and `Leaves` headings of a second Scope as duplicates (`MD024`). To allow all three, put a file named `.markdownlint.jsonc` in the spec folder, or copy the one in the [template](https://github.com/chickens/spec-spec/tree/main/template):

```jsonc
{
  "MD013": false,
  "MD033": { "allowed_elements": ["a"] },
  "MD024": { "siblings_only": true }
}
```

## Without the extension

VS Code can show the output of `spec-spec check` in the Problems panel through a task. Put this in `.vscode/tasks.json`, and run it with **Tasks: Run Test Task**:

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "spec-spec check",
      "type": "shell",
      "command": "spec-spec check",
      "group": "test",
      "presentation": { "reveal": "silent" },
      "problemMatcher": {
        "owner": "spec-spec-check",
        "fileLocation": ["relative", "${workspaceFolder}"],
        "pattern": {
          "regexp": "^(.+?):(\\d+): (.*) \\[([A-Z][A-Z0-9]*-[a-z0-9-]+)\\]$",
          "file": 1,
          "line": 2,
          "message": 3,
          "code": 4
        }
      }
    }
  ]
}
```

With the extension installed, `"problemMatcher": "$spec-spec"` does the same. You do not need the task as well as the extension: both would list each problem.

## Develop

From the top of the repository:

```sh
npm install
npm test --workspace packages/vscode      # builds the extension, then tests it
npm run package --workspace packages/vscode   # writes spec-spec-vscode-<version>.vsix
```

To try the extension, open the repository in VS Code and press F5. A second window opens on the Hop example with the extension running.

`src/language.ts` holds the logic and `src/preview.ts` the plugin for the preview. Neither uses the editor's API. `src/extension.ts` connects it to VS Code. The tests run the built extension against a stand-in for the editor's API, so they check how the extension uses the API and not VS Code itself.
