// Réglages des sculptures Punchlines : où lire les phrases sur punchlines.nocode-editions.com. Chaque phrase arrive
// avec son tracé (police de Punchlines, rectangles inversés, toutes les écritures), dessiné tel quel. Les phrases ne se
// saisissent jamais dans l'éditeur : le mur ne montre que celles de Punchlines (`provider`).

import { defaultWall, goldenColor, type OrbColor, type PhotoPost, type Project, type WallSettings } from "../../src/sdk/index.ts";

export const PUNCHLINES_SITE = "https://punchlines.nocode-editions.com";
/** Phrases et leurs tracés (sans pseudo ni position), lisibles depuis un autre site. */
export const PUNCHLINES_LIST = `${PUNCHLINES_SITE}/api/ar/punchlines`;
/** Flux des changements de phrases (nom de l'événement et id seulement). */
export const PUNCHLINES_EVENTS = `${PUNCHLINES_SITE}/api/ar/events`;
/** Photos AR (pseudo, position) : elles vont sur la carte, dans Sillages et Escales, comme celles de la page AR. */
export const PUNCHLINES_PHOTOS: PhotoPost = { url: `${PUNCHLINES_SITE}/api/ar-photos`, name: "Punchlines" };

/** Page AR de Punchlines (choix des sculptures) : le bouton de retour du lecteur y ramène. */
export const PUNCHLINES_AR_PAGE = `${PUNCHLINES_SITE}/ar`;

/** Le lecteur montre-t-il le bouton « ‹ Punchlines » ? */
export const backToPunchlines = (p: Project): boolean => p.viewer?.back?.url === PUNCHLINES_AR_PAGE;

/** Bouton « ‹ Punchlines » et menu des scènes (une scène par sculpture), ou plus de retour vers Punchlines. */
export function setPunchlinesViewer(p: Project, on: boolean): void {
  const v = { ...p.viewer };
  if (on) {
    v.back = { url: PUNCHLINES_AR_PAGE, label: "Punchlines" };
    v.scenes = true;
  } else if (backToPunchlines(p)) delete v.back;
  if (v.scenes || v.back) p.viewer = v;
  else delete p.viewer;
}

/** Le projet propose-t-il de publier les photos sur Punchlines ? */
export const postsToPunchlines = (p: Project): boolean => p.photos?.post?.url === PUNCHLINES_PHOTOS.url;

/** Photos du projet comme sur la page AR de Punchlines (carrées, publiables sur la carte), ou plus d'envoi à Punchlines. */
export function setPunchlinesPhotos(p: Project, on: boolean): void {
  const ph = { ...p.photos };
  if (on) {
    ph.post = { ...PUNCHLINES_PHOTOS };
    ph.square = true;
  } else if (postsToPunchlines(p)) delete ph.post;
  if (ph.square || ph.post) p.photos = ph;
  else delete p.photos;
}

/** Tapis (choix de Rudy, 2 décembre) : toutes les phrases au hasard, bord à bord, 15 cm de haut, 7,5 m de large. */
export function punchlinesRug(): WallSettings {
  return { ...punchlinesTowers(), layout: "Rug", rugWidth: 7.5, rugRow: 0.15, rugMax: 10, rugEdge: 1 };
}

/**
 * Tropiques (choix de Rudy, 2 décembre) : toutes les phrases en briques sur la bande entre les tropiques d'une sphère
 * invisible de 2,5 m, 50 cm au-dessus du sol, qui tourne lentement (un tour en 50 s).
 */
export function punchlinesGlobe(): WallSettings {
  return { ...punchlinesTowers(), layout: "Globe", globeDiameter: 2.5, globeLift: 0.5, globeSpin: 1.2, rugMax: 10 };
}

/**
 * Cube (demande de Rudy, 3 décembre) : les 4 tours (carré de 3 m au sol) arrêtées à 3 m de haut ; une sélection de
 * phrases qui change toutes les 20 s.
 */
export function punchlinesCube(): WallSettings {
  return { ...punchlinesTowers(), layout: "Cube", cubeHeight: 3, cubeHold: 20 };
}

/**
 * Écritures de Punchlines dans l'ordre de la sphère des écritures de Sillages (SCRIPT_ORDER de Punchlines, champ
 * `script` des phrases) : cet ordre place leurs territoires sur l'orbe.
 */
export const PUNCHLINES_SCRIPTS = ["Latn", "Arab", "Deva", "Hani", "Cyrl", "Beng", "Hebr", "Thai", "Hang", "Grek", "Jpan"] as const;

/** Couleurs de Sillages : réparties par l'angle d'or, celles du latin et du coréen échangées (demande de Rudy). */
export function punchlinesPalette(): OrbColor[] {
  const colors = PUNCHLINES_SCRIPTS.map((_, i) => goldenColor(i));
  const latin = PUNCHLINES_SCRIPTS.indexOf("Latn");
  const korean = PUNCHLINES_SCRIPTS.indexOf("Hang");
  const a = colors[latin];
  const b = colors[korean];
  if (a && b) {
    colors[latin] = b;
    colors[korean] = a;
  }
  return PUNCHLINES_SCRIPTS.map((key, i) => ({ key, color: colors[i] ?? [255, 255, 255] }));
}

/**
 * Orbe chromatique de la page Sillages (décision de Rudy, 3 décembre : l'orbe seul, sans points ni tracés) : un
 * territoire coloré par écriture, qui grandit avec ses punchlines, mis à jour en direct. 1,5 m de diamètre, 50 cm
 * au-dessus du sol, un tour en 1 min 25 s environ comme dans Sillages (0,075 rad/s).
 */
export function punchlinesOrb(): WallSettings {
  return { ...punchlinesTowers(), layout: "Orb", group: "script", palette: punchlinesPalette(), globeDiameter: 1.5, globeLift: 0.5, globeSpin: 0.7, orbDensity: 2.5 };
}

/**
 * Arbre (demande de Rudy, 3 décembre, essai validé) : un arbre fantôme bleuté, une forme au hasard à chaque ouverture ;
 * chaque phrase y pend en bande verticale (texte de 5 cm), animée comme sur Punchlines, et se déroule à l'ouverture,
 * une toutes les 0,25 s.
 */
export function punchlinesTree(): WallSettings {
  return { ...punchlinesTowers(), layout: "Tree", treeSeed: 0, treeLine: 0.05, treePace: 0.25 };
}

/** Tours comme sur la page AR de Punchlines : 4 tours d'1 m de côté, coins à ±1 m, toutes les phrases (sans limite). */
export function punchlinesTowers(): WallSettings {
  return {
    ...defaultWall(),
    layout: "Towers",
    provider: "Punchlines",
    texts: [],
    source: PUNCHLINES_LIST,
    field: "text",
    live: PUNCHLINES_EVENTS,
    events: ["new-punchline", "update-punchline", "delete-punchline"],
    refresh: 0,
    font: 0,
    knockout: true,
    speed: 50,
    towers: 4,
    spacing: 1,
    width: 1,
    max: 0,
  };
}
