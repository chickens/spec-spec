/**
 * Compares a spec with the spec as it was at a revision in git: the rows whose words changed while the ID stayed, the rows that were added, and the rows that were removed.
 * An ID changes when the meaning of its row does (FORM-id-renamed-everywhere), and nothing else can show a row whose words changed under an ID that stayed.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, posix, relative, resolve, sep } from "node:path";
import { loadSpec, SpecError, type Module, type Row, type Spec } from "./spec.ts";

/** Runs git in a directory, and gives what it printed. */
function git(cwd: string, args: string[], input?: string): Buffer {
  try {
    return execFileSync("git", args, { cwd, input, maxBuffer: 1 << 30, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  } catch (error) {
    const failed = error as NodeJS.ErrnoException & { stderr?: Buffer };
    if (failed.code === "ENOENT") throw new SpecError("git is not installed, or is not on the path");
    const said = failed.stderr?.toString("utf8").trim().split("\n")[0] ?? "";
    throw new SpecError(`git ${args[0]} failed${said ? `: ${said}` : ""}`);
  }
}

/** A spec as it was at a revision. It is read from git into memory, so its files are not on disk. */
export interface Earlier {
  /** The revision as it was given. */
  revision: string;
  /** The commit that the revision names. */
  commit: string;
  /** The top directory of the repository. git has no earlier form of a file outside it. */
  top: string;
  spec: Spec;
}

/** The directory in which git keeps the repository that holds a folder: its `.git` directory, or the one of its worktree. Null for a folder in no repository. */
export function gitDirectory(root: string): string | null {
  try {
    return git(resolve(root), ["rev-parse", "--absolute-git-dir"]).toString("utf8").trim() || null;
  } catch {
    return null;
  }
}

/**
 * Reads the spec in the folder `root` as it was at a revision of the git repository that holds the folder.
 * Nothing in the working tree or in the repository is changed: the index and the modules that it lists are read from git into a temporary directory, which is removed again.
 */
export function specAt(root: string, revision: string): Earlier {
  root = resolve(root);
  if (revision === "" || revision.startsWith("-")) throw new SpecError(`${revision || "an empty name"} is not a git revision`);
  let found: string[];
  try {
    found = git(root, ["rev-parse", "--show-toplevel", "--show-prefix"]).toString("utf8").split("\n");
  } catch (error) {
    if (error instanceof SpecError && error.message.startsWith("git is not")) throw error;
    throw new SpecError(`${root} is not in a git repository`);
  }
  const top = found[0]!;
  // The path of the spec folder from the top of the repository, with forward slashes and no slash at its end. It is empty when the folder is the top.
  const prefix = (found[1] ?? "").replace(/\/$/, "");
  let commit: string;
  try {
    commit = git(top, ["rev-parse", "--verify", "--quiet", `${revision}^{commit}`]).toString("utf8").trim();
  } catch {
    throw new SpecError(`git has no revision ${revision}`);
  }

  // The files go several directories down, so that a path of the old spec that leads above the repository still ends inside the temporary directory.
  const holder = mkdtempSync(join(tmpdir(), "spec-spec-"));
  const base = join(holder, "0", "0", "0", "0", "0", "0", "0", "0");
  try {
    /** Writes the files that the commit has with these paths from the top of the repository. Returns the paths that it has. */
    const extract = (names: string[]): string[] => {
      names = [...new Set(names)].filter((name) => name !== "" && !name.includes("\n"));
      if (names.length === 0) return [];
      const out = git(top, ["cat-file", "--batch"], names.map((name) => `${commit}:${name}\n`).join(""));
      const written: string[] = [];
      let at = 0;
      for (const name of names) {
        const end = out.indexOf(10, at);
        const head = out.subarray(at, end).toString("utf8").split(" ");
        at = end + 1;
        // A path that the commit does not have gets a line of its own and no content.
        if (head.length < 3 || !/^\d+$/.test(head[head.length - 1]!)) continue;
        const size = Number(head[head.length - 1]);
        if (head[head.length - 2] === "blob") {
          const file = join(base, ...name.split("/"));
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, out.subarray(at, at + size));
          written.push(name);
        }
        at += size + 1;
      }
      return written;
    };
    const place = join(base, ...(prefix === "" ? [] : prefix.split("/")));
    /** Reads the spec from the temporary directory. A failure names the revision, not a file that is about to be removed. */
    const load = (): Spec => {
      try {
        return loadSpec(place);
      } catch (error) {
        if (!(error instanceof SpecError)) throw error;
        throw new SpecError(`at ${revision}, ${error.message.split(base + sep).join("")}`);
      }
    };
    if (extract([prefix === "" ? "SPEC.md" : `${prefix}/SPEC.md`]).length === 0) {
      throw new SpecError(`${revision} has no spec in ${prefix === "" ? "the top of the repository" : prefix}`);
    }
    // The index names the modules, by any name and in any directory that an `allow` setting names. A module outside the repository is not in the commit.
    let spec = load();
    if (!spec.built) {
      const listed = spec.index.listed.map(({ target }) => {
        let path = target;
        try {
          path = decodeURIComponent(target);
        } catch {
          // keep the path as written
        }
        return relative(base, resolve(place, path)).split(sep).join("/");
      });
      if (extract(listed.filter((name) => name !== ".." && !name.startsWith("../") && !posix.isAbsolute(name) && !/^[A-Za-z]:/.test(name))).length > 0) spec = load();
    }
    return { revision, commit, top, spec };
  } finally {
    rmSync(holder, { recursive: true, force: true });
  }
}

/** A row with its module. */
export interface Placed {
  row: Row;
  module: Module;
}

/** A row whose words changed while its ID stayed. */
export interface Changed extends Placed {
  /** The row as it was. */
  was: Placed;
}

export interface Changes {
  /** The rows whose words or kind changed while the ID stayed, in the order of the spec. */
  changed: Changed[];
  /** The rows whose IDs the earlier spec did not have, in the order of the spec. */
  added: Placed[];
  /** The rows of the earlier spec whose IDs the spec no longer has, in the order of the earlier spec. */
  removed: Placed[];
}

/** The words of a row, for comparing: its kind and its cells, with each run of spaces as one space. */
export const words = (row: Row): string => [row.kind, ...row.cells.map((cell) => cell.replace(/\s+/g, " ").trim())].join("\n");
const placed = (spec: Spec): Placed[] => spec.modules.flatMap((module) => module.rows.map((row) => ({ row, module })));

/** Whether a file is under a directory, with links followed in both. */
function inside(dir: string, file: string): boolean {
  const real = (path: string): string => {
    try {
      return realpathSync(path);
    } catch {
      return resolve(path);
    }
  };
  const from = relative(real(dir), real(file));
  return from !== "" && !from.startsWith("..") && !isAbsolute(from);
}

/**
 * What changed in the rows of a spec since an earlier one. A row is the same row when it has the same ID.
 * `top` is the top directory of the repository that the earlier spec was read from: a module outside it has no earlier form, so its rows are not compared, and are not listed as added.
 */
export function changes(spec: Spec, earlier: Spec, top?: string): Changes {
  const before = new Map(placed(earlier).map((entry) => [entry.row.id, entry]));
  const compared = new Map(spec.modules.map((module) => [module, top === undefined || inside(top, module.file)]));
  const now = placed(spec);
  const ids = new Set(now.map((entry) => entry.row.id));
  return {
    changed: now.flatMap((entry) => {
      const was = before.get(entry.row.id);
      return was && words(was.row) !== words(entry.row) ? [{ ...entry, was }] : [];
    }),
    added: now.filter((entry) => !before.has(entry.row.id) && compared.get(entry.module)),
    removed: [...before.values()].filter((entry) => !ids.has(entry.row.id)),
  };
}
