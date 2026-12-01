import { describe, expect, it } from "vitest";
import { defaultWall, parseProject } from "./model.ts";
import { extractPhrases, knockoutRuns, parseLine, stackTowers, towerPositions } from "./wall-layout.ts";

const texts = (data: unknown, field: string, max: number) => extractPhrases(data, field, max).map((p) => p.text);

describe("mur de phrases", () => {
  it("lit les phrases d'une source JSON, quelle que soit sa forme", () => {
    expect(texts(["  Une  phrase ", "", 3, "Deux"], "", 10)).toEqual(["Une phrase", "Deux"]);
    // Source réelle : une liste d'objets avec « inputText ».
    expect(texts([{ id: 1, inputText: "Bonjour" }, { id: 2, inputText: "" }, { id: 3, inputText: "Salut" }], "inputText", 10)).toEqual(["Bonjour", "Salut"]);
    expect(texts({ total: 2, items: [{ titre: "A" }, { titre: "B" }] }, "", 1)).toEqual(["A"]);
    expect(texts("pas une liste", "", 10)).toEqual([]);
    // 0 : toutes les phrases.
    expect(texts(Array.from({ length: 450 }, (_, i) => `Phrase ${i}`), "", 0)).toHaveLength(450);
  });

  it("garde le tracé fourni par la source, s'il tient", () => {
    const line = { pathParts: ["M0 0L10 0L10 10Z", ""], rects: [{ x: 2, w: 5 }, { x: "a", w: 1 }], pw: 40, canvasH: 12, rectTopY: -1, rectH: 13 };
    const [ph] = extractPhrases([{ text: "Une PHRASE", line }], "text", 10);
    expect(ph?.line).toEqual({ parts: ["M0 0L10 0L10 10Z"], rects: [{ x: 2, w: 5 }], pw: 40, height: 12, rectTop: -1, rectH: 13 });
    expect(parseLine({ pathData: "M0 0Z", rects: [], pw: 10, canvasH: 5, rectTopY: 0, rectH: 5 })?.parts).toEqual(["M0 0Z"]);
    expect(parseLine({ ...line, pw: 0 })).toBeNull();
    expect(parseLine({ ...line, pathParts: [3] })).toBeNull();
    expect(parseLine({ ...line, pathParts: ["x".repeat(300_001)] })).toBeNull();
    expect(extractPhrases(["Sans tracé"], "", 10)[0]?.line).toBeNull();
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
      name: "Exemple",
      scenes: [{ id: 1, nodes: [{ id: 2, kind: { Wall: { towers: 50, speed: -3, source: "/api/generations", field: "inputText", events: ["new-punchline", 4] } } }] }],
    });
    const k = p.scenes[0]?.nodes[0]?.kind;
    expect(k && "Wall" in k ? k.Wall : null).toMatchObject({ ...defaultWall(), towers: 8, speed: 0, source: "/api/generations", field: "inputText", events: ["new-punchline"] });
  });
});
