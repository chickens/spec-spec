import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import { checkFields, parseFrontMatter } from "../src/front-matter.ts";
import { findRoot, loadSpec, SpecError, toModel } from "../src/index.ts";
import type { Spec } from "../src/index.ts";

const REPOSITORY = resolve(import.meta.dirname, "../../..");
const CLI = resolve(import.meta.dirname, "../src/cli.ts");

// -- a small spec that conforms, and ways of writing files into it -------------

const ROOT = `---
spec-spec: "0.1"
key: SHOP
---

# Shop

Sells things. Its areas are [Payments](pay/SPEC.md) and [Shipping](ship/SPEC.md).

## How to read this spec

This spec follows the Spec Spec, version 0.1.

## Rules

- **SHOP-001** Prices are shown with tax.
`;

const PAY = `---
key: PAY
uses: [SHIP]
---

# Payments

Takes money.

- **PAY-001** Cards are accepted, as SHOP-001 implies and SHIP-001 allows.
`;

const SHIP = `---
key: SHIP
---

# Shipping

Sends parcels.

- **SHIP-001** Parcels are sent within two days.
`;

/** The front matter of the shipping module with further fields. */
const shipWith = (fields: string, body = ""): string => SHIP.replace("key: SHIP\n", `key: SHIP\n${fields}\n`) + body;

function write(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "spec-spec-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

/** The small spec, with some of its files replaced or added. */
function shop(changes: Record<string, string> = {}): Spec {
  return loadSpec(write({ "SPEC.md": ROOT, "pay/SPEC.md": PAY, "ship/SPEC.md": SHIP, ...changes }));
}

const found = (spec: Spec): string[] => spec.reports.map((report) => `${report.severity} ${report.cites}`);

// -- what the checker reports --------------------------------------------------

test("a small spec that conforms has nothing reported against it", () => {
  assert.deepEqual(shop().reports, []);
});

const FAULTS: [name: string, changes: Record<string, string>, expected: string][] = [
  ["an entry document without front matter", { "ship/SPEC.md": "# Shipping\n\nSends parcels.\n" }, "error STRUCT-020"],
  ["front matter without a key", { "ship/SPEC.md": SHIP.replace("key: SHIP", "status: active") }, "error STRUCT-021"],
  ["a status that is not one of the three", { "ship/SPEC.md": shipWith("status: done") }, "error STRUCT-021"],
  ["a version that YAML reads as a number", { "ship/SPEC.md": shipWith("version: 1.0") }, "error STRUCT-024"],
  ["a key used by two modules", { "ship/SPEC.md": SHIP.replace("key: SHIP", "key: SHOP") }, "error STRUCT-022"],
  ["a field the standard does not define", { "ship/SPEC.md": shipWith("colour: red") }, "warning STRUCT-023"],
  ["an entry document without a title", { "ship/SPEC.md": "---\nkey: SHIP\n---\n\nSends parcels.\n" }, "error STRUCT-030"],
  ["a title without a purpose", { "ship/SPEC.md": SHIP.replace("Sends parcels.\n\n", "") }, "error STRUCT-030"],
  ["a .spec.md file outside any module", { "notes/extra.spec.md": "# Extra\n" }, "error STRUCT-013"],
  ["a link that leads nowhere", { "pay/SPEC.md": PAY + "\nSee [the rules](rules.md).\n" }, "error STRUCT-018"],
  ["a heading written by underlining", { "pay/SPEC.md": PAY + "\nLimits\n------\n" }, "error STRUCT-011"],
  ["a root that does not say how it is read", { "SPEC.md": ROOT.replace("## How to read this spec", "## Notes") }, "warning STRUCT-033"],
  ["a child module its parent does not link to", { "SPEC.md": ROOT.replace("[Shipping](ship/SPEC.md)", "Shipping") }, "warning STRUCT-042"],
  ["an ID that begins with another module's key", { "pay/SPEC.md": PAY + "- **SHIP-002** In the wrong place.\n" }, "error STMT-002"],
  ["an ID defined twice", { "pay/SPEC.md": PAY + "- **PAY-001** Again.\n" }, "error STMT-003"],
  ["IDs that differ only in leading zeros", { "pay/SPEC.md": PAY + "- **PAY-1** Again.\n" }, "error STMT-003"],
  ["a retired ID that is still defined", { "ship/SPEC.md": shipWith("retired: [SHIP-001]") }, "error STMT-005"],
  ["a retired ID from another module", { "ship/SPEC.md": shipWith("retired: [PAY-009]") }, "error STMT-005"],
  [
    "a retired ID that is cited",
    { "ship/SPEC.md": shipWith("retired: [SHIP-009]"), "pay/SPEC.md": PAY + "- **PAY-002** As SHIP-009 says.\n" },
    "error STMT-005",
  ],
  ["a sub-statement without a parent", { "pay/SPEC.md": PAY + "- **PAY-007.1** An orphan.\n" }, "error STMT-020"],
  ["a keyword outside any statement", { "pay/SPEC.md": PAY + "\nCards MUST be accepted.\n" }, "warning STMT-033"],
  ["a citation of a statement that is not defined", { "pay/SPEC.md": PAY + "- **PAY-002** As SHIP-404 says.\n" }, "error STMT-041"],
  ["a citation of a module that is not in scope", { "ship/SPEC.md": SHIP + "- **SHIP-002** As PAY-001 says.\n" }, "error STMT-042"],
  ["a key in `uses` that no module has", { "pay/SPEC.md": PAY.replace("[SHIP]", "[SHIP, NOPE]") }, "error STMT-043"],
  [
    "a link to an exhibit of another module",
    {
      "ship/exhibits/zones.csv": "zone\n",
      "ship/SPEC.md": SHIP + "- **SHIP-002** The zones are the rows of [zones.csv](exhibits/zones.csv).\n",
      "pay/SPEC.md": PAY + "- **PAY-002** Prices vary by [zone](../ship/exhibits/zones.csv).\n",
    },
    "error STMT-051",
  ],
  [
    "a link to an exhibit that does not exist",
    { "ship/SPEC.md": SHIP + "- **SHIP-002** The zones are the rows of [zones.csv](exhibits/zones.csv).\n" },
    "error STMT-051",
  ],
  [
    "an image without alternative text",
    { "ship/exhibits/map.png": "", "ship/SPEC.md": SHIP + "- **SHIP-002** The zones are as in ![](exhibits/map.png).\n" },
    "error STMT-053",
  ],
  ["an exhibit that no document links to", { "ship/exhibits/zones.csv": "zone\n" }, "warning STMT-054"],
  ["a portable module without a version", { "ship/SPEC.md": shipWith("portable: true") }, "error REUSE-004"],
  [
    "a portable module that leaves its latitude to be inherited",
    { "ship/SPEC.md": shipWith('portable: true\nversion: "1.0.0"') },
    "warning REUSE-005",
  ],
  [
    "a portable module that uses one that is not portable",
    { "ship/SPEC.md": shipWith('portable: true\nversion: "1.0.0"\nlatitude: closed\nuses: [PAY]') },
    "error REUSE-002",
  ],
  [
    "a portable module that cites outside itself",
    { "ship/SPEC.md": shipWith('portable: true\nversion: "1.0.0"\nlatitude: closed', "- **SHIP-002** As SHOP-001 says.\n") },
    "error REUSE-002",
  ],
  [
    "a portable module that links outside itself",
    { "ship/SPEC.md": shipWith('portable: true\nversion: "1.0.0"\nlatitude: closed', "\nSee [the shop](../SPEC.md).\n") },
    "error REUSE-003",
  ],
];

for (const [name, changes, expected] of FAULTS) {
  test(`the checker reports ${name}`, () => {
    const reports = found(shop(changes));
    assert.ok(reports.includes(expected), `expected "${expected}", and found: ${reports.join("; ") || "nothing"}`);
  });
}

test("every report names a file, a line and a statement of the standard", () => {
  const spec = shop({ "pay/SPEC.md": PAY + "- **PAY-002** As SHIP-404 says.\n" });
  assert.deepEqual(spec.reports, [
    { path: "pay/SPEC.md", line: 11, severity: "error", cites: "STMT-041", message: "cites SHIP-404, which is not defined" },
  ]);
});

// -- what the checker leaves alone ---------------------------------------------

test("a spec that names an unsupported version of the standard is not read", () => {
  assert.throws(() => shop({ "SPEC.md": ROOT.replace('"0.1"', '"9.0"') }), SpecError);
});

test("a directory that is not the root of a spec is refused", () => {
  assert.throws(() => loadSpec(write({ "README.md": "# Nothing here\n" })), SpecError);
  assert.throws(() => loadSpec(write({ "SPEC.md": SHIP })), SpecError);
});

test("a root below another module is a separate spec", () => {
  const spec = shop({ "vendor/SPEC.md": ROOT, "vendor/extra.spec.md": "- **SHOP-001** Not this spec's statement.\n" });
  assert.deepEqual(spec.reports, []);
  assert.equal(spec.modules.size, 3);
  assert.equal(spec.notes.length, 1);
});

test("code neither defines nor cites a statement, and its keywords are not keywords", () => {
  const spec = shop({
    "pay/SPEC.md": PAY + "\nWrite it as `- **PAY-099** MUST` or cite `SHIP-404`.\n\n```markdown\n- **PAY-098** As SHIP-404 says, it MUST.\n```\n",
  });
  assert.deepEqual(spec.reports, []);
  assert.deepEqual([...spec.statements.keys()], ["SHOP-001", "PAY-001", "SHIP-001"]);
});

test("text shaped like an ID that begins with no module's key is not a citation", () => {
  assert.deepEqual(shop({ "pay/SPEC.md": PAY + "- **PAY-002** Text is UTF-8 and hashed with SHA-256.\n" }).reports, []);
});

// -- how statements are read ---------------------------------------------------

const FORMS = `${PAY}
### PAY-010 Refund window

A customer can ask for a refund within 30 days.

- **PAY-010.1** Given a payment made 31 days ago, then the refund is refused.

- **PAY-011** Refunds go to the original method.

  Rationale: anything else MUST be assumed to invite fraud.
- **PAY-012** Staff SHOULD be told of repeated refunds. TBD: how many is repeated.

| ID | Reason | Shown as |
| --- | --- | --- |
| **PAY-013** | \`late\` | Too late. |

After the table comes context.
`;

test("the three forms give each statement its own text, strength and place", () => {
  const spec = shop({ "pay/SPEC.md": FORMS });
  const get = (id: string) => spec.statements.get(id)!;

  const heading = get("PAY-010");
  assert.equal(heading.form, "heading");
  assert.equal(heading.title, "Refund window");
  assert.equal(heading.text, "A customer can ask for a refund within 30 days.");
  assert.equal(heading.strength, "must");
  assert.equal(get("PAY-010.1").parent, "PAY-010");

  // An aside is left out of the text, and ends where the next list item begins.
  assert.equal(get("PAY-011").text, "Refunds go to the original method.");
  assert.deepEqual(get("PAY-011").keywords, []);
  assert.equal(get("PAY-012").text, "Staff SHOULD be told of repeated refunds. TBD: how many is repeated.");
  assert.deepEqual(get("PAY-012").keywords, ["SHOULD"]);
  assert.equal(get("PAY-012").strength, "unresolved");

  const row = get("PAY-013");
  assert.equal(row.form, "row");
  assert.equal(row.text, "Reason: `late`\nShown as: Too late.");
  assert.equal(row.line, 25);

  // The keyword in the aside has no force, and the checker says so.
  assert.deepEqual(found(spec), ["warning STMT-033"]);
});

test("the model records citations, overrides and the exhibits a statement incorporates", () => {
  const spec = shop({
    "ship/exhibits/zones.csv": "zone\n",
    "ship/SPEC.md": SHIP + "- **SHIP-002** The zones are the rows of [zones.csv](exhibits/zones.csv); the `zone` column binds.\n",
    "pay/SPEC.md": PAY + "- **PAY-002** For gift cards, this statement overrides SHIP-001.\n",
  });
  assert.deepEqual(spec.reports, []);
  const model = toModel(spec);
  const statement = (id: string) => model.statements.find((s) => s.id === id)!;
  assert.deepEqual(statement("PAY-001").cites, ["SHOP-001", "SHIP-001"]);
  assert.deepEqual(statement("PAY-002").overrides, ["SHIP-001"]);
  assert.deepEqual(statement("SHIP-002").incorporates, ["ship/exhibits/zones.csv"]);
  assert.deepEqual(model.exhibits, [{ path: "ship/exhibits/zones.csv", module: "SHIP", incorporated_by: ["SHIP-002"] }]);
  assert.equal(model.version, "0.1");
  assert.equal(model.root, "SHOP");
  assert.deepEqual(model.modules.map((m) => [m.key, m.parent, m.latitude, m.in_force]), [
    ["SHOP", null, "open", true],
    ["PAY", "SHOP", "open", true],
    ["SHIP", "SHOP", "open", true],
  ]);
});

test("status, latitude and owners take effect down the tree", () => {
  const spec = shop({
    "SPEC.md": ROOT.replace("key: SHOP", "key: SHOP\nlatitude: closed\nowners: [shopkeepers]"),
    "ship/SPEC.md": shipWith("status: draft\nlatitude: open") + "\nSee [Customs](customs/SPEC.md).\n",
    "ship/customs/SPEC.md": "---\nkey: DUTY\nowners: [brokers]\n---\n\n# Customs\n\nPays duty.\n",
  });
  assert.deepEqual(spec.reports.filter((report) => report.severity === "error"), []);
  const state = (key: string) => {
    const module = spec.byKey.get(key)!;
    return [module.latitude, module.owners.join(), module.status, module.inForce];
  };
  assert.deepEqual(state("PAY"), ["closed", "shopkeepers", "active", true]);
  assert.deepEqual(state("SHIP"), ["open", "shopkeepers", "draft", false]);
  assert.deepEqual(state("DUTY"), ["open", "brokers", "active", false]);
  // A module in force cites a statement of one that is not.
  assert.ok(found(spec).includes("warning STMT-041"));
});

test("the closure of a module is its own files, its ancestors' and those of the modules they use, and no further", () => {
  const spec = shop({
    "SPEC.md": ROOT.replace("Its areas are", "See also [Tax](tax/SPEC.md). Its areas are"),
    "ship/SPEC.md": shipWith("uses: [TAX]", "- **SHIP-002** Duty is charged as TAX-001 says.\n"),
    "tax/SPEC.md": "---\nkey: TAX\n---\n\n# Tax\n\nCharges tax.\n\n- **TAX-001** Duty is charged at the border.\n",
    "pay/notes.spec.md": "# Notes\n\nSee [the entry document](SPEC.md).\n",
    "pay/SPEC.md": PAY + "\nMore in [Notes](notes.spec.md).\n",
  });
  assert.deepEqual(spec.reports, []);
  assert.deepEqual(spec.closure(spec.byKey.get("PAY")!), ["SPEC.md", "ship/SPEC.md", "pay/SPEC.md", "pay/notes.spec.md"]);
  assert.deepEqual(spec.closure(spec.byKey.get("SHOP")!), ["SPEC.md"]);
});

// -- the specs in this repository ----------------------------------------------

for (const directory of ["spec", "examples/hop"]) {
  test(`${directory} conforms to the standard, with no warnings`, () => {
    assert.deepEqual(loadSpec(join(REPOSITORY, directory)).reports, []);
  });
}

test("the example's API module can be worked on from six of its nine modules", () => {
  const spec = loadSpec(join(REPOSITORY, "examples/hop"));
  const modules = new Set(spec.closure(spec.byKey.get("API")!).map((path) => spec.exhibitOwner.get(path)?.key ?? spec.documents.get(path)!.module.key));
  assert.deepEqual([...modules].sort(), ["API", "HOP", "LINK", "MNG", "RL", "STAT"]);
});

test("the tool finds the root of a spec from inside it and from beside it", () => {
  assert.equal(findRoot(join(REPOSITORY, "examples/hop/manage/api")), join(REPOSITORY, "examples/hop"));
  assert.equal(findRoot(REPOSITORY), join(REPOSITORY, "spec"));
  assert.equal(findRoot(tmpdir()), null);
});

// -- the schema that STRUCT-021 incorporates ------------------------------------

const schema = JSON.parse(readFileSync(join(REPOSITORY, "spec/structure/exhibits/front-matter.schema.json"), "utf8"));
const valid = new Ajv2020({ allErrors: true }).compile(schema);

test("the front matter of every module in this repository is valid against the schema", () => {
  for (const directory of ["spec", "examples/hop"]) {
    for (const module of loadSpec(join(REPOSITORY, directory)).modules.values()) {
      assert.ok(valid(Object.fromEntries(module.fields)), `${directory}/${module.entry}: ${JSON.stringify(valid.errors)}`);
    }
  }
});

test("the checker and the schema accept and refuse the same front matter", () => {
  const cases: [yaml: string, ok: boolean][] = [
    ["key: OK", true],
    ['key: OK\nspec-spec: "0.1"\nstatus: draft\nlatitude: closed\nowners: [a, b]\nuses: [AB, C2]', true],
    ['key: OK\nversion: "1.2.0"\nportable: true\norigin: elsewhere\nretired: [OK-1, OK-2.1]', true],
    ["key: OK\nx-team: blue\nx-tags: [a, b]\nx-frozen: true", true],
    ["status: active", false],
    ["key: ok", false],
    ["key: O", false],
    ["key: ABCDEFGHIJK", false],
    ['key: OK\nspec-spec: "1"', false],
    ["key: OK\nspec-spec: 0.1", false],
    ["key: OK\nstatus: done", false],
    ["key: OK\nlatitude: ajar", false],
    ["key: OK\nowners: someone", false],
    ["key: OK\nowners: [a, a]", false],
    ["key: OK\nuses: [lower]", false],
    ["key: OK\nversion: 2", false],
    ["key: OK\nportable: yes please", false],
    ["key: OK\nportable: true", false],
    ["key: OK\nretired: [OK-1, nine]", false],
    ["key: OK\nx-count: 3", false],
    ["key: OK\nx-nested:\n  a: b", false],
  ];
  for (const [yaml, ok] of cases) {
    const parsed = parseFrontMatter(["---", ...yaml.split("\n"), "---"])!;
    const errors = checkFields(parsed).filter((problem) => problem.severity === "error");
    assert.equal(valid(Object.fromEntries(parsed.fields)), ok, `the schema on: ${yaml}`);
    assert.equal(errors.length === 0, ok, `the checker on: ${yaml}`);
  }
});

// -- the command ---------------------------------------------------------------

/** Run the command in the directory `cwd`. */
function run(cwd: string, ...args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8" });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

test("the command says by its exit status whether it found an error", () => {
  const good = write({ "SPEC.md": ROOT, "pay/SPEC.md": PAY, "ship/SPEC.md": SHIP });
  const bad = write({ "SPEC.md": ROOT, "pay/SPEC.md": PAY + "- **PAY-002** As SHIP-404 says.\n", "ship/SPEC.md": SHIP });
  assert.equal(run(REPOSITORY, "check", good).status, 0);
  const failed = run(bad, "check");
  assert.equal(failed.status, 1);
  assert.match(failed.stdout, /^pay\/SPEC\.md:11: error STMT-041: cites SHIP-404, which is not defined$/m);
  assert.equal(run(REPOSITORY, "check", join(good, "nowhere")).status, 2);
  assert.equal(run(tmpdir(), "check").status, 2);
  assert.equal(run(good, "frobnicate").status, 2);
});

test("the command outlines a spec, lists a closure and exports the model", () => {
  const root = write({ "SPEC.md": ROOT, "pay/SPEC.md": PAY, "ship/SPEC.md": SHIP });
  assert.match(run(root, "outline").stdout, /^SHOP\s+Shop\s+\.\s+open\s+-\s+1 statement$/m);
  // From inside a module, the command finds the root above it.
  assert.deepEqual(run(join(root, "pay"), "closure", "PAY").stdout.trim().split("\n"), ["../SPEC.md", "../ship/SPEC.md", "SPEC.md"]);
  assert.equal(run(root, "closure", "NOPE").status, 2);
  assert.equal(JSON.parse(run(root, "export").stdout).statements.length, 3);
  assert.match(run(root, "--version").stdout, /^spec-spec \d+\.\d+\.\d+ \(Spec Spec 0\.1\)$/m);
});
