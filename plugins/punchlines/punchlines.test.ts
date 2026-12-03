import { describe, expect, it } from "vitest";
import { goldenColor, type Project } from "../../src/sdk/index.ts";
import { backToPunchlines, postsToPunchlines, punchlinesCube, punchlinesGlobe, punchlinesOrb, punchlinesPalette, punchlinesRug, punchlinesTowers, punchlinesTree, PUNCHLINES_LIST, PUNCHLINES_SCRIPTS, setPunchlinesPhotos, setPunchlinesViewer } from "./punchlines.ts";

describe("Tours de punchlines", () => {
  it("lit seulement Punchlines, sans phrase saisie", () => {
    const w = punchlinesTowers();
    expect(w.provider).toBe("Punchlines");
    expect(w.texts).toEqual([]);
    expect(w.source).toBe(PUNCHLINES_LIST);
    expect(w.field).toBe("text");
    expect(w.events).toContain("new-punchline");
  });

  it("reprend la disposition de la page AR de Punchlines", () => {
    const w = punchlinesTowers();
    expect([w.layout, w.towers, w.spacing, w.width, w.speed, w.max]).toEqual(["Towers", 4, 1, 1, 50, 0]);
  });
});

describe("Photos sur la carte de Punchlines", () => {
  const project = (): Project => ({ format: "ar/1", name: "P", scenes: [], assets: [], next_id: 1, publish: { base_url: "" } });

  it("rend les photos carrées et publiables, puis retire l'envoi seulement", () => {
    const p = project();
    setPunchlinesPhotos(p, true);
    expect(p.photos).toEqual({ square: true, post: { url: "https://punchlines.nocode-editions.com/api/ar-photos", name: "Punchlines" } });
    expect(postsToPunchlines(p)).toBe(true);
    setPunchlinesPhotos(p, false);
    expect(p.photos).toEqual({ square: true });
    expect(postsToPunchlines(p)).toBe(false);
  });

  it("ne retire pas l'envoi vers un autre site", () => {
    const p = project();
    p.photos = { post: { url: "https://exemple.fr/photos", name: "Exemple" } };
    setPunchlinesPhotos(p, false);
    expect(p.photos.post?.name).toBe("Exemple");
  });
});

describe("Tapis de punchlines", () => {
  it("toutes les phrases de Punchlines, 15 cm de haut, 7,5 m de large", () => {
    const w = punchlinesRug();
    expect([w.layout, w.provider, w.max, w.rugRow, w.rugWidth, w.rugMax, w.rugEdge]).toEqual(["Rug", "Punchlines", 0, 0.15, 7.5, 10, 1]);
  });
});

describe("Retour à Punchlines", () => {
  const project = (): Project => ({ format: "ar/1", name: "P", scenes: [], assets: [], next_id: 1, publish: { base_url: "" } });
  it("bouton vers la page AR et menu des scènes, puis retrait du bouton seulement", () => {
    const p = project();
    setPunchlinesViewer(p, true);
    expect(p.viewer).toEqual({ scenes: true, back: { url: "https://punchlines.nocode-editions.com/ar", label: "Punchlines" } });
    expect(backToPunchlines(p)).toBe(true);
    setPunchlinesViewer(p, false);
    expect(p.viewer).toEqual({ scenes: true });
  });

  it("règle les Tropiques comme choisi par Rudy", () => {
    const w = punchlinesGlobe();
    expect([w.layout, w.provider, w.max, w.globeDiameter, w.globeLift, w.globeSpin, w.rugMax]).toEqual(["Globe", "Punchlines", 0, 2.5, 0.5, 1.2, 10]);
  });

  it("règle le cube comme demandé par Rudy : 4 tours de 3 m, nouvelle sélection toutes les 20 s", () => {
    const w = punchlinesCube();
    expect([w.layout, w.provider, w.max, w.towers, w.spacing, w.width, w.cubeHeight, w.cubeHold]).toEqual(["Cube", "Punchlines", 0, 4, 1, 1, 3, 20]);
  });
});

describe("Orbe des écritures", () => {
  it("compte les punchlines par écriture, en direct, comme Sillages", () => {
    const w = punchlinesOrb();
    expect([w.layout, w.group, w.source, w.provider, w.max]).toEqual(["Orb", "script", PUNCHLINES_LIST, "Punchlines", 0]);
    expect(w.events).toEqual(["new-punchline", "update-punchline", "delete-punchline"]);
    expect([w.globeDiameter, w.globeLift, w.globeSpin, w.orbDensity]).toEqual([1.5, 0.5, 0.7, 2.5]);
    // Présence choisie par Rudy sur la page d'essai (3 décembre).
    expect([w.orbSize, w.orbAlpha, w.orbRim, w.orbCore, w.orbCoreRadius, w.orbCoreSoft, w.orbHalo]).toEqual([1.5, 1.5, 1.5, 0.25, 0.75, 0.75, 0.25]);
  });

  it("garde l'ordre et les couleurs de Sillages (latin et coréen échangés)", () => {
    const pal = punchlinesPalette();
    expect(pal.map((c) => c.key)).toEqual([...PUNCHLINES_SCRIPTS]);
    // Teinte n° i : i × 137,508° ; saturation 85 %, luminosité 60 %. Latin (0°) et coréen (n° 8) échangés.
    expect(pal[0]?.color).toEqual(goldenColor(8));
    expect(pal[8]?.color).toEqual([240, 66, 66]);
    expect(pal[1]?.color).toEqual(goldenColor(1));
    expect(new Set(pal.map((c) => c.color.join())).size).toBe(11);
  });
});

describe("Arbre de punchlines", () => {
  it("toutes les phrases de Punchlines, une forme au hasard, texte de 5 cm, une phrase toutes les 0,25 s", () => {
    const w = punchlinesTree();
    expect([w.layout, w.provider, w.max, w.knockout, w.speed, w.treeSeed, w.treeLine, w.treePace]).toEqual(["Tree", "Punchlines", 0, true, 50, 0, 0.05, 0.25]);
  });
});
