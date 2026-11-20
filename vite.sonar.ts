// Fichiers du template Sonar fabriqués à la construction (le dépôt ne garde aucun fichier binaire) :
// - polices : Jost (texte, SIL Open Font License 1.1) téléchargée depuis jsDelivr, version et empreinte figées ;
//   Nofutura (logo et titres, © No Code éditions) décodée de src/themes/sonar/nofutura.woff2.b64 ; une feuille de
//   style les déclare ;
// - icônes PNG 192 et 512 (éditeur) : public/sonar/icon.svg, un tracé blanc sur un carré noir, rastérisé ici.
// Utilisé par l'éditeur (vite.config.ts : dist/sonar/) et par le lecteur (vite.viewer.config.ts : racine du lecteur).

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import type { Plugin } from "vite";

const JOST = "https://cdn.jsdelivr.net/npm/@fontsource-variable/jost@5.3.0/";
const JOST_FONT = { url: `${JOST}files/jost-latin-wght-normal.woff2`, sha256: "7726a5cd6f3c0e876c028ea2a643d45f7aad4b0f164b70966c669f4a4668f4b9" };
const NOFUTURA_SHA256 = "c95081fb97bec9946ac5f477ca41b0494c11850fa4089b7fbe3b755edbe85b72";
const file = (rel: string): string => fileURLToPath(new URL(rel, import.meta.url));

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

function fontsCss(jost: string | null, nofutura: Uint8Array): string {
  return [
    "/* Polices du template Sonar. Jost : © The Jost Project Authors, SIL Open Font License 1.1 (OFL-Jost.txt).",
    "   Nofutura : © No Code éditions, réservée aux templates No Code. */",
    jost ? `@font-face{font-family:"Jost";font-style:normal;font-weight:100 900;font-display:swap;src:url("./${jost}") format("woff2")}` : "/* Jost indisponible à la construction : polices de repli. */",
    `@font-face{font-family:"Nofutura";font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${Buffer.from(nofutura).toString("base64")}) format("woff2")}`,
    "",
  ].join("\n");
}

// ---------- rastérisation de l'icône (remplissage non nul, couverture exacte en largeur, 4 sous-lignes) ----------

type Poly = [number, number][];

/** Contours d'un tracé SVG (M, L, H, V, C, S, Q, T, Z, absolus et relatifs), courbes découpées en segments. */
export function pathPolygons(d: string): Poly[] {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtZz]|[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g) ?? [];
  if (/[Aa]/.test(d)) throw new Error("icône Sonar : les arcs (A) ne sont pas pris en charge");
  const polys: Poly[] = [];
  let poly: Poly = [];
  let i = 0;
  let cmd = "";
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  // Dernier point de contrôle (pour S et T).
  let cx = 0;
  let cy = 0;
  let prev = "";
  const num = (): number => {
    const t = tokens[i++];
    const v = Number(t);
    if (t === undefined || Number.isNaN(v)) throw new Error("icône Sonar : tracé illisible");
    return v;
  };
  const steps = 16;
  const cubic = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void => {
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      poly.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
    cx = x2;
    cy = y2;
    x = x3;
    y = y3;
  };
  const quad = (x1: number, y1: number, x2: number, y2: number): void => {
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      poly.push([u * u * x + 2 * u * t * x1 + t * t * x2, u * u * y + 2 * u * t * y1 + t * t * y2]);
    }
    cx = x1;
    cy = y1;
    x = x2;
    y = y2;
  };
  const close = (): void => {
    if (poly.length > 2) polys.push(poly);
    poly = [];
  };
  while (i < tokens.length) {
    const t = tokens[i] ?? "";
    if (/[A-Za-z]/.test(t)) {
      cmd = t;
      i++;
    } else if (cmd === "M") cmd = "L";
    else if (cmd === "m") cmd = "l";
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case "M":
        close();
        x = ox + num();
        y = oy + num();
        sx = x;
        sy = y;
        poly.push([x, y]);
        break;
      case "L":
        x = ox + num();
        y = oy + num();
        poly.push([x, y]);
        break;
      case "H":
        x = ox + num();
        poly.push([x, y]);
        break;
      case "V":
        y = oy + num();
        poly.push([x, y]);
        break;
      case "C": {
        const x1 = ox + num();
        const y1 = oy + num();
        const x2 = ox + num();
        const y2 = oy + num();
        cubic(x1, y1, x2, y2, ox + num(), oy + num());
        break;
      }
      case "S": {
        const smooth = /[CcSs]/.test(prev);
        const x1 = smooth ? 2 * x - cx : x;
        const y1 = smooth ? 2 * y - cy : y;
        const x2 = ox + num();
        const y2 = oy + num();
        cubic(x1, y1, x2, y2, ox + num(), oy + num());
        break;
      }
      case "Q": {
        const x1 = ox + num();
        const y1 = oy + num();
        quad(x1, y1, ox + num(), oy + num());
        break;
      }
      case "T": {
        const smooth = /[QqTt]/.test(prev);
        quad(smooth ? 2 * x - cx : x, smooth ? 2 * y - cy : y, ox + num(), oy + num());
        break;
      }
      case "Z":
        close();
        x = sx;
        y = sy;
        break;
      default:
        throw new Error(`icône Sonar : commande « ${cmd} » inconnue`);
    }
    prev = cmd;
  }
  close();
  return polys;
}

/** Couverture (0 à 1) de chaque pixel d'une image `size` × `size` montrant `polys` dans le cadre `box` (x, y, l, h). */
export function coverage(polys: Poly[], box: readonly [number, number, number, number], size: number): Float32Array {
  const out = new Float32Array(size * size);
  const kx = size / box[2];
  const ky = size / box[3];
  const edges = polys.flatMap((p) => p.map((a, j) => [a, p[(j + 1) % p.length] ?? a] as const)).map(([a, b]) => [(a[0] - box[0]) * kx, (a[1] - box[1]) * ky, (b[0] - box[0]) * kx, (b[1] - box[1]) * ky] as const);
  const SUB = 4;
  for (let row = 0; row < size * SUB; row++) {
    const yy = (row + 0.5) / SUB;
    const py = Math.floor(yy);
    const hits: [number, number][] = [];
    for (const [x0, y0, x1, y1] of edges) {
      if (y0 === y1 || yy < Math.min(y0, y1) || yy >= Math.max(y0, y1)) continue;
      hits.push([x0 + ((yy - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    let wind = 0;
    for (let h = 0; h < hits.length; h++) {
      const [xa, dir] = hits[h] ?? [0, 0];
      wind += dir;
      const xb = hits[h + 1]?.[0];
      if (wind === 0 || xb === undefined) continue;
      const a = Math.max(0, xa);
      const b = Math.min(size, xb);
      for (let px = Math.floor(a); px < b && px < size; px++) {
        const cov = Math.min(b, px + 1) - Math.max(a, px);
        if (cov > 0) out[py * size + px] = (out[py * size + px] ?? 0) + cov / SUB;
      }
    }
  }
  return out;
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  let c = 0xffffffff;
  for (const b of Buffer.concat([head.subarray(4), data])) c = (CRC[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE((c ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}

/** PNG en niveaux de gris : blanc là où le tracé couvre le pixel, noir ailleurs. */
export function iconPng(svg: string, size: number): Buffer {
  const vb = /viewBox="([^"]+)"/.exec(svg)?.[1]?.trim().split(/[\s,]+/).map(Number);
  const d = /<path\b[^>]*\sd="([^"]+)"/.exec(svg)?.[1];
  if (vb?.length !== 4 || vb.some((n) => Number.isNaN(n)) || !d) throw new Error("icône Sonar : viewBox ou tracé introuvable");
  const cov = coverage(pathPolygons(d), [vb[0] ?? 0, vb[1] ?? 0, vb[2] ?? 1, vb[3] ?? 1], size);
  const rows = Buffer.alloc(size * (size + 1));
  for (let y = 0; y < size; y++) {
    rows[y * (size + 1)] = 0;
    for (let x = 0; x < size; x++) rows[y * (size + 1) + 1 + x] = Math.round(Math.min(1, cov[y * size + x] ?? 0) * 255);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 bits
  ihdr[9] = 0; // niveaux de gris
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(rows)), chunk("IEND", new Uint8Array(0))]);
}

// ---------- extension Vite ----------

export interface SonarFilesOptions {
  /** Dossier de sortie (« sonar/ » pour l'éditeur, « » pour le lecteur). */
  dir: string;
  /** Noms de la feuille de style et du fichier de Jost. */
  css: string;
  font: string;
  /** Icônes PNG 192 et 512 (éditeur seulement). */
  icons: boolean;
}

export function sonarFiles(o: SonarFilesOptions): Plugin {
  return {
    name: "ar-sonar-files",
    apply: "build",
    async buildStart() {
      const nofutura = Buffer.from(readFileSync(file("./src/themes/sonar/nofutura.woff2.b64"), "utf8").replace(/\s+/g, ""), "base64");
      if (sha256(nofutura) !== NOFUTURA_SHA256) this.error("Sonar : la police Nofutura (src/themes/sonar/nofutura.woff2.b64) est altérée.");
      let jost: string | null = null;
      try {
        const font = await download(JOST_FONT.url);
        if (sha256(font) !== JOST_FONT.sha256) throw new Error("empreinte inattendue");
        this.emitFile({ type: "asset", fileName: o.dir + o.font, source: font });
        this.emitFile({ type: "asset", fileName: `${o.dir}OFL-Jost.txt`, source: await download(`${JOST}LICENSE`) });
        jost = o.font;
      } catch (e) {
        // Sans réseau, le template garde ses polices de repli (Futura, Century Gothic) : pas de quoi bloquer la version.
        this.warn(`Sonar : Jost non téléchargée (${e instanceof Error ? e.message : String(e)})`);
      }
      this.emitFile({ type: "asset", fileName: o.dir + o.css, source: fontsCss(jost, nofutura) });
      if (!o.icons) return;
      const svg = readFileSync(file("./public/sonar/icon.svg"), "utf8");
      for (const size of [192, 512]) this.emitFile({ type: "asset", fileName: `${o.dir}icon-${size}.png`, source: iconPng(svg, size) });
    },
  };
}
