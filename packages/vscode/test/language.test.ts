import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as language from "../src/language.ts";

const HOP = join(import.meta.dirname, "../../../examples/hop/spec");
const file = (path: string): string => join(HOP, path);
const text = (path: string): string => readFileSync(file(path), "utf8");
const hop = language.load(HOP).spec!;

/** A text with changes made to it. */
function apply(before: string, ...changes: language.Change[]): string {
  const lines = before.split("\n");
  const offset = (at: { line: number; character: number }) => lines.slice(0, at.line).reduce((sum, line) => sum + line.length + 1, 0) + at.character;
  // The last change is made first, so that the places of the others stay right.
  return [...changes].reverse().reduce((text, change) => text.slice(0, offset(change.from)) + change.text + text.slice(offset(change.to)), before);
}

test("a spec that conforms has no problems", () => {
  assert.deepEqual(language.load(HOP).problems, []);
});

test("a file beside a spec folder belongs to that spec", () => {
  assert.equal(language.rootOf(file("manage/api.md")), HOP);
  assert.equal(language.rootOf(join(HOP, "..", "..", "..", "packages", "x.ts")), join(HOP, "..", "..", "..", "spec"));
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
  assert.deepEqual(language.completionAt("see [LIN", 8), { start: 5, end: 8, bracketed: true, closed: false });
  assert.deepEqual(language.completionAt("see [LINKS-slug] here", 8), { start: 5, end: 15, bracketed: true, closed: true });
  assert.deepEqual(language.completionAt("see [", 5), { start: 5, end: 5, bracketed: true, closed: false });
  assert.equal(language.completionAt("see LIN", 7), null);
  assert.equal(language.completionAt("see [a link](x", 14), null);
  assert.equal(language.referenceText("LINKS-slug-unique", language.completionAt("see [LIN", 8)!), "LINKS-slug-unique]");
  assert.equal(language.referenceText("LINKS-slug-unique", language.completionAt("see [LIN]", 8)!), "LINKS-slug-unique");
});

test("an ID is completed after a key of the spec and a hyphen, and is written in brackets", () => {
  const keys = language.keysOf(hop);
  assert.deepEqual(language.completionAt("as LINKS-sl says", 11, keys), { start: 3, end: 11, bracketed: false, closed: false });
  assert.equal(language.referenceText("LINKS-slug-unique", language.completionAt("as LINKS-sl says", 11, keys)!), "[LINKS-slug-unique]");
  assert.equal(language.completionAt("as OTHER-sl says", 11, keys), null);
  assert.equal(language.completionAt("a well-known", 7, keys), null);
  // Not in code, in a link target or in an anchor.
  assert.equal(language.completionAt("as `LINKS-sl", 12, keys), null);
  assert.equal(language.completionAt("[x]: links.md#LINKS-sl", 22, keys), null);
  assert.equal(language.completionAt('| <a id="LINKS-sl', 17, keys), null);
});

test("nothing is completed where a row names its own ID", () => {
  const lines = ["| ID | Requirement |", "| --- | --- |", "| LINKS-new | See LINKS-sl |", "", "| Term | Meaning | ID |", "| --- | --- | --- |", "| Slug | See LINKS-sl | LINKS-sl |"];
  assert.equal(language.inIdCell(lines, 2, 11), true);
  assert.equal(language.inIdCell(lines, 2, 27), false);
  assert.equal(language.inIdCell(lines, 6, 22), false);
  assert.equal(language.inIdCell(lines, 6, 32), true);
  assert.equal(language.inIdCell(["A LINKS-sl"], 0, 10), false);
});

test("a table, its next row, a Scope and the sections of the index are offered where they can be written", () => {
  const at = (path: string, lines: string[], line: number) => language.scaffoldsAt(hop, file(path), lines, line, lines[line]!.length);
  const tables = at("links.md", ["Text.", "", "|"], 2);
  assert.deepEqual(tables.map((scaffold) => scaffold.label), ["Requirements table", "Terms table", "Open questions table"]);
  assert.equal(tables[0]!.snippet, "| ID | Requirement |\n| --- | --- |\n| LINKS-${1:name} | ${2:One sentence that is true of the software} |");
  assert.equal(tables[1]!.snippet, "| Term | Meaning | ID |\n| --- | --- | --- |\n| ${1:Term} | ${2:What the term means} | LINKS-${3:name} |");
  assert.equal(at("links.md", ["| ID | Req"], 0).length, 3);

  const row = at("links.md", ["| ID | Question | Until decided |", "| --- | --- | --- |", "| LINKS-a | A? | B |", "|"], 3);
  assert.deepEqual(row.map((scaffold) => scaffold.label), ["New row"]);
  assert.equal(row[0]!.snippet, "| LINKS-${1:name} | ${2:The decision that is not made yet?} | ${3:What a builder does in the meantime} |");
  assert.deepEqual(at("links.md", ["| A | B |", "| --- | --- |", "|"], 2), []);

  const headings = at("rate-limit.md", ["### Sc"], 0);
  assert.deepEqual(headings.map((scaffold) => scaffold.label), ["### Scope", "### References"]);
  assert.equal(headings[0]!.snippet, "### Scope\n\n#### Covers\n\n- ${1:A matter that is decided here}\n\n#### Leaves\n\n- ${2:A matter that a builder decides}\n");
  assert.equal(headings[1]!.format, true);
  // Links has a References section already, and the index has its two sections.
  assert.deepEqual(at("links.md", ["##"], 0).map((scaffold) => scaffold.label), ["## Scope"]);
  assert.deepEqual(at("SPEC.md", ["##"], 0).map((scaffold) => scaffold.label), ["## Scope", "## References"]);
  assert.deepEqual(at("SPEC.md", ["|"], 0), []);
  assert.deepEqual(language.scaffoldsAt(hop, file("links.md"), ["| text"], 0, 1), []);
});

test("a module with no rows yet gets a key from its name, as a place to fill in", () => {
  const root = mkdtempSync(join(tmpdir(), "spec-spec-vscode-"));
  writeFileSync(join(root, "SPEC.md"), "# Shop\n\n## Contents\n\n- [Payments](payments.md)\n");
  writeFileSync(join(root, "payments.md"), "# Payments\n\n|\n");
  const spec = language.load(root).spec!;
  const [table] = language.scaffoldsAt(spec, join(root, "payments.md"), ["# Payments", "", "|"], 2, 1);
  assert.equal(table!.snippet.split("\n")[2], "| ${1:PAYMENTS}-${2:name} | ${3:One sentence that is true of the software} |");
});

test("the Enter key in a table gives the next row, and ends the table on a row with nothing filled in", () => {
  const lines = ["| ID | Requirement |", "| --- | --- |", "| LINKS-a | A |", "| LINKS-name | One sentence that is true of the software |", "", "| ID | Requirement |", "Text"];
  const next = (line: number) => language.nextRow(hop, file("links.md"), lines, line);
  assert.deepEqual(next(2), { snippet: "| LINKS-${1:name} | ${2:One sentence that is true of the software} |", untouched: false });
  assert.equal(next(1)!.untouched, false);
  assert.equal(next(3)!.untouched, true);
  // The headings of a table that exists give nothing. The headings of a new table give the line of dashes and the first row.
  assert.equal(next(0), null);
  assert.equal(next(5)!.snippet, "| --- | --- |\n| LINKS-${1:name} | ${2:One sentence that is true of the software} |");
  assert.equal(next(4), null);
  assert.equal(language.nextRow(hop, file("SPEC.md"), lines, 2), null);
});

test("a row is added to the table of its kind in the section, or starts a table at the cursor", () => {
  const lines = ["# Links", "", "## Slugs", "", "Text.", "", "| ID | Requirement |", "| --- | --- |", "| LINKS-a | A |", "", "After.", "", "## Targets", "", "Text."];
  const add = (line: number, kind: "requirement" | "term" | "question") => language.addition(hop, file("links.md"), lines, line, kind)!;
  assert.deepEqual(add(4, "requirement"), { line: 8, character: 15, snippet: "\n| LINKS-${1:name} | ${2:One sentence that is true of the software} |" });
  assert.deepEqual(add(10, "requirement").line, 8);
  const term = add(10, "term");
  assert.deepEqual([term.line, term.character], [10, 6]);
  assert.match(term.snippet, /^\n\n\| Term \| Meaning \| ID \|\n\| --- \| --- \| --- \|\n\| \$\{1:Term\}.*\|$/);
  const inNext = add(13, "requirement");
  assert.deepEqual([inNext.line, inNext.character], [13, 0]);
  assert.match(inNext.snippet, /^\n\| ID \| Requirement \|\n\| --- \| --- \|\n\| LINKS-.*\|\n$/);
  assert.equal(language.addition(hop, file("SPEC.md"), lines, 4, "requirement"), null);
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
    assert.equal(apply(before, ...language.changesBetween(before, after)), after);
  }
  assert.equal(language.changeBetween("a\n", "a\n"), null);
  assert.deepEqual(language.changesBetween("a\n", "a\n"), []);
});

test("changes are kept apart, and a changed line is replaced only where it differs", () => {
  const before = "| PAY-a | A |\ntext\n\n## References\n\n[X-a]: #X-a\n";
  const after = '| <a id="PAY-a"></a>PAY-a | A |\ntext\n\n## References\n\n- [Cart](cart.md): [CART-a]\n\n[CART-a]: cart.md#CART-a\n[X-a]: #X-a\n';
  const changes = language.changesBetween(before, after);
  assert.deepEqual(changes[0], { from: { line: 0, character: 2 }, to: { line: 0, character: 2 }, text: '<a id="PAY-a"></a>' });
  assert.equal(changes.length, 2);
  assert.equal(changes[1]!.from.line, 5);
  assert.equal(apply(before, ...changes), after);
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

  const formatted = apply(unsaved, ...language.formatChanges(before.spec!, path));
  assert.match(formatted, /\| <a id="LIMIT-health-exempt"><\/a>LIMIT-health-exempt \|/);
  assert.match(formatted, /## References\n\n- \[Product\]\(product\.md\): \[HOP-health-not-limited\]\n/);
  assert.match(formatted, /\n\[HOP-health-not-limited\]: product\.md#HOP-health-not-limited\n/);
  assert.deepEqual(language.load(root, new Map([[path, formatted]])).problems, []);
  assert.deepEqual(language.formatChanges(language.load(root, new Map([[path, formatted]])).spec!, path), []);

  writeFileSync(path, unsaved);
  assert.deepEqual(language.formatAll(language.load(root).spec!).map((change) => change.file), [path]);
});

test("the words with the shape of an ID are found in a text, and a file that is not text has none", () => {
  const found = language.idsIn("// PAY-charged-once\r\ntest(\"PAY-double-payment: one charge\", () => {}); // not pay-x or PAY_x\n");
  assert.deepEqual(found.map(({ id, line, start, end }) => ({ id, line, start, end })), [
    { id: "PAY-charged-once", line: 0, start: 3, end: 19 },
    { id: "PAY-double-payment", line: 1, start: 6, end: 24 },
  ]);
  assert.equal(found[0]!.text, "// PAY-charged-once");
  assert.deepEqual(language.idsIn("PAY-charged-once\0\u0001"), []);
});

test("the outline of a spec has its modules, sections and rows, with the places that reference and cite each row", () => {
  const code = join(HOP, "..", "src", "redirect.ts");
  const cite = (id: string, line: number): language.Citation => ({ id, file: code, line, start: 3, end: 3 + id.length, text: `// ${id}` });
  const tree = language.outline(language.load(HOP), [cite("REDIRECT-responses-apply", 4), cite("REDIRECT-no-such-row", 9), cite("HOP-member", 12)], join(HOP, ".."));
  assert.equal(tree.label, "Hop");
  assert.match(tree.description, /^spec · \d+ not cited in code$/);
  assert.deepEqual(tree.children.map((node) => node.label), hop.modules.map((module) => module.title));

  const all = (node: language.Node): language.Node[] => [node, ...node.children.flatMap(all)];
  const nodes = all(tree);
  assert.equal(new Set(nodes.map((node) => node.id)).size, nodes.length);
  const rows = nodes.filter((node) => node.kind === "requirement" || node.kind === "term" || node.kind === "question");
  assert.deepEqual(rows.map((node) => node.label), hop.modules.flatMap((module) => module.rows.map((row) => row.id)));

  const cited = rows.find((node) => node.label === "REDIRECT-responses-apply")!;
  assert.equal(cited.cited, true);
  assert.deepEqual(cited.children.at(-1), { id: `${cited.id}@${code}:4`, kind: "citation", row: "REDIRECT-responses-apply", label: "src/redirect.ts:5", description: "// REDIRECT-responses-apply", tooltip: "Cited in src/redirect.ts:5", place: { file: code, line: 4, start: 3, end: 27 }, cited: null, tested: null, test: false, children: [] });
  // No test cites a row here, so nothing is marked for the tests it lacks.
  assert.equal(nodes.every((node) => node.tested === null), true);
  // A term that code cites shows the place, and is not counted as cited or not cited.
  const term = rows.find((node) => node.label === "HOP-member")!;
  assert.equal(term.cited, null);
  assert.equal(term.children.at(-1)!.kind, "citation");
  assert.equal(term.children.some((node) => node.kind === "reference" && node.label.startsWith("links.md:")), true);
  const uncited = rows.filter((node) => node.cited === false).length;
  assert.equal(uncited, hop.modules.flatMap((module) => module.rows).filter((row) => row.kind === "requirement").length - 1);
  assert.equal(tree.description, `spec · ${uncited} not cited in code`);

  // The mark of a requirement that no code cites is on each item above it, up to the spec. A section with no requirement has no mark.
  assert.equal(tree.cited, false);
  const redirect = tree.children.find((node) => node.label === "Redirect")!;
  assert.equal(redirect.cited, false);
  assert.equal(redirect.children.find((node) => node.children.includes(cited))!.cited, false);
  const terms = tree.children.find((node) => node.label === "Product")!.children.find((node) => node.label === "Terms")!;
  assert.equal(terms.cited, null);
  // When every requirement is cited, every item above them says so.
  const every = hop.modules.flatMap((module) => module.rows.filter((row) => row.kind === "requirement").map((row) => cite(row.id, 1)));
  const complete = language.outline(language.load(HOP), every, join(HOP, ".."));
  assert.equal(complete.cited, true);
  assert.equal(complete.description, "spec");
  assert.deepEqual([...new Set(all(complete).filter((node) => ["spec", "module", "section"].includes(node.kind)).map((node) => node.cited))].sort(), [null, true]);

  // Once a test cites a row, a requirement that only code cites is marked, and so is each item above it that has nothing uncited.
  const check = join(HOP, "..", "src", "redirect.test.ts");
  const tests = every.map((citation, at) => (at % 2 === 0 ? { ...citation, file: check } : citation));
  const half = language.outline(language.load(HOP), [...every, ...tests.filter((citation) => citation.file === check)], join(HOP, ".."));
  const requirements = all(half).filter((node) => node.kind === "requirement");
  const untested = requirements.filter((node) => node.tested === false);
  assert.equal(untested.length, Math.floor(every.length / 2));
  assert.equal(untested.every((node) => node.cited === true && node.description.startsWith("no test · ")), true);
  assert.equal(half.cited, true);
  assert.equal(half.tested, false);
  assert.equal(half.description, `spec · ${untested.length} with no test`);
  const checked = requirements.find((node) => node.tested === true)!;
  assert.deepEqual(checked.children.filter((node) => node.kind === "citation").map((node) => [node.label, node.test, node.tooltip]), [
    ["src/redirect.ts:2", false, "Cited in src/redirect.ts:2"],
    ["src/redirect.test.ts:2", true, "Cited in a test, src/redirect.test.ts:2"],
  ]);
  assert.match(checked.tooltip, /Cited in 2 places, 1 in tests$/);
  assert.match(untested[0]!.tooltip, /Cited in 1 place, none in a test$/);
  // A requirement that nothing cites is counted as not cited, and not as lacking a test as well.
  const some = language.outline(language.load(HOP), tests.slice(0, 4), join(HOP, ".."));
  assert.equal(some.description, `spec · ${every.length - 4} not cited in code · 2 with no test`);
  assert.equal(some.cited, false);

  // A module with one section shows its rows directly, and one with several shows the sections.
  const module = (title: string) => tree.children.find((node) => node.label === title)!;
  assert.equal(module("Links").children.some((node) => node.kind === "section"), true);
  for (const node of tree.children) assert.equal(node.children.filter((child) => child.kind === "section").length !== 1, true);
});

test("a spec that cannot be read is one item in the tree", () => {
  const root = mkdtempSync(join(tmpdir(), "spec-spec-language-"));
  writeFileSync(join(root, "SPEC.md"), "# Shop\n\n## Specification info\n\n- spec-spec: 99.0\n");
  const tree = language.outline(language.load(root), [], join(root, ".."));
  assert.equal(tree.description, "cannot be read");
  assert.deepEqual(tree.children, []);
  assert.equal(tree.place!.file, join(root, "SPEC.md"));
});
