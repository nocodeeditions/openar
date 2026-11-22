// Mur de phrases (objet « Wall ») : chaque phrase est une bande de texte qui défile, collée sur les quatre faces d'un
// prisme ; les bandes s'empilent en tours (wall-layout.ts). Les phrases viennent de la source de données (liste JSON),
// relue quand le flux d'événements le demande ou à intervalle régulier ; sinon des phrases saisies dans l'éditeur.
// Partagé par l'éditeur et le lecteur WebAR, comme les autres objets (views.ts). Rien n'est envoyé : on ne fait que lire.

import * as THREE from "three";
import { findAsset, type Project, type Rgb, type WallSettings } from "./model.ts";
import type { AssetUrl, Media } from "./views.ts";
import { extractTexts, knockoutRuns, type PlacedBand, stackTowers } from "./wall-layout.ts";

const DEFAULT_FAMILY = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const FONT_PX = 120;
const FETCH_TIMEOUT = 5000;
/** Montée des bandes à l'ouverture : durée et décalages (comme les tours de Punchlines). */
const RISE = { duration: 1.6, perLevel: 0.12, perTower: 0.08, from: -0.5 };

// ---------- police ----------

const fonts = new Map<string, Promise<string>>();

/** Famille CSS d'une police du projet, chargée une fois par adresse ; la police de l'appli si elle est illisible. */
async function fontFamily(p: Project, id: number, url: AssetUrl): Promise<string> {
  const a = id ? findAsset(p, id) : undefined;
  if (!a || a.kind !== "Font" || typeof FontFace === "undefined") return DEFAULT_FAMILY;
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

const css = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`;

/**
 * Dessine une phrase sur une bande : fond, texte, et passages en capitales en couleurs inversées. Une bande fait
 * exactement une phrase et son espace de fin : répétée bout à bout, elle défile sans couture. `ratio` : hauteur/largeur.
 */
export function drawBand(text: string, family: string, knockout: boolean, bg: Rgb, fg: Rgb): { canvas: HTMLCanvasElement; ratio: number } {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const display = knockout ? text.toUpperCase() : text;
  const font = `800 ${FONT_PX}px ${family}`;
  const gap = FONT_PX * 0.8;
  const h = FONT_PX * 1.35;
  let w = FONT_PX * 4;
  if (ctx) {
    ctx.font = font;
    w = Math.max(FONT_PX, ctx.measureText(display).width) + gap;
  }
  // Assez de pixels pour une phrase courte, pas trop pour une longue.
  canvas.width = Math.min(2048, Math.max(512, Math.round(w)));
  const k = canvas.width / w;
  canvas.height = Math.max(8, Math.round(h * k));
  if (!ctx) return { canvas, ratio: h / w };
  ctx.scale(k, k);
  ctx.fillStyle = css(bg);
  ctx.fillRect(0, 0, w, h);
  ctx.font = font;
  ctx.textBaseline = "middle";
  const x0 = gap / 2;
  const y = h / 2;
  ctx.fillStyle = css(fg);
  ctx.fillText(display, x0, y);
  // Capitales du texte d'origine : rectangle plein, texte en couleur de fond (si la mise en capitales n'a pas changé
  // la longueur du texte, sans quoi les positions ne correspondraient plus).
  if (knockout && display.length === text.length) {
    const pad = FONT_PX * 0.18;
    for (const [a, b] of knockoutRuns(text)) {
      const left = x0 + ctx.measureText(display.slice(0, a)).width - pad;
      const right = x0 + ctx.measureText(display.slice(0, b)).width + pad;
      ctx.save();
      ctx.fillStyle = css(fg);
      ctx.fillRect(left, h * 0.1, right - left, h * 0.8);
      ctx.beginPath();
      ctx.rect(left, h * 0.1, right - left, h * 0.8);
      ctx.clip();
      ctx.fillStyle = css(bg);
      ctx.fillText(display, x0, y);
      ctx.restore();
    }
  }
  return { canvas, ratio: h / w };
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

// ---------- le mur ----------

interface Band {
  place: PlacedBand;
  group: THREE.Group;
  tex: THREE.CanvasTexture;
  dir: number;
  /** Délai de montée (s) ; négatif : déjà en place (bande arrivée après l'ouverture). */
  delay: number;
}

export class PhraseWall implements Media {
  readonly root = new THREE.Group();
  /** Appelé quand les bandes sont refaites (nouvelles phrases) : la vue relève ses matériaux. */
  onRebuild: (() => void) | null = null;
  private bands: Band[] = [];
  private texts: string[] = [];
  private family = DEFAULT_FAMILY;
  private time = 0;
  private running = false;
  private events: EventSource | null = null;
  private timer = 0;
  private pending = 0;
  private disposed = false;

  private constructor(
    private readonly w: WallSettings,
    private readonly color: Rgb,
  ) {}

  /** Mur prêt à afficher : police chargée, phrases lues (ou saisies), bandes dessinées ; la source reste écoutée. */
  static async create(w: WallSettings, color: Rgb, p: Project, url: AssetUrl): Promise<PhraseWall> {
    const wall = new PhraseWall(w, color);
    wall.family = await fontFamily(p, w.font, url);
    wall.texts = (await wall.fetchTexts()) ?? wall.typed();
    wall.rebuild(false);
    wall.listen();
    return wall;
  }

  /** Phrases saisies dans l'éditeur (une par ligne, sans les lignes vides). */
  private typed(): string[] {
    return this.w.texts.map((t) => t.trim()).filter((t) => t !== "").slice(0, this.w.max);
  }

  /** Phrases de la source ; null s'il n'y a pas de source ou si elle ne répond pas. */
  private async fetchTexts(): Promise<string[] | null> {
    if (!this.w.source || typeof fetch === "undefined") return null;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
    try {
      const res = await fetch(new URL(this.w.source, location.href), { cache: "no-store", signal: ctrl.signal });
      if (!res.ok) return null;
      const data: unknown = await res.json();
      return extractTexts(data, this.w.field, this.w.max);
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
      void this.fetchTexts().then((texts) => {
        if (this.disposed || !texts || JSON.stringify(texts) === JSON.stringify(this.texts)) return;
        this.texts = texts;
        this.rebuild(true);
        this.onRebuild?.();
      });
    }, 400);
  }

  private clear(): void {
    for (const o of [...this.root.children]) {
      this.root.remove(o);
      o.traverse((x) => {
        if (!(x instanceof THREE.Mesh)) return;
        const g: unknown = x.geometry;
        if (g instanceof THREE.BufferGeometry) g.dispose();
        const m: unknown = x.material;
        if (m instanceof THREE.MeshBasicMaterial) {
          m.map?.dispose();
          m.dispose();
        }
      });
    }
    this.bands = [];
  }

  /** Dessine toutes les bandes. `settled` : elles sont déjà en place (pas de montée), cas d'une mise à jour. */
  private rebuild(settled: boolean): void {
    this.clear();
    const w = this.w;
    // Couleurs alternées dans chaque tour : fond de la couleur de l'objet et texte noir, puis l'inverse.
    const black: Rgb = [0, 0, 0];
    const pre = this.texts.map((text) => drawBand(text, this.family, w.knockout, this.color, black));
    const places = stackTowers(
      pre.map((d) => w.width * d.ratio),
      w.towers,
      w.spacing,
    );
    const shadows = new Set<number>();
    places.forEach((place, i) => {
      const text = this.texts[i] ?? "";
      const inverse = place.level % 2 === 1;
      const art = inverse ? drawBand(text, this.family, w.knockout, black, this.color) : pre[i];
      if (!art) return;
      const tex = new THREE.CanvasTexture(art.canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.offset.x = (i * 0.37) % 1;
      const group = new THREE.Group();
      const s = w.width;
      const hs = s / 2;
      const face = (ry: number, x: number, z: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(s, place.height + 0.003), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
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
      this.bands.push({ place, group, tex, dir: inverse ? 1 : -1, delay: settled ? -2 * RISE.duration : place.level * RISE.perLevel + place.tower * RISE.perTower });
      if (!shadows.has(place.tower)) {
        shadows.add(place.tower);
        const sh = towerShadow(s);
        sh.position.x = place.x;
        sh.position.z = place.z;
        this.root.add(sh);
      }
    });
    if (settled) this.update(0);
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
    for (const b of this.bands) {
      b.group.position.y = autoplay && b.delay >= 0 ? RISE.from : b.place.y;
      if (!autoplay) b.delay = 0;
    }
    if (autoplay) for (const b of this.bands) if (b.delay < 0) b.delay = 0;
  }

  update(dt: number): void {
    if (!this.running) return;
    this.time += dt;
    const step = ((this.w.speed / 100) * dt) / Math.max(this.w.width, 0.01);
    for (const b of this.bands) {
      if (step) b.tex.offset.x = (b.tex.offset.x + b.dir * step + 1) % 1;
      const t = Math.min(Math.max((this.time - b.delay) / RISE.duration, 0), 1);
      const e = 1 - Math.pow(1 - t, 4);
      b.group.position.y = RISE.from + (b.place.y - RISE.from) * e;
    }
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
