import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { closure, compileSpec, coverage, diffSpecs, exportSpec, findRoot, fixSpec, howToRead, loadSpec, outline, show, SpecError } from "../src/index.ts";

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

| ID | Requirement |
| --- | --- |
| <a id="SHOP-001"></a>SHOP-001 | Prices are shown with tax |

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

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="PAY-T01"></a>PAY-T01 | Charge | One attempt to take payment |

## Requirements

### Charging

| ID | Requirement |
| --- | --- |
| <a id="PAY-001"></a>PAY-001 | An order is charged once, at the price shown ([SHOP-001]) |
| <a id="PAY-002"></a>PAY-002 | A paid order is sent ([SHIP-001]) |

## Must not

| ID | Must not |
| --- | --- |
| <a id="PAY-N01"></a>PAY-N01 | A card number is never stored |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="PAY-S01"></a>PAY-S01 | An unpaid order | The customer pays twice | One charge is made | [PAY-001] |

## Why

| Row | Why |
| --- | --- |
| [PAY-001] | A customer who is charged twice loses trust at once |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-Q01"></a>PAY-Q01 | Are refunds made from here? | No refund is built |

[PAY-001]: #PAY-001
[SHIP-001]: ../ship/SPEC.md#SHIP-001
[SHOP-001]: ../SPEC.md#SHOP-001
`;

const SHIP = `---
key: SHIP
---

# Shipping

Sends orders.

## Requirements

| ID | Requirement |
| --- | --- |
| <a id="SHIP-001"></a>SHIP-001 | A paid order is sent within a day |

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
  test(`${spec} is as the fixer would leave it`, () => {
    const root = join(REPOSITORY, spec);
    const files = loadSpec(root).modules.map((module) => [module.file.slice(root.length + 1), module.lines.join("\n")]);
    assert.deepEqual(fixSpec(write(Object.fromEntries(files))), []);
  });
}

test("the sample module in the standard is well formed apart from the modules it references", () => {
  const sample = readFileSync(join(REPOSITORY, "spec/format/exhibits/example.md"), "utf8");
  const rules = loadSpec(write({ "SPEC.md": sample.replace("key: PAY", 'spec-spec: "0.1"\nkey: PAY') })).reports.map((r) => r.rule);
  assert.deepEqual([...new Set(rules)].sort(), ["FORM-013", "FORM-030", "FORM-061"]);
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
    "PAY-T01 term",
    "PAY-001 requirement",
    "PAY-002 requirement",
    "PAY-N01 must-not",
    "PAY-S01 scenario",
    "PAY-Q01 question",
  ]);
  assert.equal(pay.rows[1]!.group, "Charging");
  assert.deepEqual(pay.rows[1]!.references, ["SHOP-001"]);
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
  ["an unknown field", "FORM-016", "pay/SPEC.md", (t) => t.replace("key: PAY", "key: PAY\nowners: [me]")],
  ["a key in lower case", "FORM-011", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: ship")],
  ["spec-spec outside the root", "FORM-012", "ship/SPEC.md", (t) => t.replace("key: SHIP", 'key: SHIP\nspec-spec: "0.1"')],
  ["a reference to a module that references does not list", "FORM-013", "pay/SPEC.md", (t) => t.replace("[SHOP, SHIP]", "[SHOP]")],
  ["a references entry that the body does not use", "FORM-013", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: SHIP\nreferences: [PAY]")],
  ["a status that is not known", "FORM-014", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: SHIP\nstatus: done")],
  ["a section that is not in the list", "FORM-022", "ship/SPEC.md", (t) => t.replace("## Requirements", "## Rules")],
  ["sections out of order", "FORM-022", "ship/SPEC.md", (t) => t.replace("## Open questions\n\nNone\n", "").replace("## Requirements", "## Open questions\n\nNone\n\n## Requirements")],
  ["prose in a section", "FORM-023", "ship/SPEC.md", (t) => t.replace("## Requirements\n", "## Requirements\n\nOrders matter.\n")],
  ["a row with an empty cell", "FORM-024", "ship/SPEC.md", (t) => t.replace("A paid order is sent within a day", " ")],
  ["a cell of more than 200 characters", "FORM-025", "ship/SPEC.md", (t) => t.replace("within a day", "within a day" + " and a day".repeat(20))],
  ["a Scope without Leaves", "FORM-031", "SPEC.md", (t) => t.replace("| Leaves | Colours |\n", "")],
  ["a child that Modules does not list", "FORM-045", "SPEC.md", (t) => t.replace("| [SHIP] | Sending orders |\n", "").replace("[PAY, SHIP]", "[PAY]").replace("[SHIP]: ship/SPEC.md\n", "")],
  ["a requirements table with columns of its own", "FORM-034", "ship/SPEC.md", (t) => t.replace("| ID | Requirement |\n| --- | --- |", "| ID | Requirement | Since |\n| --- | --- | --- |").replace("within a day |", "within a day | 2020 |")],
  ["a must-not table with a heading of its own", "FORM-035", "pay/SPEC.md", (t) => t.replace("| ID | Must not |", "| ID | Region | Must not |").replace("| A card number is never stored |", "| Charging | A card number is never stored |")],
  ["How to read this spec outside the root", "FORM-047", "ship/SPEC.md", (t) => t.replace("## Requirements", "## How to read this spec\n\nRead it.\n\n## Requirements")],
  ["a scenario table with the wrong headings", "FORM-036", "pay/SPEC.md", (t) => t.replace("| Expected |", "| Then |")],
  ["no Open questions section", "FORM-046", "ship/SPEC.md", (t) => t.replace("## Open questions\n\nNone\n", "")],
  ["a scenario that exercises nothing", "FORM-041", "pay/SPEC.md", (t) => t.replace("| [PAY-001] |\n", "| Nothing |\n").replace("[PAY-001]: #PAY-001\n", "")],
  ["an ID with another module's key", "FORM-050", "ship/SPEC.md", (t) => t.replaceAll("SHIP-001", "PAY-009")],
  ["a must-not with a requirement's ID", "FORM-051", "pay/SPEC.md", (t) => t.replaceAll("PAY-N01", "PAY-003")],
  ["a term with a requirement's ID", "FORM-057", "pay/SPEC.md", (t) => t.replaceAll("PAY-T01", "PAY-003")],
  ["a Modules table with the old heading", "FORM-032", "SPEC.md", (t) => t.replace("| Module | About |", "| Module | Covers |")],
  ["a must-not that is not a sentence with its own negative", "FORM-048", "pay/SPEC.md", (t) => t.replace("A card number is never stored", "Store a card number")],
  ["a Why row that does not begin with references", "FORM-038", "pay/SPEC.md", (t) => t.replace("| [PAY-001] | A customer", "| Charging | A customer")],
  ["How to read this spec with other words", "FORM-030", "SPEC.md", (t) => t.replace("In brief:", "In short:")],
  ["a row that has no ID yet", "FORM-054", "ship/SPEC.md", (t) => t.replace('<a id="SHIP-001"></a>SHIP-001', "?")],
  ["a row without its anchor", "FORM-054", "ship/SPEC.md", (t) => t.replace('<a id="SHIP-001"></a>', "")],
  ["an ID declared twice", "FORM-055", "pay/SPEC.md", (t) => t.replaceAll("PAY-002", "PAY-001")],
  ["a reference to a row that does not exist", "FORM-061", "pay/SPEC.md", (t) => t.replaceAll("SHOP-001", "SHOP-002")],
  ["a reference without a link definition", "FORM-062", "pay/SPEC.md", (t) => t.replace("[SHIP-001]: ../ship/SPEC.md#SHIP-001\n", "")],
  ["a link definition with the wrong path", "FORM-062", "pay/SPEC.md", (t) => t.replace("../ship/SPEC.md#", "ship/SPEC.md#")],
  ["a reference to a module without a link definition", "FORM-064", "SPEC.md", (t) => t.replace("[SHIP]: ship/SPEC.md\n", "")],
  ["a reference into a draft module", "FORM-065", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: SHIP\nstatus: draft")],
  ["a requirement that uses should", "FORM-N02", "ship/SPEC.md", (t) => t.replace("is sent", "should be sent")],
  ["a retired ID that is declared again", "FORM-N06", "ship/SPEC.md", (t) => t.replace("key: SHIP", "key: SHIP\nretired: [SHIP-001]")],
  ["an ID outside square brackets", "FORM-N07", "ship/SPEC.md", (t) => t.replace("within a day", "within a day of PAY-001")],
  ["a link definition that is not used", "FORM-N08", "ship/SPEC.md", (t) => t + "\n[PAY-001]: ../pay/SPEC.md#PAY-001\n"],
  ["a link to a file that does not exist", "FORM-006", "ship/SPEC.md", (t) => t.replace("within a day", "within [a day](exhibits/day.txt)")],
];

for (const [name, rule, path, change] of CASES) {
  test(`${name} breaks ${rule}`, () => {
    assert.ok(broken(path, change).includes(rule), `expected ${rule}, got ${broken(path, change).join(", ") || "nothing"}`);
  });
}

test("code is not scanned for references or IDs", () => {
  assert.deepEqual(broken("ship/SPEC.md", (t) => t.replace("within a day", "within a day, as `[PAY-009]` and `PAY-001` show")), []);
});

test("a reference to a retired ID says that it is retired", () => {
  const root = write({ ...FILES, "ship/SPEC.md": SHIP.replace("key: SHIP", "key: SHIP\nretired: [SHIP-002]") });
  assert.deepEqual(loadSpec(root).reports, []);
  const files = { ...FILES, "pay/SPEC.md": PAY.replaceAll("SHIP-001", "SHIP-002"), "ship/SPEC.md": SHIP.replace("key: SHIP", "key: SHIP\nretired: [SHIP-002]") };
  assert.match(loadSpec(write(files)).reports[0]!.message, /retired/);
});

// -- fixing ----------------------------------------------------------------------------

test("the fixer writes anchors, link definitions and references, and nothing else", () => {
  const strip = (text: string) =>
    text
      .replace(/<a id="[^"]*"><\/a>/g, "")
      .replace(/^\[[A-Z0-9-]+\]: .*\n/gm, "")
      .replace(/^references: .*\n/m, "")
      .trimEnd() + "\n";
  const root = write(Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, strip(text)])));
  assert.notDeepEqual(loadSpec(root).reports, []);
  assert.equal(fixSpec(root).length, 3);
  assert.deepEqual(loadSpec(root).reports, []);
  assert.equal(readFileSync(join(root, "SPEC.md"), "utf8"), ROOT);
  assert.equal(readFileSync(join(root, "pay/SPEC.md"), "utf8"), PAY);
  assert.deepEqual(fixSpec(root), []);
});

test("the fixer numbers rows marked ?, after the highest ID the module has ever had", () => {
  const ship = SHIP.replace("key: SHIP", "key: SHIP\nretired: [SHIP-004]").replace(
    "\n## Open questions\n\nNone\n",
    "| ? | An order is packed in a box |\n\n## Must not\n\n| ID | Must not |\n| --- | --- |\n| ? | An order is never sent twice |\n\n## Open questions\n\nNone\n",
  );
  const root = write({ ...FILES, "ship/SPEC.md": ship });
  fixSpec(root);
  const spec = loadSpec(root);
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules[2]!.rows.map((row) => row.id), ["SHIP-001", "SHIP-005", "SHIP-N01"]);
});

test("the fixer writes How to read this spec when the root has none", () => {
  const root = write({ ...FILES, "SPEC.md": ROOT.replace(`## How to read this spec\n\n${howToRead("0.1")}\n\n`, "") });
  assert.ok(loadSpec(root).reports.some((report) => report.rule === "FORM-030"));
  fixSpec(root);
  assert.equal(readFileSync(join(root, "SPEC.md"), "utf8"), ROOT);
});

test("the standard's exhibit is the text the tool writes", () => {
  assert.equal(readFileSync(join(REPOSITORY, "spec/format/exhibits/how-to-read.md"), "utf8"), howToRead("0.1") + "\n");
});

// -- showing ---------------------------------------------------------------------------

test("the outline shows the tree and the open questions", () => {
  const text = outline(loadSpec(write(FILES)));
  assert.match(text, /^SHOP {2}Shop/);
  assert.match(text, /\n {2}PAY {2}Payments {2}\(2 requirements, 1 must not, 1 scenario\)/);
  assert.match(text, /PAY-Q01 {2}Are refunds made from here\?\n {4}Until decided: No refund is built/);
});

test("the closure of a module is itself, what it references, and the modules above them", () => {
  const root = write(FILES);
  const files = (key: string) => closure(loadSpec(root), key).map((file) => file.slice(root.length + 1));
  assert.deepEqual(files("PAY"), ["pay/SPEC.md", "SPEC.md", "ship/SPEC.md"]);
  assert.deepEqual(files("SHIP"), ["ship/SPEC.md", "SPEC.md"]);
  assert.throws(() => closure(loadSpec(root), "NONE"), SpecError);
});

test("the export gives every row with its cells by heading", () => {
  const data = exportSpec(loadSpec(write(FILES))) as { modules: { key: string; rows: { id: string; cells: Record<string, string> }[] }[] };
  const row = data.modules[1]!.rows.find((r) => r.id === "PAY-S01")!;
  assert.equal(row.cells.Expected, "One charge is made");
});

test("show prints a module's own rows, the rows above it, and the rows it references", () => {
  const text = show(loadSpec(write(FILES)), "PAY");
  assert.match(text, /^PAY {2}Payments\n\nTakes payment for an order\./);
  assert.match(text, /Scope \(from SHOP\)\n {2}Covers: Prices/);
  assert.match(text, /Must not\n {2}PAY-N01 {2}A card number is never stored/);
  assert.match(text, /PAY-S01 {2}Given An unpaid order; when The customer pays twice; expected One charge is made/);
  assert.match(text, /Why\n {2}PAY-001 {2}A customer who is charged twice/);
  assert.match(text, /From SHOP, above this module\n {2}SHOP-001 {2}Prices are shown with tax/);
  assert.match(text, /Referenced rows\n {2}SHIP-001 {2}A paid order is sent within a day/);
});

test("coverage finds citations, wrong citations and rows that nothing cites", () => {
  const root = write({ ...FILES, "ship/SPEC.md": SHIP.replace("key: SHIP", "key: SHIP\nretired: [SHIP-002]") });
  const code = write({ "pay.test.ts": "// PAY-001 and PAY-S01\n// SHIP-002, SHIP-009, UTF-8 and OTHER-001\n", "node_modules/x.js": "PAY-002" });
  const result = coverage(loadSpec(root), [code]);
  assert.deepEqual(result.citations.map((c) => `${c.id}:${c.line} ${c.problem}`), [
    "PAY-001:1 null",
    "PAY-S01:1 null",
    "SHIP-002:2 is retired",
    "SHIP-009:2 is not in the spec",
  ]);
  assert.deepEqual(result.uncited.map((row) => row.id), ["SHOP-001", "PAY-002", "PAY-N01", "SHIP-001"]);
  assert.equal(result.rows, 6);
});

test("diff lists rows added, removed and reworded, and fails a removal that is not retired", () => {
  const before = loadSpec(write(FILES));
  const pay = PAY.replace("An order is charged once", "An order is charged at most once")
    .replace('| <a id="PAY-002"></a>PAY-002 | A paid order is sent ([SHIP-001]) |\n', "")
    .replace("[SHIP-001]: ../ship/SPEC.md#SHIP-001\n", "")
    .replace("[SHOP, SHIP]", "[SHOP]");
  const ship = SHIP.replace("\n## Open questions", '| <a id="SHIP-002"></a>SHIP-002 | An order is packed in a box |\n\n## Open questions');
  const changes = diffSpecs(before, loadSpec(write({ ...FILES, "pay/SPEC.md": pay, "ship/SPEC.md": ship })));
  assert.deepEqual(changes.map((c) => `${c.what} ${c.id} ${c.failure ? "fails" : "ok"}`), ["reworded PAY-001 ok", "removed PAY-002 fails", "added SHIP-002 ok"]);
  const retired = diffSpecs(before, loadSpec(write({ ...FILES, "pay/SPEC.md": pay.replace("key: PAY", "key: PAY\nretired: [PAY-002]") })));
  assert.equal(retired.find((c) => c.id === "PAY-002")!.failure, null);
});

test("a key can be a word of up to twelve letters", () => {
  const files = Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, text.replaceAll("SHIP", "SHIPPINGDEPT")]));
  assert.deepEqual(loadSpec(write(files)).reports, []);
  assert.ok(broken("ship/SPEC.md", (t) => t.replaceAll("SHIP", "SHIPPINGDEPTS")).includes("FORM-011"));
});

test("a spec compiles into one file in which every reference leads to an anchor", () => {
  for (const root of ["spec", "examples/hop"]) {
    const spec = loadSpec(join(REPOSITORY, root));
    const out = mkdtempSync(join(tmpdir(), "spec-spec-"));
    const [file, ...others] = compileSpec(spec, out);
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
    assert.equal(text, readFileSync(compileSpec(spec, out)[0]!, "utf8"));
  }
});

test("a spec is not compiled into itself, over a module, or with failures", () => {
  const root = write(FILES);
  assert.throws(() => compileSpec(loadSpec(root), join(root, "out")), SpecError);
  assert.throws(() => compileSpec(loadSpec(root), write(FILES)), SpecError);
  const broken = write({ ...FILES, "ship/SPEC.md": SHIP.replace('<a id="SHIP-001"></a>', "") });
  assert.throws(() => compileSpec(loadSpec(broken), mkdtempSync(join(tmpdir(), "spec-spec-"))), SpecError);
});

// -- the command -------------------------------------------------------------------------

test("check exits 0 on a spec that conforms and 1 on one that does not", () => {
  assert.equal(run("check", "examples/hop").status, 0);
  const root = write({ ...FILES, "ship/SPEC.md": SHIP.replace('<a id="SHIP-001"></a>', "") });
  const result = run("check", root);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /SPEC\.md:13: SHIP-001 has no anchor.*\[FORM-054\]\n3 modules, 8 rows: 1 failure/);
});

test("coverage and diff run from the command line", () => {
  const cited = run("coverage", "packages/spec-spec/test");
  assert.match(cited.stdout, /rows in force are cited/);
  assert.equal(run("diff", "HEAD", "spec").status === 2, false);
});

test("the command exits 2 when it cannot act", () => {
  assert.equal(run("check", tmpdir()).status, 2);
  assert.equal(run("nonsense").status, 2);
  assert.equal(run("closure").status, 2);
  assert.equal(run("coverage").status, 2);
  assert.equal(run("diff", "no-such-revision", "examples/hop").status, 2);
  assert.match(run("--version").stdout, /Spec Spec 0\.1/);
});
