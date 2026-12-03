import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { growTree, hangPoint, liftTree, treeLift, treeTop } from "./tree.ts";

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

  it("texte haut : le tronc s'allonge et même une bande de 7,2 m pend sans toucher le sol ; le pied ne bouge pas", () => {
    for (const seed of [1, 20, 137, 512, 999]) {
      const tree = growTree(seed);
      const top = treeTop(tree);
      const low = (t: typeof tree) => {
        const pos = t.geometry.getAttribute("position");
        const out: number[] = [];
        for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.5) out.push(pos.getY(i));
        return out;
      };
      const foot = low(tree);
      const lift = treeLift(tree, 7.2);
      expect(lift).toBeGreaterThan(1.5);
      liftTree(tree, lift);
      expect(treeTop(tree)).toBeCloseTo(top + lift, 3);
      expect(low(tree)).toEqual(foot);
      const r = rand(seed);
      for (let k = 0; k < 20; k++) expect(hangPoint(tree.twigs, 7.2, r).pos.y - 7.2).toBeGreaterThan(0.1);
    }
    expect(treeLift(growTree(20), 0.8)).toBe(0);
  });
});
