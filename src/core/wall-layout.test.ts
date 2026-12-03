import { describe, expect, it } from "vitest";
import { defaultWall, parseProject } from "./model.ts";
import * as THREE from "three";
import { extractPhrases, fillTowers, goldenColor, hash01, knockoutRuns, layGlobe, layRug, orbTerritories, parseLine, stackTowers, towerPositions, TROPIC } from "./wall-layout.ts";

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

  it("remplit les tours du cube jusqu'à leur hauteur, les petites phrases comblant le haut", () => {
    // 2 tours de 1 m, chaque phrase sur la moins haute : 0,6 + 0,4 sur l'une ; 0,5 + 0,3 + 0,1 + 0,1 sur l'autre (0,7 n'y tient pas).
    const bands = fillTowers([0.6, 0.5, 0.7, 0.3, 0.4, 0.1, 0.1, 0.2], 2, 1, 1);
    expect(bands.map((b) => b.index)).toEqual([0, 4, 1, 3, 5, 6]);
    for (const t of [0, 1]) {
      const sum = bands.filter((b) => b.tower === t).reduce((a, b) => a + b.height, 0);
      expect(sum).toBeCloseTo(1, 6);
    }
    // Bandes empilées depuis le sol, sans trou.
    const first = bands.filter((b) => b.tower === 0);
    expect(first[0]?.y).toBeCloseTo((first[0]?.height ?? 0) / 2, 5);
    // Trop peu de phrases : la liste est reprise pour remplir les tours.
    const few = fillTowers([0.25, 0.25], 4, 1, 1);
    expect(few).toHaveLength(16);
    expect(fillTowers([], 4, 1, 3)).toEqual([]);
    expect(fillTowers([5], 4, 1, 3)).toEqual([]);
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

  it("arbre : phrases trop longues sur une branche maîtresse par défaut, ou en boucle au sol", () => {
    const tree = (v: unknown) => {
      const k = parseProject({ format: "ar/1", name: "A", scenes: [{ id: 1, nodes: [{ id: 2, kind: { Wall: { layout: "Tree", treeLong: v } } }] }] }).scenes[0]?.nodes[0]?.kind;
      return k && "Wall" in k ? k.Wall.treeLong : null;
    };
    expect([tree(undefined), tree("Ground"), tree("Branch"), tree("autre")]).toEqual(["Branch", "Ground", "Branch", "Branch"]);
  });
});

describe("Tapis", () => {
  const shape = { width: 2, row: 0.15, max: 10, edge: 0 };

  it("pose les briques bord à bord, longueur bornée entre 2,5 et max hauteurs", () => {
    const { bricks, rows } = layRug([1, 4, 30, 5, 5, 5], shape);
    expect(bricks.map((b) => b.len)).toEqual([0.375, 0.6, 1.5, 0.75, 0.75, 0.75]);
    // Rangée 0 : de -1 à 0,475 puis 0,475 + 1,5 dépasse 1 : la rangée suivante commence.
    expect(bricks.map((b) => b.row)).toEqual([0, 0, 0, 1, 1, 1]);
    expect(rows).toBe(2);
    const r0 = bricks.filter((b) => b.row === 0);
    for (let i = 1; i < r0.length; i++) {
      const a = r0[i - 1]!;
      const b = r0[i]!;
      expect(b.x - b.len / 2).toBeCloseTo(a.x + a.len / 2, 5);
    }
  });

  it("bords irréguliers fixes d'une ouverture à l'autre", () => {
    const s = { ...shape, edge: 1 };
    expect(layRug([5, 5, 5, 5, 5, 5, 5, 5], s)).toEqual(layRug([5, 5, 5, 5, 5, 5, 5, 5], s));
    expect(hash01("x")).toBeGreaterThanOrEqual(0);
    expect(hash01("x")).toBeLessThan(1);
  });

  it("pose toutes les phrases des Tropiques entre les tropiques, chaque rangée faisant le tour", () => {
    const ratios = Array.from({ length: 289 }, (_, i) => 3 + ((i * 7) % 11));
    const radius = 1.25;
    const { bricks, rows, height } = layGlobe(ratios, { radius, max: 10 }, () => 0.5);
    expect(bricks).toHaveLength(289);
    expect(new Set(bricks.map((b) => b.index)).size).toBe(289);
    // Les rangées remplissent la bande, de tropique à tropique.
    expect(rows * height).toBeCloseTo(2 * radius * TROPIC, 6);
    expect(Math.min(...bricks.map((b) => b.lat)) - height / radius / 2).toBeCloseTo(-TROPIC, 6);
    for (let r = 0; r < rows; r++) {
      const row = bricks.filter((b) => b.row === r);
      expect(row.length).toBeGreaterThan(0);
      expect(row.reduce((a, b) => a + b.da, 0)).toBeCloseTo(2 * Math.PI, 6);
      // Bord à bord, dans l'ordre des rangs.
      row.forEach((b, j) => expect(b.col).toBe(j));
    }
    // Briques ajustées de peu : la longueur reste proche de la hauteur × rapport.
    for (const b of bricks) expect(b.len / (height * Math.min(ratios[b.index] ?? 0, 10))).toBeGreaterThan(0.75);
    // Plus de phrases : des phrases moins hautes, sur la même sphère.
    expect(layGlobe([...ratios, ...ratios], { radius, max: 10 }).height).toBeLessThan(height);
    expect(layGlobe([4, 4], { radius, max: 10 }).rows).toBe(1);
    expect(layGlobe([], { radius, max: 10 }).bricks).toEqual([]);
  });
});

describe("orbe : catégories des phrases", () => {
  const data = [
    { text: "une", script: "Latn" },
    { text: "deux", script: "Arab" },
    { text: "trois", script: "Latn" },
    { text: "quatre", script: 7 },
    { text: "cinq" },
  ];

  it("lit la catégorie de chaque phrase (texte ou nombre), sinon aucune", () => {
    expect(extractPhrases(data, "text", 0, "script").map((p) => p.group)).toEqual(["Latn", "Arab", "Latn", "7", ""]);
    expect(extractPhrases(data, "text", 0).map((p) => p.group)).toEqual(["", "", "", "", ""]);
  });

  it("compte les phrases dans l'ordre de la palette, catégories vides comprises", () => {
    const phrases = extractPhrases(data, "text", 0, "script");
    const palette = [
      { key: "Arab", color: [1, 2, 3] as [number, number, number] },
      { key: "Hani", color: [4, 5, 6] as [number, number, number] },
      { key: "Latn", color: [7, 8, 9] as [number, number, number] },
    ];
    expect(orbTerritories(phrases, palette)).toEqual([
      { key: "Arab", color: [1, 2, 3], count: 1 },
      { key: "Hani", color: [4, 5, 6], count: 0 },
      { key: "Latn", color: [7, 8, 9], count: 2 },
    ]);
  });

  it("sans palette : les catégories dans l'ordre d'arrivée, couleurs de l'angle d'or", () => {
    const t = orbTerritories(extractPhrases(data, "text", 0, "script"), []);
    expect(t.map((x) => [x.key, x.count])).toEqual([["Latn", 2], ["Arab", 1], ["7", 1], ["", 1]]);
    expect(t[1]?.color).toEqual(goldenColor(1));
  });

  it("couleurs de l'angle d'or identiques à three.js (setHSL, sans conversion)", () => {
    for (let i = 0; i < 11; i++) {
      const c = new THREE.Color().setHSL(((i * 137.508) % 360) / 360, 0.85, 0.6, THREE.LinearSRGBColorSpace);
      expect(goldenColor(i)).toEqual([c.r, c.g, c.b].map((x) => Math.round(x * 255)));
    }
  });
});
