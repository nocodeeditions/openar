// Ce que le plugin garde dans le projet (publish.plugins["it.okto.publish"], src/sdk/index.ts) : l'appli okto.it du
// projet, notée dès sa création pour que republier mette à jour la même appli, depuis n'importe quel poste.

import manifest from "./plugin.json";

export const PLUGIN_ID: string = manifest.id;

export type OktoPublish = {
  /** Identifiant de l'appli sur app.okto.it. */
  app: string;
  /** Adresse de l'appli (https://<id>.app.okto.page, ou l'adresse choisie dans l'espace). */
  url: string;
  /** Date de la dernière publication (ISO ; vide : appli créée, pas encore de version en ligne). */
  published_at: string;
  /** Espace okto.it de l'appli (identifiant sur app.okto.it ; vide si inconnu, retrouvé à la publication suivante). */
  space: string;
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Lit et vérifie les données du projet ; null : jamais publié (ou données refusées). */
export function parseOktoPublish(v: unknown): OktoPublish | null {
  if (!isObj(v) || typeof v.app !== "string" || !/^[a-z0-9]{10,40}$/.test(v.app) || typeof v.url !== "string" || !v.url.startsWith("https://")) return null;
  const space = typeof v.space === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v.space) ? v.space : "";
  return { app: v.app, url: v.url, published_at: typeof v.published_at === "string" ? v.published_at : "", space };
}
