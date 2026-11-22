import { describe, expect, it } from "vitest";
import { defaultWall, parseProject } from "./model.ts";
import { extractTexts, knockoutRuns, stackTowers, towerPositions } from "./wall-layout.ts";

describe("mur de phrases", () => {
  it("lit les phrases d'une source JSON, quelle que soit sa forme", () => {
    expect(extractTexts(["  Une  phrase ", "", 3, "Deux"], "", 10)).toEqual(["Une phrase", "Deux"]);
    // Punchlines : /api/generations renvoie des objets avec « inputText ».
    expect(extractTexts([{ id: 1, inputText: "Bonjour" }, { id: 2, inputText: "" }, { id: 3, inputText: "Salut" }], "inputText", 10)).toEqual(["Bonjour", "Salut"]);
    expect(extractTexts({ total: 2, items: [{ titre: "A" }, { titre: "B" }] }, "", 1)).toEqual(["A"]);
    expect(extractTexts("pas une liste", "", 10)).toEqual([]);
  });

  it("repère les passages en capitales pour les inverser", () => {
    expect(knockoutRuns("une AUTRE phrase")).toEqual([[4, 9]]);
    expect(knockoutRuns("LA DERNIÈRE fois, ÉTÉ")).toEqual([
      [0, 11],
      [18, 21],
    ]);
    expect(knockoutRuns("rien")).toEqual([]);
  });

  it("place quatre tours en carré et empile les bandes depuis le sol", () => {
    expect(towerPositions(4, 1)).toEqual([
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ]);
    expect(towerPositions(1, 3)).toEqual([[0, 0]]);
    const bands = stackTowers([0.2, 0.1, 0.3, 0.1, 0.4], 2, 1);
    expect(bands.map((b) => [b.tower, b.level, b.y])).toEqual([
      [0, 0, 0.1],
      [1, 0, 0.05],
      [0, 1, 0.35],
      [1, 1, 0.15],
      [0, 2, 0.7],
    ]);
  });

  it("relit un mur depuis le fichier de projet, valeurs bornées", () => {
    const p = parseProject({
      format: "ar/1",
      name: "Punchlines",
      scenes: [{ id: 1, nodes: [{ id: 2, kind: { Wall: { towers: 50, speed: -3, source: "/api/generations", field: "inputText", events: ["new-punchline", 4] } } }] }],
    });
    const k = p.scenes[0]?.nodes[0]?.kind;
    expect(k && "Wall" in k ? k.Wall : null).toMatchObject({ ...defaultWall(), towers: 8, speed: 0, source: "/api/generations", field: "inputText", events: ["new-punchline"] });
  });
});
