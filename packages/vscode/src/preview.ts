/**
 * What the extension adds to the Markdown preview: an ID in its row does not wrap, a reference to a row shows the row when the reader points at it, and a reference to a row of the same file is a link to the row.
 * It is a plugin for markdown-it, the renderer of the preview, and does not use the editor's API.
 */
import { ID_SOURCE } from "../../spec-spec/src/index.ts";

/** The parts of markdown-it that the plugin uses. */
interface Token {
  type: string;
  content: string;
  children: Token[] | null;
  attrGet(name: string): string | null;
  attrSet(name: string, value: string): void;
  attrJoin(name: string, value: string): void;
}
interface State {
  tokens: Token[];
  Token: new (type: string, tag: string, nesting: number) => Token;
}
export interface Renderer {
  core: { ruler: { push(name: string, rule: (state: State) => void): void } };
}

const ID = new RegExp(`^${ID_SOURCE}$`);
const ANCHOR = new RegExp(`^<a id="(${ID_SOURCE})">$`);
const IN_BRACKETS = new RegExp(`\\[(${ID_SOURCE})\\]`, "g");

/** Adds the plugin to a renderer. `lookup` gives the text of the row with an ID, or null when no spec has that row. */
export function extend<T extends Renderer>(renderer: T, lookup: (id: string) => string | null): T {
  renderer.core.ruler.push("spec-spec", (state) => {
    const text = (content: string) => {
      const token = new state.Token("text", "", 0);
      token.content = content;
      return token;
    };
    // The IDs that the file declares. A reference to one of them has no link definition, so the renderer leaves it as text.
    const declared = new Set<string>();
    for (const token of state.tokens) {
      for (const child of token.children ?? []) {
        const id = child.type === "html_inline" ? ANCHOR.exec(child.content)?.[1] : undefined;
        if (id) declared.add(id);
      }
    }

    for (const token of state.tokens) {
      if (token.type !== "inline" || !token.children) continue;

      // A reference to a row of the same file becomes a link to the anchor of the row.
      const children: Token[] = [];
      let links = 0;
      for (const child of token.children) {
        if (child.type === "link_open") links++;
        if (child.type === "link_close") links--;
        const last = children[children.length - 1];
        // The renderer can give `[`, the ID and `]` as separate pieces of text.
        if (child.type === "text" && last?.type === "text") last.content += child.content;
        else children.push(child.type === "text" ? text(child.content) : child);
        if (links > 0) continue;
        const next = children[children.length - 1]!;
        if (next.type !== "text" || !next.content.includes("]")) continue;
        const pieces: Token[] = [];
        let from = 0;
        for (const match of next.content.matchAll(IN_BRACKETS)) {
          const id = match[1]!;
          if (!declared.has(id)) continue;
          if (match.index > from) pieces.push(text(next.content.slice(from, match.index)));
          const open = new state.Token("link_open", "a", 1);
          open.attrSet("href", `#${id}`);
          pieces.push(open, text(id), new state.Token("link_close", "a", -1));
          from = match.index + match[0].length;
        }
        if (pieces.length === 0) continue;
        if (from < next.content.length) pieces.push(text(next.content.slice(from)));
        children.splice(children.length - 1, 1, ...pieces);
      }
      token.children = children;

      for (let at = 0; at < children.length; at++) {
        const child = children[at]!;
        const next = children[at + 1];
        const after = children[at + 2];

        // A reference: a link whose text is an ID, and which leads to the anchor of that ID.
        if (child.type === "link_open" && next?.type === "text" && after?.type === "link_close" && ID.test(next.content) && (child.attrGet("href") ?? "").endsWith(`#${next.content}`)) {
          child.attrJoin("class", "spec-spec-reference");
          const row = lookup(next.content);
          if (row !== null) child.attrSet("title", row);
        }

        // A declaration: the anchor of an ID, followed by the ID.
        const id = child.type === "html_inline" ? ANCHOR.exec(child.content)?.[1] : undefined;
        if (id && next?.type === "html_inline" && next.content === "</a>" && after?.type === "text" && after.content.startsWith(id)) {
          const open = new state.Token("html_inline", "", 0);
          open.content = '<span class="spec-spec-id">';
          const name = new state.Token("text", "", 0);
          name.content = id;
          const close = new state.Token("html_inline", "", 0);
          close.content = "</span>";
          after.content = after.content.slice(id.length);
          children.splice(at + 2, 0, open, name, close);
          at += 4;
        }
      }
    }
  });
  return renderer;
}
