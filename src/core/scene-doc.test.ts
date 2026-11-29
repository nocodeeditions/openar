import { describe, expect, it } from "vitest";
import { readSceneHeader, SCENE_VERSION, sceneHeader, sceneRefusal } from "./scene-doc.ts";

const project = (template?: string) => ({ name: "P", scenes: [], ...(template ? { template } : {}) });

describe("en-tête de scene.json", () => {
  it("lit l'en-tête écrit par l'éditeur", () => {
    const raw = { ...sceneHeader("alpha"), fit_size: 1, project: project("alpha") };
    expect(readSceneHeader(raw, "ar")).toEqual({ version: SCENE_VERSION, template: "alpha" });
  });

  it("ancien scene.json sans en-tête : version 0, template du projet ou par défaut", () => {
    expect(readSceneHeader({ fit_size: 1, project: project("beta") }, "ar")).toEqual({ version: 0, template: "beta" });
    expect(readSceneHeader({ fit_size: 1, project: project() }, "ar")).toEqual({ version: 0, template: "ar" });
  });

  it("refuse ce qui n'est pas un scene.json", () => {
    expect(readSceneHeader({ projects: [] }, "ar")).toBeNull();
    expect(readSceneHeader({ format: "autre", version: 1 }, "ar")).toBeNull();
    expect(readSceneHeader("texte", "ar")).toBeNull();
  });

  it("le lecteur d'un template n'ouvre que les projets de ce template, dans un format qu'il connaît", () => {
    const alpha = { ...sceneHeader("alpha"), project: project("alpha") };
    expect(sceneRefusal(alpha, "alpha", "ar")).toBe("");
    expect(sceneRefusal(alpha, "beta", "ar")).toMatch(/autre template/);
    expect(sceneRefusal({ ...alpha, version: SCENE_VERSION + 1 }, "alpha", "ar")).toMatch(/plus récente/);
    expect(sceneRefusal({ nothing: true }, "alpha", "ar")).toMatch(/ne mène pas/);
    expect(sceneRefusal({ project: project() }, "ar", "ar")).toBe("");
  });
});
