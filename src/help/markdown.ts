// Lecture du Markdown simple des pages d'aide (src/help/pages/*.md), sans dépendance et sans HTML :
// titres (#, ##, ###), paragraphes, listes à puces (-) et numérotées (1.) sur deux niveaux, tableaux (| a | b |),
// séparateur (---). Dans le texte : **gras**, `code` et liens vers une autre page d'aide, [texte](#id-de-page).
// Le rendu (HelpDialog.tsx) n'affiche que du texte : rien n'est interprété comme du HTML.

export interface ListItem {
  text: string;
  children: List | null;
}
export interface List {
  ordered: boolean;
  items: ListItem[];
}
export type Block =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; list: List }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "rule" };

export type Inline = { kind: "text"; text: string } | { kind: "strong"; text: string } | { kind: "code"; text: string } | { kind: "link"; text: string; page: string };

const ITEM = /^(\s*)(-|\d+\.)\s+(.*)$/;
const cells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

export function parseMarkdown(md: string): Block[] {
  const blocks: Block[] = [];
  // Bloc en cours de lecture (un objet, pour que la fonction `flush` puisse le vider).
  const cur: { para: string[]; list: List | null; table: { head: string[]; rows: string[][] } | null } = { para: [], list: null, table: null };

  const flush = () => {
    if (cur.para.length) blocks.push({ kind: "paragraph", text: cur.para.join(" ") });
    if (cur.list) blocks.push({ kind: "list", list: cur.list });
    if (cur.table) blocks.push({ kind: "table", head: cur.table.head, rows: cur.table.rows });
    cur.para = [];
    cur.list = null;
    cur.table = null;
  };

  for (const raw of md.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      const level = heading[1]?.length === 1 ? 1 : heading[1]?.length === 2 ? 2 : 3;
      blocks.push({ kind: "heading", level, text: heading[2] ?? "" });
      continue;
    }
    if (/^-{3,}$/.test(line.trim())) {
      flush();
      blocks.push({ kind: "rule" });
      continue;
    }
    if (line.trim().startsWith("|")) {
      if (/^\|?[\s:|-]+\|?$/.test(line.trim())) continue; // ligne de séparation du tableau
      if (!cur.table) {
        flush();
        cur.table = { head: cells(line), rows: [] };
      } else cur.table.rows.push(cells(line));
      continue;
    }
    const item = ITEM.exec(line);
    if (item) {
      const indent = item[1]?.length ?? 0;
      const ordered = item[2] !== "-";
      const text = item[3] ?? "";
      if (cur.para.length) {
        blocks.push({ kind: "paragraph", text: cur.para.join(" ") });
        cur.para = [];
      }
      const parent = cur.list?.items.at(-1);
      if (indent >= 2 && parent) {
        parent.children ??= { ordered, items: [] };
        parent.children.items.push({ text, children: null });
        continue;
      }
      if (cur.list?.ordered !== ordered) {
        flush();
        cur.list = { ordered, items: [] };
      }
      cur.list.items.push({ text, children: null });
      continue;
    }
    // Suite d'une puce (texte indenté) ou d'un paragraphe.
    const last = cur.list?.items.at(-1);
    if (last && raw.startsWith(" ")) {
      const sub = last.children?.items.at(-1);
      if (sub) sub.text = `${sub.text} ${line.trim()}`;
      else last.text = `${last.text} ${line.trim()}`;
      continue;
    }
    if (cur.list) flush();
    cur.para.push(line.trim());
  }
  flush();
  return blocks;
}

/** Découpe le texte d'un bloc en morceaux : texte, gras, code, lien vers une page d'aide. */
export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  for (const part of s.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(#[a-z0-9-]+\))/)) {
    if (!part) continue;
    const link = /^\[([^\]]+)\]\(#([a-z0-9-]+)\)$/.exec(part);
    if (link) out.push({ kind: "link", text: link[1] ?? "", page: link[2] ?? "" });
    else if (part.startsWith("**") && part.endsWith("**") && part.length > 4) out.push({ kind: "strong", text: part.slice(2, -2) });
    else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) out.push({ kind: "code", text: part.slice(1, -1) });
    else out.push({ kind: "text", text: part });
  }
  return out;
}

/** Titre de la page : son premier titre « # ». */
export function pageTitle(md: string): string {
  return /^#\s+(.+)$/m.exec(md)?.[1]?.trim() ?? "";
}

/** Toutes les pages visées par des liens [texte](#id) dans un texte Markdown. */
export function linkedPages(md: string): string[] {
  return [...md.matchAll(/\]\(#([a-z0-9-]+)\)/g)].map((m) => m[1] ?? "");
}
