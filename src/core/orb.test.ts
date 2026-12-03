import { describe, expect, it } from "vitest";
import { cubeSphereGrid, orbAnchors, territoryColors } from "./orb.ts";

describe("orbe : particules et territoires", () => {
  it("replie 6 grilles en une sphère de rayon 1", () => {
    const g = cubeSphereGrid(10);
    expect(g.length).toBe(6 * 10 * 10 * 3);
    for (let i = 0; i < g.length; i += 3) expect(Math.hypot(g[i] ?? 0, g[i + 1] ?? 0, g[i + 2] ?? 0)).toBeCloseTo(1, 5);
  });

  it("répartit les centres des territoires sur la sphère, même pour un seul", () => {
    expect(orbAnchors(1)).toEqual([[0, 1, 0]]);
    const a = orbAnchors(11);
    expect(a).toHaveLength(11);
    for (const [x, y, z] of a) expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5);
  });

  it("colore une particule du territoire voisin, en gris sans phrase", () => {
    const [anchor] = orbAnchors(2);
    const at = new Float32Array(anchor ?? [0, 1, 0]);
    const red: [number, number, number] = [255, 0, 0];
    const full = territoryColors(at, [{ key: "a", color: red, count: 500 }, { key: "b", color: [0, 0, 255], count: 0 }]);
    expect([...full].map((v) => Math.round(v * 100) / 100)).toEqual([1, 0, 0]);
    const empty = territoryColors(at, [{ key: "a", color: red, count: 0 }]);
    expect([...empty].map((v) => Math.round(v * 100) / 100)).toEqual([0.85, 0.85, 0.85]);
  });

  it("un territoire grandit avec ses phrases", () => {
    const [, other] = orbAnchors(2);
    // Particule à mi-chemin des deux centres : prise par le territoire « a » seulement s'il a beaucoup de phrases.
    const p = new Float32Array(other ?? [0, -1, 0]);
    const tint = (count: number) => territoryColors(p, [{ key: "a", color: [255, 0, 0], count }, { key: "b", color: [0, 0, 255], count: 0 }])[0] ?? 0;
    expect(tint(1)).toBeLessThan(tint(1000));
  });
});
