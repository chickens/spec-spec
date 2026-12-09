import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { test } from "node:test";
import { buildSpec, changes, cobertura, coverage, DEFAULT_TESTS, exportSpec, findRoot, formatSpec, isTest, junit, lcov, loadSpec, markAfter, requirements, show, specAt, SpecError, statement } from "../src/index.ts";

const REPOSITORY = resolve(import.meta.dirname, "../../..");
const CLI = resolve(import.meta.dirname, "../src/cli.ts");

// -- a small spec that conforms, and ways of changing it -------------------------

const INDEX = `# Shop

Sells things.

## Contents

- [Prices](shop.md)
- [Payments](pay.md)
- [Shipping](orders/ship.md)
`;

/** The index with a section named Specification info that has the items given, each as `name: value`. */
const withInfo = (...items: string[]) => (index: string): string =>
  `${index}\n## Specification info\n\n${items.map((item) => `- ${item}\n`).join("")}`;

const SHOP = `# Prices

How prices are shown.

## Scope

### Covers

- Prices

### Leaves

- Colours

## Prices

| ID | Requirement |
| --- | --- |
| <a id="SHOP-prices-with-tax"></a>SHOP-prices-with-tax | Prices are shown with tax |
`;

const PAY = `# Payments

Takes payment for an order.

## Scope

### Covers

- Charges

### Leaves

- Receipts

## Charging

The customer pays by card.

| Term | Meaning | ID |
| --- | --- | --- |
| Charge | One attempt to take payment | <a id="PAY-charge"></a>PAY-charge |

| ID | Requirement |
| --- | --- |
| <a id="PAY-charged-once"></a>PAY-charged-once | An order is charged once, at the price shown ([SHOP-prices-with-tax]) |
| <a id="PAY-paid-order-sent"></a>PAY-paid-order-sent | A paid order is sent ([SHIP-sent-within-day]) |
| <a id="PAY-no-card-numbers"></a>PAY-no-card-numbers | A card number is never stored |
| <a id="PAY-double-payment"></a>PAY-double-payment | When the customer pays for an unpaid order twice, one charge is made ([PAY-charged-once]) |

A double charge has to be found and refunded by hand. This is the reason for [PAY-charged-once].

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-refunds"></a>PAY-refunds | Are refunds made from here? | No refund is built |

## References

- [Prices](shop.md): [SHOP-prices-with-tax]
- [Shipping](orders/ship.md): [SHIP-sent-within-day]

[SHIP-sent-within-day]: orders/ship.md#SHIP-sent-within-day
[SHOP-prices-with-tax]: shop.md#SHOP-prices-with-tax
`;

const SHIP = `# Shipping

Sends orders.

## Scope

### Covers

- Sending

### Leaves

- Packaging

## Sending

| ID | Requirement |
| --- | --- |
| <a id="SHIP-sent-within-day"></a>SHIP-sent-within-day | A paid order is sent within a day |
`;

type Files = Record<string, string>;
const FILES: Files = { "SPEC.md": INDEX, "shop.md": SHOP, "pay.md": PAY, "orders/ship.md": SHIP };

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

for (const spec of ["spec", "examples/hop/spec", "template"]) {
  test(`${spec} conforms`, () => {
    assert.deepEqual(loadSpec(join(REPOSITORY, spec)).reports, []);
  });
  test(`${spec} is as the formatter would leave it`, () => {
    const read = loadSpec(join(REPOSITORY, spec));
    const files = [read.index, ...read.modules].map((module) => [module.path, module.lines.join("\n")]);
    assert.deepEqual(formatSpec(write(Object.fromEntries(files))), []);
  });
}

test("the sample module in the standard conforms", () => {
  const format = readFileSync(join(REPOSITORY, "spec/format.md"), "utf8");
  const sample = /^````markdown\n([\s\S]*?)^````$/m.exec(format)![1]!;
  const index = INDEX.replace("- [Payments](pay.md)\n- [Shipping](orders/ship.md)", "- [Payments](payments.md)\n- [Cart](cart.md)");
  const shop = SHOP.replaceAll("SHOP-prices-with-tax", "SHOP-no-card-data");
  const cart = SHIP.replaceAll("SHIP-sent-within-day", "CART-order-total");
  assert.deepEqual(loadSpec(write({ "SPEC.md": index, "shop.md": shop, "payments.md": sample, "cart.md": cart })).reports, []);
});

test("every row that the tool cites is a row of the standard", () => {
  const result = coverage(loadSpec(join(REPOSITORY, "spec")), [join(REPOSITORY, "packages/spec-spec/src")]);
  assert.deepEqual(result.citations.filter((citation) => citation.problem), []);
});

// -- reading ---------------------------------------------------------------------------

test("a spec with Windows line endings is read the same", () => {
  const files = Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, text.replace(/\n/g, "\r\n")]));
  const spec = loadSpec(findRoot(write(files)));
  assert.deepEqual(spec.reports, []);
  assert.equal(spec.modules.length, 3);
});

test("the small spec conforms and is read in full, with the modules in the order of the contents list", () => {
  const spec = loadSpec(write(FILES));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules.map((module) => `${module.key} ${module.path}`), ["SHOP shop.md", "PAY pay.md", "SHIP orders/ship.md"]);
  const pay = spec.modules[1]!;
  assert.deepEqual(pay.rows.map((row) => `${row.id} ${row.kind}`), [
    "PAY-charge term",
    "PAY-charged-once requirement",
    "PAY-paid-order-sent requirement",
    "PAY-no-card-numbers requirement",
    "PAY-double-payment requirement",
    "PAY-refunds question",
  ]);
  assert.deepEqual(pay.rows[1]!.headings, ["Payments", "Charging"]);
  assert.deepEqual(pay.rows[1]!.references, ["SHOP-prices-with-tax"]);
  assert.deepEqual(pay.rows[0]!.cells, ["Charge", "One attempt to take payment"]);
  assert.equal(pay.description, "Takes payment for an order.");
  assert.deepEqual(spec.modules[0]!.scopes, [{ of: null, line: 5, covers: "- Prices", leaves: "- Colours" }]);
});

test("the root is found from a directory inside it, and from the directory that holds spec/", () => {
  const root = write(FILES);
  assert.equal(findRoot(join(root, "orders")), root);
  const holder = write(Object.fromEntries(Object.entries(FILES).map(([path, text]) => [`spec/${path}`, text])));
  assert.equal(findRoot(holder), join(holder, "spec"));
  assert.throws(() => findRoot(tmpdir()), SpecError);
});

test("a Markdown file that the contents list does not link to is not a module", () => {
  const spec = loadSpec(write({ ...FILES, "README.md": "# Notes\n\nSee PAY-charged-once.\n", "assets/notes.md": "Notes.\n" }));
  assert.deepEqual(spec.reports, []);
  assert.equal(spec.modules.length, 3);
});

test("the key of a module is read from its IDs", () => {
  const spec = loadSpec(write({ ...FILES, "notes.md": "# Notes\n\nNothing is decided yet.\n\n## Scope\n\n### Covers\n\n- Notes\n\n### Leaves\n\n- Nothing\n", "SPEC.md": INDEX.replace("- [Shipping]", "- [Notes](notes.md)\n- [Shipping]") }));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules.map((module) => module.key), ["SHOP", "PAY", "", "SHIP"]);
  assert.match(show(spec, "notes.md"), /^Notes {2}\(notes\.md\)\n\nNothing is decided yet\./);
});

test("a section holds any Markdown, and only the three tables declare rows", () => {
  const more = [
    "## Sending",
    "",
    "Orders go by post.",
    "",
    "- one",
    "- two",
    "",
    "| Parcel | Days |",
    "| --- | --- |",
    "| Small | 1 |",
    "",
    "````markdown",
    "```http",
    "POST /orders",
    "```",
    "| ID | Requirement |",
    '| <a id="SHIP-in-code"></a>SHIP-in-code | Not a row |',
    "````",
    "",
    "### By post",
    "",
  ].join("\n");
  const spec = loadSpec(write({ ...FILES, "orders/ship.md": SHIP.replace("## Sending\n\n", more + "\n") }));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules[2]!.rows.map((row) => `${row.id} ${row.headings.join(" > ")}`), ["SHIP-sent-within-day Shipping > Sending > By post"]);
});

type Case = [name: string, rule: string, path: string, change: (text: string) => string, more?: Files];
const TABLE = "| ID | Requirement |\n| --- | --- |";
const CASES: Case[] = [
  ["a module with front matter", "FORM-no-front-matter", "orders/ship.md", (t) => "---\nkey: SHIP\n---\n\n" + t],
  ["a key in lower case", "FORM-id-shape", "orders/ship.md", (t) => t.replaceAll("SHIP", "ship")],
  ["a key that two modules use", "FORM-module-key", "orders/ship.md", (t) => t.replaceAll("SHIP", "PAY")],
  ["a version that is not two numbers", "FORM-setting-version", "SPEC.md", withInfo("spec-spec: latest")],
  ["a link definition that leads to no file", "FORM-file-links", "pay.md", (t) => t.replace("orders/ship.md#SHIP", "orders/sent.md#SHIP")],
  ["a link definition that leads outside the spec folder", "FORM-path-allowed", "pay.md", (t) => t.replace("orders/ship.md#SHIP", "../shared/ship.md#SHIP")],
  ["a link definition that leads to another module than the one that declares the ID", "FORM-link-definitions", "pay.md", (t) => t.replace("orders/ship.md#SHIP", "SPEC.md#SHIP")],
  ["a link to a file outside the spec folder", "FORM-path-allowed", "orders/ship.md", (t) => t.replace("## Sending\n", "## Sending\n\nSee [the code](../../src/ship.ts).\n")],
  ["a link definition for a file outside the spec folder", "FORM-path-allowed", "orders/ship.md", (t) => t + "\nSee [the code][code].\n\n[code]: ../../src/ship.ts\n"],
  ["a link to a file that does not exist", "FORM-file-links", "orders/ship.md", (t) => t.replace("within a day", "within [a day](assets/day.txt)")],
  ["a link with an absolute path", "FORM-file-links", "orders/ship.md", (t) => t.replace("within a day", "within [a day](/etc/hosts)")],
  ["a setting that the standard does not have", "FORM-specification-info", "SPEC.md", withInfo("strict: true")],
  ["a setting that is given twice", "FORM-specification-info", "SPEC.md", withInfo("spec-spec: 0.2", "spec-spec: 0.2")],
  ["a setting without a value", "FORM-specification-info", "SPEC.md", withInfo("max-cell-length: ")],
  ["an item under Specification info that is not a name and a value", "FORM-specification-info", "SPEC.md", withInfo("Written in 2026")],
  ["two sections named Specification info", "FORM-specification-info", "SPEC.md", (t) => withInfo("spec-spec: 0.2")(withInfo("max-cell-length: 400")(t))],
  ["allow with a directory that does not exist", "FORM-setting-allow", "SPEC.md", withInfo("allow: ../no-such-directory-here")],
  ["allow with a directory inside the spec folder", "FORM-setting-allow", "SPEC.md", withInfo("allow: orders")],
  ["allow with an absolute path", "FORM-setting-allow", "SPEC.md", withInfo("allow: /tmp")],
  ["max-cell-length that is not a whole number", "FORM-setting-cell-length", "SPEC.md", withInfo("max-cell-length: long")],
  ["a cell longer than the max-cell-length setting", "FORM-cell-length", "orders/ship.md", (t) => t, { "SPEC.md": withInfo("max-cell-length: 20")(INDEX) }],
  ["a Scope without Leaves", "FORM-scope-sections", "shop.md", (t) => t.replace("### Leaves\n\n- Colours\n\n", "")],
  ["a Scope with nothing under Leaves", "FORM-scope-sections", "shop.md", (t) => t.replace("- Colours\n\n", "")],
  ["a Scope with two Covers sections", "FORM-scope-sections", "shop.md", (t) => t.replace("- Colours\n", "- Colours\n\n### Covers\n\n- Sizes\n")],
  ["a Scope whose Covers and Leaves are not one level below it", "FORM-scope-sections", "shop.md", (t) => t.replace("### Covers", "#### Covers").replace("### Leaves", "#### Leaves")],
  ["a Scope of a section without Leaves", "FORM-scope-sections", "orders/ship.md", (t) => t.replace("## Sending\n", "## Sending\n\n### Scope\n\n#### Covers\n\n- Parcels\n")],
  ["a table with IDs straight after a Scope, with no heading between", "FORM-scope-no-rows", "orders/ship.md", (t) => t.replace("## Sending\n", "## Sending\n\n### Scope\n\n#### Covers\n\n- Parcels\n\n#### Leaves\n\n- Boxes\n")],
  ["two Scopes for the whole module", "FORM-scope-per-section", "shop.md", (t) => t.replace("## Prices\n", "## Scope\n\n### Covers\n\n- Sizes\n\n### Leaves\n\n- Fonts\n\n## Prices\n")],
  ["two Scopes in one section", "FORM-scope-per-section", "orders/ship.md", (t) => t.replace("## Sending\n", "## Sending\n\n### Scope\n\n#### Covers\n\n- Parcels\n\n#### Leaves\n\n- Boxes\n\n### Scope\n\n#### Covers\n\n- Letters\n\n#### Leaves\n\n- Stamps\n")],
  ["a Scope written as one list", "FORM-scope-sections", "shop.md", (t) => t.replace("### Covers\n\n- Prices\n\n### Leaves\n\n- Colours\n", "- Covers: prices\n- Leaves: colours\n")],
  ["a file with rows that the contents list does not link to", "FORM-contents-lists-all", "SPEC.md", (t) => t.replace("- [Shipping](orders/ship.md)\n", "")],
  ["a contents item for a file that is listed already", "FORM-contents-list", "SPEC.md", (t) => t.replace("- [Shipping]", "- [Payments again](pay.md)\n- [Shipping]")],
  ["a contents item for the index itself", "FORM-contents-list", "SPEC.md", (t) => t.replace("- [Shipping]", "- [Shop](SPEC.md)\n- [Shipping]")],
  ["an index without a Contents section", "FORM-contents-list", "SPEC.md", (t) => t.replace("## Contents", "## Modules")],
  ["an index that declares an ID", "FORM-index-no-ids", "SPEC.md", (t) => t + "\n| ID | Requirement |\n| --- | --- |\n| <a id=\"TOP-fast\"></a>TOP-fast | The shop is fast |\n"],
  ["a contents item that links to no file", "FORM-file-links", "SPEC.md", (t) => t.replace("- [Shipping]", "- [Notes](notes.md)\n- [Shipping]")],
  ["a table with an ID column and headings of its own", "FORM-id-tables", "orders/ship.md", (t) => t.replace(TABLE, "| ID | Rule |\n| --- | --- |")],
  ["an ID declared outside a table", "FORM-id-tables", "orders/ship.md", (t) => t.replace("## Sending\n", '## Sending\n\n<a id="SHIP-loose-anchor"></a>Orders go by post.\n')],
  ["a requirement with nothing under Requirement", "FORM-cells-filled", "orders/ship.md", (t) => t.replace("| A paid order is sent within a day |", "| |")],
  ["a row with too many cells", "FORM-cells-filled", "orders/ship.md", (t) => t.replace("| A paid order is sent within a day |", "| The order is paid | A paid order is sent within a day |")],
  ["a term without a meaning", "FORM-cells-filled", "pay.md", (t) => t.replace("| Charge | One attempt to take payment |", "| Charge | |")],
  ["a cell of more than 300 characters", "FORM-cell-length", "orders/ship.md", (t) => t.replace("within a day", "within a day" + " and a day".repeat(30))],
  ["a requirement that uses should", "FORM-no-soft-words", "orders/ship.md", (t) => t.replace("is sent", "should be sent")],
  ["two keys in one module", "FORM-module-key", "pay.md", (t) => t.replaceAll("PAY-no-card-numbers", "CARD-no-card-numbers")],
  ["an ID whose name has six words", "FORM-id-shape", "orders/ship.md", (t) => t.replaceAll("SHIP-sent-within-day", "SHIP-sent-within-one-day-of-payment")],
  ["an ID whose name is a number", "FORM-id-shape", "orders/ship.md", (t) => t.replaceAll("SHIP-sent-within-day", "SHIP-001")],
  ["a row whose first cell is not an ID", "FORM-id-shape", "orders/ship.md", (t) => t.replace('<a id="SHIP-sent-within-day"></a>SHIP-sent-within-day', "?")],
  ["a row without its anchor", "FORM-id-anchor", "orders/ship.md", (t) => t.replace('<a id="SHIP-sent-within-day"></a>', "")],
  ["an ID declared twice", "FORM-id-unique", "pay.md", (t) => t.replaceAll("PAY-paid-order-sent", "PAY-charged-once")],
  ["a reference to a row that does not exist", "FORM-reference-exists", "pay.md", (t) => t.replaceAll("SHOP-prices-with-tax", "SHOP-no-such-row")],
  ["a reference to a module that does not exist", "FORM-reference-exists", "orders/ship.md", (t) => t.replace("within a day", "within a day ([CART-order-total])")],
  ["a reference without a link definition", "FORM-link-definitions", "pay.md", (t) => t.replace("[SHIP-sent-within-day]: orders/ship.md#SHIP-sent-within-day\n", "")],
  ["a link definition with the wrong path", "FORM-link-definitions", "pay.md", (t) => t.replace("orders/ship.md#", "ship.md#")],
  ["a link definition for an ID that the file declares", "FORM-no-local-definitions", "pay.md", (t) => t + "[PAY-charged-once]: #PAY-charged-once\n"],
  ["a link definition with a path for an ID that the file declares", "FORM-no-local-definitions", "pay.md", (t) => t + "[PAY-charged-once]: pay.md#PAY-charged-once\n"],
  ["an ID outside square brackets", "FORM-no-bare-ids", "orders/ship.md", (t) => t.replace("within a day", "within a day of PAY-charged-once")],
  ["an ID outside square brackets in the text of a section", "FORM-no-bare-ids", "orders/ship.md", (t) => t.replace("## Sending\n", "## Sending\n\nSee SHIP-sent-within-day.\n")],
  ["a References section that leaves out a row the file references", "FORM-references-list", "pay.md", (t) => t.replace("- [Shipping](orders/ship.md): [SHIP-sent-within-day]\n", "")],
  ["a References section with a row of the same file", "FORM-references-list", "pay.md", (t) => t.replace("- [Shipping]", "- [Payments](pay.md): [PAY-charged-once]\n- [Shipping]")],
  ["two References sections", "FORM-references-list", "pay.md", (t) => t.replace("## References", "## References\n\n## References")],
  ["a link definition that is not used", "FORM-no-unused-definitions", "orders/ship.md", (t) => t + "\n[PAY-charged-once]: ../pay.md#PAY-charged-once\n"],
];

for (const [name, rule, path, change, more] of CASES) {
  test(`${name} breaks ${rule}`, () => {
    const rules = broken(path, change, more);
    assert.ok(rules.includes(rule), `expected ${rule}, got ${rules.join(", ") || "nothing"}`);
  });
}

test("code is not scanned for references or IDs", () => {
  assert.deepEqual(broken("orders/ship.md", (t) => t.replace("within a day", "within a day, as `[PAY-sent-within-day]` and `PAY-charged-once` show")), []);
});

// -- references and paths ---------------------------------------------------------------

test("a file uses a row of another module only with a link definition for it", () => {
  const ship = SHIP.replace("within a day", "within a day ([SHOP-prices-with-tax])");
  const reports = loadSpec(write({ ...FILES, "orders/ship.md": ship })).reports;
  assert.deepEqual(reports.map((report) => report.rule), ["FORM-link-definitions"]);
  assert.match(reports[0]!.message, /add `\[SHOP-prices-with-tax\]: \.\.\/shop\.md#SHOP-prices-with-tax`/);
  assert.deepEqual(loadSpec(write({ ...FILES, "orders/ship.md": ship + "\n[SHOP-prices-with-tax]: ../shop.md#SHOP-prices-with-tax\n" })).reports, []);
});

test("two modules can use rows of each other", () => {
  const ship = SHIP.replace("within a day", "within a day ([PAY-charged-once])") + "\n[PAY-charged-once]: ../pay.md#PAY-charged-once\n";
  assert.deepEqual(loadSpec(write({ ...FILES, "orders/ship.md": ship })).reports, []);
});

test("a spec follows the version that its index names, or the newest that the tool supports", () => {
  assert.equal(loadSpec(write(FILES)).version, "0.3");
  assert.equal(loadSpec(write({ ...FILES, "SPEC.md": withInfo("spec-spec: 0.3")(INDEX) })).version, "0.3");
  // A spec that names an older version that the tool supports is still read.
  assert.equal(loadSpec(write({ ...FILES, "SPEC.md": withInfo("spec-spec: 0.2")(INDEX) })).version, "0.2");
  assert.equal(loadSpec(write({ ...FILES, "SPEC.md": withInfo("`spec-spec`: `0.2`")(INDEX) })).version, "0.2");
  assert.throws(() => loadSpec(write({ ...FILES, "SPEC.md": withInfo("spec-spec: 9.0")(INDEX) })), /names Spec Spec 9\.0/);
});

test("Specification info is optional, and max-cell-length replaces the limit of 300", () => {
  const long = SHIP.replace("within a day", "within a day" + " and a day".repeat(30));
  assert.equal(loadSpec(write(FILES)).maxCellLength, 300);
  const spec = loadSpec(write({ ...FILES, "orders/ship.md": long, "SPEC.md": withInfo("max-cell-length: 400")(INDEX) }));
  assert.deepEqual(spec.reports, []);
  assert.equal(spec.maxCellLength, 400);
});

test("a section named Specification info holds settings only in the index, and can hold other text there", () => {
  const spec = loadSpec(write({ ...FILES, "shop.md": SHOP + "\n## Specification info\n\n- currency: GBP\n" }));
  assert.deepEqual(spec.reports, []);
  const index = INDEX + "\n### Specification info\n\nThis spec follows the Spec Spec.\n\n* `max-cell-length`: `400`\n";
  assert.equal(loadSpec(write({ ...FILES, "SPEC.md": index })).maxCellLength, 400);
});

test("a module is any Markdown: it needs no title, no description and no Scope", () => {
  const bare = "| ID | Requirement |\n| --- | --- |\n| <a id=\"SHOP-prices-with-tax\"></a>SHOP-prices-with-tax | Prices are shown with tax |\n";
  const spec = loadSpec(write({ ...FILES, "shop.md": bare }));
  assert.deepEqual(spec.reports, []);
  const shop = spec.modules[0]!;
  assert.deepEqual([shop.title, shop.description, shop.scopes.length, shop.rows[0]!.headings.length], ["", "", 0, 0]);
  assert.match(show(spec, "SHOP"), /^SHOP {2}\(shop\.md\)\n\nRequirements/);
  const out = mkdtempSync(join(tmpdir(), "spec-spec-"));
  assert.match(readFileSync(buildSpec(spec, out)[0]!, "utf8"), /<a id="SHOP"><\/a>\n\nModule `shop\.md`/);
});

test("headings can be at any level and in any order", () => {
  const text = SHIP.replace("# Shipping", "### Shipping").replace("## Sending", "# Sending") + "\n# Returns\n\nReturns are free.\n";
  const spec = loadSpec(write({ ...FILES, "orders/ship.md": text }));
  assert.deepEqual(spec.reports, []);
  assert.equal(spec.modules[2]!.title, "Sending");
  assert.deepEqual(spec.modules[2]!.rows[0]!.headings, ["Sending"]);
});

test("a Scope applies to the section that holds it, at any level", () => {
  const scope = "### Scope\n\nWhat this section settles.\n\n#### Covers\n\n- Parcels\n\n#### Leaves\n\n- Boxes\n\n##### Kinds of box\n\nAny.\n";
  const spec = loadSpec(write({ ...FILES, "orders/ship.md": SHIP.replace("## Sending\n", `## Sending\n\n${scope}\n### By post\n`) }));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules[2]!.scopes.map((entry) => `${entry.of}: ${entry.covers} / ${entry.leaves}`), ["null: - Sending / - Packaging", "Sending: - Parcels / - Boxes\nAny."]);
  assert.match(show(spec, "SHIP"), /Scope of Sending\n {2}Covers\n {4}- Parcels\n {2}Leaves\n {4}- Boxes/);
});

test("the contents is a list of links, nested and numbered as the authors like", () => {
  const index = INDEX.replace("- [Payments](pay.md)\n- [Shipping](orders/ship.md)", "- [Payments](pay.md)\n  1. [Shipping](orders/ship.md)\n- Later: returns\n- [The carrier](https://example.com/carrier)");
  const spec = loadSpec(write({ ...FILES, "SPEC.md": index.replace("## Contents", "## About\n\n### Contents") }));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules.map((module) => module.path), ["shop.md", "pay.md", "orders/ship.md"]);
});

test("a module outside the spec folder is read only when allow lists a directory that holds it", () => {
  const limit = SHIP.replaceAll("SHIP-sent-within-day", "LIMIT-refuse-at-limit");
  const pay = PAY.replace("A card number is never stored", "A card number is never stored ([LIMIT-refuse-at-limit])")
    .replace("[SHIP-sent-within-day]: ", "[LIMIT-refuse-at-limit]: ../shared/limit.md#LIMIT-refuse-at-limit\n[SHIP-sent-within-day]: ")
    .replace("- [Shipping](orders/ship.md): [SHIP", "- [Shipping](../shared/limit.md): [LIMIT-refuse-at-limit]\n- [Shipping](orders/ship.md): [SHIP");
  const files = (index: string): Files => ({ "spec/SPEC.md": index, "spec/shop.md": SHOP, "spec/pay.md": pay, "spec/orders/ship.md": SHIP, "shared/limit.md": limit, "src/pay.ts": "// code\n" });
  const refused = loadSpec(join(write(files(INDEX)), "spec"));
  assert.ok(refused.reports.some((report) => report.rule === "FORM-path-allowed"));
  assert.equal(refused.modules.length, 3);

  const listing = INDEX.replace("- [Shipping]", "- [Rate limiting](../shared/limit.md)\n- [Shipping]");
  const root = write(files(withInfo("allow: ../shared")(listing)));
  const spec = loadSpec(join(root, "spec"));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules.map((module) => `${module.key} ${module.path} ${module.outside}`), ["SHOP shop.md false", "PAY pay.md false", "LIMIT ../shared/limit.md true", "SHIP orders/ship.md false"]);
  // The formatter leaves the module outside the folder as it is, and the code stays out of reach.
  assert.deepEqual(formatSpec(join(root, "spec")), []);
  writeFileSync(join(root, "spec/orders/ship.md"), SHIP.replace("## Sending\n", "## Sending\n\nSee [the code](../../src/pay.ts).\n"));
  assert.deepEqual(loadSpec(join(root, "spec")).reports.map((report) => report.rule), ["FORM-path-allowed"]);
});

test("a path that differs from the file's name in upper and lower case is reported", () => {
  const rules = broken("pay.md", (t) => t.replace("The customer pays by card.", "The customer pays by [card](Assets/card.png)."), { "assets/card.png": "png" });
  assert.deepEqual(rules, ["FORM-file-links"]);
});

// -- formatting ----------------------------------------------------------------------------

test("the formatter writes anchors, the lists of References sections and link definitions, and nothing else", () => {
  const strip = (text: string) =>
    text
      .replace(/<a id="[^"]*"><\/a>/g, "")
      .replace(/^\[[A-Z0-9a-z-]+\]: .*\n/gm, "")
      .replace(/^- \[[^\]]+\]\([^)]+\): \[.*\n/gm, "")
      .trimEnd() + "\n";
  const root = write(Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, strip(text)])));
  assert.notDeepEqual(loadSpec(root).reports, []);
  assert.equal(formatSpec(root).length, 3);
  assert.deepEqual(loadSpec(root).reports, []);
  assert.equal(readFileSync(join(root, "SPEC.md"), "utf8"), INDEX);
  assert.equal(readFileSync(join(root, "shop.md"), "utf8"), SHOP);
  assert.equal(readFileSync(join(root, "pay.md"), "utf8"), PAY);
  assert.equal(readFileSync(join(root, "orders/ship.md"), "utf8"), SHIP);
  assert.deepEqual(formatSpec(root), []);
  // A link definition for a row of the file itself is taken out.
  writeFileSync(join(root, "pay.md"), PAY + "[PAY-charged-once]: #PAY-charged-once\n");
  assert.deepEqual(formatSpec(root).map((file) => file.slice(root.length + 1)), ["pay.md"]);
  assert.equal(readFileSync(join(root, "pay.md"), "utf8"), PAY);
});

test("a References section is optional, can be anywhere in a file, and holds what the formatter writes", () => {
  const without = PAY.replace("## References\n\n- [Prices](shop.md): [SHOP-prices-with-tax]\n- [Shipping](orders/ship.md): [SHIP-sent-within-day]\n\n", "");
  assert.deepEqual(loadSpec(write({ ...FILES, "pay.md": without })).reports, []);
  // A stale list under a heading in the middle of the file is replaced, and the heading after it stays.
  const stale = without.replace("## Charging", "### References\n\nOld text.\n\n- [Cart](cart.md): [CART-order-total]\n## Charging");
  const root = write({ ...FILES, "pay.md": stale, "shop.md": SHOP.replace("# Prices\n\n", "") });
  assert.deepEqual(formatSpec(root).map((file) => file.slice(root.length + 1)), ["pay.md"]);
  assert.deepEqual(loadSpec(root).reports, []);
  assert.match(readFileSync(join(root, "pay.md"), "utf8"), /\n### References\n\n- \[shop\.md\]\(shop\.md\): \[SHOP-prices-with-tax\]\n- \[Shipping\]\(orders\/ship\.md\): \[SHIP-sent-within-day\]\n\n## Charging\n/);
  // A file that references no other module has an empty section.
  const alone = write({ ...FILES, "shop.md": SHOP + "\n## References\n\n- [Payments](pay.md): [PAY-charge]\n" });
  formatSpec(alone);
  assert.equal(readFileSync(join(alone, "shop.md"), "utf8"), SHOP + "\n## References\n");
  assert.deepEqual(loadSpec(alone).reports, []);
});

// -- showing ---------------------------------------------------------------------------

test("the export gives every row with its cells by heading", () => {
  const data = exportSpec(loadSpec(write(FILES))) as { modules: { key: string; path: string; rows: { id: string; headings: string[]; cells: Record<string, string> }[] }[] };
  assert.equal(data.modules[1]!.path, "pay.md");
  const row = data.modules[1]!.rows.find((r) => r.id === "PAY-double-payment")!;
  assert.equal(row.cells.Requirement, "When the customer pays for an unpaid order twice, one charge is made ([PAY-charged-once])");
  assert.deepEqual(row.headings, ["Payments", "Charging"]);
});

test("show prints the modules that a module uses, its Scope, its own rows, and the rows it references", () => {
  const text = show(loadSpec(write(FILES)), "PAY");
  assert.match(text, /^PAY {2}Payments {2}\(pay\.md\)\n\nTakes payment for an order\./);
  assert.match(text, /Uses\n {2}SHOP {2}Prices {2}\(shop\.md\)\n {2}SHIP {2}Shipping {2}\(orders\/ship\.md\)\n/);
  assert.match(text, /Scope\n {2}Covers\n {4}- Charges\n {2}Leaves\n {4}- Receipts/);
  assert.match(text, /Terms\n {2}PAY-charge {2}Charge: One attempt to take payment/);
  assert.match(text, / {2}PAY-no-card-numbers {2}A card number is never stored/);
  assert.match(text, /PAY-double-payment {2}When the customer pays for an unpaid order twice, one charge is made/);
  assert.match(text, /Open questions\n {2}PAY-refunds {2}Are refunds made from here\? Until decided: No refund is built/);
  assert.match(text, /Referenced rows\n {2}SHOP-prices-with-tax {2}Prices are shown with tax\n {2}SHIP-sent-within-day {2}A paid order is sent within a day/);
  assert.throws(() => show(loadSpec(write(FILES)), "CART"), SpecError);
});

test("coverage finds citations, wrong citations and rows that nothing cites", () => {
  const root = write(FILES);
  const code = write({ "pay.test.ts": "// PAY-charged-once and PAY-double-payment\n// SHIP-missing-row, SHIP-only, UTF-8 and OTHER-some-row\n", "node_modules/x.js": "PAY-paid-order-sent" });
  const result = coverage(loadSpec(root), [code]);
  assert.deepEqual(result.citations.map((c) => `${c.id}:${c.line} ${c.problem}`), [
    "PAY-charged-once:1 null",
    "PAY-double-payment:1 null",
    "SHIP-missing-row:2 is not in the spec",
  ]);
  assert.deepEqual(result.uncited.map((row) => row.id), ["SHOP-prices-with-tax", "PAY-paid-order-sent", "PAY-no-card-numbers", "SHIP-sent-within-day"]);
  assert.equal(result.rows, 6);
});

test("coverage tells a citation in a test from one in the code, and lists the rows that no test cites", () => {
  const root = write(FILES);
  const code = write({ "pay.ts": "// PAY-charged-once\n// PAY-no-card-numbers\n", "pay.test.ts": "// PAY-charged-once\n", "tests/ship.ts": "// SHIP-sent-within-day\n" });
  const result = coverage(loadSpec(root), [code]);
  assert.deepEqual(result.citations.map((c) => `${c.id} ${c.file.slice(code.length + 1)} ${c.test}`), [
    "PAY-charged-once pay.test.ts true",
    "PAY-charged-once pay.ts false",
    "PAY-no-card-numbers pay.ts false",
    "SHIP-sent-within-day tests/ship.ts true",
  ]);
  assert.deepEqual(result.untested.map((row) => row.id), ["PAY-no-card-numbers"]);
  assert.ok(!result.uncited.some((row) => row.id === "PAY-no-card-numbers"));
});

test("coverage is written as JUnit XML, LCOV and Cobertura XML, with a requirement as a test and as a line", () => {
  const root = write(FILES);
  const code = write({ "pay.ts": "// PAY-charged-once\n// PAY-no-card-numbers <&> SHIP-missing-row\n", "pay.test.ts": "// PAY-charged-once\n" });
  const spec = loadSpec(root);
  const result = coverage(spec, [code]);
  const lineOf = (id: string) => spec.modules.flatMap((module) => module.rows).find((row) => row.id === id)!.line;
  const pay = spec.modules.find((module) => module.key === "PAY")!;
  assert.match(readFileSync(pay.file, "utf8").split("\n")[lineOf("PAY-charged-once") - 1]!, /PAY-charged-once \|/);
  const options = { from: join(root, ".."), requireTests: false };
  const folder = root.split("/").pop()!;

  // JUnit: a suite for each module with requirements, and a case for each requirement. One that nothing cites fails.
  const tests = junit(spec, result, options);
  assert.match(tests, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<testsuites name="Shop" tests="7" failures="5" errors="0" skipped="0" time="0">\n/);
  assert.match(tests, new RegExp(`<testsuite name="Payments" file="${folder}/pay\\.md" tests="4" failures="2" `));
  assert.match(tests, new RegExp(`<testcase classname="PAY" name="PAY-charged-once: An order is charged once[^"]*" file="${folder}/pay\\.md" line="${lineOf("PAY-charged-once")}" time="0">\n {6}<system-out>.*pay\\.test\\.ts:1 \\(test\\)\n.*pay\\.ts:1</system-out>`));
  assert.match(tests, new RegExp(`name="PAY-paid-order-sent: [^"]*" [^>]*>\n {6}<failure type="not cited" message="Nothing cites PAY-paid-order-sent">${folder}/pay\\.md:${lineOf("PAY-paid-order-sent")}</failure>`));
  // A citation of a row that is not in the spec is a failed case of its own.
  assert.match(tests, /<testsuite name="Citations" tests="1" failures="1" .*\n {4}<testcase classname="citations" name="[^"]*pay\.ts:2 cites SHIP-missing-row"[^>]*>\n {6}<failure type="wrong citation" message="SHIP-missing-row is not in the spec">/);
  assert.equal((tests.match(/<testcase /g) ?? []).length, 7);
  assert.equal((tests.match(/<failure /g) ?? []).length, 5);
  // Text is written so that it is XML.
  const other = loadSpec(write({ ...FILES, "pay.md": FILES["pay.md"]!.replace("An order is charged once", 'An order of "books" & <pens> is charged once') }));
  const marked = junit(other, coverage(other, [code]), options);
  assert.match(marked, /name="PAY-charged-once: An order of &quot;books&quot; &amp; &lt;pens&gt; is charged once/);

  // With tests required, a requirement that only code cites fails too.
  const strict = junit(spec, result, { ...options, requireTests: true });
  assert.match(strict, /<testsuites name="Shop" tests="7" failures="6" /);
  assert.match(strict, new RegExp(`<failure type="no test" message="No test cites PAY-no-card-numbers">${folder}/pay\\.md:${lineOf("PAY-no-card-numbers")}\n.*pay\\.ts:2</failure>`));

  // LCOV: a record for each file, with the line of each requirement and the number of places that cite it.
  const lines = lcov(spec, result, options);
  const record = lines.split("end_of_record\n").find((part) => part.includes(`SF:${folder}/pay.md`))!;
  assert.equal(record.startsWith(`TN:\nSF:${folder}/pay.md\nFN:${lineOf("PAY-charged-once")},PAY-charged-once\n`), true);
  assert.match(record, /\nFNDA:2,PAY-charged-once\n/);
  assert.match(record, new RegExp(`\nDA:${lineOf("PAY-charged-once")},2\n`));
  assert.match(record, new RegExp(`\nDA:${lineOf("PAY-paid-order-sent")},0\n`));
  assert.match(record, /\nFNF:4\nFNH:2\n/);
  assert.match(record, /\nLF:4\nLH:2\n$/);
  assert.equal(lines.split("end_of_record\n").length - 1, 3);
  assert.match(lcov(spec, result, { ...options, requireTests: true }), new RegExp(`\nDA:${lineOf("PAY-charged-once")},1\n[^]*\nDA:${lineOf("PAY-no-card-numbers")},0\n[^]*\nLH:1\n`));

  // Cobertura: a class for each module, in a package for its directory.
  const report = cobertura(spec, result, options);
  assert.match(report, /<coverage line-rate="0\.3333" branch-rate="0" lines-covered="2" lines-valid="6" /);
  assert.match(report, new RegExp(`<package name="${folder}/orders" line-rate="0" `));
  assert.match(report, new RegExp(`<class name="Payments" filename="${folder}/pay\\.md" line-rate="0\\.5" `));
  assert.match(report, new RegExp(`<method name="PAY-charged-once" signature="" line-rate="1" branch-rate="0">\n\\s*<lines><line number="${lineOf("PAY-charged-once")}" hits="2"/></lines>`));
  assert.equal((report.match(/^ {12}<line /gm) ?? []).length, 6);
});

test("a spec without the setting `tests` uses the patterns of the standard", () => {
  const spec = loadSpec(write(FILES));
  assert.deepEqual(spec.tests, DEFAULT_TESTS);
  const format = readFileSync(join(REPOSITORY, "spec/format.md"), "utf8");
  const row = format.split("\n").find((line) => line.includes("FORM-tests-default"))!;
  assert.deepEqual([...row.split("|")[2]!.matchAll(/`([^`]+)`/g)].map((found) => found[1]).slice(1), DEFAULT_TESTS);
  const at = (path: string) => isTest(spec, join(spec.root, "..", path));
  for (const path of ["src/pay.test.ts", "src/pay.spec.js", "pkg/pay_test.go", "spec/pay_spec.rb", "app/test_pay.py", "src/PayTest.java", "src/PayTests.cs", "test/pay.js", "app/tests/unit/pay.py", "src/__tests__/pay.tsx"]) assert.ok(at(path), path);
  for (const path of ["src/pay.ts", "src/latest.ts", "src/contest/pay.ts", "src/testing.ts", "src/attest_pay.py"]) assert.ok(!at(path), path);
});

test("the patterns of the setting `tests` replace those of the standard", () => {
  const info = "\n## Specification info\n\n- spec-spec: 0.2\n- tests: `checks/**`\n- tests: `src/*/verify_?.py`\n";
  const spec = loadSpec(write({ ...FILES, "SPEC.md": FILES["SPEC.md"]!.replace(/\n## Specification info\n[\s\S]*$/, "") + info }));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.tests, ["checks/**", "src/*/verify_?.py"]);
  const at = (path: string) => isTest(spec, join(spec.root, "..", path));
  assert.ok(at("checks/deep/pay.ts"));
  assert.ok(at("packages/shop/checks/pay.ts"));
  assert.ok(at("src/pay/verify_a.py"));
  assert.ok(!at("src/pay/deep/verify_a.py"));
  assert.ok(!at("src/pay/verify_ab.py"));
  assert.ok(!at("src/pay.test.ts"));
});

test("a key can be a word of up to twelve letters", () => {
  const files = Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, text.replaceAll("SHIP", "SHIPPINGDEPT")]));
  assert.deepEqual(loadSpec(write(files)).reports, []);
  assert.ok(broken("orders/ship.md", (t) => t.replaceAll("SHIP", "SHIPPINGDEPTS")).includes("FORM-id-shape"));
});

test("the code of the Hop example cites rows of its spec, and no row that is not there", () => {
  const result = coverage(loadSpec(join(REPOSITORY, "examples/hop/spec")), [join(REPOSITORY, "examples/hop/src")]);
  assert.deepEqual(result.citations.filter((citation) => citation.problem), []);
  const places = (id: string) => result.citations.filter((citation) => citation.id === id).map((citation) => citation.file.split("/").pop());
  assert.deepEqual([...new Set(places("REDIRECT-gone-410"))].sort(), ["redirect.test.ts", "redirect.ts"]);
  assert.ok(result.uncited.some((row) => row.id === "REDIRECT-root-to-app"));
});

// -- building ---------------------------------------------------------------------------

test("a spec builds into one file in which every reference and every link to a module leads to an anchor", () => {
  for (const root of ["spec", "examples/hop/spec"]) {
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
    if (root === "examples/hop/spec") assert.ok(others.length > 0, "the files Hop links to are copied");
    const body = text.replace(/^(`{3,})[\s\S]*?^\1$/gm, "").replace(/`[^`\n]*`/g, "");
    for (const match of body.matchAll(/\]\(([^)\s]+)\)/g)) {
      const to = match[1]!;
      if (/^[a-z]+:/.test(to)) continue;
      if (to.startsWith("#")) assert.ok(anchors.has(to.slice(1)), `${to} is an anchor`);
      else assert.ok(existsSync(join(out, to.split("#")[0]!)), `${to} was copied`);
    }
    assert.equal(text, readFileSync(buildSpec(spec, out)[0]!, "utf8"));
  }
});

/** What a spec says, without the places where it says it: a built spec has the same rows at other lines of another file. */
const said = (spec: ReturnType<typeof loadSpec>) =>
  spec.modules.map((module) => ({
    key: module.key,
    path: module.path,
    title: module.title,
    description: module.description,
    scopes: module.scopes.map(({ of, covers, leaves }) => ({ of, covers, leaves })),
    rows: module.rows.map(({ id, kind, headings, columns, references }) => ({ id, kind, headings, columns, references })),
    uses: module.uses.map((use) => use.label),
  }));

test("a spec is read from the file that build wrote", () => {
  for (const root of [write(FILES), join(REPOSITORY, "examples/hop/spec"), join(REPOSITORY, "spec")]) {
    const source = loadSpec(root);
    const out = mkdtempSync(join(tmpdir(), "spec-spec-"));
    const [file] = buildSpec(source, out);
    const spec = loadSpec(out);
    assert.equal(spec.built, true);
    assert.equal(source.built, false);
    assert.deepEqual(spec.reports, []);
    assert.equal(spec.version, source.version);
    assert.deepEqual(spec.tests, source.tests);
    assert.equal(spec.index.title, source.index.title);
    assert.equal(spec.index.description, source.index.description);
    assert.deepEqual(said(spec), said(source));
    assert.equal(findRoot(out), out);
    // Every module is in the one file, and each row is at its line of that file.
    const lines = readFileSync(file!, "utf8").split("\n");
    for (const module of spec.modules) {
      assert.equal(module.file, file);
      assert.equal(module.isIndex, false);
      assert.match(lines[module.line - 1]!, /<a id="[^"]+"><\/a>/);
      assert.equal(lines[module.line + 1], `Module \`${module.path}\``);
      for (const row of module.rows) assert.ok(lines[row.line - 1]!.includes(`<a id="${row.id}"></a>${row.id}`), row.id);
      for (const use of module.uses) assert.ok(lines[use.line - 1]!.includes(use.label.replace(/^bare:/, "")), use.label);
    }
    for (const module of source.modules) {
      const built = show(spec, module.key || module.path).replace(/\]\([^)]*\)/g, "]()");
      assert.equal(built, show(source, module.key || module.path).replace(/\]\([^)]*\)/g, "]()"));
    }
  }
});

test("a built spec is read when a module has no title, text above its title, a rule or a fence", () => {
  const root = write({
    "SPEC.md": INDEX.replace("- [Shipping](orders/ship.md)", "- [Shipping](orders/ship.md)\n- [Notes](notes.md)\n- [Late](late.md)"),
    "shop.md": SHOP,
    "pay.md": `${PAY}\n## Rules\n\n---\n\n\`\`\`text\n---\n\n# <a id="FAKE"></a>Fake\n\nModule \`fake.md\`\n\`\`\`\n`,
    "orders/ship.md": SHIP,
    "notes.md": "Notes that have no heading.\n\n| ID | Requirement |\n| --- | --- |\n| NOTES-kept | Notes are kept |\n",
    "late.md": "Text above the title.\n\n## Late\n\n| ID | Requirement |\n| --- | --- |\n| LATE-row | The title comes late |\n",
  });
  formatSpec(root);
  const source = loadSpec(root);
  assert.deepEqual(source.reports, []);
  const out = mkdtempSync(join(tmpdir(), "spec-spec-"));
  buildSpec(source, out);
  const spec = loadSpec(out);
  assert.deepEqual(spec.modules.map((module) => module.path), ["shop.md", "pay.md", "orders/ship.md", "notes.md", "late.md"]);
  assert.deepEqual(said(spec), said(source));
});

test("a built spec is found after the modules, and is not checked, formatted or built again", () => {
  const out = mkdtempSync(join(tmpdir(), "spec-spec-"));
  buildSpec(loadSpec(write(FILES)), out);
  assert.equal(findRoot(out), out);
  mkdirSync(join(out, "src/deep"), { recursive: true });
  assert.equal(findRoot(join(out, "src/deep")), out);
  // The modules in a directory named spec are found before a built file beside it.
  for (const [path, text] of Object.entries(FILES)) {
    mkdirSync(dirname(join(out, "spec", path)), { recursive: true });
    writeFileSync(join(out, "spec", path), text);
  }
  assert.equal(findRoot(out), join(out, "spec"));
  assert.equal(loadSpec(out).built, true);
  assert.throws(() => formatSpec(out), /not formatted/);
  assert.throws(() => buildSpec(loadSpec(out), mkdtempSync(join(tmpdir(), "spec-spec-"))), /spec-spec build already/);
  rmSync(join(out, "spec"), { recursive: true });
  const checked = spawnSync(process.execPath, [CLI, "check"], { cwd: out, encoding: "utf8" });
  assert.equal(checked.status, 2);
  assert.match(checked.stderr, /SPEC\.md was written by spec-spec build, and is not checked/);
  assert.match(spawnSync(process.execPath, [CLI, "show", "PAY"], { cwd: out, encoding: "utf8" }).stdout, /^PAY {2}Payments {2}\(pay\.md\)/);
  // A row of a built spec is at a line of the built file, in the text and in the JSON.
  const line = loadSpec(out).modules.flatMap((module) => module.rows).find((row) => row.id === "PAY-charged-once")!.line;
  assert.match(spawnSync(process.execPath, [CLI, "show", "PAY-charged-once"], { cwd: out, encoding: "utf8" }).stdout, new RegExp(`\\n {2}Requirement in Payments › Charging {2}\\(SPEC\\.md:${line}\\)\\n`));
  const row = JSON.parse(spawnSync(process.execPath, [CLI, "show", "PAY-charged-once", "--json"], { cwd: out, encoding: "utf8" }).stdout).row;
  assert.deepEqual([row.file, row.line], ["SPEC.md", line]);
});

test("coverage reads a built spec as it reads the modules", () => {
  const hop = join(REPOSITORY, "examples/hop");
  const out = mkdtempSync(join(tmpdir(), "spec-spec-"));
  buildSpec(loadSpec(join(hop, "spec")), join(out, "spec"));
  cpSync(join(hop, "src"), join(out, "src"), { recursive: true });
  const run = (cwd: string) => spawnSync(process.execPath, [CLI, "coverage", "src"], { cwd, encoding: "utf8" });
  const built = run(out);
  assert.equal(built.status, 0);
  assert.equal(built.stdout.replace(/\]\([^)]*\)/g, "]()"), run(hop).stdout.replace(/\]\([^)]*\)/g, "]()"));
});

test("a built spec holds a file from outside the spec folder under outside/", () => {
  const root = write({
    "spec/SPEC.md": withInfo("allow: ../shared")(INDEX.replace("Sells things.", "Sells things. See [the price list](../shared/prices.csv).")),
    "spec/shop.md": SHOP,
    "spec/pay.md": PAY,
    "spec/orders/ship.md": SHIP,
    "shared/prices.csv": "item,price\n",
  });
  const out = mkdtempSync(join(tmpdir(), "spec-spec-"));
  const [file] = buildSpec(loadSpec(join(root, "spec")), out);
  assert.match(readFileSync(file!, "utf8"), /\[the price list\]\(outside\/shared\/prices\.csv\)/);
  assert.ok(existsSync(join(out, "outside/shared/prices.csv")));
});

test("a spec is not built into itself, over a module, or with failures", () => {
  const root = write(FILES);
  assert.throws(() => buildSpec(loadSpec(root), join(root, "out")), SpecError);
  assert.throws(() => buildSpec(loadSpec(root), write(FILES)), SpecError);
  const failing = write({ ...FILES, "orders/ship.md": SHIP.replace('<a id="SHIP-sent-within-day"></a>', "") });
  assert.throws(() => buildSpec(loadSpec(failing), mkdtempSync(join(tmpdir(), "spec-spec-"))), SpecError);
});

// -- the command -------------------------------------------------------------------------

test("check exits 0 on a spec that conforms and 1 on one that does not", () => {
  assert.equal(run("check", "examples/hop/spec").status, 0);
  const root = write({ ...FILES, "orders/ship.md": SHIP.replace('<a id="SHIP-sent-within-day"></a>', "") });
  const result = run("check", root);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /ship\.md:19: SHIP-sent-within-day has no anchor.*\[FORM-id-anchor\]\n3 modules, 8 rows, 1 open question: 1 failure/);
});

test("coverage runs from the command line", () => {
  const cited = run("coverage", "packages/spec-spec/test");
  assert.match(cited.stdout, /rows are cited/);
  assert.match(cited.stdout, /\nFORM-cell-length {2}A cell of these tables holds at most 300 characters.*\n {2}packages\/spec-spec\/test\/spec\.test\.ts:\d+ {2}\(test\)\n/);
  assert.match(cited.stdout, /\d+ of \d+ rows are cited, \d+ by a test; 0 wrong citations/);
  // A row is marked for the test it lacks only when a test cites a row.
  const code = run("coverage", "packages/spec-spec/src");
  assert.doesNotMatch(code.stdout, /\(no test\)|by a test/);
  const hop = spawnSync(process.execPath, [CLI, "coverage", "src"], { cwd: join(REPOSITORY, "examples/hop"), encoding: "utf8" });
  assert.match(hop.stdout, /\nLINKS-slug-field {2}.*\n {2}src\/links\.ts:\d+\n {2}\(no test\)\n/);
  assert.match(hop.stdout, /\nREDIRECT-gone-410 {2}.*\n {2}src\/redirect\.test\.ts:\d+ {2}\(test\)\n {2}src\/redirect\.ts:\d+\n(?! {2}\(no test\))/);
  assert.match(cited.stdout, /\nSPEC-version-number {2}.*\n {2}\(not cited\)\n/);
});

test("coverage lists only the requirements that lack a citation or a test", () => {
  const hop = (...args: string[]) => spawnSync(process.execPath, [CLI, "coverage", "src", ...args], { cwd: join(REPOSITORY, "examples/hop"), encoding: "utf8" });
  const ids = (out: string) => out.split("\n").filter((line) => /^[A-Z]/.test(line)).map((line) => line.split("  ")[0]);
  const all = hop();
  const [, cited, rows, tested, notMet] = /(\d+) of (\d+) rows are cited, (\d+) by a test, (\d+) not met/.exec(all.stdout)!;
  // The example marks one row as not met. It is listed for --not-met, and not among the rows that nothing cites.
  const unmet = hop("--not-met");
  assert.deepEqual(ids(unmet.stdout), ["REDIRECT-database-down-503"]);
  assert.match(unmet.stdout, /\n {2}src\/redirect\.ts:\d+ {2}\(not met\) this example has no database, so `find` cannot fail\n/);
  assert.equal(Number(notMet), 1);

  const uncited = hop("--not-cited");
  assert.equal(uncited.status, 0);
  assert.equal(ids(uncited.stdout).length, Number(rows) - Number(cited) - Number(notMet));
  assert.match(uncited.stdout, /^HOP-container-image {2}Hop is delivered as one container image.*\n {2}\(not cited\)\n/);
  assert.doesNotMatch(uncited.stdout, /^(LINKS-slug-field|REDIRECT-gone-410) |\(no test\)/m);
  // The last line still counts every row.
  assert.ok(uncited.stdout.endsWith(all.stdout.trimEnd().split("\n").pop() + "\n"));

  const untested = hop("--no-test");
  assert.equal(ids(untested.stdout).length, Number(cited) - Number(tested));
  assert.match(untested.stdout, /^LINKS-slug-field {2}.*\n {2}src\/links\.ts:\d+\n {2}\(no test\)\n/);
  assert.doesNotMatch(untested.stdout, /^(HOP-container-image|REDIRECT-gone-410) |\(not cited\)/m);

  const both = hop("--no-test", "--not-cited");
  assert.equal(ids(both.stdout).length, Number(rows) - Number(tested) - Number(notMet));
  assert.deepEqual(ids(both.stdout), ids(all.stdout).filter((id) => ids(uncited.stdout).includes(id) || ids(untested.stdout).includes(id)));

  // Asking for the rows with no test lists them even when no test cites a row.
  const code = run("coverage", "packages/spec-spec/src");
  assert.doesNotMatch(code.stdout, /\(no test\)/);
  const asked = run("coverage", "packages/spec-spec/src", "--no-test");
  assert.match(asked.stdout, /\n {2}packages\/spec-spec\/src\/spec\.ts:\d+\n {2}\(no test\)\n/);
  assert.match(asked.stdout, /rows are cited, 0 by a test/);
  assert.doesNotMatch(asked.stdout, /\(not cited\)/);

  // A citation of a row that is not in the spec is still reported.
  const dir = mkdtempSync(join(tmpdir(), "spec-spec-only-"));
  writeFileSync(join(dir, "wrong.ts"), "// LINKS-no-such-row\n");
  const wrong = hop("--not-cited", dir);
  assert.equal(wrong.status, 1);
  assert.match(wrong.stdout, /wrong\.ts:1: cites LINKS-no-such-row/);
});

test("coverage writes its result into the files that the options name", () => {
  const out = mkdtempSync(join(tmpdir(), "spec-spec-reports-"));
  const hop = (...args: string[]) => spawnSync(process.execPath, [CLI, "coverage", "src", ...args], { cwd: join(REPOSITORY, "examples/hop"), encoding: "utf8" });
  const plain = hop("--junit", join(out, "deep/junit.xml"), `--lcov=${join(out, "lcov.info")}`, "--cobertura", join(out, "cobertura.xml"));
  assert.equal(plain.status, 0);
  assert.match(plain.stdout, /\d+ of \d+ rows are cited, \d+ by a test, 1 not met; 0 wrong citations\n$/);
  const [, cited, rows, tested] = /(\d+) of (\d+) rows are cited, (\d+) by a test/.exec(plain.stdout)!;
  const tests = readFileSync(join(out, "deep/junit.xml"), "utf8");
  // The row that the example marks as not met is skipped: it neither passes nor fails.
  assert.match(tests, new RegExp(`<testsuites name="Hop" tests="${rows}" failures="${Number(rows) - Number(cited) - 1}" errors="0" skipped="1" `));
  assert.match(tests, /<testcase classname="REDIRECT" name="REDIRECT-gone-410: [^"]*" file="spec\/redirect\.md" line="\d+" time="0">\n {6}<system-out>src\/redirect\.test\.ts:\d+ \(test\)\nsrc\/redirect\.ts:\d+<\/system-out>/);
  assert.match(readFileSync(join(out, "lcov.info"), "utf8"), /^TN:\nSF:spec\/product\.md\nFN:\d+,HOP-/);
  assert.match(readFileSync(join(out, "cobertura.xml"), "utf8"), new RegExp(`lines-covered="${cited}" lines-valid="${rows}" `));

  // With tests required, only the rows that a test cites pass.
  assert.equal(hop("--require-tests", "--junit", join(out, "strict.xml")).status, 0);
  assert.match(readFileSync(join(out, "strict.xml"), "utf8"), new RegExp(`<testsuites name="Hop" tests="${rows}" failures="${Number(rows) - Number(tested) - 1}" `));

  assert.equal(hop("--junit").status, 2);
  assert.equal(hop("--junit", "--lcov", "x").status, 2);
  assert.equal(hop("--require-tests").status, 2);
  assert.equal(hop("--html", "x").status, 2);
  assert.equal(run("check", "spec", "--junit", "x").status, 2);
});

// -- marks, states and the options of coverage ------------------------------------

test("READ-mark-not-met, READ-mark-needs-no-test: a mark follows an ID, and what follows a colon after it is its reason", () => {
  const ID = "PAY-charged-once";
  const at = (text: string) => markAfter(text, text.indexOf(ID) + ID.length);
  assert.deepEqual(at("// PAY-charged-once (not met): the provider has no key for a charge"), { mark: "not met", reason: "the provider has no key for a charge" });
  assert.deepEqual(at("# PAY-charged-once (needs no test): a reviewer reads the schema"), { mark: "needs no test", reason: "a reviewer reads the schema" });
  // The mark is read whatever its case and spacing, so that a mark is never taken for a citation.
  assert.deepEqual(at("/* PAY-charged-once  ( Not  Met ) : waits for the provider */"), { mark: "not met", reason: "waits for the provider" });
  assert.deepEqual(at("<!-- PAY-charged-once (not met): later --> <p>text</p>"), { mark: "not met", reason: "later" });
  // An ID in square brackets or in code quotes is marked as a bare one is, and so is one with a colon or a dash before the mark.
  assert.deepEqual(at("// [PAY-charged-once] (not met): later"), { mark: "not met", reason: "later" });
  assert.deepEqual(at("- `PAY-charged-once` (needs no test): a person reads it"), { mark: "needs no test", reason: "a person reads it" });
  assert.deepEqual(at("// PAY-charged-once: (not met): later"), { mark: "not met", reason: "later" });
  assert.deepEqual(at("// PAY-charged-once - (not met): later"), { mark: "not met", reason: "later" });
  // The reason follows a colon. The end of a comment, code after it and punctuation are not a reason.
  for (const text of [
    "// PAY-charged-once (not met)",
    "/* PAY-charged-once (not met): */",
    "/* PAY-charged-once (not met) */ function charge() {}",
    "<!-- PAY-charged-once (not met) --> <p>text</p>",
    'it("PAY-charged-once (not met)", async () => {});',
    "// PAY-charged-once: (not met) later",
    "// PAY-charged-once (not met) - later",
  ]) {
    assert.deepEqual(at(text), { mark: "not met", reason: "" }, text);
  }
  for (const text of ["// PAY-charged-once", "// PAY-charged-once: not met", "// PAY-charged-once (test)", "// PAY-charged-once is (not met)", "// (not met) PAY-charged-once", "// PAY-charged-once, PAY-refunds (not met): later"]) {
    assert.equal(at(text), null, text);
  }
});

test("READ-not-met-no-citation, READ-mark-without-reason: coverage gives each requirement one state", () => {
  const root = write(FILES);
  const code = write({
    "pay.ts": "// PAY-charged-once\n// PAY-no-card-numbers (needs no test): a reviewer reads the schema\n// PAY-paid-order-sent (not met): the warehouse has no API\n// PAY-paid-order-sent\n",
    "pay.test.ts": 'test("PAY-charged-once: one charge", () => {});\n',
    "ship.ts": "// SHIP-sent-within-day (not met)\n// SHOP-prices-with-tax (needs no test):\n",
    "util.ts": "export const one = 1;\n",
    "logo.png": "PAY-charged-once\0\u0001",
  });
  const spec = loadSpec(root);
  const result = coverage(spec, [code, join(code, "pay.ts")]);
  // A file that is given twice is read once, and a file that is not text is not read.
  assert.deepEqual(result.files.map((file) => file.slice(code.length + 1)), ["pay.test.ts", "pay.ts", "ship.ts", "util.ts"]);
  assert.deepEqual(result.citations.map((c) => `${c.id} ${c.file.slice(code.length + 1)}:${c.line} ${c.mark} ${c.problem}`), [
    "PAY-charged-once pay.test.ts:1 null null",
    "PAY-charged-once pay.ts:1 null null",
    "PAY-no-card-numbers pay.ts:2 needs no test null",
    "PAY-paid-order-sent pay.ts:3 not met null",
    "PAY-paid-order-sent pay.ts:4 null null",
    "SHIP-sent-within-day ship.ts:1 not met is marked as not met with no reason",
    "SHOP-prices-with-tax ship.ts:2 needs no test is marked as needing no test with no reason",
  ]);
  assert.equal(result.citations[2]!.reason, "a reviewer reads the schema");
  assert.equal(result.tests, true);
  assert.deepEqual(Object.fromEntries(requirements(result).map((entry) => [entry.row.id, entry.state])), {
    "SHOP-prices-with-tax": "not cited",
    "PAY-charged-once": "cited",
    // A mark says that the row is not met, whatever else cites it.
    "PAY-paid-order-sent": "not met",
    // A citation that says the row needs no test stands for the test.
    "PAY-no-card-numbers": "cited",
    "PAY-double-payment": "not cited",
    // A mark with no reason is neither a mark nor a citation.
    "SHIP-sent-within-day": "not cited",
  });
  assert.deepEqual(result.notMet.map((row) => row.id), ["PAY-paid-order-sent"]);
  assert.deepEqual(result.untested, []);
  assert.deepEqual(result.uncited.map((row) => row.id), ["SHOP-prices-with-tax", "PAY-double-payment", "SHIP-sent-within-day"]);
  // The files that name no row: one with no ID at all, and one whose only places are wrong.
  assert.deepEqual(result.silent.map((file) => file.slice(code.length + 1)), ["ship.ts", "util.ts"]);

  // In the files for other tools, a row that is marked as not met is skipped and not covered, and one that needs no test passes when tests are required.
  const options = { from: join(root, ".."), requireTests: true };
  const tests = junit(spec, result, options);
  assert.match(tests, /<testsuites name="Shop" tests="8" failures="5" errors="0" skipped="1" time="0">/);
  assert.match(tests, /name="PAY-paid-order-sent: [^"]*"[^>]*>\n {6}<skipped message="PAY-paid-order-sent is marked as not met: the warehouse has no API">[^<]*pay\.ts:3 \(not met\) the warehouse has no API\n[^<]*pay\.ts:4<\/skipped>/);
  assert.match(tests, /name="PAY-no-card-numbers: [^"]*"[^>]*>\n {6}<system-out>[^<]*pay\.ts:2 \(needs no test\) a reviewer reads the schema<\/system-out>/);
  assert.match(tests, /<failure type="wrong citation" message="SHIP-sent-within-day is marked as not met with no reason">/);
  const lineOf = (id: string) => spec.modules.flatMap((module) => module.rows).find((row) => row.id === id)!.line;
  const lines = lcov(spec, result, options);
  assert.match(lines, new RegExp(`\nDA:${lineOf("PAY-paid-order-sent")},0\n`));
  assert.match(lines, new RegExp(`\nDA:${lineOf("PAY-no-card-numbers")},1\n`));
  assert.match(lines, new RegExp(`\nDA:${lineOf("PAY-charged-once")},1\n`));
});

test("a mark on a term or an open question is a wrong citation, and a link that leads nowhere is not read", () => {
  const root = write(FILES);
  const code = write({ "pay.ts": "// PAY-refunds (not met): the provider has no API for refunds\n// PAY-charge (needs no test): it is a word\n// PAY-refunds\n// PAY-charge (not met)\n" });
  symlinkSync(join(code, "no-such-file.ts"), join(code, "gone.ts"));
  const result = coverage(loadSpec(root), [code]);
  assert.deepEqual(result.files.map((file) => file.slice(code.length + 1)), ["pay.ts"]);
  assert.deepEqual(result.citations.map((c) => `${c.id}:${c.line} ${c.problem}`), [
    "PAY-refunds:1 is marked as not met and is an open question, not a requirement",
    "PAY-charge:2 is marked as needing no test and is a term, not a requirement",
    // A term and an open question are cited as any row is.
    "PAY-refunds:3 null",
    "PAY-charge:4 is marked as not met and is a term, not a requirement",
  ]);
  assert.deepEqual(result.notMet, []);
});

test("coverage counts the requirements of the modules that are asked for", () => {
  const root = write(FILES);
  const code = write({ "pay.ts": "// PAY-charged-once\n// SHIP-sent-within-day\n// SHIP-missing-row\n" });
  const spec = loadSpec(root);
  const result = coverage(spec, [code], { modules: ["orders/ship.md", "SHOP"] });
  assert.deepEqual(result.modules.map((module) => module.key), ["SHOP", "SHIP"]);
  assert.equal(result.rows, 2);
  assert.deepEqual(result.uncited.map((row) => row.id), ["SHOP-prices-with-tax"]);
  // A wrong citation is found whichever modules are counted.
  assert.deepEqual(result.citations.filter((citation) => citation.problem).map((citation) => citation.id), ["SHIP-missing-row"]);
  assert.match(junit(spec, result, { from: root, requireTests: false }), /<testsuites name="Shop" tests="3" failures="2" /);
  assert.throws(() => coverage(spec, [code], { modules: ["CART"] }), /no module with the key or the path CART/);
});

test("show prints one row with the rows around it, and without a name lists the modules", () => {
  const spec = loadSpec(write(FILES));
  assert.equal(
    show(spec, "PAY-charged-once"),
    [
      "PAY-charged-once  An order is charged once, at the price shown ([SHOP-prices-with-tax])",
      "  Requirement in Payments › Charging  (pay.md:25)",
      "",
      "References",
      "  SHOP-prices-with-tax  Prices are shown with tax",
      "",
      "Referenced by",
      "  PAY-double-payment  When the customer pays for an unpaid order twice, one charge is made ([PAY-charged-once])",
    ].join("\n"),
  );
  assert.equal(show(spec, "PAY-charge"), "PAY-charge  Charge: One attempt to take payment\n  Term in Payments › Charging  (pay.md:21)");
  assert.throws(() => show(spec, "PAY-no-such-row"), /no row with the ID PAY-no-such-row/);
  assert.equal(show(spec), "SHOP  Prices  (shop.md)  1 requirement\nPAY  Payments  (pay.md)  4 requirements, 1 term, 1 open question\nSHIP  Shipping  (orders/ship.md)  1 requirement");
});

// -- the command line: JSON, and the options of coverage --------------------------

/** A project with the small spec in `spec/` and code that cites it, marks it and cites nothing. */
function project(): string {
  return write({
    ...Object.fromEntries(Object.entries(FILES).map(([path, text]) => [`spec/${path}`, text])),
    "src/pay.ts": "// PAY-charged-once\n// PAY-charged-once\n// PAY-no-card-numbers (needs no test): a reviewer reads the schema\n// PAY-paid-order-sent (not met): the warehouse has no API\n",
    "src/pay.test.ts": 'test("PAY-charged-once: one charge", () => {});\n',
    "src/util.ts": "export const one = 1;\n",
  });
}
const inside = (cwd: string, ...args: string[]) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8" });

test("coverage lists the rows that are marked as not met, the files that cite nothing, one module, and places without lines", () => {
  const cwd = project();
  const all = inside(cwd, "coverage", "src");
  assert.equal(all.status, 0);
  assert.equal(
    all.stdout,
    [
      "SHOP-prices-with-tax  Prices are shown with tax",
      "  (not cited)",
      "PAY-charged-once  An order is charged once, at the price shown ([SHOP-prices-with-tax])",
      "  src/pay.test.ts:1  (test)",
      "  src/pay.ts:1",
      "  src/pay.ts:2",
      "PAY-paid-order-sent  A paid order is sent ([SHIP-sent-within-day])",
      "  src/pay.ts:4  (not met) the warehouse has no API",
      "PAY-no-card-numbers  A card number is never stored",
      "  src/pay.ts:3  (needs no test) a reviewer reads the schema",
      "PAY-double-payment  When the customer pays for an unpaid order twice, one charge is made ([PAY-charged-once])",
      "  (not cited)",
      "SHIP-sent-within-day  A paid order is sent within a day",
      "  (not cited)",
      "2 of 6 rows are cited, 1 by a test, 1 not met; 0 wrong citations",
      "",
    ].join("\n"),
  );
  const last = "2 of 6 rows are cited, 1 by a test, 1 not met; 0 wrong citations\n";
  // A row that is marked as not met is not among the rows that nothing cites.
  assert.equal(inside(cwd, "coverage", "src", "--not-met").stdout, `PAY-paid-order-sent  A paid order is sent ([SHIP-sent-within-day])\n  src/pay.ts:4  (not met) the warehouse has no API\n${last}`);
  assert.doesNotMatch(inside(cwd, "coverage", "src", "--not-cited").stdout, /PAY-paid-order-sent/);
  assert.equal(inside(cwd, "coverage", "src", "--no-test").stdout, last);
  assert.equal(inside(cwd, "coverage", "src", "--cites-nothing").stdout, `src/util.ts\n${last}1 of 3 files cites nothing\n`);
  assert.match(inside(cwd, "coverage", "src", "--cites-nothing", "--not-met").stdout, /^PAY-paid-order-sent .*\n.*\nsrc\/util\.ts\n/);
  assert.equal(
    inside(cwd, "coverage", "src", "--module", "PAY", "--module=orders/ship.md", "--no-lines", "--not-cited", "--not-met").stdout,
    [
      "PAY-paid-order-sent  A paid order is sent ([SHIP-sent-within-day])",
      "  src/pay.ts  (not met) the warehouse has no API",
      "PAY-double-payment  When the customer pays for an unpaid order twice, one charge is made ([PAY-charged-once])",
      "  (not cited)",
      "SHIP-sent-within-day  A paid order is sent within a day",
      "  (not cited)",
      "2 of 5 rows are cited, 1 by a test, 1 not met; 0 wrong citations",
      "",
    ].join("\n"),
  );
  // Without lines, a file that cites a row twice is one place.
  assert.match(inside(cwd, "coverage", "src", "--no-lines").stdout, /\nPAY-charged-once .*\n {2}src\/pay\.test\.ts {2}\(test\)\n {2}src\/pay\.ts\nPAY-paid-order-sent/);
  assert.equal(inside(cwd, "coverage", "src", "--module", "CART").status, 2);
  assert.equal(inside(cwd, "coverage", "src", "--module").status, 2);

  // A mark with no reason is wrong, as a citation of a row that is not in the spec is.
  writeFileSync(join(cwd, "src/ship.ts"), "// SHIP-sent-within-day (not met)\n");
  const wrong = inside(cwd, "coverage", "src");
  assert.equal(wrong.status, 1);
  assert.match(wrong.stdout, /\nsrc\/ship\.ts:1: cites SHIP-sent-within-day, which is marked as not met with no reason\n2 of 6 rows are cited, 1 by a test, 1 not met; 1 wrong citation\n$/);
  // Without lines, a file is named once for each row that it cites wrongly.
  writeFileSync(join(cwd, "src/ship.ts"), "// SHIP-no-such-row\n// SHIP-no-such-row\n// SHIP-other-missing-row\n");
  assert.match(inside(cwd, "coverage", "src", "--no-lines").stdout, /\nsrc\/ship\.ts: cites SHIP-no-such-row, which is not in the spec\nsrc\/ship\.ts: cites SHIP-other-missing-row, which is not in the spec\n2 of 6 rows are cited, 1 by a test, 1 not met; 3 wrong citations\n$/);
});

test("check, show and coverage print their results as JSON", () => {
  const cwd = project();
  const checked = inside(cwd, "check", "--json");
  assert.equal(checked.status, 0);
  assert.deepEqual(JSON.parse(checked.stdout), { "spec-spec": "0.3", modules: 3, rows: 8, questions: 1, failures: [] });
  writeFileSync(join(cwd, "spec/orders/ship.md"), SHIP.replace('<a id="SHIP-sent-within-day"></a>', ""));
  const failed = inside(cwd, "check", "--json");
  assert.equal(failed.status, 1);
  assert.deepEqual(JSON.parse(failed.stdout).failures, [{ file: "spec/orders/ship.md", line: 19, rule: "FORM-id-anchor", message: 'SHIP-sent-within-day has no anchor: write <a id="SHIP-sent-within-day"></a>SHIP-sent-within-day, or run spec-spec format' }]);
  writeFileSync(join(cwd, "spec/orders/ship.md"), SHIP);

  const row = JSON.parse(inside(cwd, "show", "PAY-charged-once", "--json").stdout);
  assert.deepEqual(row.row, {
    id: "PAY-charged-once",
    kind: "requirement",
    module: "PAY",
    file: "spec/pay.md",
    line: 25,
    headings: ["Payments", "Charging"],
    text: "An order is charged once, at the price shown ([SHOP-prices-with-tax])",
    cells: { Requirement: "An order is charged once, at the price shown ([SHOP-prices-with-tax])" },
    references: ["SHOP-prices-with-tax"],
  });
  assert.deepEqual(row.references.map((other: { id: string }) => other.id), ["SHOP-prices-with-tax"]);
  assert.deepEqual(row.referencedBy.map((other: { id: string }) => other.id), ["PAY-double-payment"]);

  const module = JSON.parse(inside(cwd, "show", "PAY", "--json").stdout);
  assert.deepEqual([module.key, module.path, module.file, module.title], ["PAY", "pay.md", "spec/pay.md", "Payments"]);
  assert.deepEqual(module.uses.map((other: { key: string }) => other.key), ["SHOP", "SHIP"]);
  assert.deepEqual(module.scopes, [{ of: null, line: 5, covers: "- Charges", leaves: "- Receipts" }]);
  assert.deepEqual([module.terms.length, module.requirements.length, module.questions.length], [1, 4, 1]);
  assert.deepEqual(module.questions[0].cells, { Question: "Are refunds made from here?", "Until decided": "No refund is built" });
  assert.deepEqual(module.referenced.map((other: { id: string }) => other.id), ["SHOP-prices-with-tax", "SHIP-sent-within-day"]);

  const whole = JSON.parse(inside(cwd, "show", "--json").stdout);
  assert.deepEqual([whole["spec-spec"], whole.title, whole.description], ["0.3", "Shop", "Sells things."]);
  assert.deepEqual(whole.modules.map((other: { key: string; rows: unknown[] }) => [other.key, other.rows.length]), [["SHOP", 1], ["PAY", 6], ["SHIP", 1]]);

  const covered = JSON.parse(inside(cwd, "coverage", "src", "--json").stdout);
  assert.deepEqual(covered.summary, { rows: 6, cited: 2, tested: 1, notMet: 1, wrongCitations: 0, files: 3, filesThatCiteNothing: 1 });
  assert.deepEqual(covered.requirements.map((entry: { id: string; state: string }) => [entry.id, entry.state]), [
    ["SHOP-prices-with-tax", "not cited"],
    ["PAY-charged-once", "cited"],
    ["PAY-paid-order-sent", "not met"],
    ["PAY-no-card-numbers", "cited"],
    ["PAY-double-payment", "not cited"],
    ["SHIP-sent-within-day", "not cited"],
  ]);
  assert.deepEqual(covered.requirements[2].places, [{ file: "src/pay.ts", line: 4, test: false, mark: "not met", reason: "the warehouse has no API" }]);
  assert.deepEqual(covered.requirements[1].places[0], { file: "src/pay.test.ts", line: 1, test: true, mark: null, reason: "" });
  assert.deepEqual([covered.requirements[1].file, covered.requirements[1].line], ["spec/pay.md", 25]);
  assert.deepEqual(covered.wrongCitations, []);
  assert.equal("filesThatCiteNothing" in covered, false);

  // The options narrow the JSON as they narrow the text.
  const narrow = JSON.parse(inside(cwd, "coverage", "src", "--json", "--not-met", "--cites-nothing", "--no-lines").stdout);
  assert.deepEqual(narrow.requirements.map((entry: { id: string }) => entry.id), ["PAY-paid-order-sent"]);
  assert.deepEqual(narrow.requirements[0].places, [{ file: "src/pay.ts", test: false, mark: "not met", reason: "the warehouse has no API" }]);
  assert.deepEqual(narrow.filesThatCiteNothing, ["src/util.ts"]);
  const files = JSON.parse(inside(cwd, "coverage", "src", "--json", "--cites-nothing").stdout);
  assert.equal("requirements" in files, false);

  writeFileSync(join(cwd, "src/wrong.ts"), "// PAY-no-such-row\n");
  const wrong = inside(cwd, "coverage", "src", "--json");
  assert.equal(wrong.status, 1);
  assert.deepEqual(JSON.parse(wrong.stdout).wrongCitations, [{ id: "PAY-no-such-row", file: "src/wrong.ts", line: 1, problem: "is not in the spec" }]);
});

// -- what changed since a revision ------------------------------------------------------

/** Runs git in a directory, as someone with a name, so that a commit can be made on any machine. */
function git(cwd: string, ...args: string[]): string {
  const result = spawnSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main", ...args], { cwd, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

/** Makes a directory a git repository with one commit of everything in it. */
function commit(cwd: string): string {
  git(cwd, "init", "--quiet");
  git(cwd, "add", "--all");
  git(cwd, "commit", "--quiet", "--message", "First");
  return git(cwd, "rev-parse", "HEAD");
}

test("FORM-id-renamed-everywhere: diff lists the rows whose words changed while the ID stayed, and the rows added and removed", () => {
  const cwd = project();
  const first = commit(cwd);
  const pay = (text: string) =>
    text
      .replace("An order is charged once, at the price shown", "An order is charged once, for its total")
      .replace("One attempt to take payment", "One attempt to take the total of an order")
      .replace(/^\| <a id="PAY-no-card-numbers">.*\n/m, "")
      // A change of spaces alone is not a change of words.
      .replace("A paid order is sent ([SHIP", "A  paid order is sent ([SHIP")
      .replace("| <a id=\"PAY-double-payment\">", '| PAY-refund-window | A refund is made within 14 days |\n| <a id="PAY-double-payment">');
  writeFileSync(join(cwd, "spec/pay.md"), pay(PAY));
  writeFileSync(join(cwd, "src/store.ts"), "// PAY-no-card-numbers\n");

  const spec = loadSpec(join(cwd, "spec"));
  const earlier = specAt(join(cwd, "spec"), "HEAD");
  assert.equal(earlier.commit, first);
  assert.equal(earlier.spec.modules.length, 3);
  assert.deepEqual(earlier.spec.reports, []);
  const found = changes(spec, earlier.spec);
  assert.deepEqual(found.changed.map((entry) => [entry.row.id, statement(entry.was.row)]), [
    ["PAY-charge", "Charge: One attempt to take payment"],
    ["PAY-charged-once", "An order is charged once, at the price shown ([SHOP-prices-with-tax])"],
  ]);
  assert.deepEqual(found.added.map((entry) => entry.row.id), ["PAY-refund-window"]);
  assert.deepEqual(found.removed.map((entry) => entry.row.id), ["PAY-no-card-numbers"]);
  // Reading the earlier spec changes nothing in the working tree or the repository.
  assert.equal(git(cwd, "status", "--porcelain"), " M spec/pay.md\n?? src/store.ts".trim());

  const printed = inside(cwd, "diff", "HEAD", "src");
  assert.equal(printed.status, 0);
  assert.equal(
    printed.stdout,
    [
      "PAY-charge  Charge: One attempt to take the total of an order",
      "  was  Charge: One attempt to take payment",
      "  (changed)",
      "PAY-charged-once  An order is charged once, for its total ([SHOP-prices-with-tax])",
      "  was  An order is charged once, at the price shown ([SHOP-prices-with-tax])",
      "  referenced by PAY-double-payment",
      "  src/pay.test.ts:1  (test)",
      "  src/pay.ts:1",
      "  src/pay.ts:2",
      "  (changed)",
      "PAY-refund-window  A refund is made within 14 days",
      "  (added)",
      "PAY-no-card-numbers  A card number is never stored",
      "  src/pay.ts:3  (needs no test) a reviewer reads the schema",
      "  src/store.ts:1",
      "  (removed)",
      "2 rows changed, 1 added, 1 removed since HEAD",
      "",
    ].join("\n"),
  );
  // Without paths, the rows are listed without the places that cite them.
  assert.doesNotMatch(inside(cwd, "diff", first).stdout, /src\//);

  const data = JSON.parse(inside(cwd, "diff", "HEAD", "src", "--json").stdout);
  assert.deepEqual([data.revision, data.commit], ["HEAD", first]);
  assert.deepEqual(data.changed.map((row: { id: string }) => row.id), ["PAY-charge", "PAY-charged-once"]);
  assert.deepEqual(data.changed[1].was, { kind: "requirement", text: "An order is charged once, at the price shown ([SHOP-prices-with-tax])", cells: { Requirement: "An order is charged once, at the price shown ([SHOP-prices-with-tax])" } });
  assert.deepEqual(data.changed[1].referencedBy, ["PAY-double-payment"]);
  assert.deepEqual(data.changed[1].places.map((place: { file: string; line: number }) => `${place.file}:${place.line}`), ["src/pay.test.ts:1", "src/pay.ts:1", "src/pay.ts:2"]);
  assert.deepEqual(data.added.map((row: { id: string; file: string }) => [row.id, row.file]), [["PAY-refund-window", "spec/pay.md"]]);
  assert.deepEqual(data.removed, [
    {
      id: "PAY-no-card-numbers",
      kind: "requirement",
      module: "PAY",
      path: "pay.md",
      text: "A card number is never stored",
      places: [
        { file: "src/pay.ts", line: 3, test: false, mark: "needs no test", reason: "a reviewer reads the schema" },
        { file: "src/store.ts", line: 1, test: false, mark: null, reason: "" },
      ],
    },
  ]);

  // A row that becomes an open question under the same ID is a changed row, and the line says what it was.
  writeFileSync(join(cwd, "spec/pay.md"), PAY.replace(/^\| <a id="PAY-no-card-numbers">.*\n/m, "").replace('| <a id="PAY-refunds"></a>PAY-refunds |', '| PAY-no-card-numbers | Is a card number stored? | None is stored |\n| <a id="PAY-refunds"></a>PAY-refunds |'));
  assert.match(inside(cwd, "diff", "HEAD").stdout, /^PAY-no-card-numbers {2}Is a card number stored\? Until decided: None is stored\n {2}was a requirement {2}A card number is never stored\n {2}\(changed\)\n1 row changed, 0 added, 0 removed since HEAD\n$/);

  // With nothing changed, nothing is listed.
  writeFileSync(join(cwd, "spec/pay.md"), PAY);
  assert.equal(inside(cwd, "diff", "HEAD", "src").stdout, "0 rows changed, 0 added, 0 removed since HEAD\n");
});

test("diff reads a spec at the top of a repository and a module in a directory that allow names, and says when it cannot compare", () => {
  // The spec folder is the repository.
  const top = write(FILES);
  commit(top);
  writeFileSync(join(top, "orders/ship.md"), SHIP.replace("within a day", "within two days"));
  assert.deepEqual(changes(loadSpec(top), specAt(top, "HEAD").spec).changed.map((entry) => entry.row.id), ["SHIP-sent-within-day"]);
  assert.match(inside(top, "diff", "main").stdout, /^SHIP-sent-within-day {2}A paid order is sent within two days\n {2}was {2}A paid order is sent within a day\n {2}referenced by PAY-paid-order-sent\n {2}\(changed\)\n/);
  assert.throws(() => specAt(top, "no-such-branch"), /git has no revision no-such-branch/);
  assert.throws(() => specAt(top, "--output=x"), /is not a git revision/);
  assert.equal(inside(top, "diff", "no-such-branch").status, 2);

  // A module outside the spec folder, in a directory that the index allows.
  const extra = "# Extra\n\n| ID | Requirement |\n| --- | --- |\n| <a id=\"EXTRA-one-rule\"></a>EXTRA-one-rule | One rule holds |\n";
  const shared = write({
    ...Object.fromEntries(Object.entries(FILES).map(([path, text]) => [`spec/${path}`, text])),
    "spec/SPEC.md": withInfo("allow: ../shared")(INDEX.replace("- [Shipping](orders/ship.md)\n", "- [Shipping](orders/ship.md)\n- [Extra](../shared/extra.md)\n")),
    "shared/extra.md": extra,
  });
  assert.deepEqual(loadSpec(join(shared, "spec")).reports, []);
  commit(shared);
  writeFileSync(join(shared, "shared/extra.md"), extra.replace("One rule holds", "One rule always holds"));
  const earlier = specAt(join(shared, "spec"), "HEAD");
  assert.deepEqual(earlier.spec.modules.map((module) => module.key), ["SHOP", "PAY", "SHIP", "EXTRA"]);
  assert.deepEqual(changes(loadSpec(join(shared, "spec")), earlier.spec).changed.map((entry) => [entry.row.id, statement(entry.was.row)]), [["EXTRA-one-rule", "One rule holds"]]);

  // Each directory that allow names is read, a module has any name, and a module outside the repository is not compared: git has no earlier form of it.
  const row = (key: string) => `# ${key}\n\n| ID | Requirement |\n| --- | --- |\n| <a id="${key}-one-rule"></a>${key}-one-rule | One rule holds |\n`;
  const outside = write({ "far.md": row("FAR") });
  const wide = write({
    ...Object.fromEntries(Object.entries(FILES).map(([path, text]) => [`app/spec/${path}`, text])),
    "one/one.md": row("ONE"),
    "two/two with a space.md": row("TWO"),
    "app/spec/notes/three.markdown": row("THREE"),
  });
  const far = relative(join(wide, "app/spec"), outside).split(sep).join("/");
  writeFileSync(
    join(wide, "app/spec/SPEC.md"),
    withInfo("allow: ../../one", "allow: ../../two", `allow: ${far}`)(`${INDEX}- [One](../../one/one.md)\n- [Two](../../two/two%20with%20a%20space.md)\n- [Three](notes/three.markdown)\n- [Far](${far}/far.md)\n`),
  );
  assert.deepEqual(loadSpec(join(wide, "app/spec")).reports, []);
  assert.deepEqual(loadSpec(join(wide, "app/spec")).modules.map((module) => module.key), ["SHOP", "PAY", "SHIP", "ONE", "TWO", "THREE", "FAR"]);
  commit(wide);
  assert.equal(inside(join(wide, "app"), "diff", "HEAD").stdout, "0 rows changed, 0 added, 0 removed since HEAD\n");
  for (const file of ["one/one.md", "two/two with a space.md", "app/spec/notes/three.markdown"]) writeFileSync(join(wide, file), readFileSync(join(wide, file), "utf8").replace("One rule holds", "One rule always holds"));
  writeFileSync(join(outside, "far.md"), row("FAR").replace("One rule holds", "One rule always holds"));
  const found = inside(join(wide, "app"), "diff", "HEAD", "--", "spec").stdout;
  assert.deepEqual(found.split("\n").filter((line) => /^[A-Z]/.test(line)), ["ONE-one-rule  One rule always holds", "TWO-one-rule  One rule always holds", "THREE-one-rule  One rule always holds"]);
  assert.match(found, /\n3 rows changed, 0 added, 0 removed since HEAD\n$/);

  // A revision whose spec this tool cannot read is named, and no file of the temporary copy is.
  const old = write(Object.fromEntries(Object.entries(FILES).map(([path, text]) => [`spec/${path}`, text])));
  writeFileSync(join(old, "spec/SPEC.md"), withInfo("spec-spec: 0.1")(INDEX));
  commit(old);
  writeFileSync(join(old, "spec/SPEC.md"), INDEX);
  const refused = inside(old, "diff", "HEAD");
  assert.equal(refused.status, 2);
  assert.equal(refused.stderr, "spec-spec: at HEAD, spec/SPEC.md names Spec Spec 0.1; this tool supports 0.2, 0.3\n");

  // A spec that is one built file is compared as the modules are.
  const handed = mkdtempSync(join(tmpdir(), "spec-spec-handed-"));
  buildSpec(loadSpec(write(FILES)), join(handed, "spec"));
  commit(handed);
  const built = join(handed, "spec", "SPEC.md");
  writeFileSync(built, readFileSync(built, "utf8").replace("| A paid order is sent within a day |", "| A paid order is sent within two days |"));
  assert.match(inside(handed, "diff", "HEAD").stdout, /^SHIP-sent-within-day {2}A paid order is sent within two days\n {2}was {2}A paid order is sent within a day\n {2}referenced by PAY-paid-order-sent\n {2}\(changed\)\n1 row changed, 0 added, 0 removed since HEAD\n$/);

  // A folder that is in no repository, and a revision that has no spec at the place of the folder.
  const loose = write(FILES);
  assert.throws(() => specAt(loose, "HEAD"), /is not in a git repository/);
  const late = write({ "README.md": "# Shop\n" });
  commit(late);
  for (const [path, text] of Object.entries(FILES)) {
    mkdirSync(dirname(join(late, "spec", path)), { recursive: true });
    writeFileSync(join(late, "spec", path), text);
  }
  assert.throws(() => specAt(join(late, "spec"), "HEAD"), /HEAD has no spec in spec/);
});

test("show lists the modules of a spec folder that is given alone", () => {
  assert.match(run("show", "examples/hop").stdout, /^HOP {2}Product {2}\(product\.md\)/);
  assert.match(run("show", "examples/hop/spec", "--json").stdout, /^\{\n {2}"spec-spec": "0\.3",\n {2}"title": "Hop"/);
  assert.match(run("show", "spec").stdout, /^SPEC {2}The standard {2}\(standard\.md\)/);
  // A name that is a module of the spec found from here is the module, whatever directory has the name.
  const cwd = project();
  mkdirSync(join(cwd, "PAY"));
  assert.match(inside(cwd, "show", "PAY").stdout, /^PAY {2}Payments {2}\(pay\.md\)/);
  assert.match(inside(cwd, "show", ".").stdout, /^SHOP {2}Prices {2}\(shop\.md\)/);
  // A directory that holds no spec is not a spec folder: it is taken as the name of a module, and there is none.
  assert.equal(inside(cwd, "show", "src").status, 2);
  assert.equal(run("show", "packages/no-such-directory").status, 2);
});

test("the command exits 2 when it cannot act", () => {
  assert.equal(run("check", tmpdir()).status, 2);
  assert.equal(run("nonsense").status, 2);
  assert.equal(run("show", "NOPE").status, 2);
  assert.equal(run("show", "NOPE-no-such-row").status, 2);
  assert.equal(run("format", "spec", "--json").status, 2);
  assert.equal(run("diff").status, 2);
  assert.equal(run("outline").status, 2);
  assert.equal(run("coverage").status, 2);
  assert.equal(run("check", "spec", "--since", "HEAD").status, 2);
  assert.match(run("--version").stdout, /Spec Spec 0\.2, 0\.3\)/);
});
