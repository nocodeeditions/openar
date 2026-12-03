import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { growTree, hangPoint, treeReach } from "./tree.ts";

/** Hasard reproductible pour les tests. */
function rand(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

describe("Arbre du mur de phrases", () => {
  it("un même numéro donne toujours le même arbre, un autre numéro un autre arbre", () => {
    const a = growTree(20).geometry.getAttribute("position");
    const b = growTree(20).geometry.getAttribute("position");
    const c = growTree(21).geometry.getAttribute("position");
    expect(a.count).toBe(b.count);
    expect(Array.from(a.array.slice(0, 300))).toEqual(Array.from(b.array.slice(0, 300)));
    expect(Array.from(a.array.slice(3000, 3300))).not.toEqual(Array.from(c.array.slice(3000, 3300)));
  });

  it("est posé à plat au sol : rien sous y = 0", () => {
    for (const seed of [1, 20, 137, 512, 999]) {
      const pos = growTree(seed).geometry.getAttribute("position");
      let low = Infinity;
      for (let i = 0; i < pos.count; i++) low = Math.min(low, pos.getY(i));
      expect(low).toBe(0);
    }
  });

  it("a des rameaux où accrocher les phrases, et une hauteur raisonnable", () => {
    for (const seed of [1, 20, 137, 512, 999]) {
      const tree = growTree(seed);
      expect(tree.twigs.length).toBeGreaterThan(30);
      tree.geometry.computeBoundingBox();
      const top = tree.geometry.boundingBox?.max.y ?? 0;
      expect(top).toBeGreaterThan(3);
      expect(top).toBeLessThan(8);
    }
  });

  it("une bande pend à la verticale, face vers l'extérieur, sans toucher le sol", () => {
    const { twigs } = growTree(20);
    const r = rand(7);
    for (const len of [0.15, 0.5, 1.5]) {
      for (let k = 0; k < 20; k++) {
        const h = hangPoint(twigs, len, r);
        const down = new THREE.Vector3(1, 0, 0).applyQuaternion(h.quat);
        expect(down.y).toBeCloseTo(-1, 5);
        const face = new THREE.Vector3(0, 0, 1).applyQuaternion(h.quat);
        expect(face.y).toBeCloseTo(0, 5);
        expect(face.dot(new THREE.Vector3(h.pos.x, 0, h.pos.z).normalize())).toBeGreaterThan(0.75);
        expect(h.pos.y - len).toBeGreaterThan(0.1);
      }
    }
  });

  it("texte haut : une ou deux branches montent pour une bande de 7,2 m, le reste de l'arbre ne change pas", () => {
    for (const seed of [1, 20, 137, 512, 999]) {
      const base = growTree(seed);
      const { reach, limbs } = treeReach(base, [0.5, 1, 7.2]);
      expect(reach).toBeCloseTo(7.35, 5);
      expect(limbs).toBe(1);
      const tall = growTree(seed, reach, limbs);
      const a = base.geometry.getAttribute("position");
      const b = tall.geometry.getAttribute("position");
      expect(b.count).toBeGreaterThan(a.count);
      expect(Array.from(b.array.slice(0, a.array.length))).toEqual(Array.from(a.array));
      expect(tall.fork).toBe(base.fork);
      const r = rand(seed);
      for (let k = 0; k < 20; k++) expect(hangPoint(tall.twigs, 7.2, r).pos.y - 7.2).toBeGreaterThan(0.1);
      // Une phrase courte ne monte pas sur la branche haute.
      const top = Math.max(...base.twigs.map((t) => t.curve.getPointAt(1).y));
      for (let k = 0; k < 40; k++) expect(hangPoint(tall.twigs, 0.5, r).pos.y).toBeLessThan(top + 0.2);
    }
    expect(treeReach(growTree(20), [0.8, 1.2])).toEqual({ reach: 0, limbs: 0 });
  });
});
