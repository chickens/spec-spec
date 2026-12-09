/** The library behind the `spec-spec` command. */
export {
  buildSpec,
  coverage,
  DEFAULT_TESTS,
  exportSpec,
  findRoot,
  formatModule,
  formatSpec,
  ID_SOURCE,
  isTest,
  loadSpec,
  markAfter,
  markProblem,
  moduleNamed,
  requirements,
  rowNamed,
  show,
  SpecError,
  statement,
  SUPPORTED_VERSIONS,
} from "./spec.ts";
export type { Citation, Coverage, CoverageOptions, Covered, Kind, Mark, Module, Report, Row, Scope, Spec, State } from "./spec.ts";
export { cobertura, junit, lcov } from "./reports.ts";
export type { ReportOptions } from "./reports.ts";
export { changes, gitDirectory, specAt, words } from "./changes.ts";
export type { Changed, Changes, Earlier, Placed } from "./changes.ts";
export { changesData, checkData, coverageData, showData } from "./data.ts";
export type { Listing } from "./data.ts";
