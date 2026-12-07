# Spec Spec for VS Code

Editor support for specs written in the [Spec Spec](https://github.com/chickens/spec-spec) format. It uses the same code as the `spec-spec` CLI, so the editor and `spec-spec check` report the same problems.

## What it does

| Feature | What you see |
| --- | --- |
| Checking as you type | Each place where the spec breaks the standard is underlined and listed in the Problems panel, with the ID of the rule it breaks, such as `FORM-reference-exists`. Every spec in the workspace is checked, including files that are not open |
| Completion | Type `[` in a file of the spec to get a list of every ID, with the text of each row. The rows of the file you are in come first |
| Hover | Point at an ID to see its row: the requirement, the term and its meaning, or the open question and what to do until it is decided |
| Go to definition | Go from an ID to the row that declares it |
| Find references | List every place in the spec that references a row |
| Formatting | **Format Document** writes the anchors, the list under `References` and the link definitions of the file. The command **Spec Spec: Format the spec** does this for every file of the spec and saves them, as `spec-spec format` does |
| Go to a row | The command **Spec Spec: Go to a row** lists every row of the spec. Type an ID or some words of a row to find it. **Go to Symbol in Workspace** finds rows too |
| Status bar | The number of rows, open questions and problems in the spec of the file you are in. Select it to go to a row |
| Faint anchors | The anchor of each ID, `<a id="..."></a>`, is shown faintly in the editor, so that a row reads as its ID and its text |
| Preview | In the Markdown preview, an ID in its row is kept on one line, and a reference to a row is shown as a label. Point at the label to see the row, and select it to go there |
| Quick fix | A problem that formatting puts right, such as a missing link definition, offers the format command as its fix |

Hover, go to definition and find references also work on an ID in code and tests, where rows are cited: in a comment above a function, or in the name of a test.

On a spec with no problems, the editor stays quiet until you point at an ID or type `[`. What you see without doing anything is the status bar, the faint anchors and the preview.

The extension finds the spec as the CLI does: a folder with `SPEC.md` at its top, at or above the file, or in a `spec` directory beside it. It needs no settings.

## Install

The extension is not in the Marketplace. Download `spec-spec-vscode-<version>.vsix` from a release, then:

```sh
code --install-extension spec-spec-vscode-<version>.vsix
```

To format on save, make the extension the formatter for Markdown in your settings:

```json
"[markdown]": {
  "editor.defaultFormatter": "chickens.spec-spec-vscode",
  "editor.formatOnSave": true
}
```

A Markdown file that is not part of a spec is left as it is.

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
