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
  show,
  SpecError,
  statement,
  SUPPORTED_VERSIONS,
} from "./spec.ts";
export type { Citation, Coverage, Kind, Module, Report, Row, Scope, Spec } from "./spec.ts";
export { cobertura, junit, lcov } from "./reports.ts";
export type { ReportOptions } from "./reports.ts";
