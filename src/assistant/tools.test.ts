import { describe, expect, it } from "vitest";
import { newProject, type Project } from "../core/model.ts";
import { runTool, ToolInputError, TOOLS } from "./tools.ts";

/** Exécute un outil et renvoie l'id annoncé dans le résultat (« Objet 5 ajouté… »). */
function run(p: Project, name: string, input: unknown): { id: number; label: string } {
  const out = runTool(p, p.scenes[0]?.id ?? 0, name, input);
  return { id: Number(/(\d+)/.exec(out.result)?.[1] ?? 0), label: out.label };
}

describe("assistant IA : outils", () => {
  it("décrit chaque outil avec un nom valide pour l'API", () => {
    for (const t of TOOLS) {
      expect(t.name).toMatch(/^[a-z_]{1,64}$/);
      expect(t.description.length).toBeGreaterThan(20);
    }
  });

  it("ajoute une forme, la modifie et lui donne un comportement", () => {
    const p = newProject("Essai");
    const cube = run(p, "add_object", { kind: "shape", shape: "Cube", pos: [0, 0.5, 0], color: [300, -5, 10] });
    const scene = p.scenes[0];
    expect(scene?.nodes[0]).toMatchObject({ id: cube.id, name: "Cube", pos: [0, 0.5, 0], color: [255, 0, 10] });

    run(p, "update_object", { object: cube.id, scale: [2, 0, 2], visible: false });
    expect(scene?.nodes[0]?.scale).toEqual([2, 0.01, 2]);
    expect(scene?.nodes[0]?.visible).toBe(false);

    const b = run(p, "add_behavior", {
      object: cube.id,
      trigger: { kind: "Tap" },
      actions: [{ kind: "Spin", duration: 2, count: 0 }, { kind: "Show", with_previous: true }],
    });
    const beh = scene?.behaviors[0];
    expect(beh?.id).toBe(b.id);
    expect(beh?.trigger.kind).toBe("Tap");
    expect(beh?.actions.map((a) => [a.kind, a.duration, a.count, a.with_previous])).toEqual([
      ["Spin", 2, 0, false],
      ["Show", 0.5, 1, true],
    ]);

    run(p, "delete_object", { object: cube.id });
    expect(scene?.nodes).toEqual([]);
    expect(scene?.behaviors).toEqual([]);
  });

  it("gère les scènes et refuse les entrées invalides sans rien casser", () => {
    const p = newProject("Essai");
    const s = run(p, "add_scene", { name: "Mur", anchor: "Vertical" });
    expect(p.scenes.map((x) => x.anchor)).toEqual(["Horizontal", "Vertical"]);
    run(p, "update_scene", { scene: s.id, anchor: "Geo", geo: [48.85, 2.35], geo_radius: 2 });
    expect(p.scenes[1]).toMatchObject({ anchor: "Geo", geo: [48.85, 2.35], geo_radius: 5 });

    expect(() => runTool(p, 1, "add_object", { kind: "shape", shape: "Étoile" })).toThrow(ToolInputError);
    expect(() => runTool(p, 1, "add_object", { kind: "asset", asset: 999 })).toThrow(/999/);
    expect(() => runTool(p, 1, "update_object", { object: 42 })).toThrow(/42/);
    expect(() => runTool(p, 1, "add_behavior", { object: 1, trigger: {}, actions: [] })).toThrow(ToolInputError);
    expect(() => runTool(p, 1, "outil_inconnu", {})).toThrow(/inconnu/);

    run(p, "delete_scene", { scene: s.id });
    expect(() => runTool(p, 1, "delete_scene", { scene: 1 })).toThrow(/dernière/);
  });

  it("lit le projet avec les ids dont le modèle a besoin", () => {
    const p = newProject("Expo");
    run(p, "add_object", { kind: "text", text: "Bonjour" });
    const out = runTool(p, 1, "get_project", {});
    const data: unknown = JSON.parse(out.result);
    expect(data).toMatchObject({ name: "Expo", shown_scene: 1, scenes: [{ id: 1, objects: [{ kind: "texte « Bonjour »" }] }] });
  });
});
