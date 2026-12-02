import { describe, expect, it } from "vitest";
import { parsePhotos } from "./model.ts";

describe("Réglage des photos du projet", () => {
  it("garde le format carré et l'envoi à un site https", () => {
    expect(parsePhotos({ square: true, post: { url: "https://exemple.fr/api/photos", name: "Exemple" } })).toEqual({
      square: true,
      post: { url: "https://exemple.fr/api/photos", name: "Exemple" },
    });
  });

  it("refuse une adresse non https, et donne le nom du site à défaut", () => {
    expect(parsePhotos({ post: { url: "http://exemple.fr/photos", name: "X" } })).toBeNull();
    expect(parsePhotos({ post: { url: "javascript:alert(1)", name: "X" } })).toBeNull();
    expect(parsePhotos({ post: { url: "https://exemple.fr/photos" } })?.post?.name).toBe("exemple.fr");
  });

  it("rien à garder : format de l'écran, pas d'envoi", () => {
    expect(parsePhotos(undefined)).toBeNull();
    expect(parsePhotos({ square: false })).toBeNull();
    expect(parsePhotos({ square: "oui" })).toBeNull();
  });
});
