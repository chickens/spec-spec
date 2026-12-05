/** Reading a spec from its files, and checking it against the standard. */

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join as joinPath, posix } from "node:path";
import { checkFields, parseFrontMatter } from "./front-matter.ts";
import type { FrontMatter } from "./front-matter.ts";
import { join, SpecDocument, SpecModule, Statement, within } from "./model.ts";
import type { Form, Report, Severity } from "./model.ts";
import * as p from "./patterns.ts";

/** The versions of the standard this tool supports (TOOL-006). */
export const SUPPORTED_VERSIONS: readonly string[] = ["0.1"];

/** The length beyond which a document is hard to read in one sitting (STRUCT-043). */
const MAX_LINES = 400;

/** The heading under which a root says how the spec is read (STRUCT-033). */
const NOTICE_HEADING = "How to read this spec";

/** Raised when a spec cannot be read at all. */
export class SpecError extends Error {
  override name = "SpecError";
}

/** Read the spec whose root module is in the directory `root`, and check it. */
export function loadSpec(root: string): Spec {
  const spec = new Spec(root);
  spec.load();
  return spec;
}

/**
 * Find the root of a spec from the directory `from`: the directory itself, its
 * `spec` directory, or the nearest directory above it that is a root.
 */
export function findRoot(from: string): string | null {
  const isRoot = (dir: string): boolean => {
    try {
      const parsed = parseFrontMatter(readLines(joinPath(dir, "SPEC.md")));
      return parsed !== null && parsed.fields.has("spec-spec");
    } catch {
      return false;
    }
  };
  if (isRoot(from)) return from;
  if (isRoot(joinPath(from, "spec"))) return joinPath(from, "spec");
  for (let dir = dirname(from); ; dir = dirname(dir)) {
    if (isRoot(dir)) return dir;
    if (dirname(dir) === dir) return null;
  }
}

export class Spec {
  /** The directory that holds the root module. */
  readonly root: string;
  /** Where the spec fails to conform, in order of file and line. */
  readonly reports: Report[] = [];
  /** Things worth saying that are not failures to conform. */
  readonly notes: string[] = [];
  /** The modules, by directory. */
  readonly modules = new Map<string, SpecModule>();
  readonly byKey = new Map<string, SpecModule>();
  readonly documents = new Map<string, SpecDocument>();
  readonly statements = new Map<string, Statement>();
  /** The module each exhibit belongs to. */
  readonly exhibitOwner = new Map<string, SpecModule>();
  /** The statements that incorporate each exhibit. */
  readonly incorporatedBy = new Map<string, string[]>();

  private nested: string[] = [];
  private readonly frontMatter = new Map<string, FrontMatter | null>();

  constructor(root: string) {
    this.root = root;
  }

  get rootModule(): SpecModule {
    return this.modules.get(".")!;
  }

  get errors(): Report[] {
    return this.reports.filter((report) => report.severity === "error");
  }

  get warnings(): Report[] {
    return this.reports.filter((report) => report.severity === "warning");
  }

  /** The modules from the root downward, each parent before its children. */
  get inOrder(): SpecModule[] {
    const out: SpecModule[] = [];
    const visit = (module: SpecModule): void => {
      out.push(module);
      [...module.children].sort((a, b) => byCodePoint(a.dir, b.dir)).forEach(visit);
    };
    visit(this.rootModule);
    return out;
  }

  /** The files in the closure of a module (TOOL-030). */
  closure(module: SpecModule): string[] {
    const line = [...module.ancestors].reverse();
    const ordered = [...line];
    for (const m of [...line, module]) {
      for (const key of m.list("uses")) {
        const used = this.byKey.get(key);
        if (used && used !== module && !ordered.includes(used)) ordered.push(used);
      }
    }
    ordered.push(module);
    return [...new Set(ordered.flatMap((m) => [...m.documents, ...m.exhibits]))];
  }

  load(): void {
    if (!isDirectory(this.root)) throw new SpecError(`${this.root} is not a directory`);
    const files = listFiles(this.root);
    this.findModules(files);
    this.checkVersion();
    this.assignFiles(files);
    for (const module of this.modules.values()) this.checkFrontMatter(module);
    this.indexKeys();
    for (const module of this.modules.values()) {
      for (const path of module.documents) this.readDocument(module, path);
    }
    for (const module of this.modules.values()) this.findStatements(module);
    for (const module of this.modules.values()) this.checkStatements(module);
    for (const document of this.documents.values()) {
      this.findLinks(document);
      this.checkCitations(document);
    }
    for (const statement of this.statements.values()) this.describe(statement);
    for (const document of this.documents.values()) this.checkKeywords(document);
    for (const module of this.modules.values()) this.checkModule(module);
    this.checkNotice();
    this.reports.sort(
      (a, b) =>
        byCodePoint(a.path, b.path) ||
        a.line - b.line ||
        byCodePoint(a.severity, b.severity) ||
        byCodePoint(a.cites, b.cites) ||
        byCodePoint(a.message, b.message),
    );
  }

  private report(severity: Severity, path: string, line: number, cites: string, message: string): void {
    this.reports.push({ path, line, severity, cites, message });
  }

  private error(path: string, line: number, cites: string, message: string): void {
    this.report("error", path, line, cites, message);
  }

  private warning(path: string, line: number, cites: string, message: string): void {
    this.report("warning", path, line, cites, message);
  }

  // -- modules and their files (STRUCT-001 to STRUCT-014) ---------------------

  private findModules(files: string[]): void {
    const candidates = new Set(
      files.filter((file) => posix.basename(file) === "SPEC.md").map((file) => posix.dirname(file)),
    );
    if (!candidates.has(".")) {
      throw new SpecError(`there is no SPEC.md in ${this.root} (STRUCT-001)`);
    }
    const depth = (dir: string): number => (dir === "." ? 0 : dir.split("/").length);
    const ordered = [...candidates].sort((a, b) => depth(a) - depth(b) || byCodePoint(a, b));
    for (const dir of ordered) {
      if (this.nested.some((other) => within(dir, other))) continue; // STRUCT-003
      if (this.exhibitsHolder(dir)) continue; // STRUCT-012
      const parsed = this.readFrontMatter(dir);
      const isRoot = parsed !== null && parsed.fields.has("spec-spec");
      if (dir === ".") {
        if (!isRoot) {
          throw new SpecError(
            `${joinPath(this.root, "SPEC.md")} has no \`spec-spec\` field, ` +
              "so this directory is not the root of a spec (STRUCT-002)",
          );
        }
      } else if (isRoot) {
        this.nested.push(dir);
        this.notes.push(`${dir}/ is the root of a separate spec and was not read (STRUCT-003)`);
        continue;
      }
      const module = new SpecModule(dir);
      if (parsed) {
        module.fields = parsed.fields;
        module.where = parsed.where;
      }
      this.modules.set(dir, module);
    }
    for (const [dir, module] of this.modules) {
      if (dir === ".") continue;
      let above = posix.dirname(dir);
      while (!this.modules.has(above)) above = posix.dirname(above);
      module.parent = this.modules.get(above)!;
      module.parent.children.push(module);
    }
  }

  /** Stop, or say so, when the spec names a version this tool does not support (TOOL-007). */
  private checkVersion(): void {
    const named = this.rootModule.fields.get("spec-spec");
    if (typeof named !== "string" || !p.VERSION_RE.test(named)) return; // reported with the front matter
    if (SUPPORTED_VERSIONS.includes(named)) return;
    const major = Number(named.split(".")[0]);
    const message =
      `the spec names version ${named} of the Spec Spec, ` +
      `and this tool supports ${SUPPORTED_VERSIONS.join(", ")} (TOOL-007)`;
    const sameMajor = major >= 1 && SUPPORTED_VERSIONS.some((version) => Number(version.split(".")[0]) === major);
    if (!sameMajor) throw new SpecError(message);
    this.notes.push(message);
  }

  /** The module whose `exhibits` directory contains `path`, if there is one (STRUCT-012). */
  private exhibitsHolder(path: string): SpecModule | null {
    const parts = path.split("/");
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] !== "exhibits") continue;
      const holder = this.modules.get(parts.slice(0, i).join("/") || ".");
      if (holder) return holder;
    }
    return null;
  }

  private assignFiles(files: string[]): void {
    for (const path of files) {
      if (this.nested.some((other) => within(path, other))) continue;
      const holder = this.exhibitsHolder(path);
      if (holder) {
        holder.exhibits.push(path);
        this.exhibitOwner.set(path, holder);
        continue;
      }
      const name = posix.basename(path);
      if (name !== "SPEC.md" && !name.endsWith(".spec.md")) continue; // STRUCT-014
      const module = this.modules.get(posix.dirname(path));
      if (module) module.documents.push(path);
      else this.error(path, 1, "STRUCT-013", "a `.spec.md` file has to be directly in a module's directory");
    }
    for (const module of this.modules.values()) {
      const rank = (path: string): number => (posix.basename(path) === "SPEC.md" ? 0 : 1); // STRUCT-010
      module.documents.sort((a, b) => rank(a) - rank(b) || byCodePoint(posix.basename(a), posix.basename(b)));
      module.exhibits.sort(byCodePoint);
    }
  }

  // -- front matter (STRUCT-020 to STRUCT-024) --------------------------------

  private readFrontMatter(dir: string): FrontMatter | null {
    if (!this.frontMatter.has(dir)) {
      let parsed: FrontMatter | null = null;
      try {
        parsed = parseFrontMatter(readLines(joinPath(this.root, join(dir, "SPEC.md"))));
      } catch {
        // Not readable as text: reported when the document is read.
      }
      this.frontMatter.set(dir, parsed);
    }
    return this.frontMatter.get(dir) ?? null;
  }

  private checkFrontMatter(module: SpecModule): void {
    const parsed = this.readFrontMatter(module.dir);
    if (parsed === null) {
      if (isText(joinPath(this.root, module.entry))) {
        this.error(module.entry, 1, "STRUCT-020", "the entry document does not begin with front matter between `---` lines");
      }
      return;
    }
    for (const problem of checkFields(parsed)) {
      this.report(problem.severity, module.entry, problem.line, problem.cites, problem.message);
    }
  }

  private indexKeys(): void {
    for (const module of this.modules.values()) {
      if (!p.KEY_RE.test(module.key)) continue;
      const first = this.byKey.get(module.key);
      if (first) {
        this.error(module.entry, module.where.get("key") ?? 1, "STRUCT-022",
          `the key \`${module.key}\` is already used by ${first.entry}`);
      } else {
        this.byKey.set(module.key, module);
      }
    }
  }

  // -- documents (STRUCT-011, STRUCT-030, STRUCT-043) --------------------------

  private readDocument(module: SpecModule, path: string): void {
    let lines: string[];
    try {
      lines = readLines(joinPath(this.root, path));
    } catch {
      this.error(path, 1, "STRUCT-011", "the document is not UTF-8 text");
      return;
    }
    const skip = lines.map(() => false);
    const parsed = parseFrontMatter(lines); // in any other document it has no meaning (STRUCT-025)
    const body = parsed ? parsed.end + 1 : 0;
    skip.fill(true, 0, body);
    let fence: string | null = null;
    for (let i = body; i < lines.length; i++) {
      const open = p.FENCE.exec(lines[i]);
      if (fence !== null) {
        skip[i] = true;
        const closes = open && open[1][0] === fence[0] && open[1].length >= fence.length &&
          lines[i].trim() === open[1];
        if (closes) fence = null;
      } else if (open) {
        fence = open[1];
        skip[i] = true;
      }
    }
    const aside = lines.map(() => false);
    for (let i = 0; i < lines.length; i++) {
      if (skip[i] || !p.ASIDE.test(lines[i]!)) continue;
      // An aside is one paragraph or block quote (STMT-032): it ends at a blank
      // line, or where a block of another kind begins.
      const quoted = lines[i]!.trimStart().startsWith(">");
      aside[i] = true;
      while (i + 1 < lines.length && !skip[i + 1] && lines[i + 1]!.trim() !== "") {
        const next = lines[i + 1]!;
        const continues = quoted ? next.trimStart().startsWith(">") : !startsBlock(next);
        if (!continues) break;
        aside[++i] = true;
      }
    }
    const document = new SpecDocument(path, module, lines, skip, aside, body);
    this.documents.set(path, document);

    for (let i = body + 1; i < lines.length; i++) {
      const above = lines[i - 1];
      if (skip[i] || skip[i - 1] || !p.SETEXT_UNDERLINE.test(lines[i])) continue;
      if (above.trim() === "" || startsBlock(above) || p.SETEXT_UNDERLINE.test(above)) continue;
      this.error(path, i + 1, "STRUCT-011", "a heading is written by underlining; headings begin with `#`");
    }
    if (lines.length > MAX_LINES) {
      this.warning(path, 1, "STRUCT-043", `the document has ${lines.length} lines; about ${MAX_LINES} is the guide`);
    }
    if (path === module.entry) this.readTitleAndPurpose(module, document);
  }

  private readTitleAndPurpose(module: SpecModule, document: SpecDocument): void {
    const { lines, skip } = document;
    let first = document.body;
    while (first < lines.length && lines[first].trim() === "") first++;
    const heading = first < lines.length && !skip[first] ? p.HEADING.exec(lines[first]) : null;
    const title = heading && heading[1].length === 1 ? (heading[2] ?? "").replace(/[ \t]+#+$/, "").trim() : "";
    if (!title) {
      this.error(document.path, Math.min(first, lines.length - 1) + 1, "STRUCT-030",
        "after its front matter, an entry document continues with a level-1 heading: the module's title");
      return;
    }
    module.title = title;
    const prefix = `${module.key}-`;
    let end = first + 1;
    for (; end < lines.length; end++) {
      if (skip[end]) continue;
      if (p.HEADING.test(lines[end]!) || definitionOn(lines[end]!)?.id.startsWith(prefix)) break;
    }
    document.purpose = [first + 1, end];
    module.purpose = lines.slice(first + 1, end).join(" ").split(/\s+/).filter(Boolean).join(" ");
    if (!module.purpose) {
      this.error(document.path, first + 1, "STRUCT-030", "the title is not followed by a purpose");
    }
  }

  // -- statements (STMT-001 to STMT-032) --------------------------------------

  private findStatements(module: SpecModule): void {
    for (const path of module.documents) {
      const document = this.documents.get(path);
      if (!document) continue;
      const found: Statement[] = [];
      document.lines.forEach((line, i) => {
        if (document.skip[i]) return;
        const definition = definitionOn(line);
        if (!definition) return;
        const { id, form, title, span } = definition;
        const key = id.slice(0, id.indexOf("-"));
        if (key !== module.key) {
          // Text that begins with an unknown key is not an ID at all (STMT-040).
          if (this.byKey.has(key)) {
            this.error(path, i + 1, "STMT-002",
              `${id} is defined in the module \`${module.key}\`; an ID begins with the key of the module that defines it`);
          }
          return;
        }
        const earlier = this.statements.get(id);
        if (earlier) {
          this.error(path, i + 1, "STMT-003", `${id} is already defined at ${earlier.document}:${earlier.line}`);
          return;
        }
        const statement = new Statement(id, module, path, form, title, i, span);
        this.statements.set(id, statement);
        module.statements.push(statement);
        found.push(statement);
      });
      this.measure(document, found);
    }
  }

  /** Work out the extent of each statement in one document (STMT-010 to STMT-012). */
  private measure(document: SpecDocument, found: Statement[]): void {
    const { lines, skip } = document;
    found.forEach((s, position) => {
      if (s.form === "row") {
        s.end = s.start + 1;
      } else if (s.form === "heading") {
        const level = p.HEADING.exec(lines[s.start])![1].length;
        s.end = lines.length;
        for (let j = s.start + 1; j < lines.length; j++) {
          const heading = skip[j] ? null : p.HEADING.exec(lines[j]);
          if (heading && heading[1].length <= level) {
            s.end = j;
            break;
          }
        }
        for (const other of found.slice(position + 1)) {
          if (other.start >= s.end) break;
          if (!other.id.startsWith(s.id + ".")) {
            s.end = other.start;
            break;
          }
        }
      } else {
        const hasMarker = Boolean(p.BLOCK_DEF.exec(lines[s.start])![2]);
        const base = indentOf(lines[s.start]);
        let blank = false;
        let j = s.start + 1;
        for (; j < lines.length; j++) {
          const line = lines[j];
          const insideCode = skip[j] && !p.FENCE.test(line);
          if (line.trim() === "") {
            if (!hasMarker) break; // a paragraph ends at a blank line
            blank = true;
          } else if (hasMarker && indentOf(line) > base) {
            blank = false; // still inside the list item
          } else if (blank || (startsBlock(line) && !insideCode)) {
            break;
          }
        }
        s.end = j;
      }
      while (s.end > s.start + 1 && lines[s.end - 1].trim() === "") s.end--;
    });
    found.forEach((s, position) => {
      const taken = new Set<number>();
      for (const other of found.slice(position + 1)) {
        if (other.start >= s.end) break;
        for (let i = other.start; i < Math.min(other.end, s.end); i++) taken.add(i);
      }
      s.own = [];
      for (let i = s.start; i < s.end; i++) if (!taken.has(i)) s.own.push(i);
    });
  }

  private checkStatements(module: SpecModule): void {
    const seen = new Map<string, Statement>();
    for (const s of module.statements) {
      const twin = seen.get(canonical(s.id));
      if (twin) this.error(s.document, s.line, "STMT-003", `${s.id} differs from ${twin.id} only in leading zeros`);
      else seen.set(canonical(s.id), s);
      if (s.parent === null) continue;
      const parent = this.statements.get(s.parent);
      if (!parent) {
        this.error(s.document, s.line, "STMT-020", `${s.id} has no parent: ${s.parent} is not defined`);
      } else if (!placedWithParent(module, s, parent)) {
        this.warning(s.document, s.line, "STMT-020", `${s.id} is written apart from its parent ${parent.id}`);
      }
    }
    const line = module.where.get("retired") ?? 1;
    for (const id of module.list("retired")) {
      if (p.ID_RE.test(id) && id.slice(0, id.indexOf("-")) !== module.key) {
        this.error(module.entry, line, "STMT-005", `\`retired\` lists ${id}, which is not an ID of this module`);
      }
      const defined = this.statements.get(id);
      if (defined) {
        this.error(defined.document, defined.line, "STMT-005", `${id} is listed as retired and is defined again`);
      }
    }
  }

  /** Fill in what a statement says: its text, keywords, citations and exhibits. */
  private describe(s: Statement): void {
    const document = this.documents.get(s.document)!;
    const { lines, skip, aside } = document;
    const body = s.own.map((i) => {
      if (i !== s.start) return lines[i];
      return s.form === "heading" ? "" : lines[i].slice(s.span[1] + 2);
    });
    const kept = (use: (i: number) => boolean): string[] => body.filter((_, at) => use(s.own[at]));

    s.text = s.form === "row" ? rowText(document, s) : dedent(kept((i) => !aside[i])).join("\n").trim();
    const prose = kept((i) => !skip[i] && !aside[i]).map(clean).join(" ");
    s.keywords = unique([...prose.matchAll(p.KEYWORD)].map((m) => m[1]));
    s.unresolved = p.UNRESOLVED.test(prose);
    s.overrides = unique([...prose.matchAll(p.OVERRIDES)].map((m) => m[1])).filter((id) => this.statements.has(id));
    const everything = kept((i) => !skip[i]).map(clean).join(" ");
    s.cites = unique([...everything.matchAll(p.TOKEN)].map((m) => m[1]))
      .filter((id) => id !== s.id && this.statements.has(id));
    const own = new Set(s.own);
    for (const link of document.links) {
      if (link.kind !== "exhibit" || !own.has(link.index) || aside[link.index]) continue; // STMT-050
      if (s.incorporates.includes(link.target)) continue;
      s.incorporates.push(link.target);
      this.incorporatedBy.set(link.target, [...(this.incorporatedBy.get(link.target) ?? []), s.id]);
    }
  }

  /** Report keywords written where they have no force: outside the text of a statement (STMT-033). */
  private checkKeywords(document: SpecDocument): void {
    const binding = new Set<number>();
    for (const s of document.module.statements) {
      if (s.document !== document.path) continue;
      for (const i of s.own) if (!document.aside[i]) binding.add(i);
    }
    document.lines.forEach((line, i) => {
      if (document.skip[i] || binding.has(i)) return;
      const text = clean(line);
      const words = unique([...text.matchAll(p.KEYWORD)].map((m) => m[1]));
      if (p.UNRESOLVED.test(text)) words.push("TBD");
      if (words.length === 0) return;
      this.warning(document.path, i + 1, "STMT-033",
        `${words.map((word) => `\`${word}\``).join(", ")} in capitals outside the text of a statement has no force`);
    });
  }

  /** Report a root that does not say how the spec is read (STRUCT-033). */
  private checkNotice(): void {
    const entry = this.documents.get(this.rootModule.entry);
    if (!entry) return;
    const present = entry.lines.some((line, i) => {
      const heading = entry.skip[i] ? null : p.HEADING.exec(line);
      const text = (heading?.[2] ?? "").replace(/[ \t]+#+$/, "").trim();
      return text.toLowerCase() === NOTICE_HEADING.toLowerCase();
    });
    if (!present) {
      this.warning(entry.path, entry.purpose[0] || 1, "STRUCT-033",
        `the root has no \`${NOTICE_HEADING}\` section for readers who do not know the standard`);
    }
  }

  // -- citations (STMT-040 to STMT-043, REUSE-002) ----------------------------

  /** The keys of the modules in scope for a module (STMT-042). */
  scope(module: SpecModule): Set<string> {
    const line = [module, ...module.ancestors];
    return new Set([
      ...line.map((m) => m.key),
      ...module.descendants.map((m) => m.key),
      ...line.flatMap((m) => m.list("uses")),
    ]);
  }

  private portableRoots(module: SpecModule): SpecModule[] {
    return [module, ...module.ancestors].filter((m) => m.portable);
  }

  /** The keys a portable module and its descendants may cite (REUSE-002). */
  private portableScope(root: SpecModule): Set<string> {
    const inside = [root, ...root.descendants];
    return new Set([...inside.map((m) => m.key), ...inside.flatMap((m) => m.list("uses"))]);
  }

  private checkCitations(document: SpecDocument): void {
    const module = document.module;
    const scope = this.scope(module);
    const portable = this.portableRoots(module);
    const definedOn = new Map(
      module.statements.filter((s) => s.document === document.path).map((s) => [s.start, s] as const),
    );
    document.lines.forEach((raw, i) => {
      if (document.skip[i]) return;
      let line = raw;
      const defined = definedOn.get(i);
      if (defined) {
        const [from, to] = defined.span;
        line = line.slice(0, from) + " ".repeat(to - from) + line.slice(to);
      }
      for (const [, id] of clean(line).matchAll(p.TOKEN)) {
        const target = this.byKey.get(id.slice(0, id.indexOf("-")));
        if (!target) continue; // not a citation (STMT-040)
        if (!this.statements.has(id)) {
          if (target.list("retired").includes(id)) {
            this.error(document.path, i + 1, "STMT-005", `cites ${id}, which is retired`);
          } else {
            this.error(document.path, i + 1, "STMT-041", `cites ${id}, which is not defined`);
          }
          continue;
        }
        const leaves = portable.find((root) => !this.portableScope(root).has(target.key));
        if (leaves) {
          this.error(document.path, i + 1, "REUSE-002",
            `cites ${id} from inside the portable module \`${leaves.key}\`, which neither contains nor uses \`${target.key}\``);
        } else if (!scope.has(target.key)) {
          this.error(document.path, i + 1, "STMT-042",
            `cites ${id}, but \`${target.key}\` is not in scope for \`${module.key}\`; name it in \`uses\``);
        }
        if (module.inForce && !target.inForce) {
          this.warning(document.path, i + 1, "STMT-041", `cites ${id}, which is in a module that is not in force`);
        }
      }
    });
  }

  // -- links (STRUCT-018, STMT-050 to STMT-054, REUSE-003) --------------------

  private findLinks(document: SpecDocument): void {
    const dir = posix.dirname(document.path);
    const portable = this.portableRoots(document.module);
    document.lines.forEach((raw, i) => {
      if (document.skip[i]) return;
      const visible = raw.replace(p.CODE_SPAN, (span) => " ".repeat(span.length));
      const found = [...visible.matchAll(p.INLINE_LINK)].map((m) => ({ image: m[1] === "!", text: m[2], to: m[3] }));
      const definition = p.LINK_DEFINITION.exec(visible);
      if (definition) found.push({ image: false, text: definition[1], to: definition[2] });
      for (const { image, text, to } of found) {
        const destination = to.replace(/^<|>$/g, "");
        if (p.HAS_SCHEME.test(destination) || destination.startsWith("//") || destination.startsWith("#")) continue;
        let path = destination.split("#")[0].split("?")[0];
        try {
          path = decodeURIComponent(path);
        } catch {
          // Not percent-encoded after all: use it as written.
        }
        if (path.startsWith("/")) {
          if (portable.length > 0) {
            this.error(document.path, i + 1, "REUSE-003",
              `the link to ${destination} leaves the portable module \`${portable[0].key}\``);
          }
          continue;
        }
        const target = posix.normalize(posix.join(dir, path)).replace(/\/$/, "");
        for (const root of portable) {
          if (!within(target, root.dir)) {
            this.error(document.path, i + 1, "REUSE-003",
              `the link to ${destination} leaves the portable module \`${root.key}\``);
          }
        }
        const holder = within(target, ".") ? this.exhibitsHolder(target) : null;
        const exists = existsSync(joinPath(this.root, target));
        if (holder) {
          if (holder !== document.module) {
            this.error(document.path, i + 1, "STMT-051",
              `${destination} is an exhibit of the module \`${holder.key}\`; cite the statement that incorporates it`);
          } else if (!exists || !this.exhibitOwner.has(target)) {
            this.error(document.path, i + 1, "STMT-051", `the exhibit ${destination} does not exist`);
          }
          if (image && text.trim() === "") {
            this.error(document.path, i + 1, "STMT-053", `the image ${destination} has no alternative text`);
          }
        } else if (!exists) {
          this.error(document.path, i + 1, "STRUCT-018", `the link to ${destination} leads nowhere`);
        }
        document.links.push({ index: i, image, text, kind: holder ? "exhibit" : "file", target });
      }
    });
  }

  // -- whole modules (STRUCT-042, STMT-043, STMT-054, REUSE-002, REUSE-005) ---

  private checkModule(module: SpecModule): void {
    const usesLine = module.where.get("uses") ?? 1;
    const related = new Set([module, ...module.ancestors, ...module.descendants].map((m) => m.key));
    for (const key of module.list("uses")) {
      if (!this.byKey.has(key)) {
        this.error(module.entry, usesLine, "STMT-043", `\`uses\` names \`${key}\`, which is not the key of a module of this spec`);
      } else if (related.has(key)) {
        this.warning(module.entry, usesLine, "STMT-043",
          `\`uses\` names \`${key}\`, which is this module, an ancestor or a descendant, and is in scope already`);
      }
    }

    const entry = this.documents.get(module.entry);
    if (entry) {
      const linked = new Set(entry.links.map((link) => link.target));
      const line = entry.purpose[0] || 1;
      for (const child of module.children) {
        if (!linked.has(child.entry)) {
          this.warning(module.entry, line, "STRUCT-042", `there is no link to the child module at ${child.entry}`);
        }
      }
      for (const other of module.documents.slice(1)) {
        if (!linked.has(other)) {
          this.warning(module.entry, line, "STRUCT-042", `there is no link to the document ${other}`);
        }
      }
    }

    const linkedExhibits = new Set(
      module.documents.flatMap((path) => this.documents.get(path)?.links ?? [])
        .filter((link) => link.kind === "exhibit")
        .map((link) => link.target),
    );
    for (const exhibit of module.exhibits) {
      if (!linkedExhibits.has(exhibit)) {
        this.warning(exhibit, 1, "STMT-054", "no document of the module links to this exhibit");
      }
    }

    if (!module.portable) return;
    if (!module.fields.has("latitude")) {
      this.warning(module.entry, module.where.get("portable") ?? 1, "REUSE-005",
        "a portable module should set its own `latitude`");
    }
    const inside = [module, ...module.descendants];
    for (const member of inside) {
      for (const key of member.list("uses")) {
        const used = this.byKey.get(key);
        if (used && !inside.includes(used) && this.portableRoots(used).length === 0) {
          this.error(member.entry, member.where.get("uses") ?? 1, "REUSE-002",
            `the portable module \`${module.key}\` uses \`${key}\`, which is not portable`);
        }
      }
    }
  }
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

/** Every file below `root`, leaving out what version control ignores (TOOL-004). */
function listFiles(root: string): string[] {
  try {
    const out = execFileSync(
      "git",
      ["-c", "core.fsmonitor=false", "-C", root, "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
      { stdio: ["ignore", "pipe", "ignore"], timeout: 60_000, maxBuffer: 1 << 28 },
    );
    const files = out.toString("utf8").split("\0").filter((name) => name !== "" && isFile(joinPath(root, name)));
    if (files.length > 0) return files.sort(byCodePoint);
  } catch {
    // Not a repository, or no git: read the directory instead.
  }
  const files: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!entry.name.startsWith(".") && entry.name !== "node_modules") {
          walk(joinPath(dir, entry.name), `${prefix}${entry.name}/`);
        }
      } else if (entry.isFile()) {
        files.push(prefix + entry.name);
      }
    }
  };
  walk(root, "");
  return files.sort(byCodePoint);
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** The lines of a UTF-8 text file. Throws if the file is not UTF-8. */
function readLines(path: string): string[] {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(path));
  const lines = text.split(/\r\n|\n|\r/);
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

function isText(path: string): boolean {
  try {
    readLines(path);
    return true;
  } catch {
    return false;
  }
}

/** The statement, if any, that a line defines (TOOL-005). */
function definitionOn(line: string): { id: string; form: Form; title: string | null; span: [number, number] } | null {
  const heading = p.HEADING_DEF.exec(line);
  if (heading) {
    const title = (heading[3] ?? "").replace(/[ \t]+#+$/, "").trim();
    return { id: heading[2], form: "heading", title: title || null, span: heading.indices![2]! };
  }
  const row = p.ROW_DEF.exec(line);
  if (row) return { id: row[1], form: "row", title: null, span: row.indices![1]! };
  const block = p.BLOCK_DEF.exec(line);
  if (block) return { id: block[3], form: "block", title: null, span: block.indices![3]! };
  return null;
}

/** Whether a sub-statement is written inside its parent's extent or directly after it (STMT-020). */
function placedWithParent(module: SpecModule, s: Statement, parent: Statement): boolean {
  if (s.document !== parent.document || s.start < parent.start) return false;
  if (s.start < parent.end) return true;
  return module.statements
    .filter((other) => other.document === s.document && other.start > parent.start && other.start < s.start)
    .every((other) => other.id.startsWith(parent.id + "."));
}

/** The text of a statement in row form: each cell under the name of its column (STMT-012). */
function rowText(document: SpecDocument, s: Statement): string {
  const { lines, skip } = document;
  let top = s.start;
  while (top > 0 && !skip[top - 1] && p.TABLE_ROW.test(lines[top - 1])) top--;
  const header = top < s.start ? cellsOf(lines[top]) : [];
  return cellsOf(lines[s.start])
    .slice(1)
    .map((cell, i) => (header[i + 1] ? `${header[i + 1]}: ${cell}` : cell))
    .join("\n");
}

function cellsOf(row: string): string[] {
  const inner = row.trim().replace(/^\|/, "").replace(/\|$/, "");
  return inner.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

/** Remove the indentation that the lines after the first have in common. */
function dedent(lines: string[]): string[] {
  const rest = lines.slice(1).filter((line) => line.trim() !== "");
  const common = rest.length > 0 ? Math.min(...rest.map(indentOf)) : 0;
  return lines.map((line, i) => (i === 0 ? line.trim() : line.replace(/\t/g, "    ").slice(common).trimEnd()));
}

function indentOf(line: string): number {
  let width = 0;
  for (const c of line) {
    if (c === " ") width += 1;
    else if (c === "\t") width += 4 - (width % 4);
    else break;
  }
  return width;
}

/** Whether a line begins a block that cannot be the continuation of a paragraph. */
function startsBlock(line: string): boolean {
  const text = line.trimStart();
  return p.LIST_ITEM.test(line) || ["#", ">", "|", "```", "~~~"].some((mark) => text.startsWith(mark));
}

/** A line with its code spans, link destinations and bare addresses removed. */
function clean(line: string): string {
  return line.replace(p.CODE_SPAN, " ").replace(p.LINK_DESTINATION, "]").replace(p.URL_TEXT, " ");
}

/** An ID with the leading zeros of its numbers removed (STMT-003). */
function canonical(id: string): string {
  const dash = id.indexOf("-");
  return id.slice(0, dash) + "-" + id.slice(dash + 1).split(".").map((n) => String(BigInt(n))).join(".");
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

/** Order strings code point by code point (STRUCT-010). */
export function byCodePoint(a: string, b: string): number {
  const x = Array.from(a);
  const y = Array.from(b);
  for (let i = 0; i < x.length && i < y.length; i++) {
    const difference = x[i].codePointAt(0)! - y[i].codePointAt(0)!;
    if (difference !== 0) return difference;
  }
  return x.length - y.length;
}
