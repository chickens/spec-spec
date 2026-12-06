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
| [Payments](pay.md) | Taking payment |
| [Shipping](orders/ship.md) | Sending orders |

## Prices

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="SHOP-prices-with-tax"></a>SHOP-prices-with-tax | | Prices are shown with tax | |
`;

const PAY = `---
key: PAY
references:
  - SPEC.md
  - orders/ship.md
---

# Payments

Takes payment for an order.

## Charging

The customer pays by card.

| Term | Meaning | ID |
| --- | --- | --- |
| Charge | One attempt to take payment | <a id="PAY-charge"></a>PAY-charge |

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="PAY-charged-once"></a>PAY-charged-once | | An order is charged once, at the price shown ([SHOP-prices-with-tax]) | |
| <a id="PAY-paid-order-sent"></a>PAY-paid-order-sent | | A paid order is sent ([SHIP-sent-within-day]) | |
| <a id="PAY-no-card-numbers"></a>PAY-no-card-numbers | | A card number is never stored | |
| <a id="PAY-double-payment"></a>PAY-double-payment | The customer pays for an unpaid order twice | One charge is made | [PAY-charged-once] |

A double charge has to be found and refunded by hand. This is the reason for [PAY-charged-once].

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-refunds"></a>PAY-refunds | Are refunds made from here? | No refund is built |

[PAY-charged-once]: #PAY-charged-once
[SHIP-sent-within-day]: orders/ship.md#SHIP-sent-within-day
[SHOP-prices-with-tax]: SPEC.md#SHOP-prices-with-tax
`;

const SHIP = `---
key: SHIP
---

# Shipping

Sends orders.

## Sending

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="SHIP-sent-within-day"></a>SHIP-sent-within-day | | A paid order is sent within a day | |
`;

type Files = Record<string, string>;
const FILES: Files = { "SPEC.md": ROOT, "pay.md": PAY, "orders/ship.md": SHIP };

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

const withReferences = (text: string, ...paths: string[]) => text.replace(/^(key: \w+\n)/m, `$1references:\n${paths.map((path) => `  - ${path}\n`).join("")}`);

// -- the specs in this repository ---------------------------------------------------

for (const spec of ["spec", "examples/hop"]) {
  test(`${spec} conforms`, () => {
    assert.deepEqual(loadSpec(join(REPOSITORY, spec)).reports, []);
  });
  test(`${spec} is as the formatter would leave it`, () => {
    const files = loadSpec(join(REPOSITORY, spec)).modules.map((module) => [module.path, module.lines.join("\n")]);
    assert.deepEqual(formatSpec(write(Object.fromEntries(files))), []);
  });
}

test("the sample module in the standard conforms", () => {
  const format = readFileSync(join(REPOSITORY, "spec/format.md"), "utf8");
  const sample = /^````markdown\n([\s\S]*?)^````$/m.exec(format)![1]!;
  const root = ROOT.replace("| [Payments](pay.md) | Taking payment |\n| [Shipping](orders/ship.md) | Sending orders |", "| [Payments](payments.md) | Taking payment |\n| [Cart](cart.md) | The cart |")
    .replace("SHOP-prices-with-tax", "SHOP-no-card-data").replace("SHOP-prices-with-tax", "SHOP-no-card-data");
  const cart = SHIP.replace("key: SHIP", "key: CART").replaceAll("SHIP-sent-within-day", "CART-order-total");
  assert.deepEqual(loadSpec(write({ "SPEC.md": root, "payments.md": sample, "cart.md": cart })).reports, []);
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

test("the small spec conforms and is read in full, with the modules in the order of the Modules table", () => {
  const spec = loadSpec(write(FILES));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules.map((module) => `${module.key} ${module.path}`), ["SHOP SPEC.md", "PAY pay.md", "SHIP orders/ship.md"]);
  const pay = spec.modules[1]!;
  assert.deepEqual(pay.rows.map((row) => `${row.id} ${row.kind}`), [
    "PAY-charge term",
    "PAY-charged-once requirement",
    "PAY-paid-order-sent requirement",
    "PAY-no-card-numbers requirement",
    "PAY-double-payment scenario",
    "PAY-refunds question",
  ]);
  assert.equal(pay.rows[1]!.section, "Charging");
  assert.deepEqual(pay.rows[1]!.references, ["SHOP-prices-with-tax"]);
  assert.deepEqual(pay.rows[0]!.cells, ["Charge", "One attempt to take payment"]);
  assert.equal(pay.description, "Takes payment for an order.");
  assert.deepEqual(spec.modules[0]!.scope, { covers: "Prices", leaves: "Colours" });
});

test("the root is found from a directory inside it, and from the directory that holds spec/", () => {
  const root = write(FILES);
  assert.equal(findRoot(join(root, "orders")), root);
  const holder = write(Object.fromEntries(Object.entries(FILES).map(([path, text]) => [`spec/${path}`, text])));
  assert.equal(findRoot(holder), join(holder, "spec"));
  assert.throws(() => findRoot(tmpdir()), SpecError);
});

test("a Markdown file without front matter is not a module", () => {
  const spec = loadSpec(write({ ...FILES, "README.md": "# Notes\n\nSee PAY-charged-once.\n", "assets/notes.md": "Notes.\n" }));
  assert.deepEqual(spec.reports, []);
  assert.equal(spec.modules.length, 3);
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
  assert.deepEqual(spec.modules[2]!.rows.map((row) => `${row.id} ${row.section} ${row.group}`), ["SHIP-sent-within-day Sending By post"]);
});

test("a row is a scenario when its Example of cell is filled in, and a requirement when it is empty", () => {
  const spec = loadSpec(write(FILES));
  const kind = (id: string) => spec.modules.flatMap((module) => module.rows).find((row) => row.id === id)!.kind;
  assert.equal(kind("PAY-double-payment"), "scenario");
  assert.equal(kind("PAY-charged-once"), "requirement");
  const conditional = PAY.replace("| | A card number is never stored | |", "| The customer saves a card | Only its last four digits are stored | |");
  const changed = loadSpec(write({ ...FILES, "pay.md": conditional }));
  assert.deepEqual(changed.reports, []);
  assert.equal(statement(changed.modules[1]!.rows.find((row) => row.id === "PAY-no-card-numbers")!), "When The customer saves a card: Only its last four digits are stored");
});

type Case = [name: string, rule: string, path: string, change: (text: string) => string, more?: Files];
const TABLE = "| ID | When | Requirement | Example of |\n| --- | --- | --- | --- |";
const CASES: Case[] = [
  ["front matter that is not closed", "FORM-front-matter", "orders/ship.md", (t) => t.replace("key: SHIP\n---", "key: SHIP\n")],
  ["a field that the standard does not have", "FORM-no-other-fields", "orders/ship.md", (t) => t.replace("key: SHIP", "key: SHIP\nowner: Sam")],
  ["a key in lower case", "FORM-key-field", "orders/ship.md", (t) => t.replaceAll("SHIP", "ship")],
  ["a key that two modules use", "FORM-key-field", "orders/ship.md", (t) => t.replaceAll("SHIP", "PAY")],
  ["spec-spec outside the root", "FORM-version-field", "orders/ship.md", (t) => t.replace("key: SHIP", 'key: SHIP\nspec-spec: "0.1"')],
  ["a status that is not known", "FORM-status-field", "orders/ship.md", (t) => t.replace("key: SHIP", "key: SHIP\nstatus: done")],
  ["a retired ID of another module", "FORM-retired-field", "orders/ship.md", (t) => t.replace("key: SHIP", "key: SHIP\nretired: [PAY-old-row]")],
  ["a reference to a row of a module that references does not list", "FORM-references-field", "pay.md", (t) => t.replace("  - orders/ship.md\n", "")],
  ["a references entry that the body does not use", "FORM-references-field", "orders/ship.md", (t) => withReferences(t, "../pay.md")],
  ["a references entry that is not a module", "FORM-references-field", "orders/ship.md", (t) => withReferences(t, "../notes.txt"), { "notes.txt": "Notes.\n" }],
  ["a references entry listed twice", "FORM-references-field", "pay.md", (t) => t.replace("  - SPEC.md\n", "  - SPEC.md\n  - ./SPEC.md\n")],
  ["a references entry for the file itself", "FORM-references-field", "pay.md", (t) => t.replace("  - SPEC.md\n", "  - SPEC.md\n  - pay.md\n")],
  ["a references entry that leads to no file", "FORM-file-links", "orders/ship.md", (t) => withReferences(t, "../cart.md")],
  ["a references entry outside the spec folder", "FORM-path-allowed", "orders/ship.md", (t) => withReferences(t, "../../shared/limit.md")],
  ["a link to a file outside the spec folder", "FORM-path-allowed", "orders/ship.md", (t) => t.replace("## Sending\n", "## Sending\n\nSee [the code](../../src/ship.ts).\n")],
  ["a link definition for a file outside the spec folder", "FORM-path-allowed", "orders/ship.md", (t) => t + "\nSee [the code][code].\n\n[code]: ../../src/ship.ts\n"],
  ["a link to a file that does not exist", "FORM-file-links", "orders/ship.md", (t) => t.replace("within a day", "within [a day](assets/day.txt)")],
  ["a link with an absolute path", "FORM-file-links", "orders/ship.md", (t) => t.replace("within a day", "within [a day](/etc/hosts)")],
  ["allow outside the root", "FORM-allow-field", "orders/ship.md", (t) => t.replace("key: SHIP", "key: SHIP\nallow: [../../shared]")],
  ["allow with a directory that does not exist", "FORM-allow-field", "SPEC.md", (t) => t.replace("key: SHOP", "key: SHOP\nallow: [../no-such-directory-here]")],
  ["allow with a directory inside the spec folder", "FORM-allow-field", "SPEC.md", (t) => t.replace("key: SHOP", "key: SHOP\nallow: [orders]")],
  ["a second title", "FORM-title", "orders/ship.md", (t) => t.replace("## Sending", "# Sending")],
  ["no description", "FORM-description", "orders/ship.md", (t) => t.replace("Sends orders.\n", "")],
  ["How to read this spec outside the root", "FORM-root-has-how-to-read", "orders/ship.md", (t) => t.replace("## Sending", "## How to read this spec\n\nRead it.\n\n## Sending")],
  ["How to read this spec with other words", "FORM-how-to-read-text", "SPEC.md", (t) => t.replace("In brief:", "In short:")],
  ["a root without a Scope", "FORM-root-has-scope", "SPEC.md", (t) => t.replace("## Scope\n\n| This spec | What |\n| --- | --- |\n| Covers | Prices |\n| Leaves | Colours |\n\n", "")],
  ["a Scope without Leaves", "FORM-scope-table", "SPEC.md", (t) => t.replace("| Leaves | Colours |\n", "")],
  ["a Scope table with other headings", "FORM-scope-table", "SPEC.md", (t) => t.replace("| This spec | What |", "| Scope | What |")],
  ["a module that Modules does not list", "FORM-modules-lists-all", "SPEC.md", (t) => t.replace("| [Shipping](orders/ship.md) | Sending orders |\n", "")],
  ["a Modules row that links to a file that is not a module", "FORM-modules-table", "SPEC.md", (t) => t.replace("| [Shipping]", "| [Notes](notes.txt) | Notes |\n| [Shipping]"), { "notes.txt": "Notes.\n" }],
  ["a Modules row that does not begin with a link", "FORM-modules-table", "SPEC.md", (t) => t.replace("| [Payments](pay.md) |", "| Payments |")],
  ["a Modules section outside the root", "FORM-modules-table", "orders/ship.md", (t) => t.replace("## Sending", "## Modules\n\n## Sending")],
  ["a table with an ID column and headings of its own", "FORM-id-tables", "orders/ship.md", (t) => t.replace(TABLE, "| ID | Requirement |\n| --- | --- |").replace("| | A paid order is sent within a day | |", "| A paid order is sent within a day |")],
  ["an ID declared outside a table", "FORM-id-tables", "orders/ship.md", (t) => t.replace("## Sending\n", '## Sending\n\n<a id="SHIP-loose-anchor"></a>Orders go by post.\n')],
  ["a requirement with nothing under Requirement", "FORM-cells-filled", "orders/ship.md", (t) => t.replace("| | A paid order is sent within a day | |", "| The order is paid | | |")],
  ["a row with too few cells", "FORM-cells-filled", "orders/ship.md", (t) => t.replace("| | A paid order is sent within a day | |", "| A paid order is sent within a day |")],
  ["a term without a meaning", "FORM-cells-filled", "pay.md", (t) => t.replace("| Charge | One attempt to take payment |", "| Charge | |")],
  ["a cell of more than 200 characters", "FORM-cell-length", "orders/ship.md", (t) => t.replace("within a day", "within a day" + " and a day".repeat(20))],
  ["a scenario that is an example of no requirement", "FORM-example-of-cell", "pay.md", (t) => t.replace("| [PAY-charged-once] |\n", "| Nothing |\n")],
  ["a scenario that is an example of a term", "FORM-example-of-cell", "pay.md", (t) => t.replace("| [PAY-charged-once] |\n", "| [PAY-charge] |\n") + "[PAY-charge]: #PAY-charge\n"],
  ["a requirement that uses should", "FORM-no-soft-words", "orders/ship.md", (t) => t.replace("is sent", "should be sent")],
  ["an ID with another module's key", "FORM-id-shape", "orders/ship.md", (t) => t.replaceAll("SHIP-sent-within-day", "PAY-sent-within-day")],
  ["an ID whose name has six words", "FORM-id-shape", "orders/ship.md", (t) => t.replaceAll("SHIP-sent-within-day", "SHIP-sent-within-one-day-of-payment")],
  ["an ID whose name is a number", "FORM-id-shape", "orders/ship.md", (t) => t.replaceAll("SHIP-sent-within-day", "SHIP-001")],
  ["a row whose first cell is not an ID", "FORM-id-shape", "orders/ship.md", (t) => t.replace('<a id="SHIP-sent-within-day"></a>SHIP-sent-within-day', "?")],
  ["a row without its anchor", "FORM-id-anchor", "orders/ship.md", (t) => t.replace('<a id="SHIP-sent-within-day"></a>', "")],
  ["an ID declared twice", "FORM-id-unique", "pay.md", (t) => t.replaceAll("PAY-paid-order-sent", "PAY-charged-once")],
  ["a retired ID that is declared again", "FORM-ids-never-change", "orders/ship.md", (t) => t.replace("key: SHIP", "key: SHIP\nretired: [SHIP-sent-within-day]")],
  ["a reference to a row that does not exist", "FORM-reference-exists", "pay.md", (t) => t.replaceAll("SHOP-prices-with-tax", "SHOP-no-such-row")],
  ["a reference to a module that does not exist", "FORM-reference-exists", "orders/ship.md", (t) => t.replace("within a day", "within a day ([CART-order-total])")],
  ["a reference without a link definition", "FORM-link-definitions", "pay.md", (t) => t.replace("[SHIP-sent-within-day]: orders/ship.md#SHIP-sent-within-day\n", "")],
  ["a link definition with the wrong path", "FORM-link-definitions", "pay.md", (t) => t.replace("orders/ship.md#", "ship.md#")],
  ["a link definition for a local ID with a path", "FORM-local-link-definition", "pay.md", (t) => t.replace("[PAY-charged-once]: #", "[PAY-charged-once]: pay.md#")],
  ["a reference into a draft module", "FORM-no-reference-to-draft", "orders/ship.md", (t) => t.replace("key: SHIP", "key: SHIP\nstatus: draft")],
  ["an ID outside square brackets", "FORM-no-bare-ids", "orders/ship.md", (t) => t.replace("within a day", "within a day of PAY-charged-once")],
  ["an ID outside square brackets in the text of a section", "FORM-no-bare-ids", "orders/ship.md", (t) => t.replace("## Sending\n", "## Sending\n\nSee SHIP-sent-within-day.\n")],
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

test("a reference to a retired ID says that it is retired", () => {
  const ship = SHIP.replace("key: SHIP", "key: SHIP\nretired: [SHIP-packed-in-box]");
  assert.deepEqual(loadSpec(write({ ...FILES, "orders/ship.md": ship })).reports, []);
  const files = { ...FILES, "pay.md": PAY.replaceAll("SHIP-sent-within-day", "SHIP-packed-in-box"), "orders/ship.md": ship };
  assert.match(loadSpec(write(files)).reports[0]!.message, /retired/);
});

// -- references and paths ---------------------------------------------------------------

test("a module uses only the rows of modules that it lists itself", () => {
  // SHIP references a row of SHOP. PAY lists SHIP, and that gives SHIP nothing.
  const ship = SHIP.replace("within a day", "within a day ([SHOP-prices-with-tax])") + "\n[SHOP-prices-with-tax]: ../SPEC.md#SHOP-prices-with-tax\n";
  const reports = loadSpec(write({ ...FILES, "orders/ship.md": ship })).reports;
  assert.deepEqual(reports.map((report) => report.rule), ["FORM-references-field"]);
  assert.match(reports[0]!.message, /does not list \.\.\/SPEC\.md/);
  assert.deepEqual(loadSpec(write({ ...FILES, "orders/ship.md": withReferences(ship, "../SPEC.md") })).reports, []);
});

test("two modules can list each other", () => {
  const ship = withReferences(SHIP.replace("within a day", "within a day ([PAY-charged-once])"), "../pay.md") + "\n[PAY-charged-once]: ../pay.md#PAY-charged-once\n";
  assert.deepEqual(loadSpec(write({ ...FILES, "orders/ship.md": ship })).reports, []);
});

test("a module outside the spec folder is read only when allow lists a directory that holds it", () => {
  const limit = SHIP.replace("key: SHIP", "key: LIMIT").replaceAll("SHIP-sent-within-day", "LIMIT-refuse-at-limit");
  const pay = PAY.replace("  - orders/ship.md\n", "  - orders/ship.md\n  - ../shared/limit.md\n")
    .replace("A card number is never stored", "A card number is never stored ([LIMIT-refuse-at-limit])")
    .replace("[PAY-charged-once]: #", "[LIMIT-refuse-at-limit]: ../shared/limit.md#LIMIT-refuse-at-limit\n[PAY-charged-once]: #");
  const files = (root: string) => ({ "spec/SPEC.md": root, "spec/pay.md": pay, "spec/orders/ship.md": SHIP, "shared/limit.md": limit, "src/pay.ts": "// code\n" });
  const refused = loadSpec(join(write(files(ROOT)), "spec"));
  assert.ok(refused.reports.some((report) => report.rule === "FORM-path-allowed"));
  assert.equal(refused.modules.length, 3);

  const allowing = ROOT.replace("key: SHOP", "key: SHOP\nallow:\n  - ../shared").replace("| [Shipping]", "| [Rate limiting](../shared/limit.md) | Limits |\n| [Shipping]");
  const root = write(files(allowing));
  const spec = loadSpec(join(root, "spec"));
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.modules.map((module) => `${module.key} ${module.path} ${module.outside}`), ["SHOP SPEC.md false", "PAY pay.md false", "LIMIT ../shared/limit.md true", "SHIP orders/ship.md false"]);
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

test("the formatter writes anchors, link definitions and references, and nothing else", () => {
  const strip = (text: string) =>
    text
      .replace(/<a id="[^"]*"><\/a>/g, "")
      .replace(/^\[[A-Z0-9a-z-]+\]: .*\n/gm, "")
      .replace(/^references:\n(  - .*\n)+/m, "")
      .trimEnd() + "\n";
  const root = write(Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, strip(text)])));
  assert.notDeepEqual(loadSpec(root).reports, []);
  assert.equal(formatSpec(root).length, 3);
  assert.deepEqual(loadSpec(root).reports, []);
  assert.equal(readFileSync(join(root, "SPEC.md"), "utf8"), ROOT);
  assert.equal(readFileSync(join(root, "pay.md"), "utf8"), PAY);
  assert.equal(readFileSync(join(root, "orders/ship.md"), "utf8"), SHIP);
  assert.deepEqual(formatSpec(root), []);
});

test("the formatter drops a references entry that is not used, and keeps the order of the others", () => {
  const root = write({ ...FILES, "pay.md": PAY.replace("  - SPEC.md\n  - orders/ship.md\n", "  - orders/ship.md\n  - assets/none.md\n  - SPEC.md\n") });
  formatSpec(root);
  assert.match(readFileSync(join(root, "pay.md"), "utf8"), /^---\nkey: PAY\nreferences:\n {2}- orders\/ship\.md\n {2}- SPEC\.md\n---\n/);
  assert.deepEqual(loadSpec(root).reports, []);
});

test("the formatter writes How to read this spec when the root has none", () => {
  const root = write({ ...FILES, "SPEC.md": ROOT.replace(`## How to read this spec\n\n${howToRead("0.1")}\n\n`, "") });
  assert.ok(loadSpec(root).reports.some((report) => report.rule === "FORM-how-to-read-text"));
  formatSpec(root);
  assert.equal(readFileSync(join(root, "SPEC.md"), "utf8"), ROOT);
});

test("the standard's copy of How to read this spec is the text the tool writes", () => {
  assert.equal(readFileSync(join(REPOSITORY, "spec/assets/how-to-read.md"), "utf8"), howToRead("0.1") + "\n");
});

// -- showing ---------------------------------------------------------------------------

test("the export gives every row with its cells by heading", () => {
  const data = exportSpec(loadSpec(write(FILES))) as { modules: { key: string; path: string; rows: { id: string; section: string; cells: Record<string, string> }[] }[] };
  assert.equal(data.modules[1]!.path, "pay.md");
  const row = data.modules[1]!.rows.find((r) => r.id === "PAY-double-payment")!;
  assert.equal(row.cells.Requirement, "One charge is made");
  assert.equal(row.cells["Example of"], "[PAY-charged-once]");
  assert.equal(row.section, "Charging");
});

test("show prints a module's own rows, the root's rows, and the rows it references", () => {
  const text = show(loadSpec(write(FILES)), "PAY");
  assert.match(text, /^PAY {2}Payments {2}\(pay\.md\)\n\nTakes payment for an order\./);
  assert.match(text, /Scope \(from the root, SHOP\)\n {2}Covers: Prices/);
  assert.match(text, /Terms\n {2}PAY-charge {2}Charge: One attempt to take payment/);
  assert.match(text, / {2}PAY-no-card-numbers {2}A card number is never stored/);
  assert.match(text, /PAY-double-payment {2}When The customer pays for an unpaid order twice: One charge is made/);
  assert.match(text, /Open questions\n {2}PAY-refunds {2}Are refunds made from here\? Until decided: No refund is built/);
  assert.match(text, /From the root, SHOP\n {2}SHOP-prices-with-tax {2}Prices are shown with tax/);
  assert.match(text, /Referenced rows\n {2}SHIP-sent-within-day {2}A paid order is sent within a day/);
  assert.throws(() => show(loadSpec(write(FILES)), "CART"), SpecError);
});

test("coverage finds citations, wrong citations and rows that nothing cites", () => {
  const root = write({ ...FILES, "orders/ship.md": SHIP.replace("key: SHIP", "key: SHIP\nretired: [SHIP-packed-in-box]") });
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
    .replace("[SHIP-sent-within-day]: orders/ship.md#SHIP-sent-within-day\n", "")
    .replace("  - orders/ship.md\n", "");
  const ship = SHIP + '| <a id="SHIP-packed-in-box"></a>SHIP-packed-in-box | | An order is packed in a box | |\n';
  const after = loadSpec(write({ ...FILES, "pay.md": pay, "orders/ship.md": ship }));
  assert.deepEqual(after.reports, []);
  const changes = diffSpecs(before, after);
  assert.deepEqual(changes.map((c) => `${c.what} ${c.id} ${c.failure ? "fails" : "ok"}`), ["reworded PAY-charged-once ok", "removed PAY-paid-order-sent fails", "added SHIP-packed-in-box ok"]);
  const retired = diffSpecs(before, loadSpec(write({ ...FILES, "pay.md": pay.replace("key: PAY", "key: PAY\nretired: [PAY-paid-order-sent]") })));
  assert.equal(retired.find((c) => c.id === "PAY-paid-order-sent")!.failure, null);
});

test("a key can be a word of up to twelve letters", () => {
  const files = Object.fromEntries(Object.entries(FILES).map(([path, text]) => [path, text.replaceAll("SHIP", "SHIPPINGDEPT")]));
  assert.deepEqual(loadSpec(write(files)).reports, []);
  assert.ok(broken("orders/ship.md", (t) => t.replaceAll("SHIP", "SHIPPINGDEPTS")).includes("FORM-key-field"));
});

// -- building ---------------------------------------------------------------------------

test("a spec builds into one file in which every reference and every link to a module leads to an anchor", () => {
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

test("a built spec holds a file from outside the spec folder under outside/", () => {
  const root = write({
    "spec/SPEC.md": ROOT.replace("key: SHOP", "key: SHOP\nallow:\n  - ../shared").replace("Sells things.", "Sells things. See [the price list](../shared/prices.csv)."),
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
  assert.equal(run("check", "examples/hop").status, 0);
  const root = write({ ...FILES, "orders/ship.md": SHIP.replace('<a id="SHIP-sent-within-day"></a>', "") });
  const result = run("check", root);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /ship\.md:13: SHIP-sent-within-day has no anchor.*\[FORM-id-anchor\]\n3 modules, 8 rows, 1 open question: 1 failure/);
});

test("coverage and check --since run from the command line", () => {
  const cited = run("coverage", "packages/spec-spec/test");
  assert.match(cited.stdout, /rows in force are cited/);
  assert.match(cited.stdout, /\nFORM-cell-length {2}A cell of these tables holds at most 200 characters\n {2}packages\/spec-spec\/test\/spec\.test\.ts:\d+\n/);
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
