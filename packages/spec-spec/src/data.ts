/**
 * The results of the commands as plain data, which the `--json` option prints. Each has what the text of the command has.
 * Paths of files are written from the directory `from`, with forward slashes.
 */
import type { Changes, Earlier, Placed } from "./changes.ts";
import { neededModules, pathFrom, referencedRows, requirements, rowNamed, rowsAround, moduleNamed, statement, ID_SOURCE, type Citation, type Coverage, type Covered, type Module, type Row, type Spec, type State } from "./spec.ts";

const ID = new RegExp(`^${ID_SOURCE}$`);

/** A row: its ID, its kind, where it is declared, its words as one line, and its cells by their headings. */
export function rowData(module: Module, row: Row, from: string) {
  return {
    id: row.id,
    kind: row.kind,
    module: module.key,
    file: pathFrom(from, module.file),
    line: row.line,
    headings: row.headings,
    text: statement(row),
    cells: Object.fromEntries(row.columns.map((column, index) => [column, row.cells[index] ?? ""])),
    references: row.references,
  };
}

const placedData = (from: string) => (entry: Placed) => rowData(entry.module, entry.row, from);
const moduleData = (module: Module, from: string) => ({ key: module.key, path: module.path, file: pathFrom(from, module.file), title: module.title, description: module.description });

/** What `check` reports: the size of the spec, and each place where it breaks the standard. */
export function checkData(spec: Spec, from: string) {
  const rows = spec.modules.flatMap((module) => module.rows);
  return {
    "spec-spec": spec.version,
    modules: spec.modules.length,
    rows: rows.length,
    questions: rows.filter((row) => row.kind === "question").length,
    failures: spec.reports.map((report) => ({ file: pathFrom(from, report.file), line: report.line, rule: report.rule, message: report.message })),
  };
}

/** What `show` prints: one module, one row, or without a name every module with its rows. */
export function showData(spec: Spec, name: string | undefined, from: string) {
  const whole = (module: Module) => ({
    ...moduleData(module, from),
    uses: neededModules(spec, module).map((other) => moduleData(other, from)),
    scopes: module.scopes.map((scope) => ({ of: scope.of, line: scope.line, covers: scope.covers, leaves: scope.leaves })),
  });
  if (name === undefined) {
    return {
      "spec-spec": spec.version,
      title: spec.index.title,
      description: spec.index.description,
      modules: spec.modules.map((module) => ({ ...whole(module), rows: module.rows.map((row) => rowData(module, row, from)) })),
    };
  }
  if (ID.test(name)) {
    const { row, module } = rowNamed(spec, name);
    const around = rowsAround(spec, row);
    return { row: rowData(module, row, from), references: around.references.map(placedData(from)), referencedBy: around.referencedBy.map(placedData(from)) };
  }
  const module = moduleNamed(spec, name);
  const of = (kind: Row["kind"]) => module.rows.filter((row) => row.kind === kind).map((row) => rowData(module, row, from));
  return { ...whole(module), terms: of("term"), requirements: of("requirement"), questions: of("question"), referenced: referencedRows(spec, module).map(placedData(from)) };
}

/** How `coverage` is narrowed and written. */
export interface Listing {
  /** The directory that paths are written from. */
  from: string;
  /** The states of the requirements to list. Empty lists every requirement, unless `citesNothing` is asked for alone. */
  only: ReadonlySet<State>;
  /** Whether the files that cite nothing are listed. */
  citesNothing: boolean;
  /** Whether a requirement is marked for the test it lacks. */
  noTest: boolean;
  /** Whether places have line numbers. Without them, each file is one place. */
  lines: boolean;
}

/** The requirements that a listing has: all of them, the ones in the states asked for, or none when only the files that cite nothing are asked for. */
export function listed(result: Coverage, listing: Listing): Covered[] {
  const all = requirements(result, listing.noTest);
  if (listing.only.size > 0) return all.filter((entry) => listing.only.has(entry.state));
  return listing.citesNothing ? [] : all;
}

/** The places of a listing: each with its line, or each file once for each row that it names and each kind of place in it. */
export function placesOf(places: readonly Citation[], lines: boolean): Citation[] {
  if (lines) return [...places];
  const seen = new Set<string>();
  return places.filter((place) => {
    const key = [place.id, place.file, place.test, place.mark, place.reason, place.problem].join("\0");
    return !seen.has(key) && !!seen.add(key);
  });
}

/** The numbers that the last line of `coverage` gives. */
export function totals(result: Coverage, noTest: boolean) {
  const all = requirements(result, noTest);
  const cited = all.filter((entry) => entry.state === "cited" || entry.state === "no test");
  return {
    rows: all.length,
    cited: cited.length,
    /** How many of the cited requirements a test cites, or null when no test cites a row and none was asked for. */
    tested: noTest ? cited.filter((entry) => entry.places.some((place) => place.test)).length : null,
    notMet: all.filter((entry) => entry.state === "not met").length,
    wrongCitations: result.citations.filter((citation) => citation.problem).length,
    files: result.files.length,
    filesThatCiteNothing: result.silent.length,
  };
}

const placeData = (from: string, lines: boolean) => (place: Citation) => ({
  file: pathFrom(from, place.file),
  ...(lines ? { line: place.line } : {}),
  test: place.test,
  mark: place.mark,
  reason: place.reason,
});

/** What `coverage` prints: the totals, the requirements that the listing has with their places, the wrong citations, and the files that cite nothing when they are asked for. */
export function coverageData(result: Coverage, listing: Listing) {
  const { from, lines } = listing;
  const wrong = placesOf(result.citations.filter((citation) => citation.problem), lines);
  const rows = listed(result, listing);
  return {
    summary: totals(result, listing.noTest),
    ...(listing.only.size > 0 || !listing.citesNothing ? { requirements: rows.map((entry) => ({ ...rowData(entry.module, entry.row, from), state: entry.state, places: placesOf(entry.places, lines).map(placeData(from, lines)) })) } : {}),
    wrongCitations: wrong.map((citation) => ({ id: citation.id, file: pathFrom(from, citation.file), ...(lines ? { line: citation.line } : {}), problem: citation.problem })),
    ...(listing.citesNothing ? { filesThatCiteNothing: result.silent.map((file) => pathFrom(from, file)) } : {}),
  };
}

/** What `diff` prints: the rows that changed, were added and were removed since a revision, each with the places that cite it. */
export function changesData(spec: Spec, earlier: Earlier, found: Changes, citations: readonly Citation[], from: string) {
  const places = (id: string) => citations.filter((citation) => citation.id === id).map(placeData(from, true));
  const row = (entry: Placed) => ({ ...rowData(entry.module, entry.row, from), places: places(entry.row.id) });
  return {
    revision: earlier.revision,
    commit: earlier.commit,
    changed: found.changed.map((entry) => ({
      ...row(entry),
      was: { kind: entry.was.row.kind, text: statement(entry.was.row), cells: Object.fromEntries(entry.was.row.columns.map((column, index) => [column, entry.was.row.cells[index] ?? ""])) },
      referencedBy: rowsAround(spec, entry.row).referencedBy.map((other) => other.row.id),
    })),
    added: found.added.map(row),
    // A row that was removed is in no file of the spec now, so it has the path that its module had in the spec folder, and no line.
    removed: found.removed.map((entry) => ({ id: entry.row.id, kind: entry.row.kind, module: entry.module.key, path: entry.module.path, text: statement(entry.row), places: places(entry.row.id) })),
  };
}
