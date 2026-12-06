import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as language from "../src/language.ts";

const HOP = join(import.meta.dirname, "../../../examples/hop");
const file = (path: string): string => join(HOP, path);
const text = (path: string): string => readFileSync(file(path), "utf8");
const hop = language.load(HOP).spec!;

/** A text with a change made to it. */
function apply(before: string, change: language.Change): string {
  const lines = before.split("\n");
  const offset = (at: { line: number; character: number }) => lines.slice(0, at.line).reduce((sum, line) => sum + line.length + 1, 0) + at.character;
  return before.slice(0, offset(change.from)) + change.text + before.slice(offset(change.to));
}

test("a spec that conforms has no problems", () => {
  assert.deepEqual(language.load(HOP).problems, []);
});

test("a file beside a spec folder belongs to that spec", () => {
  assert.equal(language.rootOf(file("manage/api.md")), HOP);
  assert.equal(language.rootOf(join(HOP, "..", "..", "packages", "x.ts")), join(HOP, "..", "..", "spec"));
});

test("unsaved text is checked in place of the file on disk, and the problem marks the ID", () => {
  const unsaved = text("links.md").replace("A link is never deleted |", "A link is never deleted ([LINKS-no-such-row]) |");
  const { problems } = language.load(HOP, new Map([[file("links.md"), unsaved]]));
  assert.equal(problems.length, 1);
  const [problem] = problems;
  assert.equal(problem!.rule, "FORM-reference-exists");
  assert.equal(problem!.file, file("links.md"));
  assert.equal(unsaved.split("\n")[problem!.line]!.slice(problem!.start, problem!.end), "LINKS-no-such-row");
});

test("a spec that cannot be read is one problem in the index", () => {
  const unsaved = text("SPEC.md").replace("spec-spec: 0.1", "spec-spec: 9.9");
  const { spec, problems } = language.load(HOP, new Map([[file("SPEC.md"), unsaved]]));
  assert.equal(spec, null);
  assert.equal(problems.length, 1);
  assert.equal(problems[0]!.file, file("SPEC.md"));
  assert.match(problems[0]!.message, /9\.9/);
});

test("an ID is found at a position, in a reference or bare", () => {
  const line = "// LINKS-slug-unique: see [HOP-member].";
  assert.deepEqual(language.idAt(line, 5), { id: "LINKS-slug-unique", start: 3, end: 20 });
  assert.equal(language.idAt(line, 30)!.id, "HOP-member");
  assert.equal(language.idAt(line, 1), null);
  assert.equal(language.idAt("UTF-8 and X-ray", 2), null);
});

test("a row is described with its kind and where it is", () => {
  assert.match(language.describe(hop, "LINKS-slug-unique")!.markdown, /A slug, once given to a link, is never given to another\n\n\*Requirement in Links › Slugs\*$/);
  assert.match(language.describe(hop, "HOP-member")!.markdown, /\*\*Member\*\*: A person who has signed in/);
  assert.match(language.describe(hop, "LINKS-change-target")!.markdown, /Until decided: A target cannot be changed/);
  assert.equal(language.describe(hop, "LINKS-no-such-row"), null);
  assert.equal(language.describe(hop, "API-contract")!.dir, join(HOP, "manage"));
});

test("a declaration is the ID in its row, after the anchor", () => {
  for (const id of ["LINKS-slug-unique", "HOP-member"]) {
    const place = language.declaration(hop, id)!;
    const line = readFileSync(place.file, "utf8").split("\n")[place.line]!;
    assert.equal(line.slice(place.start, place.end), id);
    assert.equal(line.slice(0, place.start).endsWith("</a>"), true);
  }
});

test("the references to a row leave out the lists under References and the link definitions", () => {
  const places = language.referencesTo(hop, "LINKS-slug-lower-case");
  assert.deepEqual([...new Set(places.map((place) => place.file))].sort(), [file("links.md"), file("manage/api.md"), file("redirect.md")]);
  for (const place of places) {
    const line = readFileSync(place.file, "utf8").split("\n")[place.line]!;
    assert.equal(line.slice(place.start, place.end), "LINKS-slug-lower-case");
    assert.equal(line.startsWith("|") || !line.startsWith("["), true);
    assert.equal(line.startsWith("- ["), false);
  }
});

test("every row is a candidate, and the rows of the file being edited are marked", () => {
  const candidates = language.candidates(hop, file("links.md"));
  assert.equal(candidates.length, hop.modules.flatMap((module) => module.rows).length);
  assert.equal(candidates.find((candidate) => candidate.id === "LINKS-slug-unique")!.local, true);
  assert.equal(candidates.find((candidate) => candidate.id === "HOP-member")!.local, false);
  assert.equal(candidates.find((candidate) => candidate.id === "HOP-member")!.detail, "Term in Product › Terms");
});

test("an ID is completed after an open bracket", () => {
  assert.deepEqual(language.completionAt("see [LIN", 8), { start: 5, end: 8 });
  assert.deepEqual(language.completionAt("see [LINKS-slug] here", 8), { start: 5, end: 15 });
  assert.deepEqual(language.completionAt("see [", 5), { start: 5, end: 5 });
  assert.equal(language.completionAt("see LIN", 7), null);
  assert.equal(language.completionAt("see [a link](x", 14), null);
});

test("the smallest change between two texts gives the second when applied to the first", () => {
  for (const [before, after] of [
    ["a\nb\nc\n", "a\nB\nc\n"],
    ["a\nb\n", "a\nb\nc\n"],
    ["a\nb\nc\n", "c\n"],
    ["", "a\n"],
    ["aaa", "aa"],
  ] as const) {
    assert.equal(apply(before, language.changeBetween(before, after)!), after);
  }
  assert.equal(language.changeBetween("a\n", "a\n"), null);
});

test("formatting a file writes the anchor, the list under References and the link definition", () => {
  const root = mkdtempSync(join(tmpdir(), "spec-spec-vscode-"));
  cpSync(HOP, root, { recursive: true });
  const path = join(root, "rate-limit.md");
  const unsaved = readFileSync(path, "utf8").replace(
    "\n## Failure\n",
    "\n## Health\n\n| ID | Requirement |\n| --- | --- |\n| LIMIT-health-exempt | A request that [HOP-health-not-limited] names is never counted |\n\n## References\n\n## Failure\n",
  );
  const before = language.load(root, new Map([[path, unsaved]]));
  assert.deepEqual([...new Set(before.problems.map((problem) => problem.rule))].sort(), ["FORM-id-anchor", "FORM-link-definitions", "FORM-references-list"]);
  for (const problem of before.problems) assert.equal(language.FORMAT_FIXES.has(problem.rule), true);

  const formatted = apply(unsaved, language.formatChange(before.spec!, path)!);
  assert.match(formatted, /\| <a id="LIMIT-health-exempt"><\/a>LIMIT-health-exempt \|/);
  assert.match(formatted, /## References\n\n- \[Product\]\(product\.md\): \[HOP-health-not-limited\]\n/);
  assert.match(formatted, /\n\[HOP-health-not-limited\]: product\.md#HOP-health-not-limited\n/);
  assert.deepEqual(language.load(root, new Map([[path, formatted]])).problems, []);
  assert.equal(language.formatChange(language.load(root, new Map([[path, formatted]])).spec!, path), null);

  writeFileSync(path, unsaved);
  assert.deepEqual(language.formatChanges(language.load(root).spec!).map((change) => change.file), [path]);
});
