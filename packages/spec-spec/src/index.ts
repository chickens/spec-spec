/** The library behind the `spec-spec` command. */
export {
  closure,
  compileSpec,
  coverage,
  diffSpecs,
  exportSpec,
  findRoot,
  fixSpec,
  howToRead,
  loadSpec,
  outline,
  show,
  SpecError,
  statement,
  SUPPORTED_VERSIONS,
} from "./spec.ts";
export type { Change, Citation, Kind, Module, Report, Row, Spec } from "./spec.ts";
