import { describe, expect, it } from "vitest";
import { cardByline, cardProblems, cleanInstagram, cleanWebsite, parseCard, publicCard } from "./card.ts";
import { newProject, parseProject, setProjectCard } from "./model.ts";

describe("cartel du projet", () => {
  it("nettoie le pseudo Instagram et le site web", () => {
    expect(cleanInstagram("@lea.martin_")).toBe("lea.martin_");
    expect(cleanInstagram("https://www.instagram.com/lea.martin/?hl=fr")).toBe("lea.martin");
    expect(cleanInstagram("léa martin")).toBe("");
    expect(cleanWebsite("lea-martin.fr")).toBe("https://lea-martin.fr/");
    expect(cleanWebsite("http://lea-martin.fr")).toBeNull();
    expect(cleanWebsite("pas un site")).toBeNull();
    expect(cleanWebsite("  ")).toBe("");
  });

  it("lit un cartel : 8 auteurs au plus, promo et année vérifiées", () => {
    const authors = Array.from({ length: 10 }, (_, i) => ({ name: `Auteur ${i + 1}`, instagram: i === 0 ? "@premier" : "mauvais pseudo!" }));
    const c = parseCard({ group: true, authors, year: 2026, promo: "MMI2", website: "https://exemple.fr", consent: true });
    expect(c?.authors).toHaveLength(8);
    expect(c?.authors[0]).toEqual({ name: "Auteur 1", instagram: "premier" });
    expect(c?.authors[1]).toEqual({ name: "Auteur 2" });
    expect(c).toMatchObject({ group: true, year: 2026, promo: "MMI2", website: "https://exemple.fr/", consent: true });
    expect(parseCard({ authors: [{ name: "Léa" }], year: 26, promo: "MMI4" })).toEqual({ group: false, authors: [{ name: "Léa" }] });
  });

  it("dit ce qui manque pour créer ou publier (promo si le thème la demande)", () => {
    const c = parseCard({ authors: [{ name: "Léa" }], year: 2026 });
    expect(cardProblems("Expo", c, { promo: false, publish: false })).toEqual([]);
    expect(cardProblems("Expo", c, { promo: true, publish: false })).toEqual(["le profil"]);
    expect(cardProblems("Expo", c, { promo: false, publish: true })).toEqual(["l'accord pour publier ces informations"]);
    expect(cardProblems(" ", undefined, { promo: false, publish: false })).toEqual(["le titre du projet", "l'auteur", "l'année"]);
  });

  it("garde le cartel dans le projet ; l'auteur suit la liste des auteurs", () => {
    const p = newProject("Expo");
    setProjectCard(p, { group: true, authors: [{ name: "Léa" }, { name: "Tom", instagram: "tom" }, { name: "Inès" }], year: 2026, promo: "MMI3", description: "Une\n\n\n\nphrase", consent: true });
    expect(p.author).toBe("Léa, Tom et Inès");
    const back = parseProject(JSON.parse(JSON.stringify(p)));
    expect(back.card?.authors[1]).toEqual({ name: "Tom", instagram: "tom" });
    expect(back.card?.description).toBe("Une\n\nphrase");
    expect(cardByline(back.card)).toBe("Léa, Tom et Inès · 2026 · MMI3");
    // Publié dans projects.json : ni la description, ni les crédits, ni l'accord.
    expect(back.card ? publicCard(back.card) : null).toEqual({ group: true, authors: [{ name: "Léa" }, { name: "Tom", instagram: "tom" }, { name: "Inès" }], year: 2026, promo: "MMI3" });
  });
});
