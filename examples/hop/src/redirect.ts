// How Hop answers a redirect request. Each block cites the row of the spec that it meets.
import { readFileSync } from "node:fs";
import { isSlug, lowerCase, stateOf, type Link } from "./links.ts";

/** The slugs that no link has, read from the file that the spec links to. */
const RESERVED = new Set(readFileSync(new URL("../spec/assets/reserved-slugs.txt", import.meta.url), "utf8").split("\n").filter(Boolean));

export interface Answer {
  status: number;
  headers: Record<string, string>;
  /** The page in the body, or null when the answer has no body. */
  page: "gone" | "not-found" | null;
}

/** The one segment of the path of a redirect request, or null when the request is not a redirect request. */
// REDIRECT-redirect-request
export function segmentOf(path: string): string | null {
  const segment = /^\/([^/]+)$/.exec(path)?.[1];
  return segment !== undefined && !RESERVED.has(segment) ? segment : null;
}

/** The answer to a redirect request. `find` gives the link with a slug, or null when there is none. */
// REDIRECT-database-down-503 (not met): this example has no database, so `find` cannot fail
export function answer(method: string, segment: string, find: (slug: string) => Link | null, now: Date): Answer {
  // REDIRECT-other-method-405
  if (method !== "GET" && method !== "HEAD") return { status: 405, headers: { Allow: "GET, HEAD" }, page: null };

  // REDIRECT-head-as-get
  const page = (name: "gone" | "not-found") => (method === "HEAD" ? null : name);

  // REDIRECT-the-link
  const slug = lowerCase(segment);
  const link = isSlug(slug) ? find(slug) : null;

  // REDIRECT-missing-404
  if (link === null) return { status: 404, headers: { "Cache-Control": "no-store" }, page: page("not-found") };

  // REDIRECT-gone-410
  if (stateOf(link, now) !== "active") return { status: 410, headers: { "Cache-Control": "no-store" }, page: page("gone") };

  // REDIRECT-active-302
  return { status: 302, headers: { Location: link.target, "Cache-Control": "no-store" }, page: null };
}
