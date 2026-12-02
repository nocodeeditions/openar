import { describe, expect, it } from "vitest";
import { parsePhotos, parseViewer } from "./model.ts";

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

describe("Réglages du lecteur", () => {
  it("menu des scènes et bouton de retour https", () => {
    expect(parseViewer({ scenes: true, back: { url: "https://exemple.fr/ar", label: "Exemple" } })).toEqual({ scenes: true, back: { url: "https://exemple.fr/ar", label: "Exemple" } });
    expect(parseViewer({ back: { url: "javascript:alert(1)", label: "x" } })).toBeNull();
    expect(parseViewer({ back: { url: "https://exemple.fr" } })?.back?.label).toBe("exemple.fr");
    expect(parseViewer({ scenes: "oui" })).toBeNull();
  });
});
