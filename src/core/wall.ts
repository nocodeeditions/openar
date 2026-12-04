// Mur de phrases (objet « Wall ») : chaque phrase est une bande de texte qui défile, collée sur les quatre faces d'un
// prisme ; les bandes s'empilent en tours (wall-layout.ts). Les passages en capitales sont dans des rectangles qui
// défilent en sens inverse de la phrase. Une phrase est dessinée d'après son tracé quand la source le fournit. Les phrases viennent de la source de données (liste JSON),
// relue quand le flux d'événements le demande ou à intervalle régulier ; sinon des phrases saisies dans l'éditeur.
// Partagé par l'éditeur et le lecteur WebAR, comme les autres objets (views.ts). Rien n'est envoyé : on ne fait que lire.

import * as THREE from "three";
import { findAsset, type Project, type Rgb, type WallSettings } from "./model.ts";
import type { AssetUrl, Media } from "./views.ts";
import { OrbParticles } from "./orb.ts";
import { releaseTexture } from "./release.ts";
import { growTree, hangPoint, type Tree, treeMaterial, treeReach, treeTop } from "./tree.ts";
import { extractPhrases, fillTowers, type GlobeBrick, hash01, knockoutRuns, layGlobe, layRug, orbTerritories, type Phrase, type PhraseLine, type PlacedBand, stackTowers } from "./wall-layout.ts";

/** Copie mélangée au hasard (Fisher-Yates). */
function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

const DEFAULT_FAMILY = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const FONT_PX = 120;
const FETCH_TIMEOUT = 5000;
/** Durée d'arrivée d'une brique (tapis, Tropiques). */
const RISE = { duration: 1.6 };
/**
 * Vague (tours et cube, choix de Rudy du 3 décembre) : chaque bande se déplie sur place, du bas vers le haut (délai en
 * secondes par mètre de hauteur, au plus `max`) ; au changement de sélection du cube, les anciennes se replient de même
 * et les nouvelles se déplient `gap` secondes après.
 */
const WAVE = { perMeter: 0.3, max: 2.4, jitter: 0.15, unfold: 0.6, fold: 0.45, gap: 0.35 };
/** Tapis : les briques tombent en place depuis cette hauteur (m), rangée après rangée. */
const DROP = { from: 0.6, perRow: 0.05, jitter: 0.25 };
/** Tapis : juste au-dessus du sol (le sol d'ombre est à 0). */
const RUG_Y = 0.003;
/** Tropiques : les briques arrivent de l'extérieur (sphère agrandie de ce facteur), rangée après rangée depuis l'équateur. */
const GROW = { from: 1.8, perRow: 0.09, jitter: 0.25 };
/**
 * Arbre (essai validé par Rudy le 3 décembre) : chaque bande se déroule vers le bas depuis sa branche, à `speed` m/s
 * (au moins `min` s), la première après `lead` s ; une bande effacée tombe tout droit (accélération `gravity`, m/s²),
 * reste au sol `rest` s puis s'efface en `fade` s. Les bandes en place se balancent au vent.
 */
const TREE = { lead: 0.25, speed: 0.7, min: 0.8, gravity: 1.2, rest: 1.5, fade: 1 };
/** Arbre : encre des bandes (bleu nuit de l'essai), avec la couleur de l'objet pour fond, une bande sur deux à l'inverse. */
const TREE_INK: Rgb = [15, 44, 53];
const UP = new THREE.Vector3(0, 1, 0);

// ---------- police ----------

const fonts = new Map<string, Promise<string>>();

/** Famille CSS d'une police du projet, chargée une fois par adresse ; la police de l'appli si elle est illisible. */
async function fontFamily(p: Project, id: number, url: AssetUrl): Promise<string> {
  const a = id ? findAsset(p, id) : undefined;
  if (a?.kind !== "Font" || typeof FontFace === "undefined") return DEFAULT_FAMILY;
  const u = await url(a.file);
  if (!u) return DEFAULT_FAMILY;
  let pending = fonts.get(u);
  if (!pending) {
    const name = `ar-wall-${a.id}-${fonts.size}`;
    pending = new FontFace(name, `url("${u}")`)
      .load()
      .then((face) => {
        document.fonts.add(face);
        return `"${name}", ${DEFAULT_FAMILY}`;
      })
      .catch(() => DEFAULT_FAMILY);
    fonts.set(u, pending);
  }
  return pending;
}

// ---------- dessin d'une bande ----------

/** Largeur de la texture d'une bande, en pixels (une face de tour montre une répétition de la phrase). */
const TEX_W = 400;

/**
 * Une phrase prête à dessiner, dans ses propres unités : largeur d'une répétition (`pw`, espace de fin compris : posée
 * bout à bout, elle défile sans couture), hauteur, rectangles des passages inversés. `paint` remplit la forme de la
 * phrase, à l'origine, avec la couleur en cours.
 */
interface Art {
  pw: number;
  h: number;
  rectTop: number;
  rectH: number;
  rects: { x: number; w: number }[];
  /** Centième de la taille de la police, dans les unités de la phrase : la vitesse du mur s'y mesure. */
  unit: number;
  paint: (ctx: CanvasRenderingContext2D) => void;
}

/** Phrase au tracé fourni par la source (toutes les écritures, mise en forme de la source). */
function lineArt(line: PhraseLine, knockout: boolean): Art {
  const paths = line.parts.map((d) => new Path2D(d));
  return {
    pw: line.pw,
    h: line.height,
    rectTop: line.rectTop,
    rectH: line.rectH,
    rects: knockout ? line.rects : [],
    unit: 1,
    // evenodd : les trous des lettres restent des trous ; une partie à la fois (lettres qui se touchent).
    paint: (ctx) => {
      for (const path of paths) ctx.fill(path, "evenodd");
    },
  };
}

let measurer: CanvasRenderingContext2D | null = null;

/** Phrase écrite avec la police du mur ; capitales du texte d'origine inversées si `knockout`. */
function textArt(text: string, family: string, knockout: boolean): Art {
  measurer ??= document.createElement("canvas").getContext("2d");
  const display = knockout ? text.toUpperCase() : text;
  const font = `800 ${FONT_PX}px ${family}`;
  const gap = FONT_PX * 0.8;
  const h = FONT_PX * 1.35;
  const x0 = gap / 2;
  const measure = (t: string): number => {
    if (!measurer) return t.length * FONT_PX * 0.6;
    measurer.font = font;
    return measurer.measureText(t).width;
  };
  const rects: { x: number; w: number }[] = [];
  // Positions justes seulement si la mise en capitales n'a pas changé la longueur du texte.
  if (knockout && display.length === text.length) {
    const pad = FONT_PX * 0.18;
    for (const [s, e] of knockoutRuns(text)) {
      const left = x0 + measure(display.slice(0, s)) - pad;
      rects.push({ x: left, w: x0 + measure(display.slice(0, e)) + pad - left });
    }
  }
  return {
    pw: Math.max(FONT_PX, measure(display)) + gap,
    h,
    rectTop: h * 0.1,
    rectH: h * 0.8,
    rects,
    unit: FONT_PX / 100,
    paint: (ctx) => {
      ctx.font = font;
      ctx.textBaseline = "middle";
      ctx.fillText(display, x0, h / 2);
    },
  };
}

/**
 * Tapis : hauteur de la texture d'une brique, en pixels (64 px pour 15 cm, la densité des tours), et largeur au plus
 * (une phrase très longue est un peu moins nette).
 */
const RUG_TEX_H = 64;
const RUG_TEX_MAX = 2048;

/** Largeur de la bande des rectangles inversés (une ligne de pixels par bande, pour des bords nets). */
const MASK_W = 1024;

/** Une répétition de la phrase en blanc sur fond transparent, raccordée aux répétitions voisines (défilement sans couture). */
function textStrip(art: Art, texW: number, texH: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = texW;
  c.height = texH;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  // Échelle propre à chaque axe : une phrase très longue (tapis) peut être resserrée en largeur.
  ctx.fillStyle = "#fff";
  for (const copy of [-1, 0, 1]) {
    ctx.save();
    ctx.scale(texW / art.pw, texH / art.h);
    ctx.translate(copy * art.pw, 0);
    art.paint(ctx);
    ctx.restore();
  }
  return c;
}

/** Où sont les rectangles inversés le long d'une répétition (blanc : dedans), raccordés aux répétitions voisines. */
function maskStrip(art: Art): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = MASK_W;
  c.height = 1;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const sc = MASK_W / art.pw;
  ctx.fillStyle = "#fff";
  for (const r of art.rects) for (const copy of [-1, 0, 1]) ctx.fillRect((r.x + copy * art.pw) * sc, 0, r.w * sc, 1);
  return c;
}

/** Couleur d'une bande pour le shader (espace de travail linéaire de three.js). */
const linear = (c: Rgb): THREE.Color => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);

/**
 * Le dessin de la bande, fait par la carte graphique : la texture de la phrase et celle des rectangles sont envoyées une
 * seule fois ; à chaque image, seuls leurs deux décalages changent. Hors des rectangles : phrase `fg` sur fond `bg` ;
 * dedans : fond `fg` et phrase `bg`.
 */
function bandShader(this: THREE.Material, shader: THREE.WebGLProgramParametersWithUniforms): void {
  Object.assign(shader.uniforms, this.userData.band);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vBandUv;")
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvBandUv = uv;");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nvarying vec2 vBandUv;\nuniform sampler2D bandMask;\nuniform float bandShift;\nuniform vec2 bandRectV;\nuniform vec3 bandBg;\nuniform vec3 bandFg;\nuniform float bandReveal;",
    )
    .replace(
      "#include <map_fragment>",
      `#ifdef USE_MAP
  if (vBandUv.x > bandReveal) discard;
  float bandInk = texture2D(map, vMapUv).a;
  float bandIn = texture2D(bandMask, vec2(fract(vBandUv.x - bandShift), 0.5)).r;
  bandIn *= step(bandRectV.x, vBandUv.y) * step(vBandUv.y, bandRectV.y);
  diffuseColor.rgb = mix(mix(bandBg, bandFg, bandInk), mix(bandFg, bandBg, bandInk), bandIn);
#endif`,
    );
}

/**
 * Animation d'une bande, comme sur la page AR d'origine : la phrase défile dans un sens, les rectangles inversés dans
 * l'autre, et la phrase apparaît en couleur de fond à l'intérieur des rectangles. Avant la 0.42, chaque bande était
 * redessinée puis renvoyée à la carte graphique à chaque image : trop lourd pour un téléphone avec 290 bandes (vidéo à
 * 7 images/s sur iPhone).
 */
class BandTexture {
  /** Matériau des faces de la bande (le même pour les quatre). */
  readonly material: THREE.MeshBasicMaterial;
  private readonly text: THREE.CanvasTexture;
  private readonly mask: THREE.CanvasTexture | null;
  private readonly shift = { value: 0 };
  /** Part de la bande montrée depuis son début (arbre : bande qui se déroule) ; au-delà de 1 : toute la bande. */
  private readonly reveal = { value: 1e6 };
  private tX: number;
  private rX = 0;

  constructor(
    private readonly art: Art,
    bg: Rgb,
    fg: Rgb,
    start: number,
    rug = false,
  ) {
    // Tours : une face d'1 m montre une répétition, sur TEX_W pixels. Tapis : la répétition fait toute la longueur de
    // la phrase, à hauteur fixe.
    const texW = rug ? Math.min(RUG_TEX_MAX, Math.max(8, Math.round((art.pw / art.h) * RUG_TEX_H))) : TEX_W;
    const texH = rug ? RUG_TEX_H : Math.max(2, Math.round((art.h / art.pw) * TEX_W));
    this.text = new THREE.CanvasTexture(textStrip(art, texW, texH));
    this.text.wrapS = THREE.RepeatWrapping;
    this.text.anisotropy = 4;
    this.mask = art.rects.length ? new THREE.CanvasTexture(maskStrip(art)) : null;
    if (this.mask) {
      this.mask.wrapS = THREE.RepeatWrapping;
      this.mask.generateMipmaps = false;
      this.mask.minFilter = THREE.LinearFilter;
    }
    // Rectangles : de rectTop à rectTop + rectH depuis le haut de la bande (v = 1 en haut de la texture).
    const top = 1 - art.rectTop / art.h;
    const bottom = 1 - (art.rectTop + art.rectH) / art.h;
    this.material = new THREE.MeshBasicMaterial({ map: this.text, side: THREE.DoubleSide });
    this.material.userData.band = {
      bandMask: { value: this.mask },
      bandShift: this.shift,
      // Sans rectangle : une plage vide, rien n'est inversé.
      bandRectV: { value: this.mask ? new THREE.Vector2(bottom, top) : new THREE.Vector2(2, 2) },
      bandBg: { value: linear(bg) },
      bandFg: { value: linear(fg) },
      bandReveal: this.reveal,
    };
    this.material.onBeforeCompile = bandShader;
    this.material.customProgramCacheKey = () => "phrase-band";
    this.tX = start * art.pw;
    this.place();
  }

  /** Avance de `units` (unités de la phrase) : la phrase dans le sens `dir`, les rectangles en sens inverse. */
  move(units: number): void {
    const pw = this.art.pw;
    this.tX = (((this.tX + units) % pw) + pw) % pw;
    this.rX = (((this.rX - units) % pw) + pw) % pw;
    this.place();
  }

  /** Montre la bande depuis son début jusqu'à la part `v` de sa longueur (0 : rien, 1 : toute). */
  setReveal(v: number): void {
    this.reveal.value = v;
  }

  /** Opacité de la bande (arbre : bande tombée qui s'efface). */
  fade(opacity: number): void {
    if (!this.material.transparent) {
      this.material.transparent = true;
      this.material.needsUpdate = true;
    }
    this.material.opacity = Math.max(0, Math.min(1, opacity));
  }

  private place(): void {
    const pw = this.art.pw;
    // Le point x de la bande montre la phrase en x - tX et les rectangles en x - rX (en fraction d'une répétition).
    this.text.offset.x = -this.tX / pw;
    this.shift.value = this.rX / pw;
  }

  dispose(): void {
    releaseTexture(this.text);
    releaseTexture(this.mask);
    this.material.dispose();
  }
}

/** Ombre douce au pied d'une tour (seulement autour : l'intérieur reste transparent). */
function towerShadow(width: number): THREE.Mesh {
  const res = 128;
  const band = 0.38 * width;
  const size = width + 2 * band;
  const margin = Math.round((band / size) * res);
  const c = document.createElement("canvas");
  c.width = res;
  c.height = res;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.shadowColor = "rgba(0,0,0,1)";
    ctx.shadowBlur = margin * 1.1;
    ctx.fillStyle = "rgba(0,0,0,0.75)";
    ctx.fillRect(margin, margin, res - 2 * margin, res - 2 * margin);
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillRect(margin, margin, res - 2 * margin, res - 2 * margin);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.001;
  return m;
}

/** Ombre ronde et douce sous la sphère des Tropiques (diamètre `size`). */
function roundShadow(size: number): THREE.Mesh {
  const res = 128;
  const c = document.createElement("canvas");
  c.width = res;
  c.height = res;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(res / 2, res / 2, 0, res / 2, res / 2, res / 2);
    g.addColorStop(0, "rgba(0,0,0,0.28)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, res, res);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.001;
  return m;
}

/** Ombre bleutée, ronde et douce, au pied de l'arbre. */
function treeShadow(size: number): THREE.Mesh {
  const res = 256;
  const c = document.createElement("canvas");
  c.width = res;
  c.height = res;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(res / 2, res / 2, 0, res / 2, res / 2, res / 2);
    g.addColorStop(0, "rgba(70,140,160,0.32)");
    g.addColorStop(0.5, "rgba(70,140,160,0.12)");
    g.addColorStop(1, "rgba(70,140,160,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, res, res);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.001;
  return m;
}

/** Arbre, boucle au sol : hauteur où se couche la bande (au-dessus de l'ombre). */
const GROUND_GAP = 0.012;

/** Arbre, phrase couchée au sol : direction de la bande (radians, autour de la verticale) selon la distance au sol. */
type GroundPath = (u: number) => number;

/**
 * Forme d'une phrase couchée au sol, tirée au hasard (demande de Rudy du 4 décembre) : droite, ondulée, en arc doux,
 * en S ou en boucle. `rest` : longueur couchée (m).
 */
function groundPath(rest: number, rand: () => number): GroundPath {
  const side = rand() < 0.5 ? -1 : 1;
  const r = rand();
  if (r < 0.22) return () => 0;
  if (r < 0.5) {
    const amp = 0.25 + rand() * 0.4;
    const wave = 0.7 + rand() * 1.1;
    const ph = rand() * 6.3;
    return (u) => side * amp * (Math.sin((2 * Math.PI * u) / wave + ph) - Math.sin(ph));
  }
  if (r < 0.7) {
    const k = side / (1.5 + rand() * 3);
    return (u) => k * u;
  }
  if (r < 0.85) {
    const k = side / (0.9 + rand() * 1.2);
    const mid = rest * (0.35 + rand() * 0.3);
    return (u) => (u < mid ? k * u : k * (2 * mid - u));
  }
  const k = side / Math.max(0.5, rest / (1.6 * Math.PI));
  return (u) => k * u;
}

/**
 * Arbre, phrase trop longue (« boucle au sol », demande de Rudy du 3 décembre) : la bande pend sur `drop` mètres, se
 * courbe et se couche au sol, face vers le ciel, en suivant une forme tirée au hasard (groundPath). Axes de la bande
 * accrochée : x vers le bas, z vers l'extérieur de l'arbre.
 */
function groundBand(len: number, line: number, drop: number, rand: () => number = Math.random): THREE.BufferGeometry {
  const r = Math.min(0.25, drop * 0.5);
  const s0 = drop - r;
  const arc = (Math.PI / 2) * r;
  const rest = Math.max(0, len - s0 - arc);
  const heading = groundPath(rest, rand);
  // Chemin au sol, pas à pas : position (z, y) et direction.
  const step = 0.02;
  const n = Math.ceil(rest / step) + 1;
  const path: { z: number; y: number; phi: number }[] = [{ z: r, y: 0, phi: heading(0) }];
  for (let k = 1; k <= n; k++) {
    const prev = path[k - 1] ?? { z: r, y: 0, phi: 0 };
    const phi = heading((k - 0.5) * step);
    path.push({ z: prev.z + Math.cos(phi) * step, y: prev.y + Math.sin(phi) * step, phi: heading(k * step) });
  }
  const geo = new THREE.PlaneGeometry(len, line, Math.max(8, Math.ceil(len / 0.04)), 1);
  geo.translate(len / 2, 0, 0);
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const s = pos.getX(i);
    const v = pos.getY(i);
    if (s <= s0) continue;
    if (s <= s0 + arc) {
      const th = (s - s0) / r;
      pos.setXYZ(i, s0 + r * Math.sin(th), v, r * (1 - Math.cos(th)));
    } else {
      const f = (s - s0 - arc) / step;
      const a = path[Math.min(n, Math.floor(f))] ?? path[0];
      const b = path[Math.min(n, Math.floor(f) + 1)] ?? a;
      if (!a || !b) continue;
      const t = f - Math.floor(f);
      const z = a.z + (b.z - a.z) * t;
      const y = a.y + (b.y - a.y) * t;
      const phi = a.phi + (b.phi - a.phi) * t;
      pos.setXYZ(i, drop, y + Math.cos(phi) * v, z - Math.sin(phi) * v);
    }
  }
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Brique des Tropiques courbée sur la sphère de rayon `r` (dans les deux sens) : `reps` répétitions de la phrase sur sa
 * longueur. Vue de dehors, la phrase se lit de gauche à droite ; de dedans, à l'envers (comme les tours).
 */
function globeBrick(r: number, b: GlobeBrick, height: number, reps: number): THREE.BufferGeometry {
  const segA = Math.max(2, Math.ceil(b.da / (Math.PI / 90)));
  const segL = 3;
  const lat0 = b.lat - height / r / 2;
  const dLat = height / r;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= segL; j++) {
    const lat = lat0 + (dLat * j) / segL;
    for (let i = 0; i <= segA; i++) {
      const a = b.a0 + (b.da * i) / segA;
      pos.push(r * Math.cos(lat) * Math.sin(a), r * Math.sin(lat), r * Math.cos(lat) * Math.cos(a));
      uv.push((reps * i) / segA, j / segL);
    }
  }
  const w = segA + 1;
  for (let j = 0; j < segL; j++) {
    for (let i = 0; i < segA; i++) {
      const q = j * w + i;
      idx.push(q, q + 1, q + w + 1, q, q + w + 1, q + w);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// ---------- le mur ----------

/**
 * Arrivée d'une bande : « drop », elle tombe en place depuis `from` (tapis) ; « grow », elle arrive de l'extérieur, `from`
 * étant l'agrandissement de départ (Tropiques) ; « unfold », elle se déplie sur place (tours, cube) ; « fold », elle se
 * replie et s'en va (cube, sélection qui se termine) ; « reveal », elle se déroule vers le bas depuis sa branche
 * (arbre) ; « fall », elle tombe tout droit depuis `from` et s'efface au sol (arbre, phrase effacée).
 */
type Motion = "drop" | "grow" | "unfold" | "fold" | "reveal" | "fall";

/** Arbre : pose de la bande à sa branche, décalage de son balancement, durée de sa chute (s). */
interface Leaf {
  quat: THREE.Quaternion;
  phase: number;
  fall: number;
  /** Couchée au sol en partie : ne se balance pas. */
  still: boolean;
}

interface Band {
  place: PlacedBand;
  group: THREE.Group;
  anim: BandTexture;
  /** Unités de la phrase parcourues par seconde, signe = sens du défilement. */
  rate: number;
  /** Début du mouvement, en secondes depuis le départ de l'objet ; négatif : déjà en place. */
  delay: number;
  /** Début du mouvement compté depuis le départ, si l'objet repart du début (Lire). */
  wait: number;
  motion: Motion;
  /** Durée du mouvement (s). */
  dur: number;
  from: number;
  /** Arbre : bande qui pend à une branche (`place.height` : sa longueur). */
  leaf?: Leaf;
}

export class PhraseWall implements Media {
  readonly root = new THREE.Group();
  /** Appelé quand les bandes sont refaites (nouvelles phrases) : la vue relève ses matériaux. */
  onRebuild: (() => void) | null = null;
  private bands: Band[] = [];
  private phrases: Phrase[] = [];
  private family = DEFAULT_FAMILY;
  private time = 0;
  private running = false;
  private events: EventSource | null = null;
  private timer = 0;
  private pending = 0;
  private disposed = false;
  /** Tapis et Tropiques : phrases (clés) de la dernière pose, pour faire arriver seulement les nouvelles. */
  private rugKeys: string[] = [];
  /** Tropiques : la sphère, qui tourne sur elle-même. */
  private globe: THREE.Group | null = null;
  /** Tapis : nombre de rangées de la dernière pose (le tapis est centré dessus). */
  private rugRows = 0;
  /** Cube : bandes de la sélection précédente, qui se replient. */
  private leaving: Band[] = [];
  /** Cube : secondes avant la sélection suivante. */
  private cubeLeft = 0;
  /** Cube : phrases (clés) déjà montrées depuis le dernier tour complet, et phrases de la liste précédente. */
  private cubeShown = new Set<string>();
  private cubeKeys = new Set<string>();
  /** Orbe : les particules (les phrases n'y sont pas écrites, elles colorent ses territoires). */
  private orb: OrbParticles | null = null;
  /** Tracés des phrases du dernier dessin. */
  private arts: { phrases: Phrase[]; arts: Art[] } | null = null;
  /** Arbre : sa forme (rameaux), son numéro, et la bande de chaque phrase (clé), gardée quand la liste change. */
  private tree: Tree | null = null;
  private treeSeed = 0;
  private leaves = new Map<string, Band>();

  private constructor(
    private readonly w: WallSettings,
    private readonly color: Rgb,
  ) {}

  /** Arbre : sa hauteur (m), branches hautes comprises ; 0 pour les autres dispositions. Le lecteur cadre la vue 3D dessus. */
  get treeHeight(): number {
    return this.tree ? treeTop(this.tree) : 0;
  }

  /** Mur prêt à afficher : police chargée, phrases lues (ou saisies), bandes dessinées ; la source reste écoutée. */
  static async create(w: WallSettings, color: Rgb, p: Project, url: AssetUrl): Promise<PhraseWall> {
    const wall = new PhraseWall(w, color);
    wall.family = await fontFamily(p, w.font, url);
    wall.phrases = (await wall.fetchPhrases()) ?? wall.typed();
    wall.rebuild(false);
    wall.listen();
    return wall;
  }

  /** Phrases saisies dans l'éditeur (une par ligne, sans les lignes vides) ; aucune si une source les fournit. */
  private typed(): Phrase[] {
    if (this.w.provider) return [];
    return this.w.texts
      .map((t) => t.trim())
      .filter((t) => t !== "")
      .slice(0, this.w.max > 0 ? this.w.max : undefined)
      .map((text) => ({ text, line: null, group: "" }));
  }

  /** Phrases de la source ; null s'il n'y a pas de source ou si elle ne répond pas. */
  private async fetchPhrases(): Promise<Phrase[] | null> {
    if (!this.w.source || typeof fetch === "undefined") return null;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
    try {
      const res = await fetch(new URL(this.w.source, location.href), { cache: "no-store", signal: ctrl.signal });
      if (!res.ok) return null;
      const data: unknown = await res.json();
      return extractPhrases(data, this.w.field, this.w.max, this.w.group);
    } catch {
      return null;
    } finally {
      clearTimeout(t);
    }
  }

  /** Écoute la source : flux d'événements et relecture régulière. */
  private listen(): void {
    if (!this.w.source) return;
    if (this.w.live && typeof EventSource !== "undefined") {
      try {
        this.events = new EventSource(new URL(this.w.live, location.href));
        for (const name of this.w.events.length ? this.w.events : ["message"]) this.events.addEventListener(name, () => this.reload());
      } catch {
        this.events = null;
      }
    }
    if (this.w.refresh > 0) this.timer = window.setInterval(() => this.reload(), this.w.refresh * 1000);
  }

  /** Relit la source (plusieurs événements rapprochés : une seule lecture) et refait les bandes si les phrases changent. */
  private reload(): void {
    window.clearTimeout(this.pending);
    this.pending = window.setTimeout(() => {
      void this.fetchPhrases().then((phrases) => {
        if (this.disposed || !phrases || JSON.stringify(phrases) === JSON.stringify(this.phrases)) return;
        this.phrases = phrases;
        this.rebuild(true);
        // L'orbe garde ses particules et son matériau : seules leurs couleurs changent.
        if (!this.orb) this.onRebuild?.();
      });
    }, 400);
  }

  private clear(): void {
    if (this.orb) {
      this.root.remove(this.orb.object);
      this.orb.dispose();
      this.orb = null;
    }
    for (const o of [...this.root.children]) {
      this.root.remove(o);
      o.traverse((x) => {
        if (!(x instanceof THREE.Mesh)) return;
        const g: unknown = x.geometry;
        if (g instanceof THREE.BufferGeometry) g.dispose();
        const m: unknown = x.material;
        if (m instanceof THREE.MeshBasicMaterial) releaseTexture(m.map);
        if (m instanceof THREE.Material) m.dispose();
      });
    }
    for (const b of [...this.bands, ...this.leaving]) b.anim.dispose();
    this.bands = [];
    this.leaving = [];
    this.tree = null;
    this.leaves = new Map();
  }

  /** Retire une bande qui a fini de se replier. */
  private drop(b: Band): void {
    this.root.remove(b.group);
    b.group.traverse((x) => {
      if (x instanceof THREE.Mesh && x.geometry instanceof THREE.BufferGeometry) x.geometry.dispose();
    });
    b.anim.dispose();
  }

  /**
   * Dessine toutes les bandes. `settled` : elles sont déjà en place (pas de montée), cas d'une mise à jour ; pour le
   * cube, une nouvelle sélection qui remplace la précédente en vague.
   */
  private rebuild(settled: boolean): void {
    const w = this.w;
    if (w.layout === "Orb") {
      this.buildOrb();
      return;
    }
    // Cube : la sélection en place se replie pendant que la suivante se déplie (buildCube). Arbre : seules les phrases
    // ajoutées ou effacées changent (buildTree).
    if ((w.layout !== "Cube" && w.layout !== "Tree") || !settled) this.clear();
    // Ordre des phrases au hasard, nouveau à chaque ouverture et à chaque changement de la liste (demande de Rudy) ;
    // le tapis, les Tropiques et le cube mélangent eux-mêmes leurs phrases.
    const phrases = w.layout === "Towers" ? shuffle(this.phrases) : this.phrases;
    // Mêmes phrases qu'au dessin précédent (cube, toutes les 20 s) : leurs tracés sont repris.
    const arts = this.arts?.phrases === phrases ? this.arts.arts : phrases.map((ph) => (ph.line ? lineArt(ph.line, w.knockout) : textArt(ph.text, this.family, w.knockout)));
    this.arts = { phrases, arts };
    if (w.layout === "Rug" || w.layout === "Globe") {
      if (w.layout === "Rug") this.buildRug(arts, settled);
      else this.buildGlobe(arts, settled);
      if (settled) this.update(0);
      return;
    }
    if (w.layout === "Cube") {
      this.buildCube(arts, settled);
      return;
    }
    if (w.layout === "Tree") {
      this.buildTree(arts, settled);
      return;
    }
    const places = stackTowers(
      arts.map((art) => (w.width * art.h) / art.pw),
      w.towers,
      w.spacing,
    );
    const top = Math.max(0, ...places.map((pl) => pl.y + pl.height / 2));
    this.buildTowers(places, arts, (place, i) => (settled ? -2 * WAVE.unfold : this.waveDelay(place.y, top) + hash01(`${i} vague`) * WAVE.jitter), true);
    if (settled) this.update(0);
  }

  /**
   * Orbe : une sphère de particules du diamètre des Tropiques, à la même hauteur, sans ombre (choix de Rudy) ; ses territoires (un par catégorie
   * de phrases) grandissent avec leur nombre de phrases. Une mise à jour ne change que leurs couleurs.
   */
  private buildOrb(): void {
    const w = this.w;
    if (!this.orb) {
      this.clear();
      const orb = new OrbParticles({ density: w.orbDensity, size: w.orbSize, alpha: w.orbAlpha, rim: w.orbRim, core: w.orbCore, coreRadius: w.orbCoreRadius, coreSoft: w.orbCoreSoft, halo: w.orbHalo });
      const r = w.globeDiameter / 2;
      orb.object.position.y = w.globeLift + r;
      orb.object.scale.setScalar(r);
      this.root.add(orb.object);
      this.orb = orb;
    }
    this.orb.setTerritories(orbTerritories(this.phrases, w.palette));
  }

  /** Vague : délai de la bande centrée à la hauteur `y`, sur des tours hautes de `top` (2,4 s au plus pour tout le mur). */
  private waveDelay(y: number, top: number): number {
    return top * WAVE.perMeter > WAVE.max ? (y / top) * WAVE.max : y * WAVE.perMeter;
  }

  /**
   * Bandes des tours (et du cube) : quatre faces autour de chaque bande, couleurs alternées d'un étage à l'autre, sens
   * du défilement aussi. `delay` : début du dépliement de chaque bande ; `shadows` : ombres au pied des tours à poser.
   */
  private buildTowers(places: PlacedBand[], arts: Art[], delay: (place: PlacedBand, i: number) => number, shadows: boolean): void {
    const w = this.w;
    // Couleurs alternées dans chaque tour : fond de la couleur de l'objet et texte noir, puis l'inverse.
    const black: Rgb = [0, 0, 0];
    const feet = new Set<number>();
    places.forEach((place, i) => {
      const art = arts[place.index];
      if (!art) return;
      const inverse = place.level % 2 === 1;
      const anim = new BandTexture(art, inverse ? black : this.color, inverse ? this.color : black, (i * 0.37) % 1);
      const group = new THREE.Group();
      const s = w.width;
      const hs = s / 2;
      const face = (ry: number, x: number, z: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(s, place.height + 0.003), anim.material);
        m.rotation.y = ry;
        m.position.set(x, 0, z);
        group.add(m);
      };
      face(0, 0, hs);
      face(Math.PI / 2, hs, 0);
      face(Math.PI, 0, -hs);
      face(-Math.PI / 2, -hs, 0);
      group.position.set(place.x, place.y, place.z);
      this.root.add(group);
      // Vitesse en centièmes de la taille de la police par seconde, comme sur la page AR d'origine : la phrase défile
      // à la même allure par rapport à ses lettres, donc plus vite sur une bande haute (phrase courte).
      const rate = w.speed * art.unit * (inverse ? 1 : -1);
      const d = delay(place, i);
      this.bands.push({ place, group, anim, rate, delay: d, wait: Math.max(0, d - this.time), motion: "unfold", dur: WAVE.unfold, from: 0 });
      if (shadows && !feet.has(place.tower)) {
        feet.add(place.tower);
        const sh = towerShadow(s);
        sh.position.x = place.x;
        sh.position.z = place.z;
        this.root.add(sh);
        this.ground(sh);
      }
    });
  }

  /**
   * Cube (demande de Rudy, 3 décembre) : les tours arrêtées à `cubeHeight`, remplies d'une sélection de phrases
   * (fillTowers) qui change toutes les `cubeHold` secondes. Les phrases pas encore montrées passent d'abord, dans un
   * ordre au hasard ; une phrase nouvelle entre aussitôt. Au changement, les bandes se replient en vague et les
   * nouvelles se déplient. `settled` faux : ouverture (ombres posées, vague de départ).
   */
  private buildCube(arts: Art[], settled: boolean): void {
    const w = this.w;
    const keys = this.phraseKeys();
    const fresh = settled && this.cubeKeys.size > 0 ? keys.flatMap((k, i) => (this.cubeKeys.has(k) ? [] : [i])) : [];
    this.cubeKeys = new Set(keys);
    for (const k of [...this.cubeShown]) if (!this.cubeKeys.has(k)) this.cubeShown.delete(k);
    let unseen = keys.flatMap((k, i) => (this.cubeShown.has(k) ? [] : [i]));
    if (unseen.length === 0) {
      this.cubeShown.clear();
      unseen = keys.map((_, i) => i);
    }
    const first = new Set(fresh);
    const order = [...fresh, ...shuffle(unseen.filter((i) => !first.has(i)))];
    const taken = new Set(order);
    order.push(...shuffle(keys.map((_, i) => i).filter((i) => !taken.has(i))));
    const places = fillTowers(
      order.map((i) => {
        const a = arts[i];
        return a ? (w.width * a.h) / a.pw : 0;
      }),
      w.towers,
      w.spacing,
      w.cubeHeight,
    ).map((pl) => ({ ...pl, index: order[pl.index] ?? 0 }));
    for (const pl of places) this.cubeShown.add(keys[pl.index] ?? "");
    // Les bandes de la sélection précédente se replient, du bas vers le haut.
    for (const b of this.bands) {
      b.motion = "fold";
      b.dur = WAVE.fold;
      b.delay = this.time + this.waveDelay(b.place.y, w.cubeHeight);
      this.leaving.push(b);
    }
    this.bands = [];
    const start = settled ? this.time + WAVE.gap : 0;
    this.buildTowers(places, arts, (place, i) => start + this.waveDelay(place.y, w.cubeHeight) + (settled ? 0 : hash01(`${i} vague`) * WAVE.jitter), !settled);
    this.cubeLeft = w.cubeHold;
    if (!this.running) {
      // Objet arrêté (mode Modifier de l'éditeur) : la nouvelle sélection est aussitôt en place.
      for (const b of this.leaving) this.drop(b);
      this.leaving = [];
    } else if (settled) this.update(0);
  }

  /**
   * Arbre (demande de Rudy, 3 décembre) : un arbre fantôme (tree.ts), une forme au hasard à chaque ouverture sauf si
   * `treeSeed` en fixe une. Chaque phrase y pend en bande verticale, longue comme elle (texte haut de `treeLine`), à un
   * rameau pris au hasard ; à l'ouverture, les bandes se déroulent une à une dans un ordre au hasard, toutes les
   * `treePace` secondes. Ensuite, une phrase ajoutée se déroule aussitôt, une phrase effacée tombe ; les autres restent.
   */
  private buildTree(arts: Art[], settled: boolean): void {
    const w = this.w;
    let tree = this.tree;
    if (!tree) {
      this.treeSeed = w.treeSeed || this.treeSeed || 1 + Math.floor(Math.random() * 999);
      tree = growTree(this.treeSeed);
      // Texte haut : une ou deux branches de plus montent assez haut pour les plus longues phrases, et elles seules y pendent (le tronc ne change pas).
      const longest = arts.reduce((m, a) => Math.max(m, (a.pw / a.h) * w.treeLine), 0);
      const reach = w.treeLong === "Branch" ? treeReach(tree, longest) : 0;
      if (reach) {
        tree.geometry.dispose();
        tree = growTree(this.treeSeed, reach);
      }
      const mesh = new THREE.Mesh(tree.geometry, treeMaterial());
      // Après les bandes : l'arbre translucide ne cache pas les phrases derrière ses brins.
      mesh.renderOrder = 1;
      this.root.add(mesh);
      const shadow = treeShadow(6);
      this.root.add(shadow);
      this.ground(shadow);
      this.tree = tree;
    }
    const keys = this.phraseKeys();
    const at = new Map(keys.map((k, i) => [k, i]));
    for (const [k, b] of [...this.leaves]) {
      if (at.has(k)) continue;
      this.leaves.delete(k);
      this.fall(b);
    }
    const fresh = keys.filter((k) => !this.leaves.has(k));
    (settled ? fresh : shuffle(fresh)).forEach((k, n) => {
      const i = at.get(k) ?? 0;
      const art = arts[i];
      if (!art || !tree) return;
      const len = (art.pw / art.h) * w.treeLine;
      const ground = w.treeLong === "Ground";
      const hang = hangPoint(tree.twigs, len, Math.random, !ground);
      // Trop longue pour l'arbre (« boucle au sol ») : elle pend jusqu'au sol et s'y couche.
      // Un peu plus haut ou plus bas d'une bande à l'autre : celles qui se croisent au sol ne se mélangent pas.
      const drop = ground && hang.pos.y - len < GROUND_GAP ? hang.pos.y - GROUND_GAP - Math.random() * 0.01 : 0;
      const dark = Math.random() < 0.5;
      const anim = new BandTexture(art, dark ? TREE_INK : this.color, dark ? this.color : TREE_INK, Math.random(), true);
      // Attachée par son bout du haut : l'axe x de la bande descend de la branche.
      const geo = drop > 0 ? groundBand(len, w.treeLine, drop) : new THREE.PlaneGeometry(len, w.treeLine);
      if (!drop) geo.translate(len / 2, 0, 0);
      const group = new THREE.Group();
      group.add(new THREE.Mesh(geo, anim.material));
      group.position.copy(hang.pos);
      group.quaternion.copy(hang.quat);
      this.root.add(group);
      const place: PlacedBand = { index: i, tower: 0, level: 0, x: hang.pos.x, y: hang.pos.y, z: hang.pos.z, height: drop || len };
      const delay = settled ? this.time : TREE.lead + n * w.treePace;
      const band: Band = { place, group, anim, rate: w.speed * art.unit, delay, wait: settled ? 0 : delay, motion: "reveal", dur: Math.max(TREE.min, len / TREE.speed), from: 0, leaf: { quat: hang.quat.clone(), phase: Math.random() * 6.3, fall: 0, still: drop > 0 } };
      this.bands.push(band);
      this.leaves.set(k, band);
      this.pose(band, this.running ? 0 : 1);
    });
  }

  /** Arbre : la bande d'une phrase effacée tombe tout droit jusqu'au sol, puis s'efface (tout de suite si rien ne bouge). */
  private fall(b: Band): void {
    this.bands = this.bands.filter((x) => x !== b);
    if (!this.running || !b.leaf) {
      this.drop(b);
      return;
    }
    const floor = b.place.height + 0.02;
    b.from = Math.max(floor, b.group.position.y);
    b.leaf.fall = Math.max(0.4, Math.sqrt((2 * (b.from - floor)) / TREE.gravity));
    b.motion = "fall";
    b.delay = this.time;
    b.dur = b.leaf.fall + TREE.rest + TREE.fade;
    this.leaving.push(b);
  }

  /** Clé de chaque phrase de la liste : son texte (et son rang s'il revient plusieurs fois). */
  private phraseKeys(): string[] {
    const seen = new Map<string, number>();
    return this.phrases.map((ph) => {
      const n = seen.get(ph.text) ?? 0;
      seen.set(ph.text, n + 1);
      return n ? `${ph.text}\u0000${n}` : ph.text;
    });
  }

  /**
   * Nouvel ordre des phrases, au hasard à chaque fois (ouverture, phrase ajoutée ou retirée) : la forme du tapis change
   * un peu. `order` : rang de chaque phrase de la pose dans `this.phrases` ; `before` : clés de la pose précédente.
   */
  private reorder(): { order: number[]; before: Set<string> } {
    const keys = this.phraseKeys();
    const before = new Set(this.rugKeys);
    this.rugKeys = shuffle(keys);
    const at = new Map(keys.map((k, i) => [k, i]));
    return { order: this.rugKeys.map((k) => at.get(k) ?? 0), before };
  }

  /**
   * Tropiques : une brique par phrase, courbée sur une sphère invisible, en rangées entre les tropiques (layGlobe). La
   * hauteur des phrases s'ajuste pour qu'elles tiennent toutes. Une rangée sur deux défile dans l'autre sens ; couleurs
   * alternées d'une brique à l'autre. À l'ouverture, les briques arrivent de l'extérieur, rangée après rangée depuis
   * l'équateur ; ensuite, seule une phrase nouvelle arrive, les autres sont aussitôt à leur nouvelle place.
   */
  private buildGlobe(arts: Art[], settled: boolean): void {
    const w = this.w;
    const black: Rgb = [0, 0, 0];
    const r = w.globeDiameter / 2;
    const { order, before } = this.reorder();
    const ratios = order.map((i) => {
      const a = arts[i];
      return a ? a.pw / a.h : 1;
    });
    const { bricks, rows, height } = layGlobe(ratios, { radius: r, max: w.rugMax });
    const globe = new THREE.Group();
    globe.position.y = w.globeLift + r;
    globe.rotation.y = this.globe?.rotation.y ?? 0;
    this.globe = globe;
    this.root.add(globe);
    const shadow = roundShadow(w.globeDiameter * 1.1);
    this.root.add(shadow);
    this.ground(shadow);
    for (const b of bricks) {
      const i = order[b.index] ?? 0;
      const art = arts[i];
      const key = this.rugKeys[b.index] ?? "";
      if (!art) continue;
      const inverse = (b.row + b.col) % 2 === 1;
      const anim = new BandTexture(art, inverse ? black : this.color, inverse ? this.color : black, hash01(key), true);
      const m = new THREE.Mesh(globeBrick(r + 0.002, b, height, b.len / (height * (art.pw / art.h))), anim.material);
      const group = new THREE.Group();
      group.add(m);
      globe.add(group);
      const place: PlacedBand = { index: i, tower: 0, level: b.row, x: 0, y: 0, z: 0, height };
      const rate = w.speed * art.unit * (b.row % 2 ? 1 : -1);
      const fresh = settled && before.size > 0 && !before.has(key);
      const delay = !settled
        ? Math.abs(b.row - (rows - 1) / 2) * GROW.perRow + hash01(`${key} arrivée`) * GROW.jitter
        : fresh
          ? this.time
          : -2 * RISE.duration;
      this.bands.push({ place, group, anim, rate, delay, wait: fresh ? 0 : Math.max(0, delay), motion: "grow", dur: RISE.duration, from: GROW.from });
    }
  }

  /**
   * Tapis : une brique par phrase, à plat, bord à bord, en rangées (layRug). Une rangée sur deux défile dans l'autre
   * sens ; couleurs alternées d'une brique à l'autre. À l'ouverture, les briques tombent en place rangée après rangée ;
   * ensuite, seule une phrase nouvelle tombe, au bout du tapis.
   */
  private buildRug(arts: Art[], settled: boolean): void {
    const w = this.w;
    const black: Rgb = [0, 0, 0];
    const { order, before } = this.reorder();
    const ratios = order.map((i) => {
      const a = arts[i];
      return a ? a.pw / a.h : 1;
    });
    const { bricks, rows } = layRug(ratios, { width: w.rugWidth, row: w.rugRow, max: w.rugMax, edge: w.rugEdge });
    this.rugRows = rows;
    const depth = w.rugRow;
    for (const b of bricks) {
      const i = order[b.index] ?? 0;
      const art = arts[i];
      const key = this.rugKeys[b.index] ?? "";
      if (!art) continue;
      const inverse = (b.row + b.index) % 2 === 1;
      const anim = new BandTexture(art, inverse ? black : this.color, inverse ? this.color : black, hash01(key), true);
      // La texture montre une répétition de la phrase sur sa longueur entière (hauteur × rapport) : la brique, plus
      // courte ou plus longue, en montre une partie ou la répète.
      const geo = new THREE.PlaneGeometry(b.len, depth);
      const k = b.len / (depth * (art.pw / art.h));
      const uv = geo.getAttribute("uv");
      for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) * k);
      const m = new THREE.Mesh(geo, anim.material);
      m.rotation.x = -Math.PI / 2;
      const group = new THREE.Group();
      group.add(m);
      // Rangée 0 devant (vers le visiteur), les suivantes vers le fond ; centré sur le nombre de rangées d'ouverture.
      const z = (this.rugRows / 2 - b.row - 0.5) * depth;
      group.position.set(b.x, RUG_Y, z);
      this.root.add(group);
      const place: PlacedBand = { index: i, tower: 0, level: b.row, x: b.x, y: RUG_Y, z, height: depth };
      const rate = w.speed * art.unit * (b.row % 2 ? 1 : -1);
      const fresh = settled && before.size > 0 && !before.has(key);
      const delay = !settled ? b.row * DROP.perRow + hash01(`${key} chute`) * DROP.jitter : fresh ? this.time : -2 * RISE.duration;
      this.bands.push({ place, group, anim, rate, delay, wait: fresh ? 0 : Math.max(0, delay), motion: "drop", dur: RISE.duration, from: RUG_Y + DROP.from });
    }
  }

  get playing(): boolean {
    return this.running;
  }

  play(): void {
    this.reset(true);
  }

  /** `autoplay` faux (mode Modifier de l'éditeur) : tout en place, rien ne bouge. */
  reset(autoplay: boolean): void {
    this.time = 0;
    this.running = autoplay;
    for (const b of this.leaving) this.drop(b);
    this.leaving = [];
    this.cubeLeft = this.w.cubeHold;
    for (const b of this.bands) {
      // Lire : tout repart du début, chaque bande à son tour ; Modifier : tout en place.
      b.delay = autoplay ? b.wait : 0;
      this.pose(b, autoplay ? 0 : 1);
    }
  }

  /** Place une bande à l'avancée `t` (0 à 1) de son mouvement. */
  private pose(b: Band, t: number): void {
    const g = b.group;
    switch (b.motion) {
      case "grow":
        g.scale.setScalar(b.from + (1 - b.from) * (1 - Math.pow(1 - t, 4)));
        break;
      case "drop":
        g.position.y = b.from + (b.place.y - b.from) * (1 - Math.pow(1 - t, 4));
        break;
      case "unfold":
        g.scale.y = Math.max(1e-4, 1 - Math.pow(1 - t, 4));
        break;
      case "fold":
        g.scale.y = Math.max(1e-4, 1 - t * t);
        break;
      case "reveal":
        g.visible = t > 0;
        b.anim.setReveal(1 - Math.pow(1 - t, 3));
        break;
      case "fall": {
        const leaf = b.leaf;
        if (!leaf) break;
        const s = t * b.dur;
        const k = Math.min(1, s / leaf.fall);
        g.position.y = b.from - (b.from - (b.place.height + 0.02)) * k * k;
        // Elle tourne doucement sur elle-même en tombant.
        g.quaternion.setFromAxisAngle(UP, s * 1.4).multiply(leaf.quat);
        const out = s - leaf.fall - TREE.rest;
        if (out > 0) b.anim.fade(1 - out / TREE.fade);
        break;
      }
    }
  }

  update(dt: number): void {
    if (!this.running) return;
    this.time += dt;
    if (this.globe && this.w.globeSpin) this.globe.rotation.y += ((this.w.globeSpin * 2 * Math.PI) / 60) * dt;
    this.orb?.update(dt, this.w.globeSpin);
    for (const b of [...this.bands, ...this.leaving]) {
      if (b.rate && dt) b.anim.move(b.rate * dt);
      this.pose(b, Math.min(Math.max((this.time - b.delay) / b.dur, 0), 1));
      // Arbre : les bandes accrochées se balancent un peu au vent (torsion autour de leur axe).
      const leaf = b.motion === "reveal" ? b.leaf : undefined;
      const m = leaf ? b.group.children[0] : undefined;
      if (leaf && m && !leaf.still) {
        m.rotation.x = Math.sin(this.time * 1.3 + leaf.phase) * 0.18;
        m.rotation.y = Math.sin(this.time * 0.9 + leaf.phase * 1.7) * 0.03;
      }
    }
    if (this.leaving.length) {
      this.leaving = this.leaving.filter((b) => {
        if (this.time < b.delay + b.dur) return true;
        this.drop(b);
        return false;
      });
    }
    // Cube : sélection suivante, toutes les `cubeHold` secondes.
    if (this.w.layout === "Cube" && dt > 0) {
      this.cubeLeft -= dt;
      if (this.cubeLeft <= 0 && this.phrases.length) {
        this.rebuild(true);
        this.onRebuild?.();
      }
    }
  }

  /**
   * Ombre (tours, Tropiques, arbre) gardée au sol de la scène, même si l'objet est monté par sa position (son groupe est placé
   * dans la scène) : juste avant chaque dessin, on retranche cette hauteur, à l'échelle de l'objet. Les rotations de
   * l'objet ne sont pas compensées. Avant le dessin : vaut aussi dans l'éditeur, qui n'anime pas les objets en mode Modifier.
   */
  private ground(shadow: THREE.Mesh): void {
    shadow.onBeforeRender = () => {
      const g = this.root.parent;
      const y = 0.001 - (g ? g.position.y / (Math.abs(g.scale.y) > 1e-6 ? g.scale.y : 1) : 0);
      if (shadow.position.y === y) return;
      shadow.position.y = y;
      shadow.updateMatrixWorld();
    };
  }

  dispose(): void {
    this.disposed = true;
    this.running = false;
    this.events?.close();
    window.clearInterval(this.timer);
    window.clearTimeout(this.pending);
    this.clear();
  }
}
