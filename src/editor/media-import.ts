// Préparation des médias à l'import : GIF/WebP animés → planche d'images, contrôle des vidéos, glTF en plusieurs fichiers.

import type { SpriteSheet } from "../core/model.ts";

/** Limites conseillées (le visiteur télécharge tout sur son téléphone). */
export const LIMITS = {
  videoBytes: 10 * 1024 * 1024,
  exportBytes: 30 * 1024 * 1024,
  frames: 64,
  frameSize: 512,
};

export const mb = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;

/** Taille lisible : Ko sous 1 Mo, Mo au-dessus. */
export const fileSize = (bytes: number): string =>
  bytes < 1024 * 1024
    ? `${Math.round(bytes / 1024)} Ko`
    : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;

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

// ---------- glTF en plusieurs fichiers ----------

const list = (v: unknown): unknown[] => (Array.isArray(v) ? (v as unknown[]) : []);

/** Type d'une texture glTF d'après son extension. */
function imageMime(name: string): string {
  const e = name.split(".").pop()?.toLowerCase();
  return e === "png" ? "image/png" : e === "webp" ? "image/webp" : e === "ktx2" ? "image/ktx2" : "image/jpeg";
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => (typeof r.result === "string" ? resolve(r.result) : reject(new Error("lecture impossible")));
    r.onerror = () => reject(new Error("lecture impossible"));
    r.readAsDataURL(blob);
  });
}

export interface EmbeddedGltf {
  /** Le .gltf rendu autonome (fichiers intégrés). */
  blob: Blob;
  /** Fichiers importés en même temps et intégrés au .gltf (ils ne deviennent pas des objets). */
  used: File[];
  /** Fichiers référencés par le .gltf mais absents de l'import. */
  missing: string[];
}

/**
 * Un .gltf exporté de Blender référence souvent un .bin et des textures à côté de lui. Le projet ne garde qu'un
 * fichier par modèle : on intègre ces fichiers dans le .gltf (adresses data:), s'ils ont été importés ensemble.
 */
export async function embedGltf(gltf: File, others: File[]): Promise<EmbeddedGltf> {
  let json: unknown;
  try {
    json = JSON.parse(await gltf.text());
  } catch {
    throw new Error("fichier glTF illisible");
  }
  if (typeof json !== "object" || json === null) throw new Error("fichier glTF illisible");
  const byName = new Map(others.map((f) => [f.name.toLowerCase(), f] as const));
  const used: File[] = [];
  const missing: string[] = [];
  const embed = async (item: unknown, mime: (name: string) => string) => {
    if (typeof item !== "object" || item === null) return;
    const uri: unknown = Reflect.get(item, "uri");
    if (typeof uri !== "string" || uri.startsWith("data:")) return;
    let name = uri.split(/[?#]/)[0] ?? uri;
    try {
      name = decodeURIComponent(name);
    } catch {
      // Adresse déjà décodée : on la garde telle quelle.
    }
    name = name.split("/").pop() ?? name;
    const f = byName.get(name.toLowerCase());
    if (!f) {
      if (!missing.includes(name)) missing.push(name);
      return;
    }
    if (!used.includes(f)) used.push(f);
    Reflect.set(item, "uri", await dataUrl(new Blob([f], { type: mime(f.name) })));
  };
  for (const b of list(Reflect.get(json, "buffers"))) await embed(b, () => "application/octet-stream");
  for (const i of list(Reflect.get(json, "images"))) await embed(i, imageMime);
  return { blob: new Blob([JSON.stringify(json)], { type: "model/gltf+json" }), used, missing };
}
