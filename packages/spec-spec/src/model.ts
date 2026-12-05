/** The parts of a spec as tools see them (TOOL-010). */

import { ABSOLUTE, ADVISORY } from "./patterns.ts";

export type Severity = "error" | "warning";
export type Form = "heading" | "block" | "row";
export type Strength = "must" | "should" | "may" | "unresolved";
export type Status = "active" | "draft" | "retired";
export type Latitude = "open" | "closed";

export const STATUSES: readonly Status[] = ["active", "draft", "retired"];
export const LATITUDES: readonly Latitude[] = ["open", "closed"];

/** One place where a spec fails to conform. */
export interface Report {
  /** The file, as a path relative to the root of the spec. */
  path: string;
  line: number;
  severity: Severity;
  /** The statement of the standard that is violated (TOOL-021). */
  cites: string;
  message: string;
}

/** A link from a document to a file. */
export interface Link {
  /** Index of the line the link is on. */
  index: number;
  image: boolean;
  text: string;
  kind: "exhibit" | "file";
  /** The file linked to, as a path relative to the root of the spec. */
  target: string;
}

export class Statement {
  readonly id: string;
  readonly module: SpecModule;
  readonly document: string;
  readonly form: Form;
  readonly title: string | null;
  /** Index of the first line of the extent. */
  readonly start: number;
  /** Index after the last line of the extent. */
  end = 0;
  /** Where on its line the ID sits. */
  readonly span: readonly [number, number];
  /** The lines of the extent that belong to this statement and not to one nested in it. */
  own: number[] = [];
  text = "";
  keywords: string[] = [];
  unresolved = false;
  cites: string[] = [];
  overrides: string[] = [];
  incorporates: string[] = [];

  constructor(
    id: string,
    module: SpecModule,
    document: string,
    form: Form,
    title: string | null,
    start: number,
    span: readonly [number, number],
  ) {
    this.id = id;
    this.module = module;
    this.document = document;
    this.form = form;
    this.title = title;
    this.start = start;
    this.span = span;
  }

  get line(): number {
    return this.start + 1;
  }

  /** For a sub-statement, the ID of its parent (STMT-020). */
  get parent(): string | null {
    const dot = this.id.lastIndexOf(".");
    return dot < 0 ? null : this.id.slice(0, dot);
  }

  /** How strongly the statement binds (STMT-030, STMT-031). */
  get strength(): Strength {
    if (this.unresolved) return "unresolved";
    if (this.keywords.length === 0 || this.keywords.some((word) => ABSOLUTE.has(word))) return "must";
    return this.keywords.some((word) => ADVISORY.has(word)) ? "should" : "may";
  }
}

export class SpecDocument {
  readonly path: string;
  readonly module: SpecModule;
  readonly lines: string[];
  /** Lines that are never scanned: front matter and fenced code. */
  readonly skip: boolean[];
  /** Lines that belong to an aside (STMT-032). */
  readonly aside: boolean[];
  /** Index of the first line after any front matter. */
  readonly body: number;
  /** The lines of the purpose, as [first, after last]; both 0 if there is none. */
  purpose: [number, number] = [0, 0];
  links: Link[] = [];

  constructor(path: string, module: SpecModule, lines: string[], skip: boolean[], aside: boolean[], body: number) {
    this.path = path;
    this.module = module;
    this.lines = lines;
    this.skip = skip;
    this.aside = aside;
    this.body = body;
  }
}

export class SpecModule {
  /** Path relative to the root of the spec; "." for the root (STRUCT-005). */
  readonly dir: string;
  fields = new Map<string, unknown>();
  /** The line of each front matter field. */
  where = new Map<string, number>();
  title = "";
  purpose = "";
  parent: SpecModule | null = null;
  readonly children: SpecModule[] = [];
  readonly documents: string[] = [];
  readonly exhibits: string[] = [];
  readonly statements: Statement[] = [];

  constructor(dir: string) {
    this.dir = dir;
  }

  get entry(): string {
    return join(this.dir, "SPEC.md");
  }

  get key(): string {
    return this.text("key") ?? "";
  }

  text(name: string): string | null {
    const value = this.fields.get(name);
    return typeof value === "string" ? value : null;
  }

  list(name: string): string[] {
    return strings(this.fields.get(name));
  }

  get ancestors(): SpecModule[] {
    const out: SpecModule[] = [];
    for (let m = this.parent; m; m = m.parent) out.push(m);
    return out;
  }

  get descendants(): SpecModule[] {
    return this.children.flatMap((child) => [child, ...child.descendants]);
  }

  get status(): Status {
    const value = this.text("status");
    return STATUSES.find((status) => status === value) ?? "active";
  }

  /** Whether the module binds (SEM-001). */
  get inForce(): boolean {
    return [this, ...this.ancestors].every((m) => m.status === "active");
  }

  /** The latitude in effect after inheritance (SEM-021). */
  get latitude(): Latitude {
    const value = this.inherited("latitude");
    return LATITUDES.find((latitude) => latitude === value) ?? "open";
  }

  /** The owners in effect after inheritance (SEM-021). */
  get owners(): string[] {
    return strings(this.inherited("owners"));
  }

  get portable(): boolean {
    return this.fields.get("portable") === true;
  }

  private inherited(name: string): unknown {
    for (const m of [this, ...this.ancestors]) {
      if (m.fields.has(name)) return m.fields.get(name);
    }
    return undefined;
  }
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** The path of `name` inside the directory `dir`, where "." is the root. */
export function join(dir: string, name: string): string {
  return dir === "." ? name : `${dir}/${name}`;
}

/** Whether `path` is the directory `dir` or lies inside it. */
export function within(path: string, dir: string): boolean {
  if (dir === ".") return path !== ".." && !path.startsWith("../");
  return path === dir || path.startsWith(dir + "/");
}
