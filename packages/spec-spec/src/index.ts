/** The library behind the `spec-spec` command. */
export {
  buildSpec,
  coverage,
  diffSpecs,
  exportSpec,
  findRoot,
  formatSpec,
  howToRead,
  loadSpec,
  show,
  SpecError,
  statement,
  SUPPORTED_VERSIONS,
} from "./spec.ts";
export type { Change, Citation, Kind, Module, Report, Row, Spec } from "./spec.ts";
