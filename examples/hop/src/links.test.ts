// Each test names the row of the spec that it checks, so that `spec-spec coverage` lists the test under the row.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isSlug, lowerCase, stateOf, type Link } from "./links.ts";

const NOW = new Date("2026-03-01T12:00:00Z");
const EARLIER = new Date("2026-03-01T11:59:59Z");
const LATER = new Date("2026-03-01T12:00:01Z");
const link = (fields: Partial<Link> = {}): Link => ({ slug: "spring-sale", target: "https://example.com/sale", owner: "ada", created_at: EARLIER, expires_at: null, disabled: false, ...fields });

test("LINKS-disabled-state: a link that is disabled is disabled, whatever its expiry", () => {
  assert.equal(stateOf(link({ disabled: true }), NOW), "disabled");
  assert.equal(stateOf(link({ disabled: true, expires_at: EARLIER }), NOW), "disabled");
});

test("LINKS-expired-state: a link whose expiry is not in the future is expired", () => {
  assert.equal(stateOf(link({ expires_at: EARLIER }), NOW), "expired");
  assert.equal(stateOf(link({ expires_at: NOW }), NOW), "expired");
});

test("LINKS-active-state: a link that is neither disabled nor expired is active", () => {
  assert.equal(stateOf(link(), NOW), "active");
  assert.equal(stateOf(link({ expires_at: LATER }), NOW), "active");
});

test("LINKS-enable-after-expiry: a link that is enabled after its expiry has passed is expired", () => {
  const disabled = link({ disabled: true, expires_at: EARLIER });
  assert.equal(stateOf({ ...disabled, disabled: false }, NOW), "expired");
});

test("LINKS-slug-lower-case: a slug in mixed case is put into lower case", () => {
  assert.equal(lowerCase("Spring-Sale"), "spring-sale");
});

test("LINKS-slug-length: a slug is 3 to 32 characters long", () => {
  assert.equal(isSlug("ab"), false);
  assert.equal(isSlug("abc"), true);
  assert.equal(isSlug("a".repeat(32)), true);
  assert.equal(isSlug("a".repeat(33)), false);
});

test("LINKS-slug-characters: a slug has only lower-case letters, digits and hyphens", () => {
  assert.equal(isSlug("spring-sale-2026"), true);
  assert.equal(isSlug("Spring-Sale"), false);
  assert.equal(isSlug("spring_sale"), false);
  assert.equal(isSlug("spring sale"), false);
});

test("LINKS-slug-hyphens: a slug neither starts nor ends with a hyphen", () => {
  assert.equal(isSlug("-spring"), false);
  assert.equal(isSlug("spring-"), false);
});
