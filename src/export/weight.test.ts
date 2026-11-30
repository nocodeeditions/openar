import { describe, expect, it } from "vitest";
import { fileWeightWarning, projectWeight, projectWeightError, WEIGHT } from "./weight.ts";

const MB = 1024 * 1024;
const file = (path: string, bytes: number) => ({ path, data: new Blob([new Uint8Array(bytes)]) });

describe("poids d'un projet", () => {
  it("compte la scène et ses médias, pas le lecteur ni la version Quick Look", () => {
    const files = [file("scene.json", 1000), file("assets/robot.glb", 2 * MB), file("scene.usdz", 5 * MB), file("viewer.js", 3 * MB)];
    expect(projectWeight(files)).toBe(1000 + 2 * MB);
  });

  it("laisse partir un projet sous le seuil", () => {
    expect(projectWeightError([file("assets/a.glb", WEIGHT.projectMax - 10)])).toBe("");
  });

  it("refuse un projet trop lourd et nomme ses fichiers les plus lourds", () => {
    const msg = projectWeightError([file("scene.json", 100), file("assets/robot.glb", 48 * MB), file("assets/fond.jpg", 2 * MB)]);
    expect(msg).toContain("50 Mo");
    expect(msg).toContain("robot.glb (48 Mo)");
    expect(msg.indexOf("robot.glb")).toBeLessThan(msg.indexOf("fond.jpg"));
  });

  it("alerte pour un fichier de plus de 10 Mo seulement", () => {
    expect(fileWeightWarning("a.mp4", 9 * MB)).toBe("");
    expect(fileWeightWarning("a.mp4", 12 * MB)).toContain("a.mp4 pèse 12 Mo");
  });
});
