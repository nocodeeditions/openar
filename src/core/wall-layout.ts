// Mur de phrases, partie sans dessin : lecture de la source de données (textes et tracés), capitales inversées,
// disposition des bandes.
// Le dessin (three.js, canvas) est dans wall.ts.

import type { OrbColor, Rgb } from "./model.ts";

/** Une bande placée : phrase, tour, position verticale (centre) et hauteur, en mètres, dans le repère de l'objet. */
export interface PlacedBand {
  index: number;
  tower: number;
  /** Rang dans la tour (0 en bas) : il alterne les couleurs et le sens du défilement. */
  level: number;
  x: number;
  y: number;
  z: number;
  height: number;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Premier texte non vide d'un objet (quand aucun champ n'est donné). */
function firstText(o: Obj): string {
  for (const v of Object.values(o)) if (typeof v === "string" && v.trim()) return v;
  return "";
}

/**
 * Tracé d'une phrase déjà dessiné par la source (objet `line` d'un élément de la liste) : contours au format SVG
 * (`pathParts`, ou `pathData` seul), remplis en evenodd, une partie par lettre au besoin ; passages inversés (`rects`,
 * abscisse et largeur) ; largeur d'une répétition de la phrase (`pw`, espace de fin compris) ; hauteur de la bande
 * (`canvasH`) ; haut et hauteur des rectangles inversés (`rectTopY`, `rectH`). Tout dans la même unité, le centième de
 * la taille de la police (1 em = 100), origine en haut à gauche. Utile pour les écritures qu'un navigateur ne sait pas mettre en forme comme la source.
 */
export interface PhraseLine {
  parts: string[];
  rects: { x: number; w: number }[];
  pw: number;
  height: number;
  rectTop: number;
  rectH: number;
}

export interface Phrase {
  text: string;
  /** Tracé fourni par la source ; null : la phrase est écrite avec la police du mur. */
  line: PhraseLine | null;
  /** Catégorie (orbe : champ `group` de la source) ; "" : aucune. */
  group: string;
}

/** Bornes d'un tracé reçu (protègent le téléphone d'une source trop lourde). */
const LINE_LIMITS = { parts: 400, chars: 300_000, rects: 60 };

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Tracé d'un élément de la liste, vérifié ; null s'il manque ou ne tient pas. */
export function parseLine(v: unknown): PhraseLine | null {
  if (!isObj(v)) return null;
  const raw = Array.isArray(v.pathParts) ? v.pathParts : typeof v.pathData === "string" ? [v.pathData] : null;
  if (!raw || raw.length === 0 || raw.length > LINE_LIMITS.parts) return null;
  const parts: string[] = [];
  let chars = 0;
  for (const d of raw) {
    if (typeof d !== "string") return null;
    chars += d.length;
    if (d.trim()) parts.push(d);
  }
  if (parts.length === 0 || chars > LINE_LIMITS.chars) return null;
  const { pw, canvasH, rectTopY, rectH } = v;
  if (!finite(pw) || pw <= 0 || !finite(canvasH) || canvasH <= 0 || !finite(rectTopY) || !finite(rectH)) return null;
  const rects: { x: number; w: number }[] = [];
  if (Array.isArray(v.rects)) {
    for (const r of v.rects.slice(0, LINE_LIMITS.rects)) if (isObj(r) && finite(r.x) && finite(r.w) && r.w > 0) rects.push({ x: r.x, w: r.w });
  }
  return { parts, rects, pw, height: canvasH, rectTop: rectTopY, rectH };
}

/**
 * Phrases d'une réponse JSON : un tableau de textes, ou d'objets dont on prend le champ `field` (« inputText »),
 * ou un objet qui contient un tel tableau (le premier trouvé). Un objet peut aussi porter le tracé de sa phrase
 * (`line`, voir PhraseLine) et sa catégorie (champ `group`, texte ou nombre). Textes vides retirés, `max` au plus
 * (0 : toutes).
 */
export function extractPhrases(data: unknown, field: string, max: number, group = ""): Phrase[] {
  let list: unknown[] = [];
  if (Array.isArray(data)) list = data;
  else if (isObj(data)) {
    const inner = Object.values(data).find((v) => Array.isArray(v));
    if (Array.isArray(inner)) list = inner;
  }
  const out: Phrase[] = [];
  for (const item of list) {
    const raw = typeof item === "string" ? item : isObj(item) ? (field ? item[field] : firstText(item)) : null;
    if (typeof raw !== "string") continue;
    const text = raw.replace(/\s+/g, " ").trim().slice(0, 300);
    if (!text) continue;
    const g = group && isObj(item) ? item[group] : null;
    out.push({ text, line: isObj(item) ? parseLine(item.line) : null, group: typeof g === "string" ? g.slice(0, 40) : typeof g === "number" ? String(g) : "" });
    if (max > 0 && out.length >= max) break;
  }
  return out;
}

/**
 * Passages en capitales du texte d'origine (« une AUTRE phrase » → « AUTRE ») : affichés en couleurs inversées
 * dans un rectangle plein. Deux mots en capitales séparés par des espaces forment un seul passage.
 */
export function knockoutRuns(text: string): [number, number][] {
  const runs: [number, number][] = [];
  for (const m of text.matchAll(/\p{Lu}+(?:\s+\p{Lu}+)*/gu)) runs.push([m.index, m.index + m[0].length]);
  return runs;
}

/**
 * Pied des tours, vu de dessus : en cercle autour du centre, la première à 45° ; quatre tours forment ainsi un carré
 * dont les coins sont à ± `spacing` sur chaque axe. Une seule tour : au centre.
 */
export function towerPositions(count: number, spacing: number): [number, number][] {
  if (count <= 1) return [[0, 0]];
  const r = spacing * Math.SQRT2;
  return Array.from({ length: count }, (_, i) => {
    const a = Math.PI / 4 + (i * 2 * Math.PI) / count;
    return [round(r * Math.cos(a)), round(r * Math.sin(a))];
  });
}

const round = (v: number): number => Math.round(v * 1e5) / 1e5;

/**
 * Tours : les phrases sont distribuées une par une sur les tours (la 1re sur la tour 1, la 2e sur la tour 2…) et
 * s'empilent depuis le sol. `heights` : hauteur de chaque bande, dans l'ordre des phrases.
 */
export function stackTowers(heights: readonly number[], count: number, spacing: number): PlacedBand[] {
  const feet = towerPositions(count, spacing);
  const top = feet.map(() => 0);
  const levels = feet.map(() => 0);
  return heights.map((h, i) => {
    const t = i % feet.length;
    const [x, z] = feet[t] ?? [0, 0];
    const y = (top[t] ?? 0) + h / 2;
    top[t] = (top[t] ?? 0) + h;
    const level = levels[t] ?? 0;
    levels[t] = level + 1;
    return { index: i, tower: t, level, x, y: round(y), z, height: h };
  });
}

/**
 * Cube : tours arrêtées à `height`. Les phrases sont prises dans l'ordre de `heights` (hauteur de chaque bande) : chacune
 * va sur la tour la moins haute si elle y tient, sinon on passe à la suivante (les petites comblent le haut). Si toutes
 * ne suffisent pas à remplir les tours, la liste est reprise (une phrase revient alors). Chaque tour est ensuite
 * ajustée pour atteindre `height` pile (les bandes s'étirent un peu). `index` : rang de la phrase dans `heights`.
 */
export function fillTowers(heights: readonly number[], count: number, spacing: number, height: number): PlacedBand[] {
  const feet = towerPositions(count, spacing);
  const towers = feet.map(() => ({ items: [] as number[], top: 0 }));
  const usable = heights.map((h, i) => [h, i] as const).filter(([h]) => h > 0 && h <= height);
  if (usable.length === 0) return [];
  const minH = Math.min(...usable.map(([h]) => h));
  const full = () => towers.every((t) => height - t.top < minH - 1e-9);
  for (let pass = 0; pass < 50 && !full(); pass++) {
    let placed = false;
    for (const [h, i] of usable) {
      const t = towers.reduce((a, b) => (b.top < a.top ? b : a));
      if (t.top + h > height + 1e-9) continue;
      t.items.push(i);
      t.top += h;
      placed = true;
      if (full()) break;
    }
    if (!placed) break;
  }
  const bands: PlacedBand[] = [];
  towers.forEach((t, k) => {
    const [x, z] = feet[k] ?? [0, 0];
    const f = t.top > 0 ? height / t.top : 1;
    let y = 0;
    t.items.forEach((i, level) => {
      const h = (heights[i] ?? 0) * f;
      bands.push({ index: i, tower: k, level, x, y: round(y + h / 2), z, height: h });
      y += h;
    });
  });
  return bands;
}

/** Réglages du tapis, en mètres (voir WallSettings). */
export interface RugShape {
  /** Largeur visée de chaque rangée. */
  width: number;
  /** Hauteur des phrases = profondeur d'une rangée. */
  row: number;
  /** Brique la plus longue, en hauteurs de phrase (une phrase plus longue défile dans sa brique). */
  max: number;
  /** Bords irréguliers : début et fin de chaque rangée décalés au hasard, jusqu'à cette distance. */
  edge: number;
}

/** Brique la plus courte, en hauteurs de phrase (une phrase plus courte s'y répète). */
export const RUG_MIN = 2.5;

/** Une brique du tapis : phrase (rang dans l'ordre du tapis), rangée, centre en x, longueur. */
export interface RugBrick {
  index: number;
  row: number;
  x: number;
  len: number;
}

/** Nombre pseudo-aléatoire fixe entre 0 et 1 pour une clé (le tapis garde sa forme d'une ouverture à l'autre). */
export function hash01(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/**
 * Tapis : briques de phrases bord à bord, en rangées. Longueur d'une brique = hauteur × rapport largeur/hauteur de la
 * phrase (`ratios`, dans l'ordre du tapis), borné entre RUG_MIN et `max`. Chaque rangée commence et finit à une place
 * tirée au hasard (fixe pour la rangée) autour de ± width/2 ; on passe à la suivante une fois sa fin dépassée.
 */
export function layRug(ratios: readonly number[], s: RugShape): { bricks: RugBrick[]; rows: number } {
  const bricks: RugBrick[] = [];
  const half = s.width / 2;
  const start = (r: number) => -half - hash01(`debut ${r}`) * s.edge;
  const end = (r: number) => half + (hash01(`fin ${r}`) - 0.5) * s.edge;
  let row = 0;
  let x = start(0);
  ratios.forEach((ratio, index) => {
    if (x >= end(row)) {
      row++;
      x = start(row);
    }
    const len = s.row * Math.min(Math.max(ratio, RUG_MIN), Math.max(s.max, RUG_MIN));
    bricks.push({ index, row, x: round(x + len / 2), len: round(len) });
    x += len;
  });
  return { bricks, rows: bricks.length ? row + 1 : 0 };
}

/** Tropiques : la bande va d'un tropique à l'autre (± 23,44° de latitude). */
export const TROPIC = (23.44 * Math.PI) / 180;

/** Une brique des Tropiques : phrase (rang dans l'ordre de la pose), rangée, rang dans la rangée, place sur la sphère. */
export interface GlobeBrick {
  index: number;
  row: number;
  col: number;
  /** Latitude du centre de la rangée, en radians. */
  lat: number;
  /** Longitude du début de la brique et son étendue, en radians. */
  a0: number;
  da: number;
  /** Longueur de la brique sur sa rangée, en mètres. */
  len: number;
}

/**
 * Tropiques : briques de phrases bord à bord, en rangées, sur la bande de ± `phi` de latitude d'une sphère de rayon
 * `radius`. Le nombre de rangées est choisi pour que toutes les phrases remplissent la bande : la hauteur des phrases
 * (`height`) en découle. Surface de la bande ≈ n rangées × 2πR·sin(phi)/phi de tour moyen × h, avec h = 2R·phi/n, donc
 * n² = phi²·S / (π·sin phi), S étant la somme des longueurs de briques en hauteurs de phrase. Les phrases sont
 * réparties selon le tour de chaque rangée (plus court près des tropiques), puis chaque rangée est ajustée pour faire
 * le tour exactement (la phrase défile dans sa brique : une brique un peu plus longue en montre davantage).
 * Chaque rangée commence à une longitude tirée par `random` : les joints sont en quinconce.
 */
export function layGlobe(
  ratios: readonly number[],
  s: { radius: number; max: number; phi?: number },
  random: () => number = Math.random,
): { bricks: GlobeBrick[]; rows: number; height: number } {
  const phi = s.phi ?? TROPIC;
  const c = ratios.map((r) => Math.min(Math.max(r, RUG_MIN), Math.max(s.max, RUG_MIN)));
  const total = c.reduce((a, b) => a + b, 0);
  if (!total || s.radius <= 0) return { bricks: [], rows: 0, height: 0 };
  const n = Math.max(1, Math.round(phi * Math.sqrt(total / (Math.PI * Math.sin(phi)))));
  const step = (2 * phi) / n;
  const lats = Array.from({ length: n }, (_, k) => -phi + (k + 0.5) * step);
  const tours = lats.map((l) => Math.cos(l));
  const tourSum = tours.reduce((a, b) => a + b, 0);
  const rows: number[][] = lats.map(() => []);
  let acc = 0;
  let k = 0;
  let bound = (total * (tours[0] ?? 0)) / tourSum;
  c.forEach((ci, i) => {
    while (k < n - 1 && acc + ci / 2 > bound) {
      k++;
      bound += (total * (tours[k] ?? 0)) / tourSum;
    }
    rows[k]?.push(i);
    acc += ci;
  });
  const bricks: GlobeBrick[] = [];
  rows.forEach((list, r) => {
    const sum = list.reduce((a, i) => a + (c[i] ?? 0), 0);
    const lat = lats[r] ?? 0;
    let a = random() * 2 * Math.PI;
    list.forEach((i, col) => {
      const da = (2 * Math.PI * (c[i] ?? 0)) / sum;
      bricks.push({ index: i, row: r, col, lat, a0: a, da, len: da * s.radius * Math.cos(lat) });
      a += da;
    });
  });
  return { bricks, rows: n, height: s.radius * step };
}

/** Orbe : un territoire coloré (une catégorie) et son nombre de phrases. */
export interface OrbTerritory {
  key: string;
  color: Rgb;
  count: number;
}

/** Couleur n° `i` répartie sur le cercle chromatique (angle d'or), vive et claire. */
export function goldenColor(i: number): Rgb {
  return hslRgb((i * 137.508) % 360, 0.85, 0.6);
}

/** Teinte (degrés), saturation et luminosité (0 à 1) → couleur 0–255. */
export function hslRgb(h: number, s: number, l: number): Rgb {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

/**
 * Orbe : territoires dans l'ordre de la palette (une catégorie sans phrase garde sa place et sa couleur) ; les
 * phrases d'une catégorie absente de la palette ne comptent pas. Sans palette : les catégories des phrases dans
 * l'ordre où elles arrivent, en couleurs de l'angle d'or.
 */
export function orbTerritories(phrases: readonly Phrase[], palette: readonly OrbColor[]): OrbTerritory[] {
  const counts = new Map<string, number>();
  for (const ph of phrases) counts.set(ph.group, (counts.get(ph.group) ?? 0) + 1);
  if (palette.length) return palette.map((c) => ({ key: c.key, color: c.color, count: counts.get(c.key) ?? 0 }));
  return [...counts].map(([key, count], i) => ({ key, color: goldenColor(i), count }));
}
