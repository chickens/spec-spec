import assert from "node:assert/strict";
import { test } from "node:test";
import type { Link } from "./links.ts";
import { answer, segmentOf } from "./redirect.ts";

const NOW = new Date("2026-03-01T12:00:00Z");
const sale: Link = { slug: "spring-sale", target: "https://example.com/Sale?from=Hop", owner: "ada", created_at: new Date("2026-02-01T09:00:00Z"), expires_at: null, disabled: false };
const find = (...links: Link[]) => (slug: string) => links.find((link) => link.slug === slug) ?? null;

test("REDIRECT-redirect-request: a redirect request has a path of one segment that is not a reserved slug", () => {
  assert.equal(segmentOf("/spring-sale"), "spring-sale");
  assert.equal(segmentOf("/"), null);
  assert.equal(segmentOf("/spring-sale/extra"), null);
  assert.equal(segmentOf("/api"), null);
});

test("REDIRECT-active-302: an active link answers 302 with the target exactly as stored, and is not cached", () => {
  assert.deepEqual(answer("GET", "spring-sale", find(sale), NOW), { status: 302, headers: { Location: "https://example.com/Sale?from=Hop", "Cache-Control": "no-store" }, page: null });
});

test("REDIRECT-gone-410: an expired or disabled link answers 410 with the gone page", () => {
  const gone = { status: 410, headers: { "Cache-Control": "no-store" }, page: "gone" };
  assert.deepEqual(answer("GET", "spring-sale", find({ ...sale, expires_at: NOW }), NOW), gone);
  assert.deepEqual(answer("GET", "spring-sale", find({ ...sale, disabled: true }), NOW), gone);
});

test("REDIRECT-missing-404: a slug that no link has, or that is not valid, answers 404 with the not-found page", () => {
  const missing = { status: 404, headers: { "Cache-Control": "no-store" }, page: "not-found" };
  assert.deepEqual(answer("GET", "summer-sale", find(sale), NOW), missing);
  assert.deepEqual(answer("GET", "spring_sale", find({ ...sale, slug: "spring_sale" }), NOW), missing);
});

test("REDIRECT-other-method-405: a method other than GET and HEAD answers 405 and names the two", () => {
  assert.deepEqual(answer("POST", "spring-sale", find(sale), NOW), { status: 405, headers: { Allow: "GET, HEAD" }, page: null });
});

test("REDIRECT-head-as-get: a HEAD request is answered as the GET request, without the body", () => {
  for (const links of [[sale], [{ ...sale, disabled: true }], []]) {
    const get = answer("GET", "spring-sale", find(...links), NOW);
    assert.deepEqual(answer("HEAD", "spring-sale", find(...links), NOW), { ...get, page: null });
  }
});

test("REDIRECT-mixed-case-request: GET /Spring-Sale answers 302 to the target of the link spring-sale", () => {
  const segment = segmentOf("/Spring-Sale")!;
  assert.equal(answer("GET", segment, find(sale), NOW).status, 302);
  assert.equal(answer("GET", segment, find(sale), NOW).headers.Location, sale.target);
});
