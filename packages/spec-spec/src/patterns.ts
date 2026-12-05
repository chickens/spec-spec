/** The shapes the standard defines, as regular expressions. */

export const KEY = "[A-Z][A-Z0-9]{1,9}";
export const ID = `${KEY}-[0-9]+(?:\\.[0-9]+)*`;

export const KEY_RE = new RegExp(`^${KEY}$`);
export const ID_RE = new RegExp(`^${ID}$`);
export const VERSION_RE = /^[0-9]+\.[0-9]+$/;

// The three statement forms, found line by line (TOOL-005). The `d` flag
// records where on the line the ID sits.
export const HEADING_DEF = new RegExp(`^(#{2,6})[ \\t]+(${ID})(?:[ \\t]+(.*?))?[ \\t]*$`, "d");
export const BLOCK_DEF = new RegExp(`^([ \\t]*)((?:[-*+]|[0-9]{1,9}[.)])[ \\t]+)?\\*\\*(${ID})\\*\\*`, "d");
export const ROW_DEF = new RegExp(`^[ \\t]*\\|[ \\t]*\\*\\*(${ID})\\*\\*[ \\t]*\\|`, "d");

export const HEADING = /^(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/;
export const SETEXT_UNDERLINE = /^ {0,3}(=+|-+)[ \t]*$/;
export const FENCE = /^[ \t]*(`{3,}|~{3,})/;
export const LIST_ITEM = /^[ \t]*(?:[-*+]|[0-9]{1,9}[.)])(?:[ \t]+|$)/;
export const TABLE_ROW = /^[ \t]*\|/;

/** A paragraph that begins an aside (STMT-032). */
export const ASIDE = /^[ \t]*(?:>[ \t]*)*(?:[-*+][ \t]+)?[*_]{0,3}(?:Rationale|Note|Example):/;

export const CODE_SPAN = /``.*?``|`[^`]*`/g;
export const INLINE_LINK =
  /(!?)\[((?:[^\[\]\\]|\\.)*)\]\(\s*(<[^>]*>|[^\s)]+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
export const LINK_DEFINITION = /^ {0,3}\[([^\]]+)\]:[ \t]*(<[^>]*>|\S+)/;
export const LINK_DESTINATION = /\]\([^)]*\)/g;
export const URL_TEXT = /<[A-Za-z][A-Za-z0-9+.\-]*:[^>]*>|\b[A-Za-z][A-Za-z0-9+.\-]*:\/\/\S+/g;
export const HAS_SCHEME = /^[A-Za-z][A-Za-z0-9+.\-]*:/;

/** An ID standing on its own in running text. */
export const TOKEN = new RegExp(`(?<![A-Za-z0-9_\\-])(${ID})(?![A-Za-z0-9_\\-])`, "g");

export const KEYWORD =
  /\b(MUST NOT|SHALL NOT|SHOULD NOT|NOT RECOMMENDED|MUST|SHALL|REQUIRED|SHOULD|RECOMMENDED|MAY|OPTIONAL)\b/g;
export const UNRESOLVED = /\bTBD\b/;
export const OVERRIDES = new RegExp(`\\b[Oo]verrides\\s+(${ID})(?![A-Za-z0-9_\\-])`, "g");

export const ABSOLUTE: ReadonlySet<string> = new Set(["MUST", "MUST NOT", "SHALL", "SHALL NOT", "REQUIRED"]);
export const ADVISORY: ReadonlySet<string> = new Set(["SHOULD", "SHOULD NOT", "RECOMMENDED", "NOT RECOMMENDED"]);
