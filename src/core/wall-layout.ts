// Mur de phrases, partie sans dessin : lecture de la source de données, capitales inversées, disposition des bandes.
// Le dessin (three.js, canvas) est dans wall.ts.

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
 * Phrases d'une réponse JSON : un tableau de textes, ou d'objets dont on prend le champ `field` (« inputText »),
 * ou un objet qui contient un tel tableau (le premier trouvé). Textes vides retirés, `max` au plus.
 */
export function extractTexts(data: unknown, field: string, max: number): string[] {
  let list: unknown[] = [];
  if (Array.isArray(data)) list = data;
  else if (isObj(data)) {
    const inner = Object.values(data).find((v) => Array.isArray(v));
    if (Array.isArray(inner)) list = inner;
  }
  const out: string[] = [];
  for (const item of list) {
    const raw = typeof item === "string" ? item : isObj(item) ? (field ? item[field] : firstText(item)) : null;
    if (typeof raw !== "string") continue;
    const t = raw.replace(/\s+/g, " ").trim().slice(0, 300);
    if (t) out.push(t);
    if (out.length >= max) break;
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
