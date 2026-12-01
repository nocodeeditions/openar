// Format des plugins de l'appli : un fichier « .arplugin », qui est une archive .zip contenant :
// - plugin.json : la fiche du plugin (voir PluginManifest) ;
// - le fichier JavaScript annoncé par « main » (main.js par défaut), le code du plugin ;
// - au besoin, d'autres fichiers (icônes, textes…).
// L'archive peut aussi contenir un seul dossier qui renferme ces fichiers (zip d'un dossier depuis le Finder).
//
// Exemple de plugin.json :
//   {
//     "format": "arplugin/1",
//     "id": "fr.mmi.rebond",
//     "name": "Rebond",
//     "version": "1.0.0",
//     "author": "Promo MMI 2026",
//     "description": "Un comportement qui fait rebondir un objet.",
//     "kinds": ["behavior"],
//     "minApp": "0.16.0",
//     "main": "main.js"
//   }
//
// Pour l'instant, l'appli lit, vérifie et garde les plugins ; elle ne fait pas encore tourner leur code (ce sera branché
// avec le logiciel Mac/PC). Ce module ne fait que lire : rien n'est exécuté ici.

import { strFromU8, unzipSync } from "fflate";

export type PluginKind = "behavior" | "import" | "target" | "content";

/** Ce qu'un plugin peut ajouter à l'appli, avec son nom affiché. */
export const PLUGIN_KINDS: Record<PluginKind, string> = {
  behavior: "Comportement",
  import: "Format d'import",
  target: "Cible de publication",
  content: "Contenu",
};

export const PLUGIN_FORMAT = "arplugin/1";
/** Poids maximal du fichier .arplugin. */
export const PLUGIN_MAX_BYTES = 5 * 1024 * 1024;
/** Poids maximal une fois décompressé (protège contre les archives piégées). */
const PLUGIN_MAX_UNPACKED = 20 * 1024 * 1024;

export interface PluginManifest {
  /** Identifiant unique, en minuscules avec points ou tirets (« fr.mmi.rebond ») : un plugin de même id le remplace. */
  id: string;
  name: string;
  /** Version du plugin, « 1.0.0 ». */
  version: string;
  author: string;
  description: string;
  kinds: PluginKind[];
  /** Version minimale de l'appli (vide : aucune). */
  minApp: string;
  /** Fichier JavaScript du plugin, relatif à plugin.json. */
  main: string;
}

export type ManifestResult = { ok: true; manifest: PluginManifest } | { ok: false; error: string };
export type ArchiveResult = { ok: true; manifest: PluginManifest; files: number; bytes: number } | { ok: false; error: string };

const ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const MAIN = /^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.m?js$/;

/** Valeur lue dans plugin.json, telle qu'écrite (pour les messages). */
const shown = (v: unknown): string => (typeof v === "string" ? v : JSON.stringify(v));

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** Compare deux versions « 1.2.3 » : négatif si a < b, 0 si égales, positif si a > b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

function text(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

const isKind = (v: unknown): v is PluginKind => v === "behavior" || v === "import" || v === "target" || v === "content";

/**
 * Lit et vérifie une fiche plugin.json déjà décodée. `appVersion` : version de l'appli, pour « minApp » (ignorée si
 * elle n'a pas la forme 1.2.3).
 */
export function parsePluginManifest(raw: unknown, appVersion: string): ManifestResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return fail("plugin.json doit contenir un objet JSON ({ … }).");
  const f = new Map<string, unknown>(Object.entries(raw));
  const format = f.get("format");
  if (format !== undefined && format !== PLUGIN_FORMAT) return fail(`Format « ${shown(format)} » inconnu : cette version de l'appli lit « ${PLUGIN_FORMAT} ».`);

  const id = text(f.get("id"), 64);
  if (!ID.test(id)) return fail("« id » manquant ou mal écrit : minuscules, chiffres, points et tirets, par exemple « fr.mmi.rebond ».");
  const name = text(f.get("name"), 60);
  if (!name) return fail("« name » manquant : le nom du plugin.");
  const version = text(f.get("version"), 20);
  if (!VERSION.test(version)) return fail("« version » manquante ou mal écrite : trois nombres, par exemple « 1.0.0 ».");

  const kindsRaw = f.get("kinds");
  if (!Array.isArray(kindsRaw) || kindsRaw.length === 0) return fail(`« kinds » manquant : la liste de ce que le plugin ajoute (${Object.keys(PLUGIN_KINDS).join(", ")}).`);
  const kinds: PluginKind[] = [];
  for (const k of kindsRaw) {
    if (!isKind(k)) return fail(`« kinds » : « ${shown(k)} » inconnu (possibles : ${Object.keys(PLUGIN_KINDS).join(", ")}).`);
    if (!kinds.includes(k)) kinds.push(k);
  }

  const minApp = text(f.get("minApp"), 20);
  if (minApp && !VERSION.test(minApp)) return fail("« minApp » mal écrit : trois nombres, par exemple « 0.16.0 ».");
  if (minApp && VERSION.test(appVersion) && compareVersions(appVersion, minApp) < 0) {
    return fail(`Ce plugin demande la version ${minApp} de l'appli ou plus récente (celle-ci : ${appVersion}).`);
  }

  const main = text(f.get("main"), 120) || "main.js";
  if (!MAIN.test(main)) return fail("« main » mal écrit : un fichier .js de l'archive, par exemple « main.js ».");

  return { ok: true, manifest: { id, name, version, author: text(f.get("author"), 80), description: text(f.get("description"), 300), kinds, minApp, main } };
}

/** Lit un fichier .arplugin (octets de l'archive) et vérifie sa fiche et son contenu, sans rien exécuter. */
export function readPluginArchive(bytes: Uint8Array, appVersion: string): ArchiveResult {
  if (bytes.byteLength > PLUGIN_MAX_BYTES) return fail(`Fichier trop lourd (${(bytes.byteLength / 1048576).toFixed(1)} Mo) : 5 Mo au plus.`);

  let unpacked = 0;
  let unsafe = "";
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (info) => {
        if (info.name.endsWith("/")) return false;
        if (info.name.startsWith("/") || info.name.includes("\\") || info.name.split("/").includes("..")) {
          unsafe = info.name;
          return false;
        }
        unpacked += info.originalSize;
        return unpacked <= PLUGIN_MAX_UNPACKED;
      },
    });
  } catch {
    return fail("Ce fichier n'est pas un plugin : ce n'est pas une archive .zip lisible.");
  }
  if (unsafe) return fail(`Chemin refusé dans l'archive : « ${unsafe} ».`);
  if (unpacked > PLUGIN_MAX_UNPACKED) return fail("Archive trop lourde une fois décompressée (20 Mo au plus).");

  // plugin.json à la racine, ou dans un unique dossier (zip d'un dossier).
  const names = Object.keys(files).filter((n) => !n.startsWith("__MACOSX/"));
  let root = "";
  if (!names.includes("plugin.json")) {
    const nested = names.filter((n) => /^[^/]+\/plugin\.json$/.test(n));
    if (nested.length !== 1 || nested[0] === undefined) return fail("plugin.json introuvable : il doit être à la racine de l'archive.");
    root = nested[0].slice(0, -"plugin.json".length);
  }
  const manifestBytes = files[`${root}plugin.json`];
  if (!manifestBytes) return fail("plugin.json introuvable : il doit être à la racine de l'archive.");

  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(manifestBytes));
  } catch {
    return fail("plugin.json n'est pas un JSON valide.");
  }
  const parsed = parsePluginManifest(raw, appVersion);
  if (!parsed.ok) return parsed;
  if (!files[`${root}${parsed.manifest.main}`]) return fail(`« ${parsed.manifest.main} » est annoncé dans plugin.json mais absent de l'archive.`);

  return { ok: true, manifest: parsed.manifest, files: names.filter((n) => n.startsWith(root)).length, bytes: bytes.byteLength };
}

/** Ce que le plugin ajoute, en clair (« Comportement, Format d'import »). */
export const kindsLabel = (kinds: readonly PluginKind[]): string => kinds.map((k) => PLUGIN_KINDS[k]).join(", ");
