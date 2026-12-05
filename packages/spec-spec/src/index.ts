/** Reading and checking specs written to the Spec Spec. */

export { findRoot, loadSpec, Spec, SpecError, SUPPORTED_VERSIONS } from "./spec.ts";
export { SpecDocument, SpecModule, Statement } from "./model.ts";
export type { Form, Latitude, Link, Report, Severity, Status, Strength } from "./model.ts";
export { formatReport, outline, summary, toModel } from "./output.ts";
export type { Model, ModelExhibit, ModelModule, ModelStatement } from "./output.ts";
