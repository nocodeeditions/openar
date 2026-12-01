import { describe, expect, it } from "vitest";
import { punchlinesTowers, PUNCHLINES_LIST } from "./punchlines.ts";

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
