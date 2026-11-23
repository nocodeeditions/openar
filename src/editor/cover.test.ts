import { describe, expect, it } from "vitest";
import { parseCard } from "../core/card.ts";
import { newProject, setProjectCard } from "../core/model.ts";
import { coverOf, targetImage } from "./cover.ts";

describe("miniature du projet", () => {
  it("lit la miniature du cartel (source et format)", () => {
    expect(parseCard({ authors: [{ name: "Léa" }], cover: { source: "image", shape: "square" } })?.cover).toEqual({ source: "image", shape: "square" });
    expect(parseCard({ authors: [{ name: "Léa" }], cover: { source: "image", shape: "rond" } })?.cover).toEqual({ source: "image", shape: "landscape" });
    expect(parseCard({ authors: [{ name: "Léa" }], cover: { source: "dessin" } })?.cover).toBeUndefined();
  });

  it("prend l'image cible par défaut pour un projet en suivi d'image, sinon la vue 3D", () => {
    const p = newProject("Expo");
    expect(coverOf(p)).toEqual({ source: "auto", shape: "landscape" });
    p.assets.push({ id: 5, name: "affiche", file: "affiche.jpg", kind: "Image", target: "affiche.mind" });
    const s = p.scenes[0];
    if (!s) throw new Error("scène");
    s.anchor = "Image";
    s.anchor_image = 5;
    expect(targetImage(p)?.file).toBe("affiche.jpg");
    expect(coverOf(p)).toEqual({ source: "target", shape: "landscape" });
    setProjectCard(p, { group: false, authors: [{ name: "Léa" }], cover: { source: "image", shape: "square" } });
    expect(coverOf(p)).toEqual({ source: "image", shape: "square" });
    // Image cible choisie, puis la scène n'est plus ancrée sur une image : la vue 3D, au même format.
    setProjectCard(p, { group: false, authors: [{ name: "Léa" }], cover: { source: "target", shape: "square" } });
    s.anchor = "Horizontal";
    expect(coverOf(p)).toEqual({ source: "auto", shape: "square" });
  });
});
