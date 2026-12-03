// Vue 3D de l'éditeur (three.js) : sélection, poignées de transformation, caméra orbitale et aperçu.
// Rendu à la demande en mode Modifier (rien ne tourne quand rien ne bouge), continu en Aperçu.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { BehaviorEngine } from "../core/engine.ts";
import { direction } from "../core/geo.ts";
import { findAsset, geoHeading, type Project, type Scene, type SceneNode, type Vec3 } from "../core/model.ts";
import { addLights, NodeView, shadowFloor } from "../core/views.ts";
import { THEME } from "../sdk/themes.ts";
import { getPref, SCALE_LOCK } from "./prefs.ts";
import type { Editor, EditorState } from "./state.ts";

const DEG = Math.PI / 180;

/** Côté d'un carreau du quadrillage au sol, en mètres (affiché dans la légende de la vue). */
export const GRID_CELL = 0.25;
/** Étendue du quadrillage, en mètres (un multiple de 1 m). */
const GRID_SIZE = 10;

interface Slot {
  view: NodeView | null;
  sig: string;
  token: number;
}

export class Viewport {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly world = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.01, 200);
  private readonly orbit: OrbitControls;
  private readonly gizmo: TransformControls;
  private readonly root = new THREE.Group();
  private readonly anchorGroup = new THREE.Group();
  private readonly slots = new Map<number, Slot>();
  private readonly engine: BehaviorEngine;
  private readonly timer = new THREE.Timer();
  private readonly resize: ResizeObserver;
  private readonly unsubscribe: () => void;
  private dirty = true;
  private prev: EditorState | null = null;
  /** Cadrer toute la scène dès que ses objets sont construits (ouverture, changement de scène), sauf si l'on a déjà bougé la vue. */
  private autoFrame = true;
  private anchorSig = "";
  private tokenSeq = 0;
  private down: { x: number; y: number; id: number } | null = null;
  private dragging = false;
  private audio: HTMLAudioElement[] = [];
  /** Touche Maj enfoncée : la poignée Redimensionner garde les proportions. */
  private shift = false;
  /** Échelle de l'objet au moment où l'on attrape la poignée. */
  private scaleStart: THREE.Vector3 | null = null;
  /** Nombre d'animations de chaque modèle chargé (affiché dans les propriétés). */
  readonly clipCounts = new Map<number, number>();

  constructor(
    private readonly host: HTMLElement,
    private readonly ed: Editor,
    private readonly onNotice: (msg: string) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.setClearColor(THEME.viewport.clear, 1);
    this.renderer.domElement.className = "viewport-canvas";
    host.appendChild(this.renderer.domElement);

    this.world.add(this.root);
    this.root.add(this.anchorGroup);
    addLights(this.world);
    this.root.add(shadowFloor());
    // Quadrillage du sol : un carreau = GRID_CELL (25 cm), un trait plus clair tous les mètres.
    const cells = new THREE.GridHelper(GRID_SIZE, Math.round(GRID_SIZE / GRID_CELL), ...THEME.viewport.cells);
    cells.position.y = -0.002;
    this.world.add(cells);
    const meters = new THREE.GridHelper(GRID_SIZE, GRID_SIZE, ...THEME.viewport.meters);
    meters.position.y = -0.001;
    this.world.add(meters);

    this.camera.position.set(0.8, 0.65, 1.05);
    this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.target.set(0, 0.15, 0);
    this.orbit.enableDamping = true;
    this.orbit.minDistance = 0.1;
    this.orbit.maxDistance = 30;
    this.orbit.addEventListener("change", this.invalidate);
    this.orbit.addEventListener("start", () => {
      this.autoFrame = false;
    });
    this.orbit.update();

    this.gizmo = new TransformControls(this.camera, this.renderer.domElement);
    this.gizmo.setSize(0.9);
    this.world.add(this.gizmo.getHelper());
    this.gizmo.addEventListener("change", this.invalidate);
    this.gizmo.addEventListener("mouseDown", () => {
      this.scaleStart = this.gizmo.object?.scale.clone() ?? null;
    });
    this.gizmo.addEventListener("objectChange", this.keepProportions);
    this.gizmo.addEventListener("dragging-changed", (e) => {
      this.dragging = e.value === true;
      this.orbit.enabled = !this.dragging;
      if (!this.dragging) this.commitGizmo();
    });

    this.engine = new BehaviorEngine({
      playAudio: (assetId, volume) => void this.playAudio(assetId, volume),
      openUrl: (url) => this.onNotice(`Ouverture de ${url} (dans la page publiée, un nouvel onglet s'ouvre)`),
      changeScene: (sceneId) => {
        if (this.ed.get().project.scenes.some((s) => s.id === sceneId)) this.ed.setScene(sceneId);
      },
      playMedia: (nodeId, clip) => this.slots.get(nodeId)?.view?.media?.play(clip),
    });

    const c = this.renderer.domElement;
    c.addEventListener("pointerdown", this.onPointerDown);
    c.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("keydown", this.onShift);
    window.addEventListener("keyup", this.onShift);
    window.addEventListener("blur", this.onBlur);
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(host);
    this.fit();

    this.unsubscribe = ed.subscribe(() => this.sync(ed.get()));
    this.sync(ed.get());
    this.renderer.setAnimationLoop(this.loop);
  }

  dispose(): void {
    this.unsubscribe();
    this.resize.disconnect();
    window.removeEventListener("keydown", this.onShift);
    window.removeEventListener("keyup", this.onShift);
    window.removeEventListener("blur", this.onBlur);
    this.renderer.setAnimationLoop(null);
    this.stopAudio();
    this.gizmo.detach();
    this.gizmo.dispose();
    this.orbit.dispose();
    for (const s of this.slots.values()) s.view?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  invalidate = (): void => {
    this.dirty = true;
  };

  private fit(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  // ---------- proportions ----------
  private onShift = (e: KeyboardEvent): void => {
    this.shift = e.shiftKey;
  };

  private onBlur = (): void => {
    this.shift = false;
  };

  /**
   * Poignée Redimensionner avec Maj, ou cadenas des proportions fermé : l'axe tiré donne le rapport, appliqué aux
   * trois dimensions (homothétie).
   */
  private keepProportions = (): void => {
    const o = this.gizmo.object;
    const s0 = this.scaleStart;
    if (!o || !s0 || this.gizmo.getMode() !== "scale") return;
    if (!this.shift && !getPref(SCALE_LOCK, true)) return;
    const ratios = [o.scale.x / s0.x, o.scale.y / s0.y, o.scale.z / s0.z];
    let k = 1;
    for (const r of ratios) if (Math.abs(r - 1) > Math.abs(k - 1)) k = r;
    o.scale.set(s0.x * k, s0.y * k, s0.z * k);
  };

  // ---------- synchronisation avec l'état ----------
  private sync(st: EditorState): void {
    const prev = this.prev;
    this.prev = st;
    const scene = this.ed.scene;
    const modeChanged = prev?.mode !== st.mode;
    const sceneChanged = prev?.sceneId !== st.sceneId;

    if (prev?.project !== st.project || sceneChanged || prev.assetsVersion !== st.assetsVersion) {
      this.syncNodes(st.project, scene, st.assetsVersion);
      this.syncAnchor(st.project, scene);
    }
    if (sceneChanged) {
      this.autoFrame = true;
      this.tryAutoFrame();
    }
    if (st.mode === "preview" && (modeChanged || sceneChanged)) {
      this.stopAudio();
      this.engine.reset(scene);
      this.timer.reset();
      for (const n of scene.nodes) this.slots.get(n.id)?.view?.media?.reset(n.media.autoplay);
    }
    if (st.mode === "edit" && modeChanged) {
      this.stopAudio();
      for (const n of scene.nodes) {
        const v = this.slots.get(n.id)?.view;
        v?.media?.reset(false);
        v?.apply(n, 1, 1, true);
      }
    }
    this.syncGizmo(st, scene);
    this.invalidate();
  }

  private syncNodes(p: Project, scene: Scene, assetsVersion: number): void {
    const keep = new Set(scene.nodes.map((n) => n.id));
    for (const [id, s] of this.slots) {
      if (keep.has(id)) continue;
      if (s.view) {
        this.root.remove(s.view.group);
        s.view.dispose();
      }
      this.slots.delete(id);
    }
    for (const n of scene.nodes) {
      const sig = JSON.stringify([n.kind, n.color, n.cast_shadows, n.media, assetsVersion]);
      const slot = this.slots.get(n.id);
      if (slot?.sig === sig) {
        if (this.ed.get().mode === "edit" && slot.view && !(this.dragging && this.gizmo.object === slot.view.group)) slot.view.apply(n, 1, 1, true);
        continue;
      }
      const token = ++this.tokenSeq;
      const s: Slot = slot ?? { view: null, sig, token };
      s.sig = sig;
      s.token = token;
      this.slots.set(n.id, s);
      void NodeView.build(n, p, this.ed.assetUrl).then((v) => {
        if (this.slots.get(n.id) !== s || s.token !== token) {
          v.dispose();
          return;
        }
        if (s.view) {
          this.root.remove(s.view.group);
          s.view.dispose();
        }
        s.view = v;
        this.root.add(v.group);
        const cur = this.ed.scene.nodes.find((x) => x.id === n.id);
        const editing = this.ed.get().mode === "edit";
        if (cur) v.apply(cur, 1, 1, editing);
        if (cur && !editing) v.media?.reset(cur.media.autoplay);
        this.clipCounts.set(n.id, v.clipCount);
        // Un fichier qui ne s'affiche pas : on le dit une fois (les propriétés et les calques le gardent affiché).
        const before = this.ed.nodeInfo(n.id)?.error ?? null;
        if (v.error && v.error !== before) this.onNotice(`« ${cur?.name ?? n.name} » ne s'affiche pas : ${v.error}`);
        this.ed.setNodeInfo(n.id, { clips: v.clipCount, error: v.error });
        this.syncGizmo(this.ed.get(), this.ed.scene);
        this.tryAutoFrame();
        this.invalidate();
      });
    }
  }

  /** Repère de l'ancrage : anneau au sol, mur, image repère ou épingle (avec la flèche d'orientation). */
  private syncAnchor(p: Project, scene: Scene): void {
    const sig = JSON.stringify([scene.anchor, scene.anchor_image, scene.anchor_size, findAsset(p, scene.anchor_image)?.file, geoHeading(scene)]);
    if (sig === this.anchorSig) return;
    this.anchorSig = sig;
    for (const c of [...this.anchorGroup.children]) {
      this.anchorGroup.remove(c);
      c.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        (o.geometry as THREE.BufferGeometry).dispose();
        const m: unknown = o.material;
        if (m instanceof THREE.MeshBasicMaterial) {
          m.map?.dispose();
          m.dispose();
        }
      });
    }
    const image = scene.anchor === "Image" ? findAsset(p, scene.anchor_image) : undefined;
    // Anneau d'origine pour le sol, le mur, la géolocalisation et une scène Image sans image choisie. Une fois l'image
    // repère choisie, c'est elle qui montre l'ancrage : l'anneau la recouvrirait.
    if (!image) {
      const white = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.125, 64).rotateX(-Math.PI / 2), white);
      ring.position.y = 0.002;
      this.anchorGroup.add(ring);
    }
    if (scene.anchor === "Vertical") {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ color: 0x8890a0, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
      wall.position.set(0, 1.2, -0.01);
      this.anchorGroup.add(wall);
    } else if (scene.anchor === "Geo") {
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 16).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xf4f4f6 }));
      pin.position.y = 0.06;
      this.anchorGroup.add(pin);
      this.addHeadingArrow(direction(geoHeading(scene)).name);
    } else if (scene.anchor === "Image") {
      // L'image repère est posée au sol, à sa taille imprimée ; son haut est vers le fond (-Z).
      const w = scene.anchor_size;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, w).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
      plane.position.y = 0.001;
      this.anchorGroup.add(plane);
      if (image) {
        void this.ed.assetUrl(image.file).then(async (u) => {
          if (!u) return;
          const tex = await new THREE.TextureLoader().loadAsync(u);
          tex.colorSpace = THREE.SRGBColorSpace;
          const img: unknown = tex.image;
          const asp = img instanceof HTMLImageElement ? img.width / Math.max(1, img.height) : 1;
          plane.geometry.dispose();
          plane.geometry = new THREE.PlaneGeometry(w, w / asp).rotateX(-Math.PI / 2);
          plane.material = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9 });
          this.invalidate();
        });
      }
    }
  }

  /**
   * Scène géolocalisée : flèche au sol vers le fond de la vue (-Z) et la direction choisie (« Vers le nord »). Sur
   * place, la scène est tournée pour que cette flèche regarde vraiment dans cette direction.
   */
  private addHeadingArrow(name: string): void {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.62);
    shape.lineTo(0.08, 0.47);
    shape.lineTo(0.025, 0.47);
    shape.lineTo(0.025, 0.2);
    shape.lineTo(-0.025, 0.2);
    shape.lineTo(-0.025, 0.47);
    shape.lineTo(-0.08, 0.47);
    shape.closePath();
    // Le plan XY de la forme couché au sol : (x, y) devient (x, 0, -y), la pointe vers le fond.
    const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    arrow.position.y = 0.003;
    this.anchorGroup.add(arrow);
    // Inscription au sol au-delà de la pointe, assez grande pour se lire de loin et de biais.
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 192;
    const g = c.getContext("2d");
    if (g) {
      g.font = '700 120px -apple-system, "Segoe UI", Roboto, sans-serif';
      g.fillStyle = "#ffb547";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(`Vers le ${name}`, 512, 96, 1000);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.2625).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    label.position.set(0, 0.003, -0.85);
    this.anchorGroup.add(label);
  }

  private syncGizmo(st: EditorState, scene: Scene): void {
    const n = st.selection === null ? null : scene.nodes.find((x) => x.id === st.selection);
    const v = n ? this.slots.get(n.id)?.view : null;
    if (st.mode !== "edit" || !n || !v || n.locked || st.tool === "select") {
      if (this.gizmo.object) this.gizmo.detach();
      return;
    }
    if (this.gizmo.object !== v.group) this.gizmo.attach(v.group);
    this.gizmo.setMode(st.tool === "move" ? "translate" : st.tool === "rotate" ? "rotate" : "scale");
  }

  private commitGizmo(): void {
    const g = this.gizmo.object;
    const id: unknown = g?.userData.nodeId;
    this.scaleStart = null;
    if (!g || typeof id !== "number") return;
    this.ed.update((_p, scene) => {
      const n = scene.nodes.find((x) => x.id === id);
      if (!n) return;
      n.pos = [round(g.position.x, 4), round(g.position.y, 4), round(g.position.z, 4)];
      n.rot = [round(g.rotation.x / DEG, 2), round(g.rotation.y / DEG, 2), round(g.rotation.z / DEG, 2)];
      n.scale = [clampScale(g.scale.x), clampScale(g.scale.y), clampScale(g.scale.z)];
    });
  }

  // ---------- pointeur ----------
  private onPointerDown = (e: PointerEvent): void => {
    this.down = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  private onPointerUp = (e: PointerEvent): void => {
    const d = this.down;
    this.down = null;
    if (d?.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || this.dragging) return;
    if (this.gizmo.dragging || this.gizmo.axis !== null) return;
    const id = this.pick(e.clientX, e.clientY);
    if (this.ed.get().mode === "preview") {
      if (id !== null) this.engine.tap(id);
    } else this.ed.select(id);
  };

  private ray(x: number, y: number): THREE.Raycaster {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camera);
    return ray;
  }

  private pick(x: number, y: number): number | null {
    const ray = this.ray(x, y);
    const groups = [...this.slots.values()].flatMap((s) => (s.view?.group.visible ? [s.view.group] : []));
    for (const h of ray.intersectObjects(groups, true)) {
      let o: THREE.Object3D | null = h.object;
      while (o && typeof o.userData.nodeId !== "number") o = o.parent;
      const id: unknown = o?.userData.nodeId;
      if (typeof id === "number") return id;
    }
    return null;
  }

  /** Point du sol (Y = 0) sous un point de l'écran ; null si on vise le ciel ou trop loin. */
  groundPoint(x: number, y: number): Vec3 | null {
    const hit = this.ray(x, y).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!hit || Math.hypot(hit.x, hit.z) > 20) return null;
    return [round(hit.x, 4), 0, round(hit.z, 4)];
  }

  /** Image de la vue (sans les poignées), réduite, pour l'aperçu du projet sur l'accueil. */
  snapshot(): Promise<Blob | null> {
    const helper = this.gizmo.getHelper();
    const was = helper.visible;
    helper.visible = false;
    this.renderer.render(this.world, this.camera);
    const src = this.renderer.domElement;
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = Math.max(1, Math.round((320 * src.height) / Math.max(src.width, 1)));
    c.getContext("2d")?.drawImage(src, 0, 0, c.width, c.height);
    helper.visible = was;
    this.invalidate();
    return new Promise((resolve) => c.toBlob(resolve, "image/jpeg", 0.8));
  }

  // ---------- caméra ----------
  /** Cadrage d'ouverture : toute la scène, une fois chacun de ses objets construit (scène vide : vue par défaut). */
  private tryAutoFrame(): void {
    if (!this.autoFrame) return;
    const nodes = this.ed.scene.nodes;
    if (nodes.some((n) => !this.slots.get(n.id)?.view)) return;
    this.autoFrame = false;
    if (nodes.length > 0) this.frameAll();
  }

  frameSelection(): void {
    this.autoFrame = false;
    const n = this.ed.selected;
    const v = n ? this.slots.get(n.id)?.view : null;
    this.frameBox(v ? new THREE.Box3().setFromObject(v.group) : null);
  }

  frameAll(): void {
    this.autoFrame = false;
    const box = new THREE.Box3();
    for (const s of this.slots.values()) if (s.view?.group.visible) box.expandByObject(s.view.group);
    this.frameBox(box.isEmpty() ? null : box);
  }

  resetCamera(): void {
    this.camera.position.set(0.8, 0.65, 1.05);
    this.orbit.target.set(0, 0.15, 0);
    this.orbit.update();
  }

  private frameBox(box: THREE.Box3 | null): void {
    if (!box || box.isEmpty()) return this.resetCamera();
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const dist = Math.max(0.4, (size / 2 / Math.tan((this.camera.fov * DEG) / 2)) * 1.3);
    const dir = this.camera.position.clone().sub(this.orbit.target).normalize();
    this.orbit.target.copy(center);
    this.camera.position.copy(center).addScaledVector(dir, dist);
    this.orbit.update();
  }

  // ---------- aperçu ----------
  private async playAudio(assetId: number, volume: number): Promise<void> {
    const a = findAsset(this.ed.get().project, assetId);
    const url = a ? await this.ed.assetUrl(a.file) : null;
    if (!url) return this.onNotice("Son introuvable dans le projet");
    const au = new Audio(url);
    au.volume = volume;
    this.audio.push(au);
    au.addEventListener("ended", () => (this.audio = this.audio.filter((x) => x !== au)));
    await au.play().catch(() => this.onNotice("Le navigateur a bloqué le son"));
  }

  private stopAudio(): void {
    for (const a of this.audio) a.pause();
    this.audio = [];
  }

  private loop = (time: number): void => {
    this.timer.update(time);
    const dt = Math.min(this.timer.getDelta(), 0.1);
    if (this.orbit.update()) this.dirty = true;
    const preview = this.ed.get().mode === "preview";
    if (preview) {
      const eye = this.camera.position;
      this.engine.update(dt, [eye.x, eye.y, eye.z]);
      for (const [id, s] of this.slots) {
        const l = this.engine.live.get(id);
        if (s.view && l) s.view.apply(l.node, l.fxOpacity, l.fxScale);
        s.view?.media?.update(dt);
      }
    }
    if (!preview && !this.dirty) return;
    for (const s of this.slots.values()) s.view?.faceCamera(this.camera);
    this.renderer.render(this.world, this.camera);
    this.dirty = false;
  };
}

function round(v: number, d: number): number {
  const f = 10 ** d;
  return Math.round(v * f) / f;
}

function clampScale(v: number): number {
  return round(Math.max(0.01, v), 4);
}

/** Pose l'objet au sol (bas de l'objet à Y = 0) : les formes et modèles sont déjà ajustés pour ça. */
export function groundNode(n: SceneNode): void {
  n.pos = [n.pos[0], 0, n.pos[2]];
}
