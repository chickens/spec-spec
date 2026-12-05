/** A spec as data and as text: the model of TOOL-010, the outline, and reports. */

import type { Report, SpecModule } from "./model.ts";
import type { Spec } from "./spec.ts";

/** The model with the names TOOL-010 gives its parts. */
export interface Model {
  version: string;
  root: string;
  modules: ModelModule[];
  statements: ModelStatement[];
  exhibits: ModelExhibit[];
}

export interface ModelModule {
  key: string;
  path: string;
  title: string;
  purpose: string;
  status: string;
  in_force: boolean;
  latitude: string;
  owners: string[];
  uses: string[];
  version: string | null;
  portable: boolean;
  origin: string | null;
  retired: string[];
  parent: string | null;
  children: string[];
  documents: string[];
  exhibits: string[];
  statements: string[];
}

export interface ModelStatement {
  id: string;
  title: string | null;
  form: string;
  module: string;
  document: string;
  line: number;
  text: string;
  keywords: string[];
  unresolved: boolean;
  parent: string | null;
  cites: string[];
  overrides: string[];
  incorporates: string[];
}

export interface ModelExhibit {
  path: string;
  module: string;
  incorporated_by: string[];
}

/** The spec as plain data, ready to be written as JSON. */
export function toModel(spec: Spec): Model {
  const modules = spec.inOrder;
  return {
    version: spec.rootModule.text("spec-spec") ?? "",
    root: spec.rootModule.key,
    modules: modules.map((module) => ({
      key: module.key,
      path: module.dir,
      title: module.title,
      purpose: module.purpose,
      status: module.status,
      in_force: module.inForce,
      latitude: module.latitude,
      owners: module.owners,
      uses: module.list("uses"),
      version: module.text("version"),
      portable: module.portable,
      origin: module.text("origin"),
      retired: module.list("retired"),
      parent: module.parent?.key ?? null,
      children: modules.filter((other) => other.parent === module).map((child) => child.key),
      documents: [...module.documents],
      exhibits: [...module.exhibits],
      statements: module.statements.map((statement) => statement.id),
    })),
    statements: modules.flatMap((module) =>
      module.statements.map((statement) => ({
        id: statement.id,
        title: statement.title,
        form: statement.form,
        module: module.key,
        document: statement.document,
        line: statement.line,
        text: statement.text,
        keywords: statement.keywords,
        unresolved: statement.unresolved,
        parent: statement.parent,
        cites: statement.cites,
        overrides: statement.overrides,
        incorporates: statement.incorporates,
      })),
    ),
    exhibits: modules.flatMap((module) =>
      module.exhibits.map((path) => ({
        path,
        module: module.key,
        incorporated_by: spec.incorporatedBy.get(path) ?? [],
      })),
    ),
  };
}

/** The module tree, one module to a line, then the statements that are unresolved. */
export function outline(spec: Spec, show: (path: string) => string = (path) => path): string {
  const depth = (module: SpecModule): number => module.ancestors.length;
  const rows = spec.inOrder.map((module) => {
    const state: string[] = [module.latitude];
    if (module.status !== "active") state.push(module.status);
    else if (!module.inForce) state.push("not in force");
    if (module.portable) state.push("portable");
    const open = module.statements.filter((statement) => statement.unresolved).length;
    return [
      "  ".repeat(depth(module)) + (module.key || "?"),
      module.title,
      module.dir === "." ? "." : `${module.dir}/`,
      state.join(", "),
      module.owners.join(", ") || "-",
      count(module.statements.length, "statement") + (open > 0 ? `, ${open} unresolved` : ""),
    ];
  });
  const header = ["MODULE", "TITLE", "PATH", "LATITUDE", "OWNERS", "STATEMENTS"];
  const lines = table([header, ...rows]);

  const unresolved = spec.inOrder.flatMap((module) => module.statements.filter((statement) => statement.unresolved));
  if (unresolved.length > 0) {
    lines.push("", "Unresolved:");
    lines.push(
      ...table(
        unresolved.map((statement) => [
          `  ${statement.id}`,
          `${show(statement.document)}:${statement.line}`,
          shorten(statement.text.replace(/\s+/g, " "), 96),
        ]),
      ),
    );
  }
  return lines.join("\n");
}

/** One line that says how large the spec is. */
export function summary(spec: Spec): string {
  const modules = [...spec.modules.values()];
  const statements = [...spec.statements.values()];
  const idle = modules.filter((module) => !module.inForce).length;
  const open = statements.filter((statement) => statement.unresolved).length;
  const exhibits = modules.reduce((total, module) => total + module.exhibits.length, 0);
  return [
    count(modules.length, "module") + (idle > 0 ? ` (${idle} not in force)` : ""),
    count(statements.length, "statement") + (open > 0 ? ` (${open} unresolved)` : ""),
    count(exhibits, "exhibit"),
  ].join(", ");
}

/** A report as `path:line: severity ID: message`, with the path as `show` renders it. */
export function formatReport(report: Report, show: (path: string) => string = (path) => path): string {
  return `${show(report.path)}:${report.line}: ${report.severity} ${report.cites}: ${report.message}`;
}

export function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

function shorten(text: string, width: number): string {
  const characters = Array.from(text);
  return characters.length <= width ? text : characters.slice(0, width - 1).join("").trimEnd() + "…";
}

/** Lines of text with the cells of each column padded to the same width. */
function table(rows: string[][]): string[] {
  const widths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, i) => {
      widths[i] = Math.max(widths[i] ?? 0, Array.from(cell).length);
    });
  }
  return rows.map((row) =>
    row
      .map((cell, i) => (i === row.length - 1 ? cell : cell + " ".repeat(widths[i]! - Array.from(cell).length)))
      .join("  ")
      .trimEnd(),
  );
}
