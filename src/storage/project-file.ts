// Nom du fichier de projet : « Nom du projet.ar » (le contenu reste le JSON de toujours). Les projets d'avant la 0.18
// ont un `project.json`, toujours lu ; il devient un fichier .ar au premier enregistrement.

export const AR_EXT = ".ar";
export const LEGACY_FILE = "project.json";
/** Miniature importée pour le cartel, à côté du fichier .ar (hors de assets/ : jamais prise pour un média inutilisé). */
export const COVER_FILE = "miniature.jpg";

/** Nom de fichier tiré du nom du projet, sans caractère refusé par Windows ou macOS. */
export function projectFileName(name: string): string {
  const base = [...name]
    .map((c) => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 || '<>:"/\\|?*'.includes(c) ? " " : c))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "")
    .slice(0, 60)
    .trim();
  const reserved = /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base);
  return `${base && !reserved && !base.startsWith(".") ? base : "Projet"}${AR_EXT}`;
}

export const isArFile = (name: string): boolean => name.toLowerCase().endsWith(AR_EXT) && name.length > AR_EXT.length && !name.startsWith(".");

/**
 * Fichier de projet à lire parmi les fichiers d'un dossier (nom et date de modification) : le fichier .ar le plus
 * récent, sinon `project.json`, sinon null.
 */
export function pickProjectFile(files: readonly { name: string; modified: number }[]): string | null {
  const ar = files.filter((f) => isArFile(f.name)).sort((a, b) => b.modified - a.modified)[0];
  if (ar) return ar.name;
  return files.some((f) => f.name === LEGACY_FILE) ? LEGACY_FILE : null;
}
