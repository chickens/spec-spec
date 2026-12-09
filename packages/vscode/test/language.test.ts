import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { buildSpec, loadSpec } from "../../spec-spec/src/index.ts";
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
  const unsaved = text("SPEC.md").replace("spec-spec: 0.3", "spec-spec: 9.9");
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

test("a place that marks a row as not met is not a citation, and a citation that says a row needs no test stands for the test", () => {
  const code = join(HOP, "..", "src", "links.ts");
  const check = join(HOP, "..", "src", "links.test.ts");
  const cite = (id: string, line: number, rest = "", file = code): language.Citation => ({ id, file, line, start: 3, end: 3 + id.length, text: `// ${id}${rest}` });
  const citations = [
    cite("LINKS-never-deleted", 0, " (not met): the job that removes old links is still to be decided"),
    cite("LINKS-never-deleted", 1),
    cite("LINKS-slug-field", 2, " (needs no test): a reviewer reads the schema"),
    cite("LINKS-owner-field", 3, " (not met)"),
    cite("LINKS-slug-length", 4),
    cite("LINKS-slug-unique", 5),
    cite("LINKS-slug-unique", 6, "", check),
  ];
  const tree = language.outline(language.load(HOP), citations, join(HOP, ".."));
  const all = (node: language.Node): language.Node[] => [node, ...node.children.flatMap(all)];
  const row = (id: string) => all(tree).find((node) => node.label === id)!;
  const places = (id: string) => row(id).children.filter((node) => node.kind === "citation");

  // A row that is marked as not met is neither cited nor not cited, whatever else cites it, and each item above it says so.
  const unmet = row("LINKS-never-deleted");
  assert.deepEqual([unmet.cited, unmet.tested, unmet.met], [null, null, false]);
  assert.match(unmet.description, /^not met · A link is never deleted/);
  assert.match(unmet.tooltip, /\nMarked as not met: the job that removes old links is still to be decided$/);
  assert.deepEqual(places("LINKS-never-deleted").map((node) => [node.mark, node.tooltip]), [
    ["not met", "Marked as not met in src/links.ts:1: the job that removes old links is still to be decided"],
    [undefined, "Cited in src/links.ts:2"],
  ]);
  const links = tree.children.find((node) => node.label === "Links")!;
  assert.equal(links.met, false);
  assert.match(links.description, /^LINKS · \d+ not cited in code · 1 not met · 1 with no test$/);
  assert.equal(tree.met, false);
  assert.equal(tree.children.find((node) => node.label === "Redirect")!.met, undefined);

  // A citation that says the row needs no test counts as a citation, and the row is not marked for the test it lacks.
  const waived = row("LINKS-slug-field");
  assert.deepEqual([waived.cited, waived.tested, waived.met], [true, true, undefined]);
  assert.equal(waived.description, "A link ([HOP-link]) has a `slug`: the slug ([HOP-slug]) of the link");
  assert.match(waived.tooltip, /Cited in 1 place, none in a test: a citation says that it needs none$/);
  assert.equal(places("LINKS-slug-field")[0]!.mark, "needs no test");
  assert.equal(places("LINKS-slug-field")[0]!.tooltip, "Cited in src/links.ts:3, which says that the row needs no test: a reviewer reads the schema");
  assert.deepEqual([row("LINKS-slug-length").cited, row("LINKS-slug-length").tested], [true, false]);
  assert.deepEqual([row("LINKS-slug-unique").cited, row("LINKS-slug-unique").tested], [true, true]);

  // A mark with no reason is neither a mark nor a citation: the row is not cited, and the place says what is wrong.
  const wrong = row("LINKS-owner-field");
  assert.deepEqual([wrong.cited, wrong.met], [false, undefined]);
  assert.deepEqual(places("LINKS-owner-field").map((node) => [node.mark, node.problem, node.tooltip]), [
    [undefined, "is marked as not met with no reason", "LINKS-owner-field is marked as not met with no reason in src/links.ts:4: write a colon and the reason after the mark, on the same line"],
  ]);

  // A mark on an open question or a term is wrong too: a mark says something of a requirement.
  const asked = language.outline(language.load(HOP), [cite("LINKS-change-target", 0, " (not met): nobody has decided"), cite("HOP-slug", 1, " (needs no test): it is a word")], join(HOP, ".."));
  assert.deepEqual(
    all(asked).filter((node) => node.kind === "citation").map((node) => [node.mark, node.tooltip]),
    [
      [undefined, "HOP-slug is marked as needing no test and is a term, not a requirement in src/links.ts:2"],
      [undefined, "LINKS-change-target is marked as not met and is an open question, not a requirement in src/links.ts:1"],
    ],
  );

  // A mark in a file of tests that says a row is not met is not a test that cites a row: the spec is not marked for the tests it lacks.
  const untested = language.outline(language.load(HOP), [cite("LINKS-slug-length", 0), cite("LINKS-never-deleted", 1, " (not met): later", check)], join(HOP, ".."));
  assert.equal(all(untested).find((node) => node.label === "LINKS-slug-length")!.tested, null);
  // A line that names a row twice is one place, and it is the mark when one of the two has it.
  const twice = { id: "LINKS-slug-length", file: code, line: 0, text: "// LINKS-slug-length: superseded, see LINKS-slug-length (not met): later" };
  const doubled = language.outline(language.load(HOP), [{ ...twice, start: 3, end: 20 }, { ...twice, start: 38, end: 55 }], join(HOP, ".."));
  const again = all(doubled).find((node) => node.label === "LINKS-slug-length")!;
  assert.equal(again.met, false);
  assert.deepEqual(again.children.filter((node) => node.kind === "citation").map((node) => node.mark), ["not met"]);

  // The files that cite nothing: those in which no line names a row. A mark with no reason names none.
  const other = join(HOP, "..", "src", "other.ts");
  const none = join(HOP, "..", "src", "none.ts");
  const found = language.citeNothing(hop, [none, other, code, check], [...citations, cite("LINKS-owner-field", 0, " (not met)", other), cite("LINKS-no-such-row", 1, "", other)], join(HOP, ".."));
  assert.deepEqual(found, [{ file: none, label: "src/none.ts" }, { file: other, label: "src/other.ts" }]);
});

test("a row whose words changed since a revision, while its ID stayed, is marked in the tree and says what it was", () => {
  // The example in a repository of its own, with one commit, and one row changed since.
  const project = mkdtempSync(join(tmpdir(), "spec-spec-compare-"));
  const root = join(project, "spec");
  cpSync(HOP, root, { recursive: true });
  const git = (...args: string[]) => {
    const result = spawnSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: project, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  };
  git("init", "--quiet");
  git("add", "--all");
  git("commit", "--quiet", "--message", "First");
  const links = join(root, "links.md");
  writeFileSync(links, readFileSync(links, "utf8").replace("| A link is never deleted |", "| A link is never deleted by a member |\n| LINKS-purged-after-year | A link that has been disabled for a year is removed |"));

  const earlier = language.baseline(root, "HEAD") as language.Baseline;
  assert.equal(earlier.revision, "HEAD");
  assert.equal(earlier.rows.size, hop.modules.flatMap((module) => module.rows).length);
  assert.equal(earlier.rows.get("LINKS-never-deleted")!.text, "A link is never deleted");
  const loaded = language.load(root);
  const spec = loaded.spec!;
  const rowOf = (id: string) => language.rowOf(spec, id)!.row;
  assert.equal(language.was(rowOf("LINKS-never-deleted"), earlier), "A link is never deleted");
  // A row that is the same, and a row that is new, did not change.
  assert.equal(language.was(rowOf("LINKS-slug-unique"), earlier), null);
  assert.equal(language.was(rowOf("LINKS-purged-after-year"), earlier), null);
  assert.equal(language.was(rowOf("LINKS-never-deleted"), null), null);

  const tree = language.outline(loaded, [], project, earlier);
  const all = (node: language.Node): language.Node[] => [node, ...node.children.flatMap(all)];
  const changed = all(tree).filter((node) => node.changed);
  assert.deepEqual(changed.map((node) => node.label), ["LINKS-never-deleted"]);
  assert.equal(changed[0]!.description, "changed · not cited · A link is never deleted by a member");
  assert.match(changed[0]!.tooltip, /\n\nChanged since HEAD\. It was: A link is never deleted$/);
  assert.match(tree.children.find((node) => node.label === "Links")!.description, /^LINKS · 1 changed · \d+ not cited in code$/);
  assert.match(tree.description, /^spec · 1 changed · \d+ not cited in code$/);
  assert.equal(all(language.outline(loaded, [], project)).some((node) => node.changed), false);

  assert.match(language.describe(spec, "LINKS-never-deleted", earlier)!.markdown, /\*Requirement in Links › [^*]*\*\n\nChanged since `HEAD`\. It was: A link is never deleted$/);
  assert.equal(language.describe(spec, "LINKS-slug-unique", earlier)!.markdown, language.describe(spec, "LINKS-slug-unique")!.markdown);

  // A revision that git does not have, and a folder that is in no repository, give nothing to compare with, and the reason.
  assert.equal(language.baseline(root, "no-such-branch"), "git has no revision no-such-branch");
  assert.match(language.baseline(mkdtempSync(join(tmpdir(), "spec-spec-loose-")), "HEAD") as string, /is not in a git repository$/);
  assert.equal(language.gitDirectoryOf(root), realpathSync(join(project, ".git")));
  assert.equal(language.gitDirectoryOf(mkdtempSync(join(tmpdir(), "spec-spec-loose-"))), null);

  // The pattern of the setting that leaves files out of the search.
  const exclude = "**/{node_modules,dist,build,out,target,vendor,coverage}/**";
  for (const path of ["build/a.js", "packages/app/out/deep/a.js", "vendor/x"]) assert.equal(language.matchesGlob(exclude, path), true, path);
  for (const path of ["src/build.ts", "outside/a.js", "builds/a.js", "build"]) assert.equal(language.matchesGlob(exclude, path), false, path);
  assert.equal(language.matchesGlob("**/*.min.js", "web/app.min.js"), true);
  assert.equal(language.matchesGlob("**/*.min.js", "app.min.js"), true);
  assert.equal(language.matchesGlob("**/*.min.js", "web/appxminxjs"), false);
  assert.equal(language.matchesGlob("gen/file-[0-9]?.ts", "gen/file-12.ts"), true);
  assert.equal(language.matchesGlob("gen/file-[!0-9]?.ts", "gen/file-12.ts"), false);
  assert.equal(language.matchesGlob("gen/{a,b", "gen/a"), false);
});

test("a spec that cannot be read is one item in the tree", () => {
  const root = mkdtempSync(join(tmpdir(), "spec-spec-language-"));
  writeFileSync(join(root, "SPEC.md"), "# Shop\n\n## Specification info\n\n- spec-spec: 99.0\n");
  const tree = language.outline(language.load(root), [], join(root, ".."));
  assert.equal(tree.description, "cannot be read");
  assert.deepEqual(tree.children, []);
  assert.equal(tree.place!.file, join(root, "SPEC.md"));
});

/** The rows of the first table of requirements in a module that has at least three rows, in their order. */
function tableOf(path: string): string[] {
  const module = hop.modules.find((candidate) => candidate.path === path)!;
  const rows = module.rows.filter((row) => row.kind === "requirement").map((row) => ({ id: row.id, line: language.declaration(hop, row.id)!.line }));
  const start = rows.findIndex((row, at) => rows[at + 1]?.line === row.line + 1 && rows[at + 2]?.line === row.line + 2);
  let end = start;
  while (rows[end + 1]?.line === rows[end]!.line + 1) end++;
  return rows.slice(start, end + 1).map((row) => row.id);
}

test("rows that are moved take the place of the row they are dropped on, or go to the end of a section", () => {
  const table = tableOf("links.md");
  const [first, second, third] = table as [string, string, string];
  const order = (moved: language.FileChanges | string | null): string[] => {
    assert.equal(typeof moved === "object" && moved !== null, true, String(moved));
    const { file: path, changes } = moved as language.FileChanges;
    assert.equal(path, file("links.md"));
    const after = apply(text("links.md"), ...changes);
    const { spec, problems } = language.load(HOP, new Map([[path, after]]));
    assert.deepEqual(problems, []);
    // Nothing but the order of the lines changes.
    assert.deepEqual(after.split("\n").sort(), text("links.md").split("\n").sort());
    return spec!.modules.find((module) => module.file === path)!.rows.map((row) => row.id).filter((id) => table.includes(id));
  };
  // Moved down, a row goes after the row it is dropped on. Moved up, it goes before.
  assert.deepEqual(order(language.moveRows(hop, [first], { row: third })).slice(0, 3), [second, third, first]);
  assert.deepEqual(order(language.moveRows(hop, [third], { row: first })).slice(0, 3), [third, first, second]);
  // Several rows keep their order.
  assert.deepEqual(order(language.moveRows(hop, [third, first], { row: table.at(-1)! })), [second, ...table.slice(3), first, third]);
  // On a section or a module, a row goes after the last row of its kind there.
  assert.deepEqual(order(language.moveRows(hop, [first], { rows: table })), [...table.slice(1), first]);
  // Nothing moves when a row is dropped on itself or is in its place already.
  assert.equal(language.moveRows(hop, [first], { row: first }), null);
  assert.equal(language.moveRows(hop, [table.at(-1)!], { rows: table }), null);
  assert.equal(language.moveRows(hop, ["LINKS-no-such-row"], { row: first }), null);

  // A row stays among the rows of its kind in its module.
  const term = hop.modules.find((module) => module.path === "product.md")!.rows.find((row) => row.kind === "term")!.id;
  assert.match(language.moveRows(hop, [first], { row: term }) as string, /^A requirement can be moved among the requirements of its own module/);
  assert.match(language.moveRows(hop, [first], { row: tableOf("redirect.md")[0]! }) as string, /so it stays in Links\.$/);
  assert.match(language.moveRows(hop, [first, term], { row: third }) as string, /^Rows that are moved together/);
  assert.match(language.moveRows(hop, [first], { rows: [term] }) as string, /^There is no table of requirements of Links here/);
});

test("a key or an ID is renamed where it is declared, referenced and cited, and the spec still conforms", () => {
  const code = join(HOP, "..", "src", "links.ts");
  const cite = (id: string, line: number, start: number): language.Citation => ({ id, file: code, line, start, end: start + id.length, text: "" });
  const citations = [cite("LINKS-slug-unique", 3, 3), cite("REDIRECT-gone-410", 5, 3), cite("LINKS-slug-length", 3, 22)];
  const after = (files: language.FileChanges[]): Map<string, string> => new Map(files.filter((changed) => changed.file !== code).map((changed) => [changed.file, apply(text(changed.file.slice(HOP.length + 1)), ...changed.changes)]));

  // A key: every ID of the module, in every file of the spec.
  const renamed = language.withKey(hop, "LINKS", "HREFS");
  assert.equal(renamed.get("LINKS-slug-unique"), "HREFS-slug-unique");
  assert.equal(renamed.size, hop.modules.find((module) => module.key === "LINKS")!.rows.length);
  const files = language.renameChanges(HOP, new Map(), citations, renamed);
  const texts = after(files);
  const { spec, problems } = language.load(HOP, texts);
  assert.deepEqual(problems, []);
  assert.deepEqual(spec!.modules.map((module) => module.key), hop.modules.map((module) => (module.key === "LINKS" ? "HREFS" : module.key)));
  assert.equal(texts.has(file("links.md")) && texts.has(file("manage/api.md")), true);
  for (const [, written] of texts) assert.doesNotMatch(written, /LINKS-[a-z]/);
  assert.match(texts.get(file("manage/api.md"))!, /\n\[HREFS-slug-unique\]: \.\.\/links\.md#HREFS-slug-unique\n/);
  // The citations in code change too, and only those of the rows that are renamed.
  assert.deepEqual(files.find((changed) => changed.file === code)!.changes, [
    { from: { line: 3, character: 3 }, to: { line: 3, character: 20 }, text: "HREFS-slug-unique" },
    { from: { line: 3, character: 22 }, to: { line: 3, character: 39 }, text: "HREFS-slug-length" },
  ]);

  // One ID. The link definitions of the files that use the row are put in their order again.
  const one = language.renameChanges(HOP, new Map(), citations, new Map([["LINKS-slug-unique", "LINKS-a-slug-once"]]));
  const single = language.load(HOP, after(one));
  assert.deepEqual(single.problems, []);
  assert.equal(language.rowOf(single.spec!, "LINKS-a-slug-once") !== null && language.rowOf(single.spec!, "LINKS-slug-unique") === null, true);
  assert.equal(one.find((changed) => changed.file === code)!.changes.length, 1);

  // What a key and an ID can be.
  assert.equal(language.keyProblem(hop, "HREFS", "LINKS"), null);
  assert.equal(language.keyProblem(hop, "LINKS", "LINKS"), null);
  assert.match(language.keyProblem(hop, "hrefs", "LINKS")!, /^A key is 2 to 12 capitals and digits/);
  assert.match(language.keyProblem(hop, "TOOLONGFORAKEY", "LINKS")!, /^A key is/);
  assert.equal(language.keyProblem(hop, "REDIRECT", "LINKS"), "REDIRECT is the key of Redirect");
  assert.equal(language.idProblem(hop, "LINKS-slug-given-once", "LINKS-slug-unique"), null);
  assert.match(language.idProblem(hop, "LINKS-Slug", "LINKS-slug-unique")!, /^An ID is a key, a hyphen/);
  assert.match(language.idProblem(hop, "HREFS-slug-unique", "LINKS-slug-unique")!, /^The key of an ID is the key of its module, LINKS/);
  assert.equal(language.idProblem(hop, "LINKS-slug-length", "LINKS-slug-unique"), "LINKS-slug-length is a row already");
});

test("a new module is a file named after its title, listed in the contents of the index", () => {
  // A copy of Hop for each module that is made, so that the file can be written.
  const make = (title: string, dir: string, beside: string | null) => {
    const root = join(mkdtempSync(join(tmpdir(), "spec-spec-module-")), "spec");
    cpSync(HOP, root, { recursive: true });
    const spec = language.load(root).spec!;
    const made = language.newModule(spec, title, join(root, dir), beside === null ? null : join(root, beside));
    if (typeof made === "string") return made;
    assert.equal(made.index.file, join(root, "SPEC.md"));
    const contents = apply(text("SPEC.md"), ...made.index.changes);
    writeFileSync(made.index.file, contents);
    mkdirSync(join(made.file, ".."), { recursive: true });
    writeFileSync(made.file, made.text);
    const after = language.load(root);
    assert.deepEqual(after.problems, []);
    assert.equal(made.text.split("\n")[made.select.line]!.slice(made.select.start, made.select.end), "Replace this paragraph with what this module is for.");
    return { file: made.file.slice(root.length + 1), text: made.text, contents, paths: after.spec!.modules.map((candidate) => candidate.path) };
  };
  type Made = Exclude<ReturnType<typeof make>, string>;
  // At the top of the spec folder: after the last item of the contents and the items nested under it.
  const top = make("Refunds and returns", "", null) as Made;
  assert.equal(top.file, "refunds-and-returns.md");
  assert.equal(top.paths.at(-1), "refunds-and-returns.md");
  assert.match(top.contents, /\n {2}- \[Dashboard\]\(manage\/dashboard\.md\)\n- \[Refunds and returns\]\(refunds-and-returns\.md\)\n/);
  assert.match(top.text, /^# Refunds and returns\n\n/);
  // Beside a module: in its directory, and after its item, written as that item is.
  const beside = make("Webhooks", "manage", "manage/api.md") as Made;
  assert.equal(beside.file, "manage/webhooks.md");
  assert.match(beside.contents, /\n {2}- \[API\]\(manage\/api\.md\)\n {2}- \[Webhooks\]\(manage\/webhooks\.md\)\n/);
  // In a new folder beside a module that has items nested under it.
  const folder = make("Audit log", "audit", "manage.md") as Made;
  assert.equal(folder.file, "audit/audit-log.md");
  assert.match(folder.contents, /\n {2}- \[Dashboard\]\(manage\/dashboard\.md\)\n- \[Audit log\]\(audit\/audit-log\.md\)\n/);

  assert.equal(make("Links", "", null), "links.md is in the spec already.");
  assert.match(make("?!", "", null) as string, /^A module needs a title/);
  assert.match(make("Notes", "..", null) as string, /^A module is a file in the spec folder/);
});

/** Hop as the one file that `spec-spec build` writes, in a folder named spec with the code of the example beside it. */
function builtHop(): { root: string; file: string; code: string } {
  const project = mkdtempSync(join(tmpdir(), "spec-spec-built-"));
  const root = join(project, "spec");
  buildSpec(loadSpec(HOP), root);
  cpSync(join(HOP, "..", "src"), join(project, "src"), { recursive: true });
  return { root, file: join(root, "SPEC.md"), code: join(project, "src", "redirect.ts") };
}

test("a built spec is read from its one file: rows, references, citations and the tree", () => {
  const { root, file, code } = builtHop();
  assert.equal(language.rootOf(code), root);
  const loaded = language.load(root);
  const spec = loaded.spec!;
  assert.deepEqual(loaded.problems, []);
  assert.equal(spec.built, true);
  assert.match(language.summary(loaded), /^\d+ rows, \d+ open, read only$/);
  const lines = readFileSync(file, "utf8").split("\n");

  // A row is described as in the modules, and declared at its line of the built file.
  assert.equal(language.describe(spec, "REDIRECT-gone-410")!.markdown, language.describe(hop, "REDIRECT-gone-410")!.markdown);
  const declared = language.declaration(spec, "REDIRECT-gone-410")!;
  assert.equal(declared.file, file);
  assert.equal(lines[declared.line]!.slice(declared.start, declared.end), "REDIRECT-gone-410");
  assert.equal(lines[declared.line]!.slice(0, declared.start).endsWith('<a id="REDIRECT-gone-410"></a>'), true);

  // The references are the ones in the text, without the lists under References and the link definitions at the end of the file.
  const references = language.referencesTo(spec, "HOP-link");
  assert.equal(references.length, language.referencesTo(hop, "HOP-link").length);
  for (const place of references) assert.equal(lines[place.line]!.slice(place.start - 1, place.end + 1), "[HOP-link]");

  // The preview is opened at the row at or above a place, or at the anchor of the module above its first row.
  assert.equal(language.anchorAt(spec, declared), "REDIRECT-gone-410");
  const redirect = spec.modules.find((module) => module.key === "REDIRECT")!;
  assert.equal(language.anchorAt(spec, { file, line: redirect.line - 1, start: 0, end: 0 }), "REDIRECT");
  assert.equal(language.anchorAt(spec, { file, line: redirect.line + 3, start: 0, end: 0 }), "REDIRECT");

  // The tree is the tree of the modules, with every item marked as one that is not changed.
  const cite = (id: string, line: number): language.Citation => ({ id, file: code, line, start: 3, end: 3 + id.length, text: `// ${id}` });
  const citations = [cite("REDIRECT-responses-apply", 4), cite("HOP-member", 12)];
  const all = (node: language.Node): language.Node[] => [node, ...node.children.flatMap(all)];
  const tree = language.outline(loaded, citations, join(root, ".."));
  const source = language.outline(language.load(HOP), citations.map((citation) => ({ ...citation, file: join(HOP, "..", "src", "redirect.ts") })), join(HOP, ".."));
  assert.match(tree.description, /^spec · read only · \d+ not cited in code$/);
  const shape = (node: language.Node) => all(node).filter((item) => item.kind !== "reference" && item.kind !== "citation").map((item) => [item.kind, item.label, item.cited, item.tested, item.children.length]);
  assert.deepEqual(shape(tree).slice(1), shape(source).slice(1));
  assert.equal(all(tree).every((node) => node.fixed === true), true);
  assert.equal(all(source).some((node) => node.fixed), false);
  const module = tree.children.find((node) => node.label === "Redirect")!;
  assert.deepEqual(module.place, { file, line: redirect.line - 1, start: 0, end: 0 });
  assert.match(module.tooltip, /^Redirect \(redirect\.md\)/);
  const row = all(tree).find((node) => node.label === "HOP-link")!;
  const reference = row.children.find((node) => node.kind === "reference" && node.tooltip === "Referenced in Redirect")!;
  assert.match(reference.label, /^SPEC\.md:\d+$/);
  assert.equal(all(tree).some((node) => node.kind === "reference" && node.tooltip === "Referenced in Hop"), false);
  assert.equal(all(tree).find((node) => node.label === "REDIRECT-responses-apply")!.children.at(-1)!.label, "src/redirect.ts:5");
});

test("a built spec is not changed: nothing is formatted, written, moved, renamed or added", () => {
  const { root, file } = builtHop();
  const spec = language.load(root).spec!;
  const lines = readFileSync(file, "utf8").split("\n");
  const row = language.declaration(spec, "LINKS-slug-unique")!;
  assert.deepEqual(language.formatChanges(spec, file), []);
  assert.deepEqual(language.formatAll(spec), []);
  assert.equal(language.nextRow(spec, file, lines, row.line), null);
  assert.equal(language.addition(spec, file, lines, row.line, "requirement"), null);
  assert.deepEqual(language.scaffoldsAt(spec, file, [...lines.slice(0, row.line + 1), "|"], row.line + 1, 1), []);
  assert.deepEqual(language.scaffoldsAt(spec, file, ["#"], 0, 1), []);
  assert.equal(language.moveRows(spec, ["LINKS-slug-unique"], { row: "LINKS-slug-never-changes" }), language.BUILT);
  assert.deepEqual(language.renameChanges(root, new Map(), [], new Map([["LINKS-slug-unique", "LINKS-slug-once"]])), []);
  assert.equal(language.newModule(spec, "Refunds", root, null), language.BUILT);
  // An item of the tree writes nothing into the built file, and still writes its ID into code.
  const item: language.Dragged = { kind: "requirement", row: "LINKS-slug-unique", file: null, label: "LINKS-slug-unique" };
  assert.equal(language.dropText(spec, [item], { file, languageId: "markdown", line: "" }), null);
  assert.equal(language.dropText(null, [item], { file: join(root, "..", "src", "links.ts"), languageId: "typescript", line: "" }), "// LINKS-slug-unique");
  assert.match(language.BUILT, /read only/);
});
