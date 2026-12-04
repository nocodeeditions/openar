// Objets three.js d'une scène : formes de départ, modèles glTF, images, vidéos, suites d'images, textes et murs de
// phrases (wall.ts).
// Partagé par l'éditeur (vue de travail et aperçu) et par le lecteur WebAR.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { type Asset, FIT_SIZE, findAsset, type MediaSettings, type Project, type SceneNode, type Shape, type SpriteSheet } from "./model.ts";
import { releaseTexture } from "./release.ts";
import { PhraseWall } from "./wall.ts";

const DEG = Math.PI / 180;

/** Donne l'adresse lisible d'un fichier du projet (URL blob dans l'éditeur, `assets/<fichier>` dans l'export). */
export type AssetUrl = (file: string) => Promise<string | null>;

export function shapeGeometry(shape: Shape, s = FIT_SIZE): THREE.BufferGeometry {
  const h = s / 2;
  let g: THREE.BufferGeometry;
  switch (shape) {
    case "Cube":
      g = new THREE.BoxGeometry(s, s, s);
      break;
    case "Sphere":
      g = new THREE.SphereGeometry(h, 40, 24);
      break;
    case "Cylinder":
      g = new THREE.CylinderGeometry(h, h, s, 40);
      break;
    case "Cone":
      g = new THREE.ConeGeometry(h, s, 40);
      break;
    case "Torus": {
      const R = s * 0.36;
      const r = s * 0.13;
      g = new THREE.TorusGeometry(R, r, 18, 48);
      g.translate(0, R + r - h, 0);
      break;
    }
    case "Pyramid":
      g = new THREE.ConeGeometry(h * Math.SQRT2, s, 4);
      g.rotateY(Math.PI / 4);
      break;
    case "Disc":
      g = new THREE.CylinderGeometry(h, h, 0.02, 40);
      g.translate(0, 0.01 - h, 0);
      break;
  }
  g.translate(0, h, 0);
  return g;
}

export function rgb(c: readonly [number, number, number]): THREE.Color {
  return new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
}

/** Panneau posé au sol par son bord bas, ajusté dans FIT_SIZE selon le rapport largeur/hauteur. */
function panelGeometry(aspect: number): THREE.PlaneGeometry {
  const w = aspect >= 1 ? FIT_SIZE : FIT_SIZE * aspect;
  const h = aspect >= 1 ? FIT_SIZE / aspect : FIT_SIZE;
  const g = new THREE.PlaneGeometry(w, h);
  g.translate(0, h / 2, 0);
  return g;
}

function textMesh(text: string, color: readonly [number, number, number]): THREE.Mesh {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  const fs = 96;
  const font = `600 ${fs}px -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
  let w = 64;
  if (ctx) {
    ctx.font = font;
    w = Math.ceil(ctx.measureText(text || " ").width) + 24;
  }
  c.width = w;
  c.height = fs + 32;
  if (ctx) {
    ctx.font = font;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillText(text, w / 2 + 4, c.height / 2 + 4);
    ctx.fillStyle = `rgb(${color[0]},${color[1]},${color[2]})`;
    ctx.fillText(text, w / 2, c.height / 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const height = (0.06 * c.height) / fs;
  const g = new THREE.PlaneGeometry((height * w) / c.height, height);
  g.translate(0, height / 2, 0);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  m.userData.billboard = true;
  return m;
}

const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();

/** Cube en fil de fer rouge à la place d'un fichier qui ne s'affiche pas (la raison est dans NodeView.error). */
function placeholder(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(FIT_SIZE, FIT_SIZE, FIT_SIZE), new THREE.MeshBasicMaterial({ color: 0xff5d5d, wireframe: true }));
  m.position.y = FIT_SIZE / 2;
  return m;
}

const MISSING = "fichier introuvable dans le projet";

// ---------- médias animés ----------

/**
 * Navigateurs WebKit (Safari, et tous les navigateurs sur iPhone/iPad) : ils ne lisent pas la transparence
 * des WebM, mais lisent le HEVC avec transparence. On leur donne la seconde version de la vidéo si elle existe.
 */
export function prefersHevcAlpha(ua = navigator.userAgent, touch = navigator.maxTouchPoints): boolean {
  const ios = /iPhone|iPad|iPod/.test(ua) || (touch > 1 && ua.includes("Macintosh"));
  const safari = ua.includes("Safari") && !/Chrome|Chromium|Edg\/|OPR\/|Firefox/.test(ua);
  return ios || safari;
}

export function videoFileFor(a: Asset, hevc = prefersHevcAlpha()): string {
  return hevc && a.alt ? a.alt : a.file;
}

/** Lecture d'un média animé attaché à un objet. */
export interface Media {
  /** Repart du début et joue (clip = numéro d'animation d'un modèle). */
  play(clip: number): void;
  /** Revient au début ; joue tout de suite si `autoplay`. */
  reset(autoplay: boolean): void;
  update(dt: number): void;
  /** Vrai tant que quelque chose bouge (l'éditeur redessine alors en continu). */
  readonly playing: boolean;
  dispose(): void;
}

class VideoMedia implements Media {
  constructor(
    private readonly video: HTMLVideoElement,
    private readonly tex: THREE.Texture,
    private readonly settings: MediaSettings,
  ) {}
  get playing(): boolean {
    return !this.video.paused && !this.video.ended;
  }
  play(): void {
    this.video.currentTime = 0;
    this.start();
  }
  reset(autoplay: boolean): void {
    this.video.pause();
    this.video.currentTime = 0;
    if (autoplay) this.start();
    // Vidéo à l'arrêt : la texture ne suit plus les images toute seule, on lui donne la première.
    else this.video.addEventListener("seeked", () => (this.tex.needsUpdate = true), { once: true });
  }
  private start(): void {
    this.video.muted = !this.settings.sound;
    this.video.play().catch(() => {
      // Son refusé sans geste du visiteur : on joue sans le son plutôt que pas du tout.
      if (this.video.muted) return;
      this.video.muted = true;
      void this.video.play().catch(() => undefined);
    });
  }
  update(): void {
    // VideoTexture se met à jour seule à chaque image de la vidéo.
  }
  dispose(): void {
    this.video.pause();
    this.video.removeAttribute("src");
    this.video.load();
  }
}

class SheetMedia implements Media {
  private frame = 0;
  private elapsed = 0;
  private running = false;
  constructor(
    private readonly tex: THREE.Texture,
    private readonly sheet: SpriteSheet,
    private readonly settings: MediaSettings,
  ) {
    tex.repeat.set(1 / sheet.cols, 1 / sheet.rows);
    this.show(0);
  }
  get playing(): boolean {
    return this.running;
  }
  play(): void {
    this.reset(true);
  }
  reset(autoplay: boolean): void {
    this.elapsed = 0;
    this.show(0);
    this.running = autoplay && this.sheet.frames > 1;
  }
  update(dt: number): void {
    if (!this.running) return;
    this.elapsed += dt * 1000;
    let delay = this.sheet.delays[this.frame] ?? 100;
    while (this.elapsed >= delay) {
      this.elapsed -= delay;
      let next = this.frame + 1;
      if (next >= this.sheet.frames) {
        if (!this.settings.loop) {
          this.running = false;
          return;
        }
        next = 0;
      }
      this.show(next);
      delay = this.sheet.delays[this.frame] ?? 100;
    }
  }
  private show(i: number): void {
    this.frame = i;
    const { cols, rows } = this.sheet;
    this.tex.offset.set((i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / rows);
  }
  dispose(): void {
    this.running = false;
  }
}

class ModelMedia implements Media {
  private readonly mixer: THREE.AnimationMixer;
  private action: THREE.AnimationAction | null = null;
  constructor(
    root: THREE.Object3D,
    private readonly clips: THREE.AnimationClip[],
    private readonly settings: MediaSettings,
  ) {
    this.mixer = new THREE.AnimationMixer(root);
  }
  get playing(): boolean {
    return this.action?.isRunning() ?? false;
  }
  play(clip: number): void {
    const c = this.clips[clip] ?? this.clips[0];
    if (!c) return;
    this.mixer.stopAllAction();
    const a = this.mixer.clipAction(c);
    a.reset();
    a.setLoop(this.settings.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = true;
    a.play();
    this.action = a;
  }
  reset(autoplay: boolean): void {
    this.mixer.stopAllAction();
    this.action = null;
    this.mixer.setTime(0);
    if (autoplay) this.play(0);
  }
  update(dt: number): void {
    this.mixer.update(dt);
  }
  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }
}

function loadVideo(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.playsInline = true;
    v.muted = true;
    v.preload = "auto";
    v.crossOrigin = "anonymous";
    v.setAttribute("webkit-playsinline", "");
    v.addEventListener("loadeddata", () => resolve(v), { once: true });
    v.addEventListener("error", () => reject(new Error("vidéo illisible")), { once: true });
    v.src = url;
    v.load();
  });
}

/** Vue three.js d'un objet de la scène. */
export class NodeView {
  readonly group = new THREE.Group();
  private materials: { m: THREE.Material; base: number }[] = [];
  billboards: THREE.Object3D[] = [];
  media: Media | null = null;
  /** Nombre d'animations du modèle (affiché dans l'éditeur). */
  clipCount = 0;
  /** Pourquoi l'objet ne s'affiche pas (fichier manquant ou illisible) ; null s'il s'affiche. */
  error: string | null = null;
  /** Derniers réglages de apply() : réappliqués quand le contenu change (nouvelles phrases d'un mur). */
  private last: { n: SceneNode; fxOpacity: number; fxScale: number; showHidden: boolean } | null = null;

  constructor(readonly id: number) {
    this.group.userData.nodeId = id;
  }

  private fail(reason: string): void {
    this.error = reason;
    this.group.add(placeholder());
  }

  static async build(n: SceneNode, p: Project, url: AssetUrl): Promise<NodeView> {
    const v = new NodeView(n.id);
    const k = n.kind;
    const tint = rgb(n.color);
    if ("Shape" in k) {
      const m = new THREE.Mesh(shapeGeometry(k.Shape), new THREE.MeshStandardMaterial({ color: tint, roughness: 0.55, metalness: 0.05 }));
      m.castShadow = n.cast_shadows;
      v.group.add(m);
    } else if ("Model" in k) {
      const a = findAsset(p, k.Model.asset);
      const u = a ? await url(a.file) : null;
      if (u) {
        try {
          const gltf = await gltfLoader.loadAsync(u);
          const obj = gltf.scene;
          const box = new THREE.Box3().setFromObject(obj);
          const size = box.getSize(new THREE.Vector3());
          const ext = Math.max(size.x, size.y, size.z, 1e-6);
          const wrap = new THREE.Group();
          obj.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
          wrap.add(obj);
          wrap.scale.setScalar(FIT_SIZE / ext);
          const white = n.color[0] === 255 && n.color[1] === 255 && n.color[2] === 255;
          obj.traverse((o) => {
            if (!(o instanceof THREE.Mesh)) return;
            o.castShadow = n.cast_shadows;
            if (!white && o.material instanceof THREE.MeshStandardMaterial) {
              const mm = o.material.clone();
              mm.color.multiply(tint);
              o.material = mm;
            }
          });
          v.group.add(wrap);
          v.clipCount = gltf.animations.length;
          if (gltf.animations.length > 0) v.media = new ModelMedia(obj, gltf.animations, n.media);
        } catch (e) {
          console.warn("modèle illisible", a?.file, e);
          v.fail("modèle illisible (fichier abîmé, ou .bin et textures manquants : exportez-le en .glb)");
        }
      } else v.fail(MISSING);
    } else if ("Image" in k) {
      const a = findAsset(p, k.Image.asset);
      const u = a ? await url(a.file) : null;
      const tex = u ? await texLoader.loadAsync(u).catch(() => null) : null;
      if (tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
        const img: unknown = tex.image;
        const asp = img instanceof HTMLImageElement || img instanceof ImageBitmap ? img.width / Math.max(img.height, 1) : 1;
        const m = new THREE.Mesh(panelGeometry(asp), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, alphaTest: 0.02 }));
        m.castShadow = n.cast_shadows;
        v.group.add(m);
      } else v.fail(u ? "image illisible dans ce navigateur" : MISSING);
    } else if ("Video" in k) {
      const a = findAsset(p, k.Video.asset);
      const u = a ? await url(videoFileFor(a)) : null;
      const video = u ? await loadVideo(u).catch(() => null) : null;
      if (video) {
        const tex = new THREE.VideoTexture(video);
        tex.colorSpace = THREE.SRGBColorSpace;
        // Première image tout de suite : à l'arrêt (mode Modifier), la vidéo ne prévient pas la texture.
        tex.needsUpdate = true;
        const asp = video.videoWidth / Math.max(video.videoHeight, 1) || 16 / 9;
        // Matériau sans éclairage : la vidéo garde ses couleurs ; la transparence vient du fichier.
        const m = new THREE.Mesh(panelGeometry(asp), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, color: tint }));
        v.group.add(m);
        v.media = new VideoMedia(video, tex, n.media);
      } else v.fail(u ? "vidéo illisible dans ce navigateur" : MISSING);
    } else if ("Sequence" in k) {
      const a = findAsset(p, k.Sequence.asset);
      const u = a?.sheet ? await url(a.file) : null;
      const tex = u ? await texLoader.loadAsync(u).catch(() => null) : null;
      if (a?.sheet && tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        const m = new THREE.Mesh(panelGeometry(a.sheet.width / Math.max(a.sheet.height, 1)), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, alphaTest: 0.02, color: tint }));
        v.group.add(m);
        v.media = new SheetMedia(tex, a.sheet, n.media);
      } else v.fail(u ? "animation illisible" : MISSING);
    } else if ("Wall" in k) {
      const wall = await PhraseWall.create(k.Wall, n.color, p, url);
      v.group.add(wall.root);
      v.media = wall;
      // Nouvelles phrases : les bandes sont refaites, leurs matériaux suivent les effets (fondu d'Afficher / Masquer).
      wall.onRebuild = () => {
        v.collect();
        if (v.last) v.apply(v.last.n, v.last.fxOpacity, v.last.fxScale, v.last.showHidden);
      };
    } else {
      v.group.add(textMesh(k.Text.text, n.color));
    }
    v.collect();
    v.apply(n);
    return v;
  }

  /** Relève les matériaux (opacité des effets) et les textes tournés vers la caméra. */
  private collect(): void {
    this.billboards = [];
    this.materials = [];
    this.group.traverse((o) => {
      if (o.userData.billboard === true) this.billboards.push(o);
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Sprite)) return;
      const ms: THREE.Material[] = Array.isArray(o.material) ? (o.material as THREE.Material[]) : [o.material as THREE.Material];
      for (const m of ms) this.materials.push({ m, base: m.opacity });
    });
  }

  /** Recopie position, rotation, échelle, visibilité et effets d'apparition. */
  apply(n: SceneNode, fxOpacity = 1, fxScale = 1, showHidden = false): void {
    this.last = { n, fxOpacity, fxScale, showHidden };
    const g = this.group;
    g.position.set(n.pos[0], n.pos[1], n.pos[2]);
    g.rotation.set(n.rot[0] * DEG, n.rot[1] * DEG, n.rot[2] * DEG, "XYZ");
    g.scale.set(n.scale[0] * fxScale, n.scale[1] * fxScale, n.scale[2] * fxScale);
    const ghost = showHidden && !n.visible;
    g.visible = (n.visible || showHidden) && fxOpacity > 0.01;
    for (const { m, base } of this.materials) {
      const op = base * fxOpacity * (ghost ? 0.25 : 1);
      m.transparent = m.transparent || op < 1;
      m.opacity = op;
    }
  }

  /** Les textes restent tournés vers la caméra. */
  faceCamera(camera: THREE.Camera): void {
    if (this.billboards.length === 0) return;
    const q = this.group.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(camera.getWorldQuaternion(new THREE.Quaternion()));
    for (const b of this.billboards) b.quaternion.copy(q);
  }

  dispose(): void {
    this.media?.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      (o.geometry as THREE.BufferGeometry).dispose();
    });
    for (const { m } of this.materials) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) releaseTexture(v);
      m.dispose();
    }
  }
}

/** Lumières et sol d'ombre communs (éditeur et lecteur). */
export function addLights(world: THREE.Scene): THREE.DirectionalLight {
  world.add(new THREE.HemisphereLight(0xffffff, 0x666670, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(0.7, 2, 0.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const cam = sun.shadow.camera;
  cam.left = -2;
  cam.bottom = -2;
  cam.right = 2;
  cam.top = 2;
  world.add(sun);
  return sun;
}

/**
 * Sol d'ombre : il n'écrit pas dans le tampon de profondeur. Sinon ce qui est posé à plat sur le sol (racines de l'Arbre,
 * ombres) se bat avec lui à la même hauteur et clignote par carrés sur iPhone (vidéo de Rudy du 4 décembre).
 */
export function shadowFloor(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.3, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}
