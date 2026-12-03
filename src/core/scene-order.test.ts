// Ordre des scènes (glisser-déposer des onglets de l'éditeur).
import { describe, expect, it } from "vitest";
import { moveScene, newAction, newId, newProject, newTrigger, type Project } from "./model.ts";

function threeScenes(): Project {
  const p = newProject("Ordre");
  const first = p.scenes[0];
  if (!first) throw new Error("scène manquante");
  for (const name of ["Deux", "Trois"]) p.scenes.push({ ...first, id: newId(p), name, nodes: [], behaviors: [], geo: [...first.geo] });
  return p;
}
const names = (p: Project) => p.scenes.map((s) => s.name);

describe("ordre des scènes", () => {
  it("déplace une scène et garde les autres dans l'ordre", () => {
    const p = threeScenes();
    const last = p.scenes[2]?.id ?? -1;
    expect(moveScene(p, last, 0)).toBe(true);
    expect(names(p)).toEqual(["Trois", "Scène 1", "Deux"]);
    const first = p.scenes[0]?.id ?? -1;
    expect(moveScene(p, first, 99)).toBe(true);
    expect(names(p)).toEqual(["Scène 1", "Deux", "Trois"]);
  });

  it("ne change rien pour une scène inconnue ou déjà à sa place", () => {
    const p = threeScenes();
    expect(moveScene(p, 12345, 0)).toBe(false);
    expect(moveScene(p, p.scenes[1]?.id ?? -1, 1)).toBe(false);
    expect(names(p)).toEqual(["Scène 1", "Deux", "Trois"]);
  });

  it("garde les actions « Changer de scène » sur la même scène", () => {
    const p = threeScenes();
    const target = p.scenes[2]?.id ?? -1;
    const a = { ...newAction("ChangeScene"), scene: target };
    p.scenes[0]?.behaviors.push({ id: newId(p), name: "B", owner: 0, enabled: true, trigger: newTrigger("Start"), actions: [a], repeat: 1 });
    moveScene(p, target, 0);
    expect(p.scenes.find((s) => s.behaviors.length > 0)?.behaviors[0]?.actions[0]?.scene).toBe(target);
  });
});
