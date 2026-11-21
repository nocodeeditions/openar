import { describe, expect, it } from "vitest";
import { linkedPages, pageTitle, parseInline, parseMarkdown } from "./markdown.ts";
import { HELP_PAGES } from "./pages.ts";

describe("aide intégrée", () => {
  it("lit titres, paragraphes, listes imbriquées, tableaux et séparateurs", () => {
    const blocks = parseMarkdown(
      [
        "# Titre",
        "",
        "Un paragraphe",
        "sur deux lignes.",
        "",
        "1. Premier",
        "2. Second :",
        "   - sous-puce",
        "   suite de la sous-puce",
        "- autre liste",
        "",
        "| A | B |",
        "| --- | --- |",
        "| 1 | 2 |",
        "",
        "---",
      ].join("\n"),
    );
    expect(blocks.map((b) => b.kind)).toEqual(["heading", "paragraph", "list", "list", "table", "rule"]);
    const p = blocks[1];
    expect(p?.kind === "paragraph" && p.text).toBe("Un paragraphe sur deux lignes.");
    const ol = blocks[2];
    expect(ol?.kind === "list" && ol.list.ordered).toBe(true);
    expect(ol?.kind === "list" && ol.list.items[1]?.children?.items[0]?.text).toBe("sous-puce suite de la sous-puce");
    const t = blocks[4];
    expect(t?.kind === "table" && t.rows).toEqual([["1", "2"]]);
  });

  it("découpe gras, code et liens sans jamais produire de HTML", () => {
    expect(parseInline("Voir **Aperçu**, `x.ar` et [Publier](#publier) <b>")).toEqual([
      { kind: "text", text: "Voir " },
      { kind: "strong", text: "Aperçu" },
      { kind: "text", text: ", " },
      { kind: "code", text: "x.ar" },
      { kind: "text", text: " et " },
      { kind: "link", text: "Publier", page: "publier" },
      { kind: "text", text: " <b>" },
    ]);
    expect(pageTitle("intro\n# Mon titre\n## Section")).toBe("Mon titre");
  });

  it("chaque page a un titre et ses liens mènent à des pages existantes", () => {
    expect(new Set(HELP_PAGES.map((p) => p.id)).size).toBe(13);
    for (const page of HELP_PAGES) {
      expect(page.title, page.id).not.toBe("");
      for (const target of linkedPages(page.md)) expect(HELP_PAGES.some((p) => p.id === target), `${page.id} → ${target}`).toBe(true);
    }
  });
});
