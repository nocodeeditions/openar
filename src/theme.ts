// Templates : un seul éditeur et un seul lecteur, plusieurs habillages (nom, logo, couleurs, polices, pied de page).
// Quatre templates : AR (standard), Sonar (No Code éditions), AiR (étudiants MMI : Sonar avec ses logos), Okto.it
// (charte okto.it : fonds Abysse et Pétrole, Comfortaa et Open Sans, emblème O + point).
// Le template vient de l'adresse : sonar.nocode-editions.com (tout nom commençant par « sonar. ») donne Sonar. Sur une
// autre adresse, « ?template=sonar » (ou « ?template=air », « ?template=ar ») le choisit et ce navigateur s'en
// souvient : de quoi essayer un template avant que son adresse existe. Le serveur fait le même choix pour le manifeste
// et les icônes (server/main.ts). Les pages publiées gardent le template de l'éditeur qui les a créées (`templateHtml`).
// Couleurs et formes : src/themes/<id>/editor.css ; fichiers (logo, icônes, polices) : public/<id>/.

export type TemplateId = "ar" | "sonar" | "air" | "okto";

export interface Template {
  id: TemplateId;
  /** Nom de l'appli (onglet, écran d'accueil du téléphone). */
  name: string;
  /** Phrase d'accroche de l'accueil (« \n » : retour à la ligne). */
  tagline: string;
  /** Couleur de la barre du navigateur. */
  themeColor: string;
  /** Dossier des fichiers du template sous public/ (logo, icônes, fonts.css) ; null : ceux de l'appli. */
  dir: string | null;
  /** Logo complet de l'accueil (dans `dir`) et son texte. */
  logo: { file: string; alt: string } | null;
  /** Feuille des polices (sous public/, construite par vite.sonar.ts) ; null : polices du système. */
  fonts: string | null;
  /** Pied de page de l'accueil : logo de l'éditeur du template, lien, mention (vide : le logo seul). */
  footer: { href: string; logo: string; alt: string; text: string } | null;
  /** Vue 3D de l'éditeur : fond et quadrillage (carreaux de 25 cm, puis mètres ; trait central, autres traits). */
  viewport: { clear: number; cells: readonly [number, number]; meters: readonly [number, number] };
}

export const TEMPLATES: Record<TemplateId, Template> = {
  ar: {
    id: "ar",
    name: "AR",
    tagline: "Créez des expériences de réalité augmentée et publiez-les sur votre propre hébergement.",
    themeColor: "#17181b",
    dir: null,
    logo: null,
    fonts: null,
    footer: null,
    viewport: { clear: 0x2a2c31, cells: [0x3e4047, 0x3a3c42], meters: [0x6a6e78, 0x555861] },
  },
  sonar: {
    id: "sonar",
    name: "SONAR",
    tagline: "Créez des expériences de réalité augmentée,\npubliez-les sur votre propre hébergement.",
    themeColor: "#000000",
    dir: "sonar/",
    logo: { file: "logo.svg", alt: "Sonar — no code • just flow" },
    fonts: "sonar/fonts.css",
    footer: { href: "https://nocode-editions.com", logo: "nocode.svg", alt: "No Code", text: "Studio d'édition et de création numérique" },
    viewport: { clear: 0x000000, cells: [0x262626, 0x1f1f1f], meters: [0x555555, 0x3d3d3d] },
  },
  // AiR : comme Sonar (couleurs, polices, styles de src/themes/sonar/editor.css), avec le logo AiR, le logo MMI en pied
  // de page (lien vers Interface) et l'icône d'Interface dans la barre de l'éditeur.
  air: {
    id: "air",
    name: "AiR",
    tagline: "Créez des expériences de réalité augmentée,\npubliez-les sur votre propre hébergement.",
    themeColor: "#000000",
    dir: "air/",
    logo: { file: "logo.svg", alt: "AiR" },
    fonts: "sonar/fonts.css",
    footer: { href: "https://www.interface-media.com", logo: "mmi.svg", alt: "MMI — Interface", text: "Made by" },
    viewport: { clear: 0x000000, cells: [0x262626, 0x1f1f1f], meters: [0x555555, 0x3d3d3d] },
  },
  // Okto.it : charte okto.it (Abysse #062630, Pétrole #0D4654, Lagune #17707F, Brume #EAF2F3 ; Comfortaa, Open Sans).
  // Point produit Soleil (#FFD25E), la couleur d'app.okto.it, en attendant une couleur propre à AR.
  okto: {
    id: "okto",
    name: "ar.okto.it",
    tagline: "Créez des expériences de réalité augmentée\net publiez-les dans votre espace okto.it.",
    themeColor: "#062630",
    dir: "okto/",
    logo: { file: "logo.svg", alt: "ar.okto.it" },
    fonts: "okto/fonts.css",
    footer: { href: "https://okto.it", logo: "okto.svg", alt: "okto.it", text: "Un service okto.it, par Oktocloud" },
    viewport: { clear: 0x062630, cells: [0x0f3a46, 0x0b313c], meters: [0x2c6b78, 0x1d5562] },
  },
};

const STORE = "ar:template";
const isId = (v: unknown): v is TemplateId => v === "ar" || v === "sonar" || v === "air" || v === "okto";

/** Template imposé par une adresse (« sonar.… » : Sonar) ; null si l'adresse laisse le choix. */
export function templateOfHost(host: string): TemplateId | null {
  return /^sonar\./i.test(host) ? "sonar" : null;
}

function detect(): TemplateId {
  if (typeof location === "undefined") return "ar";
  const fromHost = templateOfHost(location.hostname);
  if (fromHost) return fromHost;
  const asked = new URLSearchParams(location.search).get("template");
  try {
    if (isId(asked)) localStorage.setItem(STORE, asked);
    const saved = localStorage.getItem(STORE);
    if (isId(saved)) return saved;
  } catch {
    // stockage indisponible : seul le paramètre de l'adresse compte
  }
  return isId(asked) ? asked : "ar";
}

export const TEMPLATE: Template = TEMPLATES[detect()];

/** Vrai si l'adresse impose le template (sonar.…) : il ne peut pas être changé dans les réglages. */
export const TEMPLATE_LOCKED = typeof location !== "undefined" && templateOfHost(location.hostname) !== null;

/** Change de template (onglet Templates des réglages) : retenu par ce navigateur, l'appli se recharge. */
export function switchTemplate(id: TemplateId): void {
  const url = new URL(location.href);
  url.searchParams.set("template", id);
  location.assign(url.toString());
}

/** Fichier du template (public/<dir>/), relatif à la page de l'éditeur. */
export const templateFile = (name: string, t: Template = TEMPLATE): string => `./${t.dir ?? ""}${name}`;

/** Habille la page de l'éditeur : attribut lu par les styles, titre, couleur du navigateur, icônes, polices. */
export function applyTemplate(t: Template = TEMPLATE): void {
  document.documentElement.dataset.template = t.id;
  document.title = t.name;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.themeColor);
  if (!t.dir) return;
  // Onglet : le dessin noir sur fond transparent (favicon.svg) ; icon.svg reste pour l'appli installée.
  document.querySelector('link[rel="icon"]')?.setAttribute("href", templateFile("favicon.svg", t));
  document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute("href", templateFile("icon-192.png", t));
  if (!t.fonts) return;
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = `./${t.fonts}`;
  document.head.append(css);
}

/** Page du lecteur (index.html du lecteur) aux couleurs du template : attribut lu par src/viewer/index.html. */
export function templateHtml(html: string, t: Template = TEMPLATE): string {
  return t.id === "ar" ? html : html.replace(/<html\b/, `<html data-template="${t.id}"`);
}
