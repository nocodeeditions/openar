// Exporter : une copie du projet à envoyer ou à garder, rangée dans un dossier au nom du projet :
//   Nom du projet/Nom du projet.ar   le projet
//   Nom du projet/assets/            tous ses fichiers (modèles, images, sons, vidéos, versions iPhone, suivis d'image)
//   Nom du projet/miniature.jpg      la miniature importée pour le cartel, s'il y en a une
// Ce dossier s'ouvre tel quel avec « Ouvrir un dossier ». La copie n'est pas publiée : la publier crée un nouveau
// projet en ligne, sans toucher à celui de l'original (comme « Dupliquer »).

import type { Project } from "../core/model.ts";
import type { ProjectStore } from "../storage/store.ts";
import { COVER_FILE, projectFileName } from "../storage/project-file.ts";
import type { ExportFile } from "./webar.ts";

/** Nom du dossier de la copie : celui du fichier .ar, sans l'extension. */
export const copyFolderName = (p: Project): string => projectFileName(p.name).slice(0, -".ar".length);

/** Le projet sans ses liens de publication (la copie publiée deviendra un nouveau projet en ligne). */
export function unpublished(p: Project): Project {
  const copy: Project = structuredClone(p);
  delete copy.publish.server_id;
  delete copy.publish.published_at;
  return copy;
}

/** Fichiers de la copie, chemins relatifs au dossier de la copie ; `missing` : fichiers introuvables sur le disque. */
export async function buildProjectCopy(p: Project, store: ProjectStore): Promise<{ files: ExportFile[]; missing: string[] }> {
  const files: ExportFile[] = [{ path: projectFileName(p.name), data: new Blob([JSON.stringify(unpublished(p), null, 2)], { type: "application/json" }) }];
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const a of p.assets) {
    for (const file of [a.file, a.alt, a.target]) {
      if (!file || seen.has(file)) continue;
      seen.add(file);
      const blob = await store.readAsset(file);
      if (blob) files.push({ path: `assets/${file}`, data: blob });
      else missing.push(`${a.name} (${file})`);
    }
  }
  if (p.card?.cover?.source === "image") {
    const cover = await store.readCover();
    if (cover) files.push({ path: COVER_FILE, data: cover });
    else missing.push(`miniature (${COVER_FILE})`);
  }
  return { files, missing };
}
