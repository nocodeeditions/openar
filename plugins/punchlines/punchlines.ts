// Réglages des sculptures Punchlines : où lire les phrases sur punchlines.nocode-editions.com. Chaque phrase arrive
// avec son tracé (police de Punchlines, rectangles inversés, toutes les écritures), dessiné tel quel. Les phrases ne se
// saisissent jamais dans l'éditeur : le mur ne montre que celles de Punchlines (`provider`).

import { defaultWall, type WallSettings } from "../../src/sdk/index.ts";

export const PUNCHLINES_SITE = "https://punchlines.nocode-editions.com";
/** Phrases et leurs tracés (sans pseudo ni position), lisibles depuis un autre site. */
export const PUNCHLINES_LIST = `${PUNCHLINES_SITE}/api/ar/punchlines`;
/** Flux des changements de phrases (nom de l'événement et id seulement). */
export const PUNCHLINES_EVENTS = `${PUNCHLINES_SITE}/api/ar/events`;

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
