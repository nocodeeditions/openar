// Arbre du mur de phrases (disposition « Tree », demande de Rudy du 3 décembre, essai validé sur
// https://claude.ai/artifact/NCa21WK1msie3dXmd3smhm) : un arbre fantôme, translucide et bleuté, au tronc de brins
// torsadés, pied large façon bonsaï, racines étalées. Les phrases y pendent en bandes verticales (wall.ts).
// La forme vient d'un numéro : un même numéro donne toujours le même arbre.

import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);

/** Hasard reproductible (mulberry32) : un numéro, un arbre. */
function seeded(seed: number): () => number {
  let a = (seed * 7919 + 13) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Frame {
  T: THREE.Vector3;
  N: THREE.Vector3;
  B: THREE.Vector3;
}

/** Repère le long d'une ligne de points, transporté d'un point à l'autre (sans retournement). */
function frames(pts: readonly THREE.Vector3[]): Frame[] {
  const out: Frame[] = [];
  let N: THREE.Vector3 | null = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.min(i + 1, pts.length - 1)];
    const b = pts[Math.max(i - 1, 0)];
    const T = a && b ? a.clone().sub(b).normalize() : UP.clone();
    if (!N) N = Math.abs(T.y) < 0.9 ? new THREE.Vector3().crossVectors(T, UP).normalize() : new THREE.Vector3(1, 0, 0);
    else N = N.clone().sub(T.clone().multiplyScalar(N.dot(T))).normalize();
    out.push({ T, N, B: new THREE.Vector3().crossVectors(T, N) });
  }
  return out;
}

/** Les tubes de l'arbre, mis bout à bout dans une seule géométrie. */
class Tubes {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly idx: number[] = [];

  /** Un tube effilé le long de `pts`, de rayon `rads` ; rien ne passe sous le sol (y = 0). */
  add(pts: readonly THREE.Vector3[], rads: readonly number[], radial: number): void {
    const fr = frames(pts);
    const base = this.pos.length / 3;
    pts.forEach((p, i) => {
      const f = fr[i];
      const r = rads[i] ?? 0;
      if (!f) return;
      for (let j = 0; j < radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        const d = f.N.clone().multiplyScalar(Math.cos(a)).add(f.B.clone().multiplyScalar(Math.sin(a)));
        // Posé à plat au sol (demande de Rudy) : l'ombre ne paraît pas flotter.
        this.pos.push(p.x + d.x * r, Math.max(0, p.y + d.y * r), p.z + d.z * r);
        this.nor.push(d.x, d.y, d.z);
      }
    });
    for (let i = 0; i < pts.length - 1; i++) {
      for (let j = 0; j < radial; j++) {
        const a = base + i * radial + j;
        const b = base + i * radial + ((j + 1) % radial);
        this.idx.push(a, a + radial, b, b, a + radial, b + radial);
      }
    }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setIndex(this.idx);
    return g;
  }
}

/** Un rameau où pendent les phrases : sa ligne et sa longueur (m). */
export interface TreeTwig {
  curve: THREE.CatmullRomCurve3;
  len: number;
  /** Sur une branche haute : gardé aux phrases trop longues pour le reste de l'arbre. */
  high?: boolean;
}

export interface Tree {
  geometry: THREE.BufferGeometry;
  /** Rameaux (branches fines), où les phrases s'accrochent. */
  twigs: TreeTwig[];
  /** Hauteur de la première fourche, en haut du tronc (m). */
  fork: number;
}

/** Profondeur des branches (0 : le tronc). */
const MAX_DEPTH = 4;
/** Tronc : hauteur jusqu'à la première fourche, rayon, nombre de brins. */
const TRUNK = { height: 1.8, radius: 0.36, strands: 12 };

/** Hauteur d'un arbre, à peu près (m) : le lecteur cadre la vue 3D dessus. */
export const TREE_HEIGHT = 4.8;

/**
 * L'arbre n° `seed` : des brins entrelacés qui se partagent à chaque fourche, coudes et nœuds, rameaux qui retombent ;
 * tronc large au pied (évasement façon bonsaï) et racines étalées sur le sol. Avec `reach` (m), une ou deux branches de
 * plus montent de la fourche jusqu'à cette hauteur et s'y ramifient : les plus longues phrases y pendent sans toucher le
 * sol (demande de Rudy, 3 décembre : le reste de l'arbre ne change pas).
 */
export function growTree(seed: number, reach = 0, limbs = 1): Tree {
  let rnd = seeded(seed);
  let high = false;
  const rv = () => new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
  const tubes = new Tubes();
  const twigs: TreeTwig[] = [];

  const grow = (start: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, nStr: number, depth: number, phase: number, onEnd?: (p: THREE.Vector3) => void, climb?: number): void => {
    const ctrl = [start.clone()];
    const d = dir.clone();
    const p = start.clone();
    const steps = depth <= 1 ? 6 : 4;
    for (let i = 1; i <= steps; i++) {
      d.add(rv().multiplyScalar(depth === 0 ? 0.75 : depth === 1 ? 0.7 : 0.5));
      if (depth >= 3) d.y -= 0.14;
      if (depth === 0) {
        d.lerp(UP, 0.18);
        d.y = Math.max(d.y, 0.45);
      }
      if (climb !== undefined) {
        d.lerp(UP, 0.3);
        d.y = Math.max(d.y, 0.55);
      }
      d.normalize();
      p.add(d.clone().multiplyScalar(len / steps));
      ctrl.push(p.clone());
    }
    // Branche haute : son bout arrive juste à la hauteur `climb`.
    const rise = p.y - start.y;
    if (climb !== undefined && rise > 0.1) for (const c of ctrl) c.y = start.y + ((c.y - start.y) * (climb - start.y)) / rise;
    // Ses ramures ont la taille de celles d'une branche ordinaire.
    const base = climb !== undefined ? TRUNK.height * 0.73 : len;
    // Nœuds : des renflements au hasard le long des grosses branches.
    const knots = depth <= 1 ? [0, 1, 2, 3].map(() => [0.25 + rnd() * 0.75, 0.05 + rnd() * 0.06, 0.25 + rnd() * 0.4] as const) : [];
    const knot = (t: number) => knots.reduce((k, [c, w, a]) => k + a * Math.exp(-(((t - c) / w) ** 2)), 0);
    const curve = new THREE.CatmullRomCurve3(ctrl);
    const segs = depth === 0 ? 90 : Math.max(14, Math.round(len * 36));
    const sp = curve.getSpacedPoints(segs);
    const fr = frames(sp);
    const twist = (depth === 0 ? 1.7 : 1.1) * Math.PI * 2;
    for (let s = 0; s < nStr; s++) {
      const pts: THREE.Vector3[] = [];
      const rads: number[] = [];
      sp.forEach((c, i) => {
        const f = fr[i];
        if (!f) return;
        const t = i / segs;
        const taper = depth === 0 ? 1 - 0.62 * Math.sqrt(t) : 1 - 0.38 * t;
        const foot = Math.max(0, 1 - t / 0.3);
        const flare = depth === 0 ? 1 + 2.2 * foot ** 2 : 1;
        const R = rad * taper * flare * (1 + knot(t)) * (0.6 + 0.3 * Math.sin(7 * t + s * 1.7) + (depth <= 1 ? 0.28 * Math.sin(13 * t + s * 2.3) ** 2 : 0));
        const a = (2 * Math.PI * s) / nStr + phase + twist * t + (depth <= 1 ? 0.7 * Math.sin(4.5 * t + s * 2.1) : 0);
        pts.push(c.clone().add(f.N.clone().multiplyScalar(Math.cos(a) * R)).add(f.B.clone().multiplyScalar(Math.sin(a) * R)));
        rads.push(rad * 0.4 * taper * (depth === 0 ? 1 + 1.1 * foot : 1) * (1 + 0.5 * knot(t)) * (0.7 + 0.45 * Math.sin(5 * t + s * 1.3) ** 2));
      });
      tubes.add(pts, rads, depth <= 1 ? 7 : 5);
    }
    if (depth >= 2) twigs.push(high ? { curve, len, high } : { curve, len });
    onEnd?.(curve.getPointAt(1));
    if (depth === MAX_DEPTH) return;
    const end = sp[sp.length - 1];
    const last = fr[fr.length - 1];
    if (!end || !last) return;
    const T = curve.getTangentAt(1);
    const kids = depth === 0 ? 3 + (rnd() < 0.5 ? 1 : 0) : rnd() < 0.35 ? 3 : 2;
    const turn = rnd() * 6.3;
    for (let k = 0; k < kids; k++) {
      const a = turn + (2 * Math.PI * k) / kids + rnd() * 0.7;
      const spread = (depth === 0 ? 0.6 : 0.45) + rnd() * 0.35;
      const side = last.N.clone().multiplyScalar(Math.cos(a)).add(last.B.clone().multiplyScalar(Math.sin(a)));
      const nd = T.clone().multiplyScalar(Math.cos(spread)).add(side.multiplyScalar(Math.sin(spread)));
      if (depth <= 1) nd.y += 0.25;
      grow(end, nd.normalize(), base * (0.66 + rnd() * 0.14), rad * (depth === 0 ? 0.42 : 0.58), Math.max(2, Math.round(nStr * 0.6)), depth + 1, rnd() * 6.3);
    }
    if (depth >= 1 && depth <= 2 && rnd() < 0.6) {
      const t = 0.4 + rnd() * 0.3;
      const a = rnd() * 6.3;
      const f = fr[Math.round(t * segs)];
      if (!f) return;
      const nd = curve.getTangentAt(t).multiplyScalar(0.6).add(f.N.clone().multiplyScalar(Math.cos(a)).add(f.B.clone().multiplyScalar(Math.sin(a)))).normalize();
      grow(curve.getPointAt(t), nd, base * 0.55, rad * 0.5, 2, depth + 2, rnd() * 6.3);
    }
  };

  let fork = new THREE.Vector3(0, TRUNK.height, 0);
  const trunkEnd = (p: THREE.Vector3): void => {
    fork = p;
  };
  grow(new THREE.Vector3(0, 0, 0), UP, TRUNK.height, TRUNK.radius, TRUNK.strands, 0, 0, trunkEnd);
  // Racines : quelques brins qui partent du pied et s'étalent sur le sol.
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + rnd() * 0.4;
    const L = 1 + rnd() * 0.7;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const curve = new THREE.CatmullRomCurve3(
      [
        [0.12, 0.75],
        [0.42, 0.25],
        [L * 0.6, 0.03],
        [L, -0.03],
      ].map(([r = 0, y = 0]) => new THREE.Vector3(c * r, y, s * r)),
    );
    const pts = curve.getSpacedPoints(28);
    tubes.add(
      pts,
      pts.map((_, i) => 0.1 * (1 - (i / 28) * 0.85)),
      7,
    );
  }
  // Branches hautes, tirées à part : l'arbre lui-même reste celui du numéro `seed`.
  const target = reach + 0.3;
  if (target > fork.y + 1) {
    rnd = seeded(seed + 7777);
    high = true;
    const turn = rnd() * 6.3;
    for (let k = 0; k < Math.min(2, limbs); k++) {
      const a = turn + k * Math.PI + rnd() * 0.6;
      const dir = new THREE.Vector3(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize();
      // Profondeur 2 : une ramure légère au bout, pas une seconde couronne.
      grow(fork, dir, (target - fork.y) / 0.8, TRUNK.radius * 0.28, 5, 2, rnd() * 6.3, undefined, target - k * 0.4);
    }
  }
  return { geometry: tubes.geometry(), twigs, fork: fork.y };
}

/**
 * Hauteur où doit monter une branche haute pour qu'une bande de `length` mètres pende sans toucher le sol ; 0 si le
 * dixième le plus haut des rameaux suffit déjà (la plus longue phrase est souvent seule de sa taille).
 */
export function treeReach(tree: Tree, lengths: readonly number[]): { reach: number; limbs: number } {
  const ys = tree.twigs.flatMap((t) => [0.3, 0.65, 1].map((u) => t.curve.getPointAt(u).y)).sort((a, b) => a - b);
  const q = ys[Math.floor(ys.length * 0.9)] ?? TREE_HEIGHT * 0.7;
  const over = lengths.map((l) => l + CLEARANCE).filter((n) => n > q);
  // Deux branches hautes seulement si beaucoup de phrases en ont besoin.
  return over.length ? { reach: Math.min(14, Math.max(...over)), limbs: over.length > 6 ? 2 : 1 } : { reach: 0, limbs: 0 };
}

/** Haut de l'arbre (m). */
export function treeTop(tree: Tree): number {
  if (!tree.geometry.boundingBox) tree.geometry.computeBoundingBox();
  return tree.geometry.boundingBox?.max.y ?? TREE_HEIGHT;
}

/**
 * Matière de l'arbre : translucide, blanc bleuté au cœur des brins, bleu plus soutenu sur leurs bords (vus de biais)
 * et vers le pied. Couleurs écrites telles quelles (comme l'essai validé).
 */
export function treeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec3 vN;varying vec3 vV;varying float vY;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=-mv.xyz;vY=position.y;gl_Position=projectionMatrix*mv;}",
    fragmentShader: `varying vec3 vN;varying vec3 vV;varying float vY;
void main(){float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.5);
vec3 c=mix(vec3(.84,.95,.97),vec3(.27,.67,.78),rim);c=mix(c,vec3(.55,.83,.9),.3*(1.-smoothstep(0.,2.4,vY)));
gl_FragColor=vec4(c,.42+.5*rim);}`,
  });
}

/** Où pend une phrase : le point d'attache, la pose de la bande (vers le bas, face tournée vers l'extérieur). */
export interface Hang {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

/** Garde au sol du bas d'une bande (m). */
const CLEARANCE = 0.15;

/**
 * Un point au hasard sur les rameaux (pondéré par leur longueur) où pend une bande de `length` mètres : une bande
 * longue va plus haut pour ne pas toucher le sol. La bande pend à la verticale (axe x local vers le bas), sa face
 * tournée vers l'extérieur de l'arbre, à ± 35° près.
 */
export function hangPoint(twigs: readonly TreeTwig[], length: number, rand: () => number = Math.random): Hang {
  const low = twigs.filter((t) => !t.high);
  const pick = (from: readonly TreeTwig[]): THREE.Vector3 => {
    let r = rand() * from.reduce((s, b) => s + b.len, 0);
    let b = from[0];
    for (const x of from) {
      r -= x.len;
      b = x;
      if (r <= 0) break;
    }
    return b ? b.curve.getPointAt(0.3 + rand() * 0.7) : new THREE.Vector3(0, TREE_HEIGHT * 0.6, 0);
  };
  let p = pick(low.length ? low : twigs);
  for (let k = 0; k < 40 && p.y - length < CLEARANCE; k++) {
    const q = pick(low.length ? low : twigs);
    if (q.y > p.y) p = q;
  }
  // Trop longue pour l'arbre : sur une branche haute.
  const tall = twigs.filter((t) => t.high);
  for (let k = 0; k < 40 && tall.length && p.y - length < CLEARANCE; k++) {
    const q = pick(tall);
    if (q.y > p.y) p = q;
  }
  // Phrase plus longue que prévu (ajoutée après coup) : le plus haut des rameaux.
  if (p.y - length < CLEARANCE) {
    for (const t of twigs) {
      const q = t.curve.getPointAt(1);
      if (q.y > p.y) p = q;
    }
  }
  const out = new THREE.Vector3(p.x, 0, p.z);
  if (out.lengthSq() < 1e-4) out.set(rand() - 0.5, 0, rand() - 0.5);
  out.normalize();
  const x = new THREE.Vector3(0, -1, 0);
  const z = out.clone().applyAxisAngle(UP, (rand() - 0.5) * 1.2);
  const y = new THREE.Vector3().crossVectors(z, x);
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return { pos: p.add(out.multiplyScalar(0.03)), quat };
}
