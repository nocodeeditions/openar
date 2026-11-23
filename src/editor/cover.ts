// Miniature du projet (cartel, liste « World », annuaire, aperçu des liens partagés) : capture de la vue 3D, image
// cible d'un projet en suivi d'image, ou image importée (miniature.jpg dans le dossier du projet). Toujours recadrée
// au centre au format choisi (4:3 ou carré) et allégée : 800 px de large, JPEG.

import type { CardCover, CoverShape, CoverSource } from "../core/card.ts";
import { type Asset, findAsset, type Project } from "../core/model.ts";
import type { ProjectStore } from "../storage/store.ts";
import type { CardDraft, CoverContext } from "./CardForm.tsx";

/** Taille de la miniature en pixels, selon son format. */
export const COVER_PIXELS: Record<CoverShape, [number, number]> = { landscape: [800, 600], square: [800, 800] };

/** Image repère de la première scène ancrée sur une image ; undefined s'il n'y en a pas. */
export function targetImage(p: Project): Asset | undefined {
  for (const s of p.scenes) {
    if (s.anchor !== "Image") continue;
    const a = findAsset(p, s.anchor_image);
    if (a?.kind === "Image") return a;
  }
  return undefined;
}

/** Réglage de la miniature : celui du cartel, sinon l'image cible s'il y en a une, sinon la vue 3D ; 4:3. */
export function coverOf(p: Project): CardCover {
  const c = p.card?.cover;
  if (c && !(c.source === "target" && !targetImage(p))) return c;
  const source: CoverSource = targetImage(p) ? "target" : "auto";
  return { source, shape: c?.shape ?? "landscape" };
}

/** Recadre une image au centre au format voulu et l'allège (800 px de large au plus, JPEG). */
export async function cropCover(src: Blob, shape: CoverShape): Promise<Blob> {
  const bmp = await createImageBitmap(src);
  try {
    const [W, H] = COVER_PIXELS[shape];
    const aspect = W / H;
    let w = bmp.width;
    let h = bmp.height;
    if (w / h > aspect) w = h * aspect;
    else h = w / aspect;
    const k = Math.min(1, W / w);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext("2d");
    if (!g) throw new Error("Miniature impossible : ce navigateur ne sait pas dessiner l'image.");
    g.imageSmoothingQuality = "high";
    g.drawImage(bmp, (bmp.width - w) / 2, (bmp.height - h) / 2, w, h, 0, 0, c.width, c.height);
    const out = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/jpeg", 0.85));
    if (!out) throw new Error("Miniature impossible : image vide.");
    return out;
  } finally {
    bmp.close();
  }
}

/**
 * Miniature à publier ; null s'il n'y en a pas (vue 3D sans capture, image introuvable). `snapshot` : capture de la
 * vue 3D (null : pas de vue 3D sous la main, par exemple pour un lien de test).
 */
export async function projectCover(p: Project, store: ProjectStore, snapshot: (() => Promise<Blob | null>) | null): Promise<Blob | null> {
  const c = coverOf(p);
  let src: Blob | null = null;
  if (c.source === "image") src = await store.readCover();
  else if (c.source === "target") {
    const a = targetImage(p);
    src = a ? await store.readAsset(a.file) : null;
  } else src = snapshot ? await snapshot() : null;
  if (!src) return null;
  try {
    return await cropCover(src, c.shape);
  } catch (e) {
    console.warn("miniature", e);
    return null;
  }
}

/**
 * Miniature importée à enregistrer (miniature.jpg) : la nouvelle image recadrée, ou l'ancienne recadrée si le format a
 * changé (`savedShape` : format de celle du projet, null s'il n'y en a pas) ; null s'il n'y a rien à écrire.
 */
export async function coverToSave(d: CardDraft, ctx: CoverContext, savedShape: CoverShape | null): Promise<Blob | null> {
  if (d.coverSource !== "image") return null;
  if (d.coverBlob) return cropCover(d.coverBlob, d.coverShape);
  if (savedShape === null || savedShape === d.coverShape) return null;
  const old = await ctx.load("image");
  return old ? cropCover(old, d.coverShape) : null;
}

/** Ce que le formulaire du cartel doit savoir d'un projet ouvert ou lu pour sa miniature. */
export function coverContext(p: Project, store: ProjectStore): CoverContext {
  const target = targetImage(p);
  return { hasTarget: !!target, load: (src) => (src === "image" ? store.readCover() : target ? store.readAsset(target.file) : Promise.resolve(null)) };
}
