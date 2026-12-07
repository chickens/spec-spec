# Spec Spec for VS Code

Editor support for specs written in the [Spec Spec](https://github.com/chickens/spec-spec) format. It uses the same code as the `spec-spec` CLI, so the editor and `spec-spec check` report the same problems.

## What it does

| Feature | What you see |
| --- | --- |
| Checking as you type | Each place where the spec breaks the standard is underlined and listed in the Problems panel, with the ID of the rule it breaks, such as `FORM-reference-exists`. Every spec in the workspace is checked, including files that are not open |
| References | Type `[`, or a key and a hyphen such as `LINKS-`, to get a list of every ID with the text of its row. Picking one writes the reference in brackets. Its link definition, and its entry in the list under `References` if the file has that section, are written at once |
| Tables | Type `\|` at the start of an empty line and pick a requirements, terms or open questions table. It is written with its headings and a first row whose ID starts with the key of the module |
| Rows | Press Enter at the end of a row to start the next row. Press Enter again on a row with nothing filled in to end the table. Typing the headings of a table yourself and pressing Enter writes the rest |
| Add commands | **Spec Spec: Add a requirement**, **Add a term** and **Add an open question** add a row to the table of that kind in the section you are in, or start the table where the cursor is |
| Sections | Type `#` and pick `Scope`, which is written with `Covers` and `Leaves`, or `References`, whose list is written for you. In `SPEC.md`, `Contents` and `Specification info` are offered too |
| Kept up to date | The anchors of IDs, the list under `References` and the link definitions are written shortly after you stop typing, and when the file is saved. The line that the cursor is on waits until the cursor leaves it |
| Hover | Point at an ID to see its row: the requirement, the term and its meaning, or the open question and what to do until it is decided |
| Go to definition | Go from an ID to the row that declares it |
| Find references | List every place in the spec that references a row |
| Go to a row | The command **Spec Spec: Go to a row** lists every row of the spec. Type an ID or some words of a row to find it. **Go to Symbol in Workspace** finds rows too |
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

## Install

The extension is not in the Marketplace. Download `spec-spec-vscode-<version>.vsix` from a release, then:

```sh
code --install-extension spec-spec-vscode-<version>.vsix
```

## With markdownlint

The markdownlint extension reports the anchor of every ID as inline HTML (`MD033`), and the `Covers` and `Leaves` headings of a second Scope as duplicates (`MD024`). To allow both, put a file named `.markdownlint.jsonc` in the spec folder, or copy the one in the [template](https://github.com/chickens/spec-spec/tree/main/template):

```jsonc
{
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
