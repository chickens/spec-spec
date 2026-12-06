import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { buildSpec, coverage, diffSpecs, exportSpec, findRoot, formatSpec, howToRead, loadSpec, show, SpecError, statement } from "../src/index.ts";

const REPOSITORY = resolve(import.meta.dirname, "../../..");
const CLI = resolve(import.meta.dirname, "../src/cli.ts");

// -- a small spec that conforms, and ways of changing it -------------------------

const ROOT = `---
spec-spec: "0.1"
key: SHOP
references: [PAY, SHIP]
---

# Shop

Sells things.

## How to read this spec

${howToRead("0.1")}

## Scope

| This spec | What |
| --- | --- |
| Covers | Prices |
| Leaves | Colours |

## Modules

| Module | About |
| --- | --- |
| [PAY] | Taking payment |
| [SHIP] | Sending orders |

## Requirements

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="SHOP-prices-with-tax"></a>SHOP-prices-with-tax | | Prices are shown with tax | |

## Open questions

None

[PAY]: pay/SPEC.md
[SHIP]: ship/SPEC.md
`;

const PAY = `---
key: PAY
references: [SHOP, SHIP]
---

# Payments

Takes payment for an order.

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Charge | One attempt to take payment | <a id="PAY-charge"></a>PAY-charge |

## Requirements

### Charging

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="PAY-charged-once"></a>PAY-charged-once | | An order is charged once, at the price shown ([SHOP-prices-with-tax]) | |
| <a id="PAY-paid-order-sent"></a>PAY-paid-order-sent | | A paid order is sent ([SHIP-sent-within-day]) | |
| <a id="PAY-no-card-numbers"></a>PAY-no-card-numbers | | A card number is never stored | |
| <a id="PAY-double-payment"></a>PAY-double-payment | The customer pays for an unpaid order twice | One charge is made | [PAY-charged-once] |

## Why

| Row | Why |
| --- | --- |
| [PAY-charged-once] | A double charge has to be found and refunded by hand |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-refunds"></a>PAY-refunds | Are refunds made from here? | No refund is built |

[PAY-charged-once]: #PAY-charged-once
[SHIP-sent-within-day]: ../ship/SPEC.md#SHIP-sent-within-day
[SHOP-prices-with-tax]: ../SPEC.md#SHOP-prices-with-tax
`;

const SHIP = `---
key: SHIP
---

# Shipping

Sends orders.

## Requirements

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="SHIP-sent-within-day"></a>SHIP-sent-within-day | | A paid order is sent within a day | |

## Open questions

None
`;

type Files = Record<string, string>;
const FILES: Files = { "SPEC.md": ROOT, "pay/SPEC.md": PAY, "ship/SPEC.md": SHIP };

function write(files: Files): string {
  const root = mkdtempSync(join(tmpdir(), "spec-spec-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** The rules broken by the small spec once `change` has been applied to one of its files. */
function broken(path: string, change: (text: string) => string, more: Files = {}): string[] {
  const files = { ...FILES, ...more };
  files[path] = change(files[path]!);
  return loadSpec(write(files)).reports.map((report) => report.rule);
}

function run(...args: string[]) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", cwd: REPOSITORY });
}

// -- the specs in this repository ---------------------------------------------------

for (const spec of ["spec", "examples/hop"]) {
  test(`${spec} conforms`, () => {
    assert.deepEqual(loadSpec(join(REPOSITORY, spec)).reports, []);
  });
  test(`${spec} is as the formatter would leave it`, () => {
    const root = join(REPOSITORY, spec);
    const files = loadSpec(root).modules.map((module) => [module.file.slice(root.length + 1), module.lines.join("\n")]);
    assert.deepEqual(formatSpec(write(Object.fromEntries(files))), []);
  });
}

test("the sample module in the standard is well formed apart from the modules it references", () => {
  const sample = readFileSync(join(REPOSITORY, "spec/format/exhibits/example.md"), "utf8");
  const rules = loadSpec(write({ "SPEC.md": sample.replace("key: PAY", 'spec-spec: "0.1"\nkey: PAY') })).reports.map((r) => r.rule);
  assert.deepEqual([...new Set(rules)].sort(), ["FORM-how-to-read-text", "FORM-reference-exists", "FORM-references-field"]);
});

// -- reading ---------------------------------------------------------------------------

test("a spec with Windows line endings is read the same", () => {
  const files = Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, text.replace(/\n/g, "\r\n")]));
  const spec = loadSpec(findRoot(write(files)));
  assert.deepEqual(spec.reports, []);
  assert.equal(spec.modules.length, 3);
});

test("the small spec conforms and is read in full", () => {
  const spec = loadSpec(write(FILES));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules.map((module) => module.key), ["SHOP", "PAY", "SHIP"]);
  const pay = spec.modules[1]!;
  assert.equal(pay.parent?.key, "SHOP");
  assert.deepEqual(pay.rows.map((row) => `${row.id} ${row.kind}`), [
    "PAY-charge term",
    "PAY-charged-once requirement",
    "PAY-paid-order-sent requirement",
    "PAY-no-card-numbers requirement",
    "PAY-double-payment scenario",
    "PAY-refunds question",
  ]);
  assert.equal(pay.rows[1]!.group, "Charging");
  assert.deepEqual(pay.rows[1]!.references, ["SHOP-prices-with-tax"]);
  assert.deepEqual(pay.rows[0]!.cells, ["Charge", "One attempt to take payment"]);
  assert.deepEqual(spec.modules[0]!.scope, { covers: "Prices", leaves: "Colours" });
});

test("the root is found from a directory inside it, and from the directory that holds spec/", () => {
  const root = write(FILES);
  assert.equal(findRoot(join(root, "pay")), root);
  assert.equal(findRoot(REPOSITORY), join(REPOSITORY, "spec"));
  assert.throws(() => findRoot(tmpdir()), SpecError);
});

test("an unsupported version stops the tool", () => {
  assert.throws(() => loadSpec(write({ ...FILES, "SPEC.md": ROOT.replace('"0.1"', '"9.0"') })), /supports 0\.1/);
});

// -- checking --------------------------------------------------------------------------

const CASES: [string, string, string, (text: string) => string][] = [
  ["an unknown field", "FORM-no-other-fields", "pay/SPEC.md", (t) => t.replace("key: PAY", "key: PAY\nowners: [me]")],
  ["a key in lower case", "FORM-key-field", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: ship")],
  ["spec-spec outside the root", "FORM-version-field", "ship/SPEC.md", (t) => t.replace("key: SHIP", 'key: SHIP\nspec-spec: "0.1"')],
  ["a reference to a module that references does not list", "FORM-references-field", "pay/SPEC.md", (t) => t.replace("[SHOP, SHIP]", "[SHOP]")],
  ["a references entry that the body does not use", "FORM-references-field", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: SHIP\nreferences: [PAY]")],
  ["a status that is not known", "FORM-status-field", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: SHIP\nstatus: done")],
  ["a section that is not in the list", "FORM-section-order", "ship/SPEC.md", (t) => t.replace("## Requirements", "## Rules")],
  ["sections out of order", "FORM-section-order", "ship/SPEC.md", (t) => t.replace("## Open questions\n\nNone\n", "").replace("## Requirements", "## Open questions\n\nNone\n\n## Requirements")],
  ["prose in a section other than Requirements", "FORM-section-content", "pay/SPEC.md", (t) => t.replace("## Why\n", "## Why\n\nReasons matter.\n")],
  ["a row with an empty cell", "FORM-cells-filled", "ship/SPEC.md", (t) => t.replace("A paid order is sent within a day", " ")],
  ["a cell of more than 200 characters", "FORM-cell-length", "ship/SPEC.md", (t) => t.replace("within a day", "within a day" + " and a day".repeat(20))],
  ["a Scope without Leaves", "FORM-scope-table", "SPEC.md", (t) => t.replace("| Leaves | Colours |\n", "")],
  ["a child that Modules does not list", "FORM-parent-has-modules", "SPEC.md", (t) => t.replace("| [SHIP] | Sending orders |\n", "").replace("[PAY, SHIP]", "[PAY]").replace("[SHIP]: ship/SPEC.md\n", "")],
  ["a requirements table with columns of its own", "FORM-requirements-table", "ship/SPEC.md", (t) => t.replace("| ID | When | Requirement | Example of |\n| --- | --- | --- | --- |", "| ID | When | Requirement | Since |\n| --- | --- | --- | --- |").replace("within a day | |", "within a day | 2020 |")],
  ["How to read this spec outside the root", "FORM-root-has-how-to-read", "ship/SPEC.md", (t) => t.replace("## Requirements", "## How to read this spec\n\nRead it.\n\n## Requirements")],
  ["a requirements table without the When and Example of columns", "FORM-requirements-table", "ship/SPEC.md", (t) => t.replace("| ID | When | Requirement | Example of |\n| --- | --- | --- | --- |", "| ID | Requirement |\n| --- | --- |").replace("| | A paid order is sent within a day | |", "| A paid order is sent within a day |")],
  ["a requirement with a condition and nothing under Requirement", "FORM-cells-filled", "ship/SPEC.md", (t) => t.replace("| | A paid order is sent within a day | |", "| The order is paid | | |")],
  ["no Open questions section", "FORM-always-open-questions", "ship/SPEC.md", (t) => t.replace("## Open questions\n\nNone\n", "")],
  ["a scenario that is an example of no requirement", "FORM-example-of-cell", "pay/SPEC.md", (t) => t.replace("| [PAY-charged-once] |\n", "| Nothing |\n").replace("[PAY-charged-once]: #PAY-charged-once\n", "")],
  ["an ID with another module's key", "FORM-id-shape", "ship/SPEC.md", (t) => t.replaceAll("SHIP-sent-within-day", "PAY-sent-within-day")],
  ["a Modules table with the old heading", "FORM-modules-table", "SPEC.md", (t) => t.replace("| Module | About |", "| Module | Covers |")],
  ["a Why row that does not begin with references", "FORM-why-table", "pay/SPEC.md", (t) => t.replace("| [PAY-charged-once] | A double", "| Charging | A double")],
  ["How to read this spec with other words", "FORM-how-to-read-text", "SPEC.md", (t) => t.replace("In brief:", "In short:")],
  ["an ID whose name has six words", "FORM-id-shape", "ship/SPEC.md", (t) => t.replaceAll("SHIP-sent-within-day", "SHIP-sent-within-one-day-of-payment")],
  ["an ID whose name is a number", "FORM-id-shape", "ship/SPEC.md", (t) => t.replaceAll("SHIP-sent-within-day", "SHIP-001")],
  ["a row whose first cell is not an ID", "FORM-id-shape", "ship/SPEC.md", (t) => t.replace('<a id="SHIP-sent-within-day"></a>SHIP-sent-within-day', "?")],
  ["a row without its anchor", "FORM-id-anchor", "ship/SPEC.md", (t) => t.replace('<a id="SHIP-sent-within-day"></a>', "")],
  ["an ID declared twice", "FORM-id-unique", "pay/SPEC.md", (t) => t.replaceAll("PAY-paid-order-sent", "PAY-charged-once")],
  ["a reference to a row that does not exist", "FORM-reference-exists", "pay/SPEC.md", (t) => t.replaceAll("SHOP-prices-with-tax", "SHOP-no-such-row")],
  ["a reference without a link definition", "FORM-link-definitions", "pay/SPEC.md", (t) => t.replace("[SHIP-sent-within-day]: ../ship/SPEC.md#SHIP-sent-within-day\n", "")],
  ["a link definition with the wrong path", "FORM-link-definitions", "pay/SPEC.md", (t) => t.replace("../ship/SPEC.md#", "ship/SPEC.md#")],
  ["a reference to a module without a link definition", "FORM-key-link-definition", "SPEC.md", (t) => t.replace("[SHIP]: ship/SPEC.md\n", "")],
  ["a reference into a draft module", "FORM-no-reference-to-draft", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: SHIP\nstatus: draft")],
  ["a requirement that uses should", "FORM-no-soft-words", "ship/SPEC.md", (t) => t.replace("is sent", "should be sent")],
  ["a retired ID that is declared again", "FORM-ids-never-change", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: SHIP\nretired: [SHIP-sent-within-day]")],
  ["an ID outside square brackets", "FORM-no-bare-ids", "ship/SPEC.md", (t) => t.replace("within a day", "within a day of PAY-charged-once")],
  ["a link definition that is not used", "FORM-no-unused-definitions", "ship/SPEC.md", (t) => t + "\n[PAY-charged-once]: ../pay/SPEC.md#PAY-charged-once\n"],
  ["a link to a file that does not exist", "FORM-file-links", "ship/SPEC.md", (t) => t.replace("within a day", "within [a day](exhibits/day.txt)")],
];

for (const [name, rule, path, change] of CASES) {
  test(`${name} breaks ${rule}`, () => {
    assert.ok(broken(path, change).includes(rule), `expected ${rule}, got ${broken(path, change).join(", ") || "nothing"}`);
  });
}

test("code is not scanned for references or IDs", () => {
  assert.deepEqual(broken("ship/SPEC.md", (t) => t.replace("within a day", "within a day, as `[PAY-sent-within-day]` and `PAY-charged-once` show")), []);
});

test("a reference to a retired ID says that it is retired", () => {
  const root = write({ ...FILES, "ship/SPEC.md": SHIP.replace("key: SHIP", "key: SHIP\nretired: [SHIP-packed-in-box]") });
  assert.deepEqual(loadSpec(root).reports, []);
  const files = { ...FILES, "pay/SPEC.md": PAY.replaceAll("SHIP-sent-within-day", "SHIP-packed-in-box"), "ship/SPEC.md": SHIP.replace("key: SHIP", "key: SHIP\nretired: [SHIP-packed-in-box]") };
  assert.match(loadSpec(write(files)).reports[0]!.message, /retired/);
});

// -- formatting ----------------------------------------------------------------------------

test("the formatter writes anchors, link definitions and references, and nothing else", () => {
  const strip = (text: string) =>
    text
      .replace(/<a id="[^"]*"><\/a>/g, "")
      .replace(/^\[[A-Z0-9-]+\]: .*\n/gm, "")
      .replace(/^references: .*\n/m, "")
      .trimEnd() + "\n";
  const root = write(Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, strip(text)])));
  assert.notDeepEqual(loadSpec(root).reports, []);
  assert.equal(formatSpec(root).length, 3);
  assert.deepEqual(loadSpec(root).reports, []);
  assert.equal(readFileSync(join(root, "SPEC.md"), "utf8"), ROOT);
  assert.equal(readFileSync(join(root, "pay/SPEC.md"), "utf8"), PAY);
  assert.deepEqual(formatSpec(root), []);
});

test("the formatter writes How to read this spec when the root has none", () => {
  const root = write({ ...FILES, "SPEC.md": ROOT.replace(`## How to read this spec\n\n${howToRead("0.1")}\n\n`, "") });
  assert.ok(loadSpec(root).reports.some((report) => report.rule === "FORM-how-to-read-text"));
  formatSpec(root);
  assert.equal(readFileSync(join(root, "SPEC.md"), "utf8"), ROOT);
});

test("the standard's exhibit is the text the tool writes", () => {
  assert.equal(readFileSync(join(REPOSITORY, "spec/format/exhibits/how-to-read.md"), "utf8"), howToRead("0.1") + "\n");
});

test("text and code blocks under Requirements are accepted, and declare no rows", () => {
  const text = "### Charging\n\nThe customer pays by card.\n\n```http\nPOST /charges\n| not | a | row |\n```\n";
  const spec = loadSpec(write({ ...FILES, "pay/SPEC.md": PAY.replace("### Charging\n", text) }));
  assert.deepEqual(spec.reports, []);
  assert.equal(spec.modules[1]!.rows.length, loadSpec(write(FILES)).modules[1]!.rows.length);
});

test("a reference in the text under Requirements is checked like any other", () => {
  const rules = broken("ship/SPEC.md", (t) => t.replace("## Requirements\n", "## Requirements\n\nSee [SHIP-no-such-row].\n"));
  assert.ok(rules.includes("FORM-reference-exists"), `got ${rules.join(", ") || "nothing"}`);
});

test("a row is a scenario when its Example of cell is filled in, and a requirement when it is empty", () => {
  const spec = loadSpec(write(FILES));
  const kind = (id: string) => spec.modules.flatMap((module) => module.rows).find((row) => row.id === id)!.kind;
  assert.equal(kind("PAY-double-payment"), "scenario");
  assert.equal(kind("PAY-charged-once"), "requirement");
  const conditional = PAY.replace("| | A card number is never stored | |", "| The customer saves a card | Only its last four digits are stored | |");
  const pay = loadSpec(write({ ...FILES, "pay/SPEC.md": conditional })).modules[1]!;
  assert.deepEqual(loadSpec(write({ ...FILES, "pay/SPEC.md": conditional })).reports, []);
  assert.equal(statement(pay.rows.find((row) => row.id === "PAY-no-card-numbers")!), "When The customer saves a card: Only its last four digits are stored");
});

// -- showing ---------------------------------------------------------------------------

test("the export gives every row with its cells by heading", () => {
  const data = exportSpec(loadSpec(write(FILES))) as { modules: { key: string; rows: { id: string; cells: Record<string, string> }[] }[] };
  const row = data.modules[1]!.rows.find((r) => r.id === "PAY-double-payment")!;
  assert.equal(row.cells.Requirement, "One charge is made");
  assert.equal(row.cells["Example of"], "[PAY-charged-once]");
});

test("show prints a module's own rows, the rows above it, and the rows it references", () => {
  const text = show(loadSpec(write(FILES)), "PAY");
  assert.match(text, /^PAY {2}Payments\n\nTakes payment for an order\./);
  assert.match(text, /Scope \(from SHOP\)\n {2}Covers: Prices/);
  assert.match(text, / {2}PAY-no-card-numbers {2}A card number is never stored/);
  assert.match(text, /PAY-double-payment {2}When The customer pays for an unpaid order twice: One charge is made/);
  assert.match(text, /Why\n {2}PAY-charged-once {2}A double charge has to be found/);
  assert.match(text, /From SHOP, above this module\n {2}SHOP-prices-with-tax {2}Prices are shown with tax/);
  assert.match(text, /Referenced rows\n {2}SHIP-sent-within-day {2}A paid order is sent within a day/);
});

test("coverage finds citations, wrong citations and rows that nothing cites", () => {
  const root = write({ ...FILES, "ship/SPEC.md": SHIP.replace("key: SHIP", "key: SHIP\nretired: [SHIP-packed-in-box]") });
  const code = write({ "pay.test.ts": "// PAY-charged-once and PAY-double-payment\n// SHIP-packed-in-box, SHIP-missing-row, SHIP-only, UTF-8 and OTHER-some-row\n", "node_modules/x.js": "PAY-paid-order-sent" });
  const result = coverage(loadSpec(root), [code]);
  assert.deepEqual(result.citations.map((c) => `${c.id}:${c.line} ${c.problem}`), [
    "PAY-charged-once:1 null",
    "PAY-double-payment:1 null",
    "SHIP-packed-in-box:2 is retired",
    "SHIP-missing-row:2 is not in the spec",
  ]);
  assert.deepEqual(result.uncited.map((row) => row.id), ["SHOP-prices-with-tax", "PAY-paid-order-sent", "PAY-no-card-numbers", "SHIP-sent-within-day"]);
  assert.equal(result.rows, 6);
});

test("diff lists rows added, removed and reworded, and fails a removal that is not retired", () => {
  const before = loadSpec(write(FILES));
  const pay = PAY.replace("An order is charged once", "An order is charged at most once")
    .replace('| <a id="PAY-paid-order-sent"></a>PAY-paid-order-sent | | A paid order is sent ([SHIP-sent-within-day]) | |\n', "")
    .replace("[SHIP-sent-within-day]: ../ship/SPEC.md#SHIP-sent-within-day\n", "")
    .replace("[SHOP, SHIP]", "[SHOP]");
  const ship = SHIP.replace("\n## Open questions", '| <a id="SHIP-packed-in-box"></a>SHIP-packed-in-box | | An order is packed in a box | |\n\n## Open questions');
  const changes = diffSpecs(before, loadSpec(write({ ...FILES, "pay/SPEC.md": pay, "ship/SPEC.md": ship })));
  assert.deepEqual(changes.map((c) => `${c.what} ${c.id} ${c.failure ? "fails" : "ok"}`), ["reworded PAY-charged-once ok", "removed PAY-paid-order-sent fails", "added SHIP-packed-in-box ok"]);
  const retired = diffSpecs(before, loadSpec(write({ ...FILES, "pay/SPEC.md": pay.replace("key: PAY", "key: PAY\nretired: [PAY-paid-order-sent]") })));
  assert.equal(retired.find((c) => c.id === "PAY-paid-order-sent")!.failure, null);
});

test("a key can be a word of up to twelve letters", () => {
  const files = Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, text.replaceAll("SHIP", "SHIPPINGDEPT")]));
  assert.deepEqual(loadSpec(write(files)).reports, []);
  assert.ok(broken("ship/SPEC.md", (t) => t.replaceAll("SHIP", "SHIPPINGDEPTS")).includes("FORM-key-field"));
});

test("a spec builds into one file in which every reference leads to an anchor", () => {
  for (const root of ["spec", "examples/hop"]) {
    const spec = loadSpec(join(REPOSITORY, root));
    const out = mkdtempSync(join(tmpdir(), "spec-spec-"));
    const [file, ...others] = buildSpec(spec, out);
    const text = readFileSync(file!, "utf8");
    const anchors = new Set([...text.matchAll(/<a id="([^"]+)"><\/a>/g)].map((match) => match[1]));
    const definitions = new Map([...text.matchAll(/^\[([^\]]+)\]: (\S+)$/gm)].map((match) => [match[1]!, match[2]!]));
    for (const module of spec.modules) {
      assert.ok(anchors.has(module.key), `${module.key} has an anchor`);
      for (const row of module.rows) assert.ok(anchors.has(row.id), `${row.id} has an anchor`);
      for (const { label } of module.uses) assert.equal(definitions.get(label), `#${label}`);
    }
    assert.ok(others.length > 0);
    for (const match of text.matchAll(/\]\(([^)#\s:]+)\)/g)) assert.ok(existsSync(join(out, match[1]!)), `${match[1]} was copied`);
    assert.equal(text, readFileSync(buildSpec(spec, out)[0]!, "utf8"));
  }
});

test("a spec is not built into itself, over a module, or with failures", () => {
  const root = write(FILES);
  assert.throws(() => buildSpec(loadSpec(root), join(root, "out")), SpecError);
  assert.throws(() => buildSpec(loadSpec(root), write(FILES)), SpecError);
  const broken = write({ ...FILES, "ship/SPEC.md": SHIP.replace('<a id="SHIP-sent-within-day"></a>', "") });
  assert.throws(() => buildSpec(loadSpec(broken), mkdtempSync(join(tmpdir(), "spec-spec-"))), SpecError);
});

// -- the command -------------------------------------------------------------------------

test("check exits 0 on a spec that conforms and 1 on one that does not", () => {
  assert.equal(run("check", "examples/hop").status, 0);
  const root = write({ ...FILES, "ship/SPEC.md": SHIP.replace('<a id="SHIP-sent-within-day"></a>', "") });
  const result = run("check", root);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /SPEC\.md:13: SHIP-sent-within-day has no anchor.*\[FORM-id-anchor\]\n3 modules, 8 rows: 1 failure/);
});

test("coverage and check --since run from the command line", () => {
  const cited = run("coverage", "packages/spec-spec/test");
  assert.match(cited.stdout, /rows in force are cited/);
  assert.match(cited.stdout, /\nFORM-cell-length {2}A cell holds at most 200 characters\n {2}packages\/spec-spec\/test\/spec\.test\.ts:\d+\n/);
  assert.match(cited.stdout, /\nSPEC-version-number {2}.*\n {2}\(not cited\)\n/);
  assert.notEqual(run("check", "spec", "--since", "HEAD").status, 2);
});

test("the command exits 2 when it cannot act", () => {
  assert.equal(run("check", tmpdir()).status, 2);
  assert.equal(run("nonsense").status, 2);
  assert.equal(run("show").status, 2);
  assert.equal(run("outline").status, 2);
  assert.equal(run("coverage").status, 2);
  assert.equal(run("check", "examples/hop", "--since", "no-such-revision").status, 2);
  assert.equal(run("show", "PAY", "--since", "HEAD").status, 2);
  assert.match(run("--version").stdout, /Spec Spec 0\.1/);
});
