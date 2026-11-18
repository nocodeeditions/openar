// Lecteur WebAR : lit scene.json et joue les comportements avec le même moteur que l'éditeur.
// Servi par la cible de diffusion (bucket S3 ou FTP), sans serveur d'appli. La balise <meta name="ar-page"> dit quelle
// page il affiche :
// - « project » (p/<id>/) ou « test » (t/<code>/), ou rien (export autonome) : un seul projet, ses fichiers à côté de
//   la page. Un projet désactivé dans le tableau de bord (catalog.json) ou un test expiré ne s'ouvre pas ;
// - « scan » (racine de la cible) : tous les projets publiés. « Image » reconnaît toutes leurs images repères à la fois
//   et ouvre la bonne scène du bon projet ; « World » liste les projets qui ont une scène posée au sol ou au mur.
// Modes d'affichage : WebXR avec détection des surfaces (Android Chrome), caméra + gyroscope (iPhone, ou téléphone
// sans WebXR), vue 3D (ordinateur, ou ?vue3d), image repère (MindAR, tous les téléphones).

import * as THREE from "three";
import { BehaviorEngine } from "../core/engine.ts";
import { FIT_SIZE, findAsset, parseProject, type Project, type Vec3 } from "../core/model.ts";
import { addLights, NodeView, shadowFloor } from "../core/views.ts";
import type { Controller } from "../vendor/mindar/mindar-image.prod.js";
import { mergeMindFiles } from "./mind-merge.ts";

const DEG = Math.PI / 180;
const meta = (name: string): string => document.querySelector(`meta[name="${name}"]`)?.getAttribute("content") ?? "";
const PAGE = meta("ar-page");
const SCAN = PAGE === "scan";
/** Page de scan (« Accueil », « Retour ») : celle où l'on est, sans paramètres. */
const SCAN_HOME = location.pathname;

function el<T extends HTMLElement>(id: string, type: new () => T): T {
  const e = document.getElementById(id);
  if (!(e instanceof type)) throw new Error(`#${id} manquant`);
  return e;
}
const ui = {
  overlay: el("overlay", HTMLDivElement),
  title: el("title", HTMLHeadingElement),
  mode: el("mode", HTMLParagraphElement),
  start: el("start", HTMLButtonElement),
  choose: el("choose", HTMLDivElement),
  goImage: el("go-image", HTMLButtonElement),
  goWorld: el("go-world", HTMLButtonElement),
  note: el("note", HTMLParagraphElement),
  list: el("list", HTMLDivElement),
  cards: el("cards", HTMLDivElement),
  listBack: el("list-back", HTMLButtonElement),
  hint: el("hint", HTMLDivElement),
  toast: el("toast", HTMLDivElement),
  bar: el("bar", HTMLDivElement),
  restart: el("restart", HTMLButtonElement),
  projects: el("projects", HTMLButtonElement),
  home: el("home", HTMLButtonElement),
  cam: el("cam", HTMLVideoElement),
  quicklook: el("quicklook", HTMLButtonElement),
  scan: el("scan", HTMLDivElement),
};

let toastTimer = 0;
function toast(msg: string): void {
  ui.toast.textContent = msg;
  ui.toast.style.display = "block";
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (ui.toast.style.display = "none"), 2500);
}
function hint(msg: string): void {
  ui.hint.textContent = msg;
  ui.hint.style.display = msg ? "block" : "none";
}

// ---------- three.js ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const world = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 100);
const sun = addLights(world);
const root = new THREE.Group(); // l'ancrage
root.visible = false;
world.add(root);
root.add(shadowFloor());

// ---------- projet affiché ----------
// `base` : dossier du projet affiché ("" sur la page d'un projet, "p/<id>/" sur la page de scan).
interface Doc {
  project: Project;
  quicklook: string | null;
}
let base = "";
let project: Project | null = null;
let sceneIndex = 0;
/** Scène où « Recommencer » ramène : la première, ou celle de l'image reconnue / la scène « World » choisie. */
let entryIndex = 0;
const views = new Map<number, NodeView>();
const fileUrl = (file: string): string => `${base}assets/${encodeURIComponent(file)}`;
const assetUrl = async (file: string): Promise<string> => fileUrl(file);

const docs = new Map<string, Promise<Doc>>();
function loadDoc(dir: string): Promise<Doc> {
  let d = docs.get(dir);
  if (!d) {
    d = (async () => {
      const res = await fetch(`${dir}scene.json`, { cache: "no-store" });
      if (!res.ok) throw new Error(`scene.json (${res.status})`);
      const raw: unknown = await res.json();
      const doc = typeof raw === "object" && raw !== null ? raw : {};
      const fit: unknown = Reflect.get(doc, "fit_size");
      if (typeof fit === "number" && fit !== FIT_SIZE) console.warn("taille d'ajustement différente", fit);
      const ql: unknown = Reflect.get(doc, "quicklook");
      return { project: parseProject(Reflect.get(doc, "project")), quicklook: typeof ql === "string" ? ql : null };
    })();
    void d.catch(() => docs.delete(dir));
    docs.set(dir, d);
  }
  return d;
}

function setProject(dir: string, doc: Doc): void {
  base = dir;
  project = doc.project;
  document.title = doc.project.name;
  ui.title.textContent = doc.project.name;
}

const indexOfScene = (p: Project, sceneId: number): number => Math.max(0, p.scenes.findIndex((s) => s.id === sceneId));

const engine = new BehaviorEngine({
  playAudio(assetId, volume) {
    const a = project ? findAsset(project, assetId) : undefined;
    if (!a) return;
    const au = new Audio(fileUrl(a.file));
    au.volume = volume;
    au.play().catch(() => toast("Touchez l'écran pour activer le son"));
  },
  openUrl(url) {
    window.open(url, "_blank", "noopener");
  },
  changeScene(sceneId) {
    const i = project?.scenes.findIndex((s) => s.id === sceneId) ?? -1;
    if (i >= 0) window.setTimeout(() => void loadScene(i), 0);
  },
  playMedia(nodeId, clip) {
    views.get(nodeId)?.media?.play(clip);
  },
});

/**
 * Démarre les médias en lecture automatique. Appelé au placement de la scène (geste du visiteur, qui
 * autorise le son) puis à chaque changement de scène.
 */
function startMedia(): void {
  const sc = project?.scenes[sceneIndex];
  for (const n of sc?.nodes ?? []) views.get(n.id)?.media?.reset(n.media.autoplay);
}

let loadToken = 0;
async function loadScene(i: number): Promise<void> {
  const p = project;
  const sc = p?.scenes[i];
  if (!p || !sc) return;
  const token = ++loadToken;
  const built = await Promise.all(sc.nodes.map((n) => NodeView.build(n, p, assetUrl)));
  if (token !== loadToken) {
    // Une autre scène a été demandée entre-temps (image suivante reconnue, autre projet choisi).
    for (const v of built) v.dispose();
    return;
  }
  sceneIndex = i;
  for (const v of views.values()) {
    root.remove(v.group);
    v.dispose();
  }
  views.clear();
  for (const v of built) {
    views.set(v.id, v);
    root.add(v.group);
  }
  engine.reset(sc);
  if (placed) startMedia();
}

// ---------- appuis ----------
const raycaster = new THREE.Raycaster();
function pick(): number | null {
  const groups = [...views.values()].filter((v) => v.group.visible).map((v) => v.group);
  for (const h of raycaster.intersectObjects(groups, true)) {
    let o: THREE.Object3D | null = h.object;
    while (o && typeof o.userData.nodeId !== "number") o = o.parent;
    const id: unknown = o?.userData.nodeId;
    if (typeof id === "number") return id;
  }
  return null;
}
function tapAt(x: number, y: number): void {
  raycaster.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1), camera);
  const id = pick();
  if (id !== null) engine.tap(id);
}

// ---------- boucle ----------
type Mode = "none" | "3d" | "xr" | "camera" | "image";
let mode: Mode = "none";
let placed = false;
const timer = new THREE.Timer();
const eyeWorld = new THREE.Vector3();

function frame(time?: number): void {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.1);
  if (mode === "camera") updateDeviceCamera();
  if (mode === "xr") updateReticle();
  if (placed) {
    const cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;
    cam.getWorldPosition(eyeWorld);
    const eye = root.worldToLocal(eyeWorld.clone());
    const e: Vec3 = [eye.x, eye.y, eye.z];
    engine.update(dt, e);
    for (const v of views.values()) {
      v.media?.update(dt);
      const l = engine.live.get(v.id);
      if (l) v.apply(l.node, l.fxOpacity, l.fxScale);
      v.faceCamera(cam);
    }
  }
  renderer.render(world, camera);
}

function showBar(): void {
  ui.bar.style.display = "flex";
  startMedia();
}

/** Retire la scène placée (changement de projet dans « World ») : le visiteur la replace. */
function unplace(): void {
  placed = false;
  root.visible = false;
  ui.bar.style.display = "none";
}

// ---------- vue 3D (ordinateur) ----------
const orbit = { yaw: 0.55, pitch: 0.42, dist: 1.9, target: new THREE.Vector3(0, 0.15, 0) };
function placeOrbitCamera(): void {
  const o = orbit;
  camera.position.set(
    o.target.x + o.dist * Math.cos(o.pitch) * Math.sin(o.yaw),
    o.target.y + o.dist * Math.sin(o.pitch),
    o.target.z + o.dist * Math.cos(o.pitch) * Math.cos(o.yaw),
  );
  camera.lookAt(o.target);
}
let ready3d = false;
function start3d(): void {
  mode = "3d";
  placed = true;
  root.visible = true;
  showBar();
  if (ready3d) return;
  ready3d = true;
  renderer.setClearColor(0x2b2d31, 1);
  world.add(new THREE.GridHelper(4, 40, 0x777780, 0x444448));
  placeOrbitCamera();
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let pinch = 0;
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = 0;
  });
  canvas.addEventListener("pointerup", (e) => {
    if (pointers.size === 1 && moved < 6) tapAt(e.clientX, e.clientY);
    pointers.delete(e.pointerId);
    pinch = 0;
  });
  canvas.addEventListener("pointercancel", (e) => pointers.delete(e.pointerId));
  canvas.addEventListener("pointermove", (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    moved += Math.abs(dx) + Math.abs(dy);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      if (!a || !b) return;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) orbit.dist = Math.min(20, Math.max(0.15, orbit.dist * (pinch / d)));
      pinch = d;
    } else {
      orbit.yaw -= dx * 0.008;
      orbit.pitch = Math.min(1.5, Math.max(-0.2, orbit.pitch + dy * 0.008));
    }
    placeOrbitCamera();
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      orbit.dist = Math.min(20, Math.max(0.15, orbit.dist * Math.exp(e.deltaY * 0.001)));
      placeOrbitCamera();
      e.preventDefault();
    },
    { passive: false },
  );
  hint("Faites glisser pour tourner, molette ou pincement pour approcher, touchez les objets");
  window.setTimeout(() => hint(""), 5000);
}

// ---------- WebXR (Android Chrome) ----------
const reticle = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
reticle.matrixAutoUpdate = false;
reticle.visible = false;
let hitSource: XRHitTestSource | null = null;
let xrRefSpace: XRReferenceSpace | null = null;
let readyXR = false;

function setupXR(): void {
  if (readyXR) return;
  readyXR = true;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");
  world.add(reticle);
  const controller = renderer.xr.getController(0);
  controller.addEventListener("select", () => {
    if (!placed) {
      if (!reticle.visible) return;
      root.position.setFromMatrixPosition(reticle.matrix);
      const cp = renderer.xr.getCamera().getWorldPosition(new THREE.Vector3());
      root.rotation.set(0, Math.atan2(cp.x - root.position.x, cp.z - root.position.z), 0);
      root.visible = true;
      placed = true;
      reticle.visible = false;
      hint("");
      showBar();
      return;
    }
    raycaster.setFromXRController(controller);
    const id = pick();
    if (id !== null) engine.tap(id);
  });
  world.add(controller);
}

async function startXR(): Promise<void> {
  const xr = navigator.xr;
  if (!xr) throw new Error("WebXR indisponible");
  mode = "xr";
  setupXR();
  unplace();
  const session = await xr.requestSession("immersive-ar", { requiredFeatures: ["hit-test"], optionalFeatures: ["dom-overlay"], domOverlay: { root: document.body } });
  await renderer.xr.setSession(session);
  xrRefSpace = await session.requestReferenceSpace("local");
  const viewer = await session.requestReferenceSpace("viewer");
  hitSource = (await session.requestHitTestSource?.({ space: viewer })) ?? null;
  hint("Visez le sol puis touchez l'écran pour placer la scène");
  session.addEventListener("end", () => {
    hitSource = null;
    xrRefSpace = null;
    reticle.visible = false;
    unplace();
    hint("");
    // Page de scan : retour à la liste des projets ; page d'un projet : on recharge pour repartir proprement.
    if (SCAN) showList();
    else location.reload();
  });
}

function updateReticle(): void {
  if (placed || !hitSource || !xrRefSpace) return;
  const fr = renderer.xr.getFrame();
  const hit = fr?.getHitTestResults(hitSource)[0];
  const pose = hit?.getPose(xrRefSpace);
  reticle.visible = !!pose;
  if (pose) reticle.matrix.fromArray(pose.transform.matrix);
}

// ---------- caméra + gyroscope (iPhone, ou sans WebXR) ----------
const devOri = { a: 0, b: 0, g: 0, ok: false };

async function askMotionPermission(): Promise<void> {
  // iOS exige DeviceOrientationEvent.requestPermission() après un geste ; ailleurs la fonction n'existe pas.
  const req: unknown = Reflect.get(DeviceOrientationEvent, "requestPermission");
  if (typeof req !== "function") return;
  try {
    const r: unknown = await Reflect.apply(req, DeviceOrientationEvent, []);
    if (r !== "granted") toast("Mouvements du téléphone refusés : la scène ne suivra pas vos gestes");
  } catch {
    // refus ou navigateur sans permission : la scène reste fixe
  }
}

let readyCamera = false;
async function startCamera(): Promise<void> {
  mode = "camera";
  unplace();
  hint("Touchez l'écran pour placer la scène devant vous");
  if (readyCamera) return;
  readyCamera = true;
  await askMotionPermission();
  window.addEventListener("deviceorientation", (e) => {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    devOri.a = e.alpha * DEG;
    devOri.b = e.beta * DEG;
    devOri.g = e.gamma * DEG;
    devOri.ok = true;
  });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    ui.cam.srcObject = stream;
    ui.cam.style.display = "block";
    await ui.cam.play();
  } catch {
    toast("Caméra indisponible : vue 3D seule");
    renderer.setClearColor(0x2b2d31, 1);
  }
  camera.position.set(0, 1.4, 0);
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (mode !== "camera") return;
    if (!placed) {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      fwd.y = 0;
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
      fwd.normalize();
      const vertical = project?.scenes[sceneIndex]?.anchor === "Vertical";
      root.position.set(fwd.x * 1.5, vertical ? 0.9 : 0, fwd.z * 1.5);
      root.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0);
      root.visible = true;
      placed = true;
      hint("");
      showBar();
      return;
    }
    tapAt(e.clientX, e.clientY);
  });
}

const zee = new THREE.Vector3(0, 0, 1);
const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
const eul = new THREE.Euler();
function updateDeviceCamera(): void {
  if (!devOri.ok) return;
  const orient = (screen.orientation.angle || 0) * DEG;
  eul.set(devOri.b, devOri.a, -devOri.g, "YXZ");
  camera.quaternion.setFromEuler(eul);
  camera.quaternion.multiply(q1);
  camera.quaternion.multiply(q0.setFromAxisAngle(zee, -orient));
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (mode === "image") fitImageCamera();
});

// ---------- images repères (MindAR, tous les téléphones) ----------
// Toutes les images sont suivies par un seul suivi : leurs fichiers .mind sont fusionnés et MindAR numérote les
// images dans l'ordre. L'image reconnue ouvre sa scène (et son projet sur la page de scan).
// MindAR donne une matrice dans le repère de la caméra (unité : pixels de l'image compilée). Comme dans son
// intégration three.js, `post` ramène l'origine au centre de l'image et l'unité à sa largeur. La scène (mètres,
// Y vers le haut) est posée à plat sur l'image : rotation de 90° autour de X, échelle 1/largeur réelle.
interface ImageTarget {
  /** Dossier du projet (voir `base`). */
  dir: string;
  sceneId: number;
  /** Adresse du fichier .mind. */
  url: string;
}
const imageAnchor = new THREE.Group();
imageAnchor.matrixAutoUpdate = false;
imageAnchor.visible = false;
let tracker: Controller | null = null;
let targets: ImageTarget[] = [];
let dims: [number, number][] = [];
/** Image dont la scène est affichée (-1 : aucune), et image en cours d'ouverture. */
let shown = -1;
let opening = -1;
let post = new THREE.Matrix4();

function fitImageCamera(): void {
  const c = tracker;
  if (!c) return;
  const proj = c.getProjectionMatrix();
  const [p5, p10, p14] = [proj[5] ?? 1, proj[10] ?? -1, proj[14] ?? -1];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // La vidéo couvre l'écran (object-fit: cover) : on corrige le champ de vision de la part rognée.
  const inputRatio = c.inputWidth / c.inputHeight;
  const shownHeight = inputRatio > vw / vh ? vh : (vw / c.inputWidth) * c.inputHeight;
  camera.fov = (2 * Math.atan((1 / p5) * (vh / shownHeight)) * 180) / Math.PI;
  camera.near = p14 / (p10 - 1);
  camera.far = p14 / (p10 + 1);
  camera.aspect = vw / vh;
  camera.position.set(0, 0, 0);
  camera.quaternion.identity();
  camera.updateProjectionMatrix();
}

function lost(): void {
  imageAnchor.visible = false;
  ui.scan.style.display = "flex";
  hint(targets.length > 1 ? "Visez une image" : "Visez l'image");
}

/** Ouvre la scène de l'image `k` (en chargeant son projet si besoin). */
async function openTarget(k: number): Promise<void> {
  const t = targets[k];
  if (!t) return;
  opening = k;
  imageAnchor.visible = false;
  hint("Chargement…");
  try {
    const doc = await loadDoc(t.dir);
    if (opening !== k) return;
    if (t.dir !== base || doc.project !== project) setProject(t.dir, doc);
    const i = indexOfScene(doc.project, t.sceneId);
    const sc = doc.project.scenes[i];
    await loadScene(i);
    if (opening !== k) return;
    entryIndex = i;
    const [mw, mh] = dims[k] ?? [1, 1];
    post = new THREE.Matrix4().compose(new THREE.Vector3(mw / 2, mh / 2, 0), new THREE.Quaternion(), new THREE.Vector3(mw, mw, mw));
    root.scale.setScalar(1 / (sc && sc.anchor_size > 0 ? sc.anchor_size : 0.2));
    shown = k;
    hint("");
    if (!placed) {
      placed = true;
      showBar();
    }
  } catch (e) {
    console.warn("ouverture de l'image", e);
    toast("Impossible d'ouvrir cette expérience");
    shown = -1;
    lost();
  } finally {
    if (opening === k) opening = -1;
  }
}

async function startImage(list: ImageTarget[]): Promise<void> {
  mode = "image";
  sun.castShadow = false;
  renderer.shadowMap.enabled = false;
  ui.scan.style.display = "flex";
  hint("Ouverture de la caméra…");
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  ui.cam.srcObject = stream;
  ui.cam.style.display = "block";
  await ui.cam.play();
  if (!ui.cam.videoWidth) await new Promise((r) => ui.cam.addEventListener("loadedmetadata", r, { once: true }));
  // MindAR lit la taille de l'image dans les attributs width/height de la vidéo (pas dans videoWidth).
  ui.cam.width = ui.cam.videoWidth;
  ui.cam.height = ui.cam.videoHeight;
  world.remove(root);
  imageAnchor.add(root);
  world.add(imageAnchor);
  root.position.set(0, 0, 0);
  root.rotation.set(Math.PI / 2, 0, 0);
  root.visible = true;

  hint(list.length > 1 ? `Chargement de ${list.length} images…` : "Chargement du suivi d'image…");
  // Une image illisible (fichier absent, projet dépublié entre-temps) est ignorée : les autres restent reconnues.
  const files = await Promise.all(list.map((t) => fetch(t.url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)));
  const ok: { t: ImageTarget; data: ArrayBuffer }[] = [];
  list.forEach((t, i) => {
    const data = files[i];
    if (data) ok.push({ t, data });
  });
  if (!ok.length) throw new Error("aucune image repère lisible");
  const merged = mergeMindFiles(ok.map((x) => x.data));
  // Un fichier peut contenir plusieurs images : chaque image garde la scène de son fichier.
  targets = ok.flatMap((x, i) => Array.from({ length: merged.counts[i] ?? 0 }, () => x.t));

  const { Controller } = await import("../vendor/mindar/mindar-image.prod.js");
  const video = ui.cam;
  const c = new Controller({
    inputWidth: video.videoWidth,
    inputHeight: video.videoHeight,
    maxTrack: 1,
    onUpdate: (d) => {
      if (d.type !== "updateMatrix") return;
      const k = d.targetIndex;
      if (d.worldMatrix === null) {
        if (k === shown || k === opening) lost();
        return;
      }
      if (k !== shown) {
        if (k !== opening) void openTarget(k);
        return;
      }
      imageAnchor.matrix.fromArray(d.worldMatrix).multiply(post);
      imageAnchor.matrixWorldNeedsUpdate = true;
      if (!imageAnchor.visible) {
        // Image retrouvée : on retire le cadre et la consigne.
        ui.scan.style.display = "none";
        hint("");
      }
      imageAnchor.visible = true;
    },
  });
  dims = c.addImageTargetsFromBuffer(merged.buffer).dimensions;
  tracker = c;
  fitImageCamera();
  c.dummyRun(video);
  c.processVideo(video);
  lost();
}

/** Images repères d'un seul projet (page d'un projet) : toutes ses scènes ancrées sur une image. */
function projectTargets(p: Project): ImageTarget[] {
  return p.scenes.flatMap((sc): ImageTarget[] => {
    if (sc.anchor !== "Image") return [];
    const a = findAsset(p, sc.anchor_image);
    return a?.target ? [{ dir: "", sceneId: sc.id, url: fileUrl(a.target) }] : [];
  });
}

// ---------- Quick Look (iPhone/iPad : AR native, sans comportements) ----------
/** Ouvre un fichier .usdz dans Quick Look (doit suivre un geste du visiteur). */
function openQuickLook(href: string): void {
  const a = document.createElement("a");
  a.rel = "ar";
  a.href = `${href}#allowsContentScaling=1`;
  a.appendChild(document.createElement("img"));
  a.click();
}
ui.restart.addEventListener("click", (e) => {
  e.stopPropagation();
  void loadScene(entryIndex);
});

// ---------- détection du téléphone ----------
interface Device {
  xrOk: boolean;
  mobile: boolean;
}
async function detect(): Promise<Device> {
  let xrOk = false;
  try {
    xrOk = !!navigator.xr && (await navigator.xr.isSessionSupported("immersive-ar"));
  } catch {
    xrOk = false;
  }
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && navigator.userAgent.includes("Mac"));
  return { xrOk, mobile };
}

function run(go: Promise<void>): void {
  go.catch((e: unknown) => {
    console.warn(e);
    if (SCAN && mode === "image") {
      // Page de scan sans caméra (ordinateur, accès refusé) : rien à montrer en 3D.
      ui.scan.style.display = "none";
      hint("Caméra indisponible : autorisez-la, ou ouvrez cette page sur un téléphone");
      ui.bar.style.display = "flex";
      return;
    }
    toast("Réalité augmentée indisponible : vue 3D");
    hint("");
    ui.scan.style.display = "none";
    start3d();
  }).finally(() => renderer.setAnimationLoop(frame));
}

// ---------- page d'un projet ----------
/** Page qui ne s'ouvre pas (projet désactivé, test expiré) : un message, sans bouton. */
function closed(text: string): void {
  ui.mode.textContent = text;
  ui.start.hidden = true;
}

/** Le projet `id` est-il publié (catalog.json à la racine de la cible) ? Sans catalogue lisible, on l'ouvre. */
async function publishedHere(id: string): Promise<boolean> {
  try {
    const res = await fetch("../../catalog.json", { cache: "no-store" });
    if (!res.ok) return true;
    const raw: unknown = await res.json();
    const list = arr(typeof raw === "object" && raw !== null ? Reflect.get(raw, "projects") : null);
    const entry = list.find((o: unknown) => typeof o === "object" && o !== null && Reflect.get(o, "id") === id);
    return typeof entry === "object" && entry !== null && Reflect.get(entry, "published") !== false;
  } catch {
    return true;
  }
}

async function mainProject(): Promise<void> {
  if (PAGE === "test") {
    const until = Date.parse(meta("ar-expires"));
    if (Number.isFinite(until) && until < Date.now()) return closed("Ce lien de test a expiré. Demandez un nouveau QR code à la personne qui a créé l'expérience.");
  }
  if (PAGE === "project" && !(await publishedHere(meta("ar-id")))) return closed("Cette expérience n'est pas (ou plus) publiée.");
  let doc: Doc;
  try {
    doc = await loadDoc("");
  } catch {
    ui.mode.textContent = "Impossible de lire la scène (scene.json). Ouvrez cette page depuis un serveur web.";
    return;
  }
  setProject("", doc);
  const p = doc.project;
  await loadScene(0);
  const quicklook = doc.quicklook;
  const canQuickLook = quicklook !== null && document.createElement("a").relList.supports("ar");
  const imageFirst = p.scenes[0]?.anchor === "Image" && projectTargets(p).length > 0;
  const { xrOk, mobile } = await detect();
  ui.mode.textContent = imageFirst
    ? mobile
      ? "Réalité augmentée : visez l'image avec votre téléphone."
      : "Visez l'image avec la caméra (ou ouvrez ce lien sur un téléphone)."
    : xrOk
      ? "Réalité augmentée : détection des surfaces."
      : canQuickLook
        ? "Réalité augmentée : la scène se pose dans votre pièce."
        : mobile
          ? "Réalité augmentée : caméra et mouvements du téléphone."
          : "Vue 3D interactive (ouvrez ce lien sur un téléphone pour la réalité augmentée).";
  ui.start.disabled = false;
  if (canQuickLook && !imageFirst && !xrOk && quicklook) {
    // iPhone : Quick Look (vraie AR, scène fixe) en premier ; la version interactive reste proposée.
    ui.start.textContent = "Voir dans ma pièce";
    ui.quicklook.hidden = false;
    ui.start.addEventListener("click", (e) => {
      e.stopImmediatePropagation();
      openQuickLook(`${base}${quicklook}`);
    });
    ui.quicklook.addEventListener("click", () => {
      ui.overlay.style.display = "none";
      run(startCamera());
    });
  }

  if (new URLSearchParams(location.search).has("vue3d")) {
    ui.overlay.style.display = "none";
    start3d();
    renderer.setAnimationLoop(frame);
    return;
  }
  ui.start.addEventListener("click", () => {
    ui.overlay.style.display = "none";
    run(imageFirst ? startImage(projectTargets(p)) : xrOk ? startXR() : mobile ? startCamera() : Promise.resolve(start3d()));
  });
}

// ---------- page de scan ----------
interface Entry {
  id: string;
  name: string;
  dir: string;
  thumb: string | null;
  world: number | null;
  /** Version Quick Look (scene.usdz) de la scène « World ». */
  quicklook: boolean;
  images: { scene: number; target: string }[];
}

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function parseCatalog(raw: unknown): Entry[] {
  const list = arr(typeof raw === "object" && raw !== null ? Reflect.get(raw, "projects") : null);
  const str = (o: object, k: string): string | null => {
    const v: unknown = Reflect.get(o, k);
    return typeof v === "string" ? v : null;
  };
  return list.flatMap((o: unknown): Entry[] => {
    if (typeof o !== "object" || o === null) return [];
    const id = str(o, "id");
    const dir = str(o, "path");
    if (!id || !dir) return [];
    const world: unknown = Reflect.get(o, "world");
    const imgs: unknown = Reflect.get(o, "images");
    const thumb = str(o, "thumb");
    const images = arr(imgs).flatMap((i: unknown) => {
      if (typeof i !== "object" || i === null) return [];
      const scene: unknown = Reflect.get(i, "scene");
      const target = str(i, "target");
      return typeof scene === "number" && target ? [{ scene, target }] : [];
    });
    // Projet désactivé dans le tableau de bord de l'éditeur : ni reconnu, ni listé.
    if (Reflect.get(o, "published") === false) return [];
    // Chemins relatifs à la page de scan (racine de la cible).
    return [{ id, name: str(o, "name") ?? "Expérience AR", dir, thumb, world: typeof world === "number" ? world : null, quicklook: Reflect.get(o, "quicklook") === true, images }];
  });
}

let worldEntries: Entry[] = [];
let device: Device = { xrOk: false, mobile: false };

function showList(): void {
  renderList();
  ui.overlay.style.display = "none";
  ui.list.style.display = "flex";
  hint("");
}

/** iPhone/iPad sans WebXR : Quick Look pose vraiment la scène au sol (sans comportements). */
const quickLookFirst = (): boolean => !device.xrOk && document.createElement("a").relList.supports("ar");

function renderList(): void {
  const ql = quickLookFirst();
  ui.cards.replaceChildren(
    ...worldEntries.map((e) => {
      const card = document.createElement("div");
      card.className = "card";
      const b = document.createElement("button");
      b.type = "button";
      b.className = "card__main";
      const pic = document.createElement("div");
      pic.className = "card__pic";
      if (e.thumb) {
        const img = document.createElement("img");
        img.src = e.thumb;
        img.alt = "";
        img.loading = "lazy";
        pic.appendChild(img);
      }
      const name = document.createElement("span");
      name.className = "card__name";
      name.textContent = e.name;
      b.append(pic, name);
      card.appendChild(b);
      if (ql && e.quicklook) {
        // Comme sur la page d'un projet : la vraie AR d'abord, la version interactive (comportements) en second.
        b.addEventListener("click", () => openQuickLook(`${e.dir}scene.usdz`));
        const alt = document.createElement("button");
        alt.type = "button";
        alt.className = "card__alt";
        alt.textContent = "Version interactive";
        alt.addEventListener("click", () => openWorld(e));
        card.appendChild(alt);
      } else b.addEventListener("click", () => openWorld(e));
      return card;
    }),
  );
}

/** Ouvre un projet de la liste « World » (sans recharger la page : on peut passer d'un projet à l'autre). */
function openWorld(e: Entry): void {
  ui.list.style.display = "none";
  hint("Chargement…");
  // Le geste du visiteur (toucher la carte) est requis pour WebXR et la caméra : on lance le mode tout de suite.
  const start = mode === "3d" ? Promise.resolve(start3d()) : device.xrOk ? startXR() : device.mobile ? startCamera() : Promise.resolve(start3d());
  run(start);
  void (async () => {
    const doc = await loadDoc(e.dir);
    setProject(e.dir, doc);
    const i = e.world === null ? 0 : indexOfScene(doc.project, e.world);
    entryIndex = i;
    await loadScene(i);
  })().catch((err: unknown) => {
    console.warn(err);
    toast("Impossible d'ouvrir ce projet");
  });
}

async function mainScan(): Promise<void> {
  ui.start.hidden = true;
  ui.title.textContent = "Scanner";
  document.title = "Scanner";
  let entries: Entry[];
  try {
    const res = await fetch("catalog.json", { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    entries = parseCatalog(await res.json());
  } catch {
    ui.mode.textContent = "Impossible de lire la liste des expériences. Vérifiez la connexion puis rechargez la page.";
    return;
  }
  device = await detect();
  const images: ImageTarget[] = entries.flatMap((e) => e.images.map((i) => ({ dir: e.dir, sceneId: i.scene, url: i.target })));
  worldEntries = entries.filter((e) => e.world !== null);
  ui.mode.textContent = device.mobile ? "Visez une œuvre avec « Image », ou posez une expérience autour de vous avec « World »." : "Ouvrez cette page sur un téléphone pour la réalité augmentée.";
  ui.goImage.textContent = `Image${images.length ? ` · ${images.length}` : ""}`;
  ui.goWorld.textContent = `World${worldEntries.length ? ` · ${worldEntries.length}` : ""}`;
  ui.goImage.disabled = images.length === 0;
  ui.goWorld.disabled = worldEntries.length === 0;
  ui.note.textContent = !images.length && !worldEntries.length ? "Aucune expérience publiée pour l'instant." : "";
  ui.choose.hidden = false;
  ui.projects.hidden = false;
  ui.home.hidden = false;

  ui.goImage.addEventListener("click", () => {
    ui.overlay.style.display = "none";
    ui.projects.hidden = true;
    run(startImage(images));
  });
  ui.goWorld.addEventListener("click", showList);
  // « Retour » ramène au choix Image / World (en repartant de la page si une expérience a démarré).
  ui.listBack.addEventListener("click", () => {
    ui.list.style.display = "none";
    if (mode === "none") ui.overlay.style.display = "flex";
    else location.assign(SCAN_HOME);
  });
  ui.projects.addEventListener("click", (e) => {
    e.stopPropagation();
    const s = renderer.xr.getSession();
    if (s) void s.end(); // la fin de session affiche la liste
    else {
      if (mode === "camera") unplace();
      showList();
    }
  });
  // Changer entre Image et World : on repart de la page (la caméra et le suivi ne se partagent pas).
  ui.home.addEventListener("click", (e) => {
    e.stopPropagation();
    location.assign(SCAN_HOME);
  });
}

void (SCAN ? mainScan() : mainProject());
