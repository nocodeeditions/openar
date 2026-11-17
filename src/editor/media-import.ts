// Préparation des médias à l'import : GIF/WebP animés → planche d'images, contrôle des vidéos.

import type { SpriteSheet } from "../core/model.ts";

/** Limites conseillées (le visiteur télécharge tout sur son téléphone). */
export const LIMITS = {
  videoBytes: 10 * 1024 * 1024,
  exportBytes: 30 * 1024 * 1024,
  frames: 64,
  frameSize: 512,
};

export const mb = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;

export const canDecodeAnimations = typeof window !== "undefined" && "ImageDecoder" in window;

export interface DecodedSheet {
  png: Blob;
  sheet: SpriteSheet;
}

/**
 * Décode un GIF/WebP animé et range ses images en grille dans un PNG (transparence gardée).
 * Rend null pour une image fixe (une seule image) : elle s'importe alors comme une image normale.
 */
export async function decodeAnimation(file: File): Promise<DecodedSheet | null> {
  const type = file.type || (file.name.toLowerCase().endsWith(".gif") ? "image/gif" : "image/webp");
  if (!(await ImageDecoder.isTypeSupported(type))) throw new Error(`Format ${type} non décodable par ce navigateur.`);
  const dec = new ImageDecoder({ data: await file.arrayBuffer(), type });
  try {
    await dec.tracks.ready;
    await dec.completed;
    const total = dec.tracks.selectedTrack?.frameCount ?? 1;
    if (total <= 1) return null;

    // Au-delà de 64 images, on en garde 64 réparties sur toute l'animation ; leurs durées s'additionnent.
    const keep = Math.min(total, LIMITS.frames);
    const picks = Array.from({ length: keep }, (_, i) => Math.floor((i * total) / keep));
    const durations: number[] = [];
    const frames: VideoFrame[] = [];
    for (let i = 0; i < total; i++) {
      const { image } = await dec.decode({ frameIndex: i });
      const ms = Math.max(20, Math.round((image.duration ?? 100_000) / 1000));
      if (picks.includes(i)) {
        frames.push(image);
        durations.push(ms);
      } else {
        const last = durations.length - 1;
        if (last >= 0) durations[last] = (durations[last] ?? 0) + ms;
        image.close();
      }
    }
    const first = frames[0];
    if (!first) return null;
    const scale = Math.min(1, LIMITS.frameSize / Math.max(first.displayWidth, first.displayHeight));
    const fw = Math.max(1, Math.round(first.displayWidth * scale));
    const fh = Math.max(1, Math.round(first.displayHeight * scale));
    const cols = Math.ceil(Math.sqrt(frames.length));
    const rows = Math.ceil(frames.length / cols);
    const canvas = new OffscreenCanvas(cols * fw, rows * fh);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Dessin impossible dans ce navigateur.");
    frames.forEach((f, i) => {
      ctx.drawImage(f, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh);
      f.close();
    });
    const png = await canvas.convertToBlob({ type: "image/png" });
    return { png, sheet: { cols, rows, frames: frames.length, delays: durations, width: fw, height: fh } };
  } finally {
    dec.close();
  }
}

/** Vérifie qu'une vidéo se lit dans ce navigateur (un .mov ProRes ne se lit nulle part). */
export function probeVideo(file: Blob): Promise<{ ok: boolean; width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.muted = true;
    v.preload = "metadata";
    const done = (ok: boolean) => {
      resolve({ ok, width: v.videoWidth, height: v.videoHeight });
      URL.revokeObjectURL(url);
    };
    v.addEventListener("loadedmetadata", () => done(v.videoWidth > 0), { once: true });
    v.addEventListener("error", () => done(false), { once: true });
    window.setTimeout(() => done(false), 8000);
    v.src = url;
  });
}
