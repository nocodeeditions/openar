// Libellés des fichiers du projet : deux fichiers de même nom (son.mp3, son.wav) restent reconnaissables.

import type { Asset, AssetKind } from "./model.ts";

const KIND: Record<AssetKind, string> = { Model: "modèle", Image: "image", Audio: "son", Video: "vidéo", Sequence: "animation" };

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

/** « vidéo webm + mov », « animation gif » : sous le nom d'un objet. */
export function assetDetail(a: Asset): string {
  const f = assetFormat(a);
  return f ? `${KIND[a.kind]} ${f}` : KIND[a.kind];
}
