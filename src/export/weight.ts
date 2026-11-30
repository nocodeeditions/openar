// Poids d'un projet : ce que le visiteur télécharge sur son téléphone. Au-delà, la page reste noire ou met très
// longtemps à s'ouvrir (constaté le 30 novembre 2026 : un modèle de 48 Mo donnait un écran noir sur iPhone).

import { megabytes } from "./archive.ts";
import type { ExportFile } from "./webar.ts";

const MB = 1024 * 1024;

/** Seuils : alerte à l'import d'un fichier, refus de publier un projet. */
export const WEIGHT = {
  fileWarn: 10 * MB,
  projectMax: 25 * MB,
};

/** Fichiers du projet que le visiteur télécharge : la scène et ses médias (pas le lecteur, ni la version Quick Look). */
function downloaded(files: readonly ExportFile[]): ExportFile[] {
  return files.filter((f) => f.path === "scene.json" || f.path.startsWith("assets/"));
}

export function projectWeight(files: readonly ExportFile[]): number {
  return downloaded(files).reduce((n, f) => n + f.data.size, 0);
}

/** Alerte pour un fichier trop lourd, "" sinon. */
export function fileWeightWarning(name: string, bytes: number): string {
  if (bytes <= WEIGHT.fileWarn) return "";
  return `${name} pèse ${megabytes(bytes)} : trop lourd pour un téléphone (${megabytes(WEIGHT.fileWarn)} au plus conseillés par fichier, voir l'aide « Préparer ses fichiers »).`;
}

/** Refus de publier un projet trop lourd, avec ses fichiers les plus lourds ; "" s'il peut partir. */
export function projectWeightError(files: readonly ExportFile[]): string {
  const total = projectWeight(files);
  if (total <= WEIGHT.projectMax) return "";
  const heavy = downloaded(files)
    .filter((f) => f.data.size > MB)
    .sort((a, b) => b.data.size - a.data.size)
    .slice(0, 3)
    .map((f) => `${f.path.replace(/^assets\//, "")} (${megabytes(f.data.size)})`);
  return (
    `Le projet pèse ${megabytes(total)} : ${megabytes(WEIGHT.projectMax)} au plus, sinon il ne s'ouvre pas sur un téléphone. ` +
    (heavy.length ? `Les plus lourds : ${heavy.join(", ")}. ` : "") +
    "Allégez-les ou retirez-les, puis publiez à nouveau (aide : « Préparer ses fichiers »)."
  );
}
