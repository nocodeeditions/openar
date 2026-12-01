// Thèmes de l'éditeur (« Templates » dans l'appli) : un seul éditeur et un seul lecteur, plusieurs habillages (nom,
// logo, couleurs, polices, pied de page), chacun dans son dossier themes/<id>/ (voir themes/README.md). Le cœur n'en
// nomme aucun : la liste vient des dossiers présents à la construction.
// Le thème vient de l'adresse quand un thème la réclame (« host » de theme.json) et la réserve (« hostOnly », vrai par
// défaut : les autres thèmes y sont fermés). Sinon « ?template=<id> » le choisit et ce navigateur s'en souvient (de quoi
// essayer un thème avant que son adresse existe), à défaut le thème de l'adresse, puis le thème par défaut.
// Le serveur fait le même choix pour le manifeste et les icônes (server/main.ts, d'après dist/themes.json). Les pages
// publiées gardent le thème de l'éditeur qui a créé le projet (`themePage`).

import { byOrder, checkThemes, parseTheme, themeChain, type ThemeManifest } from "./manifest.ts";

export type { ThemeManifest } from "./manifest.ts";

const raw = import.meta.glob<unknown>("../../themes/*/theme.json", { eager: true, import: "default" });

/** Tous les thèmes, dans l'ordre des listes. */
export const THEMES: readonly ThemeManifest[] = (() => {
  const all = Object.entries(raw).map(([file, data]) => parseTheme(/themes\/([^/]+)\/theme\.json$/.exec(file)?.[1] ?? "", data));
  checkThemes(all);
  return all.sort(byOrder);
})();

const fallback = (): ThemeManifest => {
  const t = THEMES.find((x) => x.default) ?? THEMES[0];
  if (!t) throw new Error("themes/ : aucun thème");
  return t;
};
export const DEFAULT_THEME: ThemeManifest = fallback();

export const themeById = (id: string | undefined): ThemeManifest | undefined => THEMES.find((t) => t.id === id);

const STORE = "ar:template";

/** Thème d'une adresse (« host ») ; null si aucun thème ne la réclame. */
export function themeOfHost(host: string): ThemeManifest | null {
  return THEMES.find((t) => t.host !== null && new RegExp(t.host, "i").test(host)) ?? null;
}

/** Thème de l'adresse de cet éditeur ; null si aucun ne la réclame. */
const HOST_THEME: ThemeManifest | null = typeof location === "undefined" ? null : themeOfHost(location.hostname);

/** Template au choix ici : un template réservé (« private ») ne s'ouvre qu'à son adresse. */
export const themeAllowed = (t: ThemeManifest): boolean => !t.private || t === HOST_THEME;

const allowedById = (id: string | null | undefined): ThemeManifest | undefined => {
  const t = themeById(id ?? undefined);
  return t && themeAllowed(t) ? t : undefined;
};

function detect(): ThemeManifest {
  if (typeof location === "undefined") return DEFAULT_THEME;
  if (HOST_THEME?.hostOnly) return HOST_THEME;
  const asked = allowedById(new URLSearchParams(location.search).get("template"));
  try {
    if (asked) localStorage.setItem(STORE, asked.id);
    const saved = allowedById(localStorage.getItem(STORE));
    if (saved) return saved;
  } catch {
    // stockage indisponible : seul le paramètre de l'adresse compte
  }
  return asked ?? HOST_THEME ?? DEFAULT_THEME;
}

/** Thème de cet éditeur. */
export const THEME: ThemeManifest = detect();

/** Vrai si l'adresse réserve le thème (« hostOnly ») : les autres sont fermés, avec un cadenas dans les réglages. */
export const THEME_LOCKED = HOST_THEME?.hostOnly === true;

/** Thèmes appliqués (la base d'abord, le thème lui-même en dernier), sans le thème par défaut qui n'ajoute rien. */
export const appliedThemes = (t: ThemeManifest = THEME): ThemeManifest[] => themeChain(t, THEMES).filter((x) => !x.default);

/** Change de thème (onglet Templates des réglages) : retenu par ce navigateur, l'appli se recharge. */
export function switchTheme(id: string): void {
  const url = new URL(location.href);
  url.searchParams.set("template", id);
  location.assign(url.toString());
}

/** Fichier du thème (dist/<id>/, copié de themes/<id>/public/), relatif à la page de l'éditeur. */
export const themeFile = (name: string, t: ThemeManifest = THEME): string => (t.files ? `./${t.id}/${name}` : `./${name}`);

/**
 * Habille la page de l'éditeur : attributs lus par les styles (data-template : le thème ; data-theme : lui et ceux qu'il
 * reprend, pour les sélecteurs [data-theme~=<id>]), titre, couleur du navigateur, icônes, polices.
 */
export function applyTheme(t: ThemeManifest = THEME): void {
  const html = document.documentElement;
  const chain = appliedThemes(t);
  html.dataset.template = t.id;
  if (chain.length) html.dataset.theme = chain.map((c) => c.id).join(" ");
  else delete html.dataset.theme;
  document.title = t.name;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.themeColor);
  if (t.files) {
    // Onglet : le dessin sur fond transparent (favicon.svg) ; icon.svg reste pour l'appli installée.
    document.querySelector('link[rel="icon"]')?.setAttribute("href", themeFile("favicon.svg", t));
    document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute("href", themeFile("icon-192.png", t));
  }
  for (const c of chain) {
    if (!c.fonts.length) continue;
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = `./${c.id}/fonts.css`;
    document.head.append(css);
  }
}

/** Thème d'un projet : celui de l'éditeur qui l'a créé, à défaut celui de cet éditeur. */
export const projectTheme = (p: { template?: string }): ThemeManifest => themeById(p.template) ?? THEME;

/** Page du lecteur (index.html du lecteur) au thème donné : attribut lu par src/viewer/index.html. */
export function themePage(html: string, t: ThemeManifest = THEME): string {
  return html.replace(/<html\b/, `<html data-template="${t.id}"`);
}
