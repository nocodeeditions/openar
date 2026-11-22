// Fichiers du template Okto.it fabriqués à la construction (le dépôt ne garde aucun fichier binaire) :
// - polices de la charte okto.it : Comfortaa (titres) et Open Sans (texte), SIL Open Font License 1.1, téléchargées
//   depuis jsDelivr, version et empreinte figées ; une feuille de style les déclare ;
// - icônes PNG 192 et 512 (éditeur) : carré Abysse, anneau O Brume et point produit Soleil, dessinés ici.
// Utilisé par l'éditeur (vite.config.ts : dist/okto/) et par le lecteur (vite.viewer.config.ts : racine du lecteur).

import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import type { Plugin } from "vite";

const CDN = "https://cdn.jsdelivr.net/npm/@fontsource-variable/";
const FONTS = {
  comfortaa: {
    url: `${CDN}comfortaa@5.3.0/files/comfortaa-latin-wght-normal.woff2`,
    sha256: "408f20ae9895ceefa460a383d76497a91abc469e3d00b49f080efc7f4b12c60e",
    license: `${CDN}comfortaa@5.3.0/LICENSE`,
    family: "Comfortaa",
    weights: "300 700",
  },
  openSans: {
    url: `${CDN}open-sans@5.3.0/files/open-sans-latin-wght-normal.woff2`,
    sha256: "d8e4fe0452aa2076429a9bb5d8757d00a994dd95986cf950e9a1a371b9a072a0",
    license: `${CDN}open-sans@5.3.0/LICENSE`,
    family: "Open Sans",
    weights: "300 800",
  },
} as const;

/** Couleurs de la charte okto.it (RVB). */
const ABYSSE = [6, 38, 48] as const;
const BRUME = [234, 242, 243] as const;
const SOLEIL = [255, 210, 94] as const;

const sha256 = (b: Uint8Array): string => createHash("sha256").update(b).digest("hex");

async function download(url: string): Promise<Uint8Array> {
  let last: unknown = null;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return new Uint8Array(await res.arrayBuffer());
      last = new Error(`HTTP ${res.status}`);
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

function fontsCss(files: { family: string; weights: string; file: string }[]): string {
  return [
    "/* Polices du template Okto.it (charte okto.it). Comfortaa et Open Sans : SIL Open Font License 1.1 (OFL-*.txt). */",
    ...files.map((f) => `@font-face{font-family:"${f.family}";font-style:normal;font-weight:${f.weights};font-display:swap;src:url("./${f.file}") format("woff2")}`),
    files.length === 0 ? "/* Polices indisponibles à la construction : polices de repli. */" : "",
    "",
  ].join("\n");
}

// ---------- icône PNG (RVBA) ----------

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(parts: Uint8Array[]): number {
  let c = 0xffffffff;
  for (const p of parts) for (const b of p) c = (CRC[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32([t, data]), 0);
  return Buffer.concat([len, t, Buffer.from(data), crc]);
}

/**
 * Icône du template, sur une grille de 512 : carré aux angles arrondis Abysse, anneau O Brume (l'emblème okto.it) et
 * point Soleil (la couleur produit d'AR, provisoire). Suréchantillonnage 4 × 4 pour des bords lisses.
 */
export function oktoIconPng(size: number): Buffer {
  const S = 4;
  const k = 512 / size;
  const rows = Buffer.alloc(size * (size * 4 + 1));
  const inRounded = (x: number, y: number): boolean => {
    const r = 112;
    const cx = Math.min(Math.max(x, r), 512 - r);
    const cy = Math.min(Math.max(y, r), 512 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  };
  const ring = (x: number, y: number): boolean => {
    const d = Math.hypot(x - 236, y - 256);
    return d >= 118 && d <= 162;
  };
  const dot = (x: number, y: number): boolean => Math.hypot(x - 352, y - 158) <= 46;
  for (let py = 0; py < size; py++) {
    const row = py * (size * 4 + 1);
    rows[row] = 0; // pas de filtre
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const x = (px + (sx + 0.5) / S) * k;
          const y = (py + (sy + 0.5) / S) * k;
          if (!inRounded(x, y)) continue;
          const c = dot(x, y) ? SOLEIL : ring(x, y) ? BRUME : ABYSSE;
          r += c[0];
          g += c[1];
          b += c[2];
          a += 255;
        }
      }
      const n = S * S;
      const o = row + 1 + px * 4;
      // Couleur moyenne des seuls échantillons couverts (prémultiplication inverse) : pas de liseré sombre au bord.
      const cov = a / 255;
      rows[o] = cov ? Math.round(r / cov) : 0;
      rows[o + 1] = cov ? Math.round(g / cov) : 0;
      rows[o + 2] = cov ? Math.round(b / cov) : 0;
      rows[o + 3] = Math.round(a / n);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 bits
  ihdr[9] = 6; // RVBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(rows)), chunk("IEND", new Uint8Array(0))]);
}

// ---------- extension Vite ----------

export interface OktoFilesOptions {
  /** Dossier de sortie (« okto/ » pour l'éditeur, « » pour le lecteur). */
  dir: string;
  /** Nom de la feuille des polices (« fonts.css » pour l'éditeur, « okto.css » pour le lecteur). */
  css: string;
  /** Préfixe des fichiers de police (« » pour l'éditeur, « okto- » pour le lecteur). */
  prefix: string;
  /** Icônes PNG 192 et 512 (éditeur seulement). */
  icons: boolean;
}

export function oktoFiles(o: OktoFilesOptions): Plugin {
  return {
    name: "ar-okto-files",
    apply: "build",
    async buildStart() {
      const done: { family: string; weights: string; file: string }[] = [];
      for (const [key, f] of Object.entries(FONTS)) {
        try {
          const font = await download(f.url);
          if (sha256(font) !== f.sha256) throw new Error("empreinte inattendue");
          const name = `${o.prefix}${key === "comfortaa" ? "comfortaa" : "open-sans"}.woff2`;
          this.emitFile({ type: "asset", fileName: o.dir + name, source: font });
          this.emitFile({ type: "asset", fileName: `${o.dir}OFL-${f.family.replace(/\s+/g, "")}.txt`, source: await download(f.license) });
          done.push({ family: f.family, weights: f.weights, file: name });
        } catch (e) {
          // Sans réseau, le template garde ses polices de repli (arrondies du système) : pas de quoi bloquer la version.
          this.warn(`Okto.it : ${f.family} non téléchargée (${e instanceof Error ? e.message : String(e)})`);
        }
      }
      this.emitFile({ type: "asset", fileName: o.dir + o.css, source: fontsCss(done) });
      if (!o.icons) return;
      for (const size of [192, 512]) this.emitFile({ type: "asset", fileName: `${o.dir}icon-${size}.png`, source: oktoIconPng(size) });
    },
  };
}
