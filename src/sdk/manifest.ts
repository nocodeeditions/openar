// Fiche d'un thème (themes/<id>/theme.json) : des données seulement, lues par l'éditeur (src/sdk/themes.ts), par la
// construction (build/themes.ts) et, sous forme réduite, par le serveur (dist/themes.json) et le lecteur
// (runtime/themes/<id>/theme.json). Aucun code dans un thème : polices déclarées ici (téléchargées et vérifiées à la
// construction), icônes dessinées d'après public/icon.svg, styles dans editor.css et viewer.css.
// Ce module ne dépend ni du navigateur ni de Node.

export interface ThemeFont {
  /** Nom de la famille dans les styles (« Jost »). */
  family: string;
  /** Graisses couvertes par le fichier (police variable : « 100 900 »). */
  weights: string;
  /** Adresse du fichier .woff2, version figée. */
  url: string;
  /** Empreinte SHA-256 attendue du fichier (hexadécimal). */
  sha256: string;
  /** Adresse de la licence, copiée à côté de la police. */
  license: string;
  /** Nom du fichier .woff2 dans le dossier du thème. */
  file: string;
}

export interface ThemeFooter {
  href: string;
  /** Logo (dans public/ du thème). */
  logo: string;
  alt: string;
  /** Mention à côté du logo (vide : le logo seul). */
  text: string;
}

export interface ThemeManifest {
  /** Nom du dossier : minuscules, chiffres et tirets. */
  id: string;
  /** Nom dans Réglages › Templates et dans l'aide. */
  label: string;
  /** Phrase de Réglages › Templates et de l'aide. */
  description: string;
  /** Rang dans les listes (petit d'abord). */
  order: number;
  /** Thème de l'éditeur quand rien d'autre n'est choisi (un seul). */
  default: boolean;
  /** Thème dont celui-ci reprend les styles et les polices (les siens s'y ajoutent) ; null : aucun. */
  extends: string | null;
  /** Adresse de ce thème : expression régulière sur le nom d'hôte (« ^demo\\. ») ; null : aucune. */
  host: string | null;
  /**
   * À son adresse, seul ce thème est accessible (les autres sont fermés, avec un cadenas dans Réglages › Templates) ;
   * faux : l'adresse ouvre sur ce thème et les autres restent au choix. Toujours faux sans « host ».
   */
  hostOnly: boolean;
  /**
   * Template réservé : il ne s'ouvre qu'à son adresse, où le serveur demande son mot de passe (empreinte dans
   * themes/<id>/password.json, scripts/mot-de-passe.mjs) avant de servir l'éditeur (server/main.ts) ; ailleurs, il n'est ni proposé ni accepté par « ?template= ». Toujours faux sans
   * « host ». Le lecteur et les liens de test de son adresse restent publics.
   */
  private: boolean;
  /** Nom de l'appli (onglet, écran d'accueil du téléphone). */
  name: string;
  /** Phrase d'accroche de l'accueil (« \n » : retour à la ligne). */
  tagline: string;
  /** Couleur de la barre du navigateur. */
  themeColor: string;
  /** Le thème a ses propres icônes (public/icon.svg, public/favicon.svg) ; faux : celles de l'appli. */
  files: boolean;
  /** Logo complet de l'accueil (dans public/) et son texte ; null : l'icône et le nom. */
  logo: { file: string; alt: string } | null;
  footer: ThemeFooter | null;
  fonts: ThemeFont[];
  /** Vue 3D de l'éditeur : fond et quadrillage (carreaux de 25 cm, puis mètres ; trait central, autres traits). */
  viewport: { clear: number; cells: readonly [number, number]; meters: readonly [number, number] };
  /** Plugins intégrés activés d'office avec ce thème (identifiants de plugin.json). */
  plugins: string[];
  /** Cartel du projet (src/core/card.ts) : la promo est demandée (et obligatoire) avec ce thème. */
  card: { promo: boolean };
  /**
   * Catalogue des projets de ce thème (docs/catalogue.md) : adresse de son API (https, terminée par « / ») ; null : pas
   * de catalogue. Jamais hérité (« extends ») : chaque template a son propre canal.
   */
  catalogue: string | null;
  /**
   * Lecteur du thème (/lecteur/) installé comme une appli : son nom sur l'écran d'accueil (par défaut celui du thème).
   * Son icône est public/reader-icon.svg (à défaut public/icon.svg). Jamais hérité.
   */
  reader: { name: string };
}

export const THEME_ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const FILE = /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9]+)+$/;
const PLUGIN_ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Lit une fiche theme.json ; une fiche fautive arrête la construction (message avec le nom du thème). */
export function parseTheme(id: string, raw: unknown): ThemeManifest {
  const fail = (msg: string): never => {
    throw new Error(`themes/${id}/theme.json : ${msg}`);
  };
  if (!THEME_ID.test(id)) fail("nom de dossier refusé (minuscules, chiffres et tirets)");
  if (!isObj(raw)) fail("objet JSON attendu");
  const o = isObj(raw) ? raw : {};
  const str = (k: string, required = true): string => {
    const v = o[k];
    if (typeof v === "string" && (v.trim() || !required)) return v;
    if (!required && v === undefined) return "";
    return fail(`« ${k} » manquant`);
  };
  const color = (v: unknown, what: string): number => (typeof v === "string" && COLOR.test(v) ? parseInt(v.slice(1), 16) : fail(`couleur « ${what} » au format #rrggbb`));
  const pair = (v: unknown, what: string): readonly [number, number] => (Array.isArray(v) && v.length === 2 ? [color(v[0], what), color(v[1], what)] : fail(`« ${what} » : deux couleurs`));
  const file = (v: unknown, what: string): string => (typeof v === "string" && FILE.test(v) ? v : fail(`« ${what} » : un nom de fichier de public/`));

  const themeColor = str("themeColor");
  color(themeColor, "themeColor");
  const vp = o.viewport;
  if (!isObj(vp)) fail("« viewport » manquant");
  const viewport = isObj(vp) ? { clear: color(vp.clear, "viewport.clear"), cells: pair(vp.cells, "viewport.cells"), meters: pair(vp.meters, "viewport.meters") } : fail("« viewport » manquant");

  const logoRaw = o.logo ?? null;
  const logo = logoRaw === null ? null : isObj(logoRaw) ? { file: file(logoRaw.file, "logo.file"), alt: typeof logoRaw.alt === "string" ? logoRaw.alt : "" } : fail("« logo » : objet ou null");
  const footRaw = o.footer ?? null;
  const footer =
    footRaw === null
      ? null
      : isObj(footRaw) && typeof footRaw.href === "string" && footRaw.href.startsWith("https://")
        ? { href: footRaw.href, logo: file(footRaw.logo, "footer.logo"), alt: typeof footRaw.alt === "string" ? footRaw.alt : "", text: typeof footRaw.text === "string" ? footRaw.text : "" }
        : fail("« footer » : objet avec une adresse https, ou null");

  const fontsRaw = o.fonts ?? [];
  if (!Array.isArray(fontsRaw)) fail("« fonts » : liste");
  const fonts = (Array.isArray(fontsRaw) ? fontsRaw : []).map((f: unknown, i): ThemeFont => {
    if (!isObj(f)) return fail(`fonts[${i}] : objet attendu`);
    const s = (k: string): string => (typeof f[k] === "string" && f[k] ? f[k] : fail(`fonts[${i}].${k} manquant`));
    const url = s("url");
    const license = s("license");
    if (!url.startsWith("https://") || !license.startsWith("https://")) fail(`fonts[${i}] : adresses https`);
    const sha256 = s("sha256");
    if (!/^[0-9a-f]{64}$/.test(sha256)) fail(`fonts[${i}].sha256 : 64 caractères hexadécimaux`);
    const name = file(f.file, `fonts[${i}].file`);
    if (!name.endsWith(".woff2")) fail(`fonts[${i}].file : un fichier .woff2`);
    return { family: s("family"), weights: s("weights"), url, sha256, license, file: name };
  });

  const ext = o.extends ?? null;
  if (ext !== null && (typeof ext !== "string" || !THEME_ID.test(ext) || ext === id)) fail("« extends » : le nom d'un autre thème, ou null");
  const hostRaw = o.host ?? null;
  if (hostRaw !== null && (typeof hostRaw !== "string" || !hostRaw)) fail("« host » : expression régulière, ou null");
  const host = typeof hostRaw === "string" ? hostRaw : null;
  if (host !== null) {
    try {
      new RegExp(host, "i");
    } catch {
      fail("« host » : expression régulière illisible");
    }
  }
  const hostOnlyRaw = o.hostOnly ?? true;
  if (typeof hostOnlyRaw !== "boolean") fail("« hostOnly » : vrai ou faux");
  const privateRaw = o.private ?? false;
  if (typeof privateRaw !== "boolean") fail("« private » : vrai ou faux");
  if (privateRaw && host === null) fail("« private » : seulement avec « host »");
  const pluginsRaw = o.plugins ?? [];
  const plugins = Array.isArray(pluginsRaw) ? pluginsRaw.map((p: unknown) => (typeof p === "string" && PLUGIN_ID.test(p) ? p : fail("« plugins » : identifiants de plugins"))) : fail("« plugins » : liste");

  const cardRaw = o.card ?? {};
  if (!isObj(cardRaw) || (cardRaw.promo !== undefined && typeof cardRaw.promo !== "boolean")) fail("« card » : objet { promo: vrai ou faux }");
  const card = { promo: isObj(cardRaw) && cardRaw.promo === true };
  const catRaw = o.catalogue ?? null;
  if (catRaw !== null && (typeof catRaw !== "string" || !/^https:\/\/[^\s"'<>]+\/$/.test(catRaw))) fail("« catalogue » : adresse https terminée par « / », ou null");
  const catalogue = typeof catRaw === "string" ? catRaw : null;
  const readerRaw = o.reader ?? {};
  if (!isObj(readerRaw) || (readerRaw.name !== undefined && (typeof readerRaw.name !== "string" || !readerRaw.name.trim()))) fail("« reader » : objet { name: nom de l'appli du lecteur }");
  const readerName = isObj(readerRaw) && typeof readerRaw.name === "string" ? readerRaw.name : null;

  return {
    id,
    label: str("label"),
    description: str("description"),
    order: typeof o.order === "number" ? o.order : 100,
    default: o.default === true,
    extends: typeof ext === "string" ? ext : null,
    host: typeof host === "string" ? host : null,
    hostOnly: host !== null && hostOnlyRaw === true,
    private: host !== null && privateRaw === true,
    name: str("name"),
    tagline: str("tagline"),
    themeColor,
    files: o.files === true,
    logo,
    footer,
    fonts,
    viewport,
    plugins,
    card,
    catalogue,
    reader: { name: readerName ?? str("name") },
  };
}

/** Tri des listes : rang, puis nom du dossier. */
export const byOrder = (a: ThemeManifest, b: ThemeManifest): number => a.order - b.order || a.id.localeCompare(b.id);

/** Le thème et ceux dont il hérite, de la base au thème (erreur si « extends » mène nulle part ou tourne en rond). */
export function themeChain(t: ThemeManifest, all: readonly ThemeManifest[]): ThemeManifest[] {
  const chain: ThemeManifest[] = [t];
  let cur = t;
  while (cur.extends) {
    const base = all.find((x) => x.id === cur.extends);
    if (!base) throw new Error(`themes/${cur.id}/theme.json : « extends » mène à « ${cur.extends} », introuvable`);
    if (chain.includes(base)) throw new Error(`themes/${t.id}/theme.json : « extends » tourne en rond`);
    chain.unshift(base);
    cur = base;
  }
  return chain;
}

/** Vérifie l'ensemble : un seul thème par défaut, héritages résolus. */
export function checkThemes(all: readonly ThemeManifest[]): void {
  const defaults = all.filter((t) => t.default);
  if (defaults.length !== 1) throw new Error(`themes/ : un seul thème « default » attendu (${defaults.length} trouvé(s))`);
  for (const t of all) themeChain(t, all);
}
