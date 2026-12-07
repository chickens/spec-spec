// A small part of an implementation of Hop. It shows how code cites the rows of the spec that it meets:
// the ID of each row is written in a comment directly above the function or block that implements it.

// LINKS-slug-field, LINKS-target-field, LINKS-owner-field, LINKS-created-at-field, LINKS-expires-at-field,
// LINKS-disabled-field, LINKS-no-other-fields
export interface Link {
  slug: string;
  target: string;
  owner: string;
  created_at: Date;
  expires_at: Date | null;
  disabled: boolean;
}

export type State = "active" | "expired" | "disabled";

/** The state of a link at the time `now`. */
export function stateOf(link: Link, now: Date): State {
  // LINKS-disabled-state
  if (link.disabled) return "disabled";
  // LINKS-expired-state
  if (link.expires_at !== null && link.expires_at.getTime() <= now.getTime()) return "expired";
  // LINKS-active-state
  return "active";
}

// LINKS-slug-lower-case
export function lowerCase(supplied: string): string {
  return supplied.toLowerCase();
}

// LINKS-slug-length, LINKS-slug-characters, LINKS-slug-hyphens
export function isSlug(text: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(text);
}
