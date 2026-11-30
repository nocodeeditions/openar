// Cartel du projet : ce que le visiteur lit en touchant le bouton « i » du lecteur (titre, auteurs, année, promo,
// Instagram, site web, description, crédits). Saisi à la création du projet et modifiable depuis l'accueil ; publié avec
// le projet (scene.json) et, sans la description ni les crédits, dans la liste des projets de la cible (projects.json),
// où l'annuaire le lira.
// Miniature : la vue 3D (automatique), l'image cible d'un projet en suivi d'image ou une image importée, en 4:3 ou
// carrée ; fabriquée à la publication (editor/cover.ts), elle sert à la liste « World », au cartel et à l'annuaire.
// Titre, au moins un auteur et l'année sont obligatoires ; la promo aussi quand le thème la demande (« card.promo » de
// theme.json). Pour publier,
// il faut en plus l'accord des auteurs (leurs noms et leurs comptes deviennent publics).

export const PROMOS = ["MMI1", "MMI2", "MMI3", "Enseignant", "Ancien étudiant"] as const;
export type Promo = (typeof PROMOS)[number];
export const MAX_AUTHORS = 8;
export const NAME_MAX = 80;
export const DESCRIPTION_MAX = 300;
export const CREDITS_MAX = 500;
export const YEAR_MIN = 1990;
export const YEAR_MAX = 2100;

/** D'où vient la miniature : capture de la vue 3D, image cible (suivi d'image) ou image importée. */
export const COVER_SOURCES = ["auto", "target", "image"] as const;
export type CoverSource = (typeof COVER_SOURCES)[number];
/** Format de la miniature : paysage 4:3 ou carré. */
export const COVER_SHAPES = ["landscape", "square"] as const;
export type CoverShape = (typeof COVER_SHAPES)[number];

export interface CardCover {
  source: CoverSource;
  shape: CoverShape;
}

export interface CardAuthor {
  name: string;
  /** Pseudo Instagram, sans « @ ». */
  instagram?: string;
}

export interface ProjectCard {
  /** Projet de groupe (plusieurs auteurs) ou personnel (un seul). */
  group: boolean;
  authors: CardAuthor[];
  /** Année civile du projet. */
  year?: number;
  /** Niveau des étudiants (thèmes qui la demandent seulement). */
  promo?: Promo;
  /** Site web (https). */
  website?: string;
  /** Courte description, la note d'intention. */
  description?: string;
  /** Musiques, modèles 3D, images d'autres auteurs. */
  credits?: string;
  /** Accord des auteurs pour que ces informations (et la miniature) soient publiées avec le projet. */
  consent?: boolean;
  /** Miniature ; absente : réglage par défaut (image cible s'il y en a une, sinon vue 3D ; 4:3). */
  cover?: CardCover;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
/** Texte sur plusieurs lignes (description, crédits) : espaces en trop retirés, retours à la ligne gardés. */
const longText = (v: unknown, max: number): string =>
  typeof v === "string"
    ? v
        .split("\n")
        .map((l) => l.trim().replace(/\s+/g, " "))
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, max)
    : "";

export const isPromo = (v: unknown): v is Promo => PROMOS.some((p) => p === v);
export const yearOk = (y: number): boolean => Number.isInteger(y) && y >= YEAR_MIN && y <= YEAR_MAX;

/**
 * Pseudo Instagram à partir de ce qu'on a saisi (« @pseudo », « pseudo » ou l'adresse du profil) ; "" s'il est vide
 * ou invalide (lettres, chiffres, points et soulignés, 30 caractères au plus).
 */
export function cleanInstagram(s: string): string {
  const v = s
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(v) ? v : "";
}

export const instagramUrl = (pseudo: string): string => `https://www.instagram.com/${encodeURIComponent(pseudo)}/`;

/** Adresse d'un site web, complétée en https:// si besoin ; null si elle n'est pas valide (ou pas en https). */
export function cleanWebsite(s: string): string | null {
  const v = s.trim();
  if (!v) return "";
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    return u.protocol === "https:" && u.hostname.includes(".") ? u.href : null;
  } catch {
    return null;
  }
}

/** Lit un cartel (fichier .ar, scene.json, projects.json) ; les champs invalides sont ignorés. */
export function parseCard(raw: unknown): ProjectCard | undefined {
  if (!isObj(raw)) return undefined;
  const authors = (Array.isArray(raw.authors) ? raw.authors : []).flatMap((a): CardAuthor[] => {
    if (!isObj(a)) return [];
    const name = text(a.name, NAME_MAX);
    if (!name) return [];
    const instagram = cleanInstagram(typeof a.instagram === "string" ? a.instagram : "");
    return [instagram ? { name, instagram } : { name }];
  });
  const card: ProjectCard = { group: raw.group === true, authors: authors.slice(0, MAX_AUTHORS) };
  if (typeof raw.year === "number" && yearOk(raw.year)) card.year = raw.year;
  if (isPromo(raw.promo)) card.promo = raw.promo;
  const website = cleanWebsite(typeof raw.website === "string" ? raw.website : "");
  if (website) card.website = website;
  const description = longText(raw.description, DESCRIPTION_MAX);
  if (description) card.description = description;
  const credits = longText(raw.credits, CREDITS_MAX);
  if (credits) card.credits = credits;
  if (raw.consent === true) card.consent = true;
  const cover = isObj(raw.cover) ? raw.cover : null;
  const source = COVER_SOURCES.find((x) => x === cover?.source);
  if (source) card.cover = { source, shape: COVER_SHAPES.find((x) => x === cover?.shape) ?? "landscape" };
  return card;
}

/** Ce que la liste des projets de la cible garde du cartel : ni la description, ni les crédits, ni l'accord. */
export function publicCard(c: ProjectCard): ProjectCard {
  const out: ProjectCard = { group: c.group, authors: c.authors.map((a) => ({ ...a })) };
  if (c.year !== undefined) out.year = c.year;
  if (c.promo) out.promo = c.promo;
  if (c.website) out.website = c.website;
  if (c.cover) out.cover = { ...c.cover };
  return out;
}

/** « Léa », « Léa et Tom », « Léa, Tom et Inès ». */
export function authorsLabel(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} et ${names[names.length - 1] ?? ""}`;
}

/** Ligne courte sous le titre (liste « World », annuaire) : « Léa et Tom · 2026 · MMI2 ». */
export function cardByline(c: ProjectCard | undefined): string {
  if (!c) return "";
  return [authorsLabel(c.authors.map((a) => a.name)), c.year ? String(c.year) : "", c.promo ?? ""].filter(Boolean).join(" · ");
}

/**
 * Ce qui manque pour créer ou publier le projet (vide : tout est là). `promo` : la promo est demandée ; `publish` :
 * l'accord des auteurs aussi.
 */
export function cardProblems(name: string, c: ProjectCard | undefined, opts: { promo: boolean; publish: boolean }): string[] {
  const out: string[] = [];
  if (!name.trim()) out.push("le titre du projet");
  if (!c || c.authors.length === 0) out.push(c?.group ? "au moins un auteur" : "l'auteur");
  if (c?.year === undefined) out.push("l'année");
  if (opts.promo && !c?.promo) out.push("le profil");
  if (opts.publish && c?.consent !== true) out.push("l'accord pour publier ces informations");
  return out;
}

/** Phrase pour les champs manquants : « Il manque l'auteur et l'année. » */
export function missingSentence(items: readonly string[]): string {
  return items.length ? `Il manque ${authorsLabel(items)}.` : "";
}
