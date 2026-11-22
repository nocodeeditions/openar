// Fichiers du projet : libellés (deux fichiers de même nom, son.mp3 et son.wav, restent reconnaissables)
// et utilisations (objets, sons des comportements, images repères).

import { type Asset, type AssetKind, nodeAssetId, nodeFontId, type Project } from "./model.ts";

const KIND: Record<AssetKind, string> = { Model: "modèle", Image: "image", Audio: "son", Video: "vidéo", Sequence: "animation", Font: "police" };

const ext = (file: string): string => {
  const dot = file.lastIndexOf(".");
  return dot > 0 ? file.slice(dot + 1).toLowerCase() : "";
};

/** Format d'origine : extension(s), ou « gif » / « webp » pour une animation convertie (anim.gif.sheet.png). */
export function assetFormat(a: Asset): string {
  if (a.kind === "Sequence") return /\.(gif|webp)\.sheet(?:-\d+)?\.png$/i.exec(a.file)?.[1]?.toLowerCase() ?? "";
  return a.alt ? `${ext(a.file)} + ${ext(a.alt)}` : ext(a.file);
}

/** « son · mp3 », « clip · webm + mov » : pour les listes et les menus. */
export function assetLabel(a: Asset): string {
  const f = assetFormat(a);
  return f ? `${a.name} · ${f}` : a.name;
}

/** « vidéo webm + mov », « animation gif » : sous le nom d'un objet ou d'un fichier. */
export function assetDetail(a: Asset): string {
  const f = assetFormat(a);
  return f ? `${KIND[a.kind]} ${f}` : KIND[a.kind];
}

export interface AssetUses {
  /** Objets des scènes qui affichent ce fichier. */
  objects: number;
  /** Actions « Lire le son » qui le jouent. */
  sounds: number;
  /** Scènes qui l'ont pour image repère. */
  anchors: number;
  /** Murs de phrases écrits dans cette police. */
  fonts: number;
}

export function assetUses(p: Project, id: number): AssetUses {
  const u: AssetUses = { objects: 0, sounds: 0, anchors: 0, fonts: 0 };
  for (const s of p.scenes) {
    u.objects += s.nodes.filter((n) => nodeAssetId(n.kind) === id).length;
    u.fonts += s.nodes.filter((n) => nodeFontId(n.kind) === id).length;
    if (s.anchor_image === id) u.anchors++;
    for (const b of s.behaviors) u.sounds += b.actions.filter((a) => a.kind === "PlayAudio" && a.asset === id).length;
  }
  return u;
}

export const isUnused = (u: AssetUses): boolean => u.objects + u.sounds + u.anchors + u.fonts === 0;

/** « 2 objets · image repère », « joué 1 fois » ou « inutilisé ». */
export function describeUses(u: AssetUses): string {
  const parts: string[] = [];
  if (u.objects) parts.push(u.objects > 1 ? `${u.objects} objets` : "1 objet");
  if (u.sounds) parts.push(u.sounds > 1 ? `joué ${u.sounds} fois` : "joué 1 fois");
  if (u.anchors) parts.push("image repère");
  if (u.fonts) parts.push(u.fonts > 1 ? `police de ${u.fonts} murs` : "police d'un mur");
  return parts.length ? parts.join(" · ") : "inutilisé";
}
