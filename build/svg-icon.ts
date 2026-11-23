// Icônes PNG des thèmes, dessinées à la construction d'après leur public/icon.svg (aucun fichier binaire dans le dépôt).
// Un SVG simple suffit : viewBox, puis des <rect> (angles arrondis par rx), <circle> (plein ou en trait) et <path>
// (remplis ; M, L, H, V, C, S, Q, T, Z), en couleurs #rgb ou #rrggbb, peints dans l'ordre. Remplissage non nul,
// couverture exacte en largeur sur 4 sous-lignes pour les tracés, 4 × 4 échantillons pour les rectangles et les cercles.

import { encodePng } from "./png.ts";

type Poly = [number, number][];

/** Contours d'un tracé SVG (M, L, H, V, C, S, Q, T, Z, absolus et relatifs), courbes découpées en segments. */
export function pathPolygons(d: string): Poly[] {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtZz]|[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g) ?? [];
  if (/[Aa]/.test(d)) throw new Error("icône : les arcs (A) ne sont pas pris en charge");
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
    if (t === undefined || Number.isNaN(v)) throw new Error("icône : tracé illisible");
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
        throw new Error(`icône : commande « ${cmd} » inconnue`);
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

type Rgb = readonly [number, number, number];
interface Shape {
  color: Rgb;
  opacity: number;
  /** Couverture (0 à 1) de chaque pixel. */
  cover: (size: number, box: readonly [number, number, number, number]) => Float32Array;
}

const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null;
const numAttr = (tag: string, name: string, fallback = 0): number => {
  const v = attr(tag, name);
  const n = v === null ? fallback : Number(v);
  if (Number.isNaN(n)) throw new Error(`icône : ${name}="${v ?? ""}" illisible`);
  return n;
};

function rgb(v: string): Rgb | null {
  if (v === "none") return null;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (!m?.[1]) throw new Error(`icône : couleur « ${v} » (attendu #rgb, #rrggbb ou none)`);
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Couverture par suréchantillonnage (4 × 4) d'une forme donnée par un test « ce point est dedans ». */
function sampled(inside: (x: number, y: number) => boolean): Shape["cover"] {
  return (size, box) => {
    const out = new Float32Array(size * size);
    const S = 4;
    const kx = box[2] / size;
    const ky = box[3] / size;
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        let n = 0;
        for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) if (inside(box[0] + (px + (sx + 0.5) / S) * kx, box[1] + (py + (sy + 0.5) / S) * ky)) n++;
        out[py * size + px] = n / (S * S);
      }
    }
    return out;
  };
}

function shapes(svg: string): Shape[] {
  const out: Shape[] = [];
  for (const m of svg.matchAll(/<(rect|circle|path)\b[^>]*>/g)) {
    const tag = m[0];
    const opacity = numAttr(tag, "opacity", 1);
    const fill = rgb(attr(tag, "fill") ?? "#000000");
    const stroke = rgb(attr(tag, "stroke") ?? "none");
    if (m[1] === "rect") {
      const x = numAttr(tag, "x");
      const y = numAttr(tag, "y");
      const w = numAttr(tag, "width");
      const h = numAttr(tag, "height");
      const r = Math.min(numAttr(tag, "rx"), w / 2, h / 2);
      if (fill)
        out.push({
          color: fill,
          opacity,
          cover: sampled((px, py) => {
            if (px < x || py < y || px > x + w || py > y + h) return false;
            const cx = Math.min(Math.max(px, x + r), x + w - r);
            const cy = Math.min(Math.max(py, y + r), y + h - r);
            return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
          }),
        });
    } else if (m[1] === "circle") {
      const cx = numAttr(tag, "cx");
      const cy = numAttr(tag, "cy");
      const r = numAttr(tag, "r");
      if (fill) out.push({ color: fill, opacity, cover: sampled((px, py) => Math.hypot(px - cx, py - cy) <= r) });
      if (stroke) {
        const half = numAttr(tag, "stroke-width", 1) / 2;
        out.push({ color: stroke, opacity, cover: sampled((px, py) => Math.abs(Math.hypot(px - cx, py - cy) - r) <= half) });
      }
    } else {
      const d = attr(tag, "d");
      if (!d) throw new Error("icône : <path> sans d");
      if (stroke) throw new Error("icône : les tracés en trait (stroke) ne sont pas pris en charge, seulement remplis");
      if (fill) {
        const polys = pathPolygons(d);
        out.push({ color: fill, opacity, cover: (size, box) => coverage(polys, box, size) });
      }
    }
  }
  return out;
}

/** PNG carré de `size` pixels d'après le SVG de l'icône (fond transparent là où rien n'est peint). */
export function svgIconPng(svg: string, size: number): Buffer {
  const vb = /viewBox="([^"]+)"/.exec(svg)?.[1]?.trim().split(/[\s,]+/).map(Number);
  if (vb?.length !== 4 || vb.some((n) => Number.isNaN(n))) throw new Error("icône : viewBox introuvable");
  const box = [vb[0] ?? 0, vb[1] ?? 0, vb[2] ?? 1, vb[3] ?? 1] as const;
  const list = shapes(svg);
  if (list.length === 0) throw new Error("icône : aucune forme (rect, circle ou path)");
  // Peinture dans l'ordre (source sur destination), en couleurs prémultipliées.
  const acc = new Float32Array(size * size * 4);
  for (const s of list) {
    const cov = s.cover(size, box);
    for (let i = 0; i < size * size; i++) {
      const a = Math.min(1, cov[i] ?? 0) * s.opacity;
      if (a <= 0) continue;
      const o = i * 4;
      acc[o] = s.color[0] * a + (acc[o] ?? 0) * (1 - a);
      acc[o + 1] = s.color[1] * a + (acc[o + 1] ?? 0) * (1 - a);
      acc[o + 2] = s.color[2] * a + (acc[o + 2] ?? 0) * (1 - a);
      acc[o + 3] = a + (acc[o + 3] ?? 0) * (1 - a);
    }
  }
  const px = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    const a = acc[o + 3] ?? 0;
    px[o] = a ? Math.round((acc[o] ?? 0) / a) : 0;
    px[o + 1] = a ? Math.round((acc[o + 1] ?? 0) / a) : 0;
    px[o + 2] = a ? Math.round((acc[o + 2] ?? 0) / a) : 0;
    px[o + 3] = Math.round(a * 255);
  }
  return encodePng(size, px);
}
