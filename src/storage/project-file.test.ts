import { describe, expect, it } from "vitest";
import { pickProjectFile, projectFileName } from "./project-file.ts";

describe("fichier de projet .ar", () => {
  it("tire un nom de fichier sûr du nom du projet", () => {
    expect(projectFileName("Mon expérience AR")).toBe("Mon expérience AR.ar");
    expect(projectFileName('Affiche : "été" / 2026?')).toBe("Affiche été 2026.ar");
    expect(projectFileName("Fin.. ")).toBe("Fin.ar");
    expect(projectFileName("   ")).toBe("Projet.ar");
    expect(projectFileName("CON")).toBe("Projet.ar");
    expect(projectFileName(".cache")).toBe("Projet.ar");
    expect(projectFileName("x".repeat(80))).toBe(`${"x".repeat(60)}.ar`);
  });

  it("choisit le .ar le plus récent, sinon l'ancien project.json", () => {
    expect(pickProjectFile([{ name: "project.json", modified: 9 }])).toBe("project.json");
    expect(
      pickProjectFile([
        { name: "project.json", modified: 9 },
        { name: "Ancien.ar", modified: 1 },
        { name: "Récent.AR", modified: 5 },
        { name: ".ar", modified: 8 },
      ]),
    ).toBe("Récent.AR");
    expect(pickProjectFile([{ name: "thumb.jpg", modified: 1 }])).toBeNull();
  });
});
