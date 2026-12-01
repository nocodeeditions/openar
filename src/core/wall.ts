// Mur de phrases (objet « Wall ») : chaque phrase est une bande de texte qui défile, collée sur les quatre faces d'un
// prisme ; les bandes s'empilent en tours (wall-layout.ts). Les passages en capitales sont dans des rectangles qui
// défilent en sens inverse de la phrase. Une phrase est dessinée d'après son tracé quand la source le fournit. Les phrases viennent de la source de données (liste JSON),
// relue quand le flux d'événements le demande ou à intervalle régulier ; sinon des phrases saisies dans l'éditeur.
// Partagé par l'éditeur et le lecteur WebAR, comme les autres objets (views.ts). Rien n'est envoyé : on ne fait que lire.

import * as THREE from "three";
import { findAsset, type Project, type Rgb, type WallSettings } from "./model.ts";
import type { AssetUrl, Media } from "./views.ts";
import { extractPhrases, knockoutRuns, type Phrase, type PhraseLine, type PlacedBand, stackTowers } from "./wall-layout.ts";

const DEFAULT_FAMILY = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const FONT_PX = 120;
const FETCH_TIMEOUT = 5000;
/** Montée des bandes à l'ouverture : durée et décalages (comme les tours de l'ancienne page AR). */
const RISE = { duration: 1.6, perLevel: 0.12, perTower: 0.08, from: -0.5 };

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

const css = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`;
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

/** Deux répétitions de la phrase côte à côte, sur une toile de 2 × TEX_W (fond plein, ou transparent si bg null). */
function strip(art: Art, texH: number, fill: string, bg: string | null): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = TEX_W * 2;
  c.height = texH;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  const sc = TEX_W / art.pw;
  ctx.scale(sc, sc);
  ctx.fillStyle = fill;
  art.paint(ctx);
  ctx.translate(art.pw, 0);
  art.paint(ctx);
  return c;
}

/**
 * Texture animée d'une bande, comme sur la page AR d'origine : la phrase défile dans un sens, les rectangles inversés
 * dans l'autre, et la phrase apparaît en couleur de fond à l'intérieur des rectangles. Redessinée à chaque image.
 */
class BandTexture {
  readonly tex: THREE.CanvasTexture;
  private readonly canvas = document.createElement("canvas");
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly base: HTMLCanvasElement;
  private readonly inverse: HTMLCanvasElement | null;
  private tX: number;
  private rX = 0;

  constructor(
    private readonly art: Art,
    private readonly bg: string,
    private readonly fg: string,
    start: number,
  ) {
    const texH = Math.max(2, Math.round((art.h / art.pw) * TEX_W));
    this.canvas.width = TEX_W;
    this.canvas.height = texH;
    this.ctx = this.canvas.getContext("2d");
    this.base = strip(art, texH, fg, bg);
    this.inverse = art.rects.length ? strip(art, texH, bg, null) : null;
    this.tX = start * art.pw;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.draw();
  }

  /** Avance de `units` (unités de la phrase) : la phrase dans le sens `dir`, les rectangles en sens inverse. */
  move(units: number): void {
    const pw = this.art.pw;
    this.tX = (((this.tX + units) % pw) + pw) % pw;
    this.rX = (((this.rX - units) % pw) + pw) % pw;
    this.draw();
  }

  private draw(): void {
    const { ctx, art } = this;
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const sc = w / art.pw;
    const off = ((((-this.tX) % art.pw) + art.pw) % art.pw) * sc;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.base, off, 0, w, h, 0, 0, w, h);
    if (this.inverse) {
      const top = art.rectTop * sc;
      const rh = art.rectH * sc;
      for (const r of art.rects) {
        const rw = r.w * sc;
        for (const copy of [-1, 0, 1]) {
          const x = (this.rX + copy * art.pw + r.x) * sc;
          if (x + rw < 0 || x > w) continue;
          ctx.save();
          ctx.fillStyle = this.fg;
          ctx.fillRect(x, top, rw, rh);
          ctx.beginPath();
          ctx.rect(x, top, rw, rh);
          ctx.clip();
          ctx.drawImage(this.inverse, off, 0, w, h, 0, 0, w, h);
          ctx.restore();
        }
      }
    }
    this.tex.needsUpdate = true;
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

// ---------- le mur ----------

interface Band {
  place: PlacedBand;
  group: THREE.Group;
  anim: BandTexture;
  /** Unités de la phrase parcourues par seconde, signe = sens du défilement. */
  rate: number;
  /** Délai de montée (s) ; négatif : déjà en place (bande arrivée après l'ouverture). */
  delay: number;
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

  private constructor(
    private readonly w: WallSettings,
    private readonly color: Rgb,
  ) {}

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
      .map((text) => ({ text, line: null }));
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
      return extractPhrases(data, this.w.field, this.w.max);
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
    const black = css([0, 0, 0]);
    const color = css(this.color);
    const arts = this.phrases.map((ph) => (ph.line ? lineArt(ph.line, w.knockout) : textArt(ph.text, this.family, w.knockout)));
    const places = stackTowers(
      arts.map((art) => (w.width * art.h) / art.pw),
      w.towers,
      w.spacing,
    );
    const shadows = new Set<number>();
    places.forEach((place, i) => {
      const art = arts[i];
      if (!art) return;
      const inverse = place.level % 2 === 1;
      const anim = new BandTexture(art, inverse ? black : color, inverse ? color : black, (i * 0.37) % 1);
      const group = new THREE.Group();
      const s = w.width;
      const hs = s / 2;
      const face = (ry: number, x: number, z: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(s, place.height + 0.003), new THREE.MeshBasicMaterial({ map: anim.tex, side: THREE.DoubleSide }));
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
      this.bands.push({ place, group, anim, rate, delay: settled ? -2 * RISE.duration : place.level * RISE.perLevel + place.tower * RISE.perTower });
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
    for (const b of this.bands) {
      if (b.rate && dt) b.anim.move(b.rate * dt);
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
