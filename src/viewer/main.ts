// Lecteur WebAR : lit scene.json et joue les comportements avec le même moteur que l'éditeur.
// Trois modes : WebXR avec détection des surfaces (Android Chrome), caméra + gyroscope (iPhone, ou
// téléphone sans WebXR), vue 3D (ordinateur, ou ?vue3d).

import * as THREE from "three";
import { BehaviorEngine } from "../core/engine.ts";
import { FIT_SIZE, findAsset, parseProject, type Project, type Vec3 } from "../core/model.ts";
import { addLights, NodeView, shadowFloor } from "../core/views.ts";
import type { Controller } from "../vendor/mindar/mindar-image.prod.js";

const DEG = Math.PI / 180;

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
  hint: el("hint", HTMLDivElement),
  toast: el("toast", HTMLDivElement),
  bar: el("bar", HTMLDivElement),
  restart: el("restart", HTMLButtonElement),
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

let project: Project | null = null;
let sceneIndex = 0;
const views = new Map<number, NodeView>();
const assetUrl = async (file: string): Promise<string> => `assets/${encodeURIComponent(file)}`;

const engine = new BehaviorEngine({
  playAudio(assetId, volume) {
    const a = project ? findAsset(project, assetId) : undefined;
    if (!a) return;
    const au = new Audio(`assets/${encodeURIComponent(a.file)}`);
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

async function loadScene(i: number): Promise<void> {
  const p = project;
  const sc = p?.scenes[i];
  if (!p || !sc) return;
  sceneIndex = i;
  for (const v of views.values()) {
    root.remove(v.group);
    v.dispose();
  }
  views.clear();
  const built = await Promise.all(sc.nodes.map((n) => NodeView.build(n, p, assetUrl)));
  for (const v of built) {
    views.set(v.id, v);
    root.add(v.group);
  }
  engine.reset(sc);
  if (placed) startMedia();
  if (mode === "image") void track(i).catch((e: unknown) => console.warn("suivi d'image", e));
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
type Mode = "3d" | "xr" | "camera" | "image";
let mode: Mode = "3d";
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
  ui.bar.style.display = "block";
  startMedia();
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
function start3d(): void {
  mode = "3d";
  placed = true;
  root.visible = true;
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
  showBar();
  hint("Faites glisser pour tourner, molette ou pincement pour approcher, touchez les objets");
  window.setTimeout(() => hint(""), 5000);
}

// ---------- WebXR (Android Chrome) ----------
const reticle = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
reticle.matrixAutoUpdate = false;
reticle.visible = false;
let hitSource: XRHitTestSource | null = null;
let xrRefSpace: XRReferenceSpace | null = null;

async function startXR(): Promise<void> {
  const xr = navigator.xr;
  if (!xr) throw new Error("WebXR indisponible");
  mode = "xr";
  renderer.xr.enabled = true;
  world.add(reticle);
  const session = await xr.requestSession("immersive-ar", { requiredFeatures: ["hit-test"], optionalFeatures: ["dom-overlay"], domOverlay: { root: document.body } });
  renderer.xr.setReferenceSpaceType("local");
  await renderer.xr.setSession(session);
  xrRefSpace = await session.requestReferenceSpace("local");
  const viewer = await session.requestReferenceSpace("viewer");
  hitSource = (await session.requestHitTestSource?.({ space: viewer })) ?? null;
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
  hint("Visez le sol puis touchez l'écran pour placer la scène");
  session.addEventListener("end", () => location.reload());
}

function updateReticle(): void {
  const fr = renderer.xr.getFrame();
  if (placed || !hitSource || !xrRefSpace) return;
  const hit = fr.getHitTestResults(hitSource)[0];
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

async function startCamera(): Promise<void> {
  mode = "camera";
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
  hint("Touchez l'écran pour placer la scène devant vous");
  renderer.domElement.addEventListener("pointerup", (e) => {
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

// ---------- démarrage ----------
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (mode === "image") fitImageCamera();
});

// ---------- image repère (MindAR, tous les téléphones) ----------
// MindAR donne, pour l'image visée, une matrice dans le repère de la caméra (unité : pixels de l'image compilée).
// Comme dans son intégration three.js : `post` ramène l'origine au centre de l'image et l'unité à sa largeur.
// La scène (mètres, Y vers le haut) est posée à plat sur l'image : rotation de 90° autour de X, échelle 1/largeur.
const imageAnchor = new THREE.Group();
imageAnchor.matrixAutoUpdate = false;
imageAnchor.visible = false;
let tracker: Controller | null = null;
let trackedTarget = "";

function targetOf(i: number): { file: string; size: number } | null {
  const p = project;
  const sc = p?.scenes[i];
  if (!p || sc?.anchor !== "Image") return null;
  const a = findAsset(p, sc.anchor_image);
  return a?.target ? { file: a.target, size: sc.anchor_size } : null;
}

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

async function track(i: number): Promise<void> {
  const t = targetOf(i);
  if (!t || t.file === trackedTarget) return;
  tracker?.stopProcessVideo();
  tracker?.dispose();
  tracker = null;
  imageAnchor.visible = false;
  placed = false;
  ui.scan.style.display = "flex";
  hint("Chargement du suivi d'image…");
  const { Controller } = await import("../vendor/mindar/mindar-image.prod.js");
  const video = ui.cam;
  let post = new THREE.Matrix4();
  const c = new Controller({
    inputWidth: video.videoWidth,
    inputHeight: video.videoHeight,
    onUpdate: (d) => {
      if (d.type !== "updateMatrix" || d.targetIndex !== 0) return;
      if (d.worldMatrix === null) {
        imageAnchor.visible = false;
        ui.scan.style.display = "flex";
        hint("Visez l'image");
        return;
      }
      imageAnchor.matrix.fromArray(d.worldMatrix).multiply(post);
      imageAnchor.matrixWorldNeedsUpdate = true;
      imageAnchor.visible = true;
      ui.scan.style.display = "none";
      hint("");
      if (!placed) {
        placed = true;
        showBar();
      }
    },
  });
  const { dimensions } = await c.addImageTargets(`assets/${encodeURIComponent(t.file)}`);
  const [mw, mh] = dimensions[0] ?? [1, 1];
  post = new THREE.Matrix4().compose(new THREE.Vector3(mw / 2, mh / 2, 0), new THREE.Quaternion(), new THREE.Vector3(mw, mw, mw));
  root.position.set(0, 0, 0);
  root.rotation.set(Math.PI / 2, 0, 0);
  root.scale.setScalar(1 / t.size);
  root.visible = true;
  tracker = c;
  trackedTarget = t.file;
  fitImageCamera();
  c.dummyRun(video);
  c.processVideo(video);
  hint("Visez l'image");
}

async function startImage(): Promise<void> {
  mode = "image";
  sun.castShadow = false;
  renderer.shadowMap.enabled = false;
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
  await track(sceneIndex);
}

// ---------- Quick Look (iPhone/iPad : AR native, sans comportements) ----------
function openQuickLook(file: string): void {
  const a = document.createElement("a");
  a.rel = "ar";
  a.href = `${file}#allowsContentScaling=1`;
  a.appendChild(document.createElement("img"));
  a.click();
}
ui.restart.addEventListener("click", (e) => {
  e.stopPropagation();
  void loadScene(0);
});

async function main(): Promise<void> {
  let raw: unknown;
  try {
    const res = await fetch("scene.json", { cache: "no-store" });
    raw = await res.json();
  } catch {
    ui.mode.textContent = "Impossible de lire la scène (scene.json). Ouvrez cette page depuis un serveur web.";
    return;
  }
  const doc = typeof raw === "object" && raw !== null ? raw : {};
  const p = parseProject(Reflect.get(doc, "project"));
  project = p;
  const fit: unknown = Reflect.get(doc, "fit_size");
  if (typeof fit === "number" && fit !== FIT_SIZE) console.warn("taille d'ajustement différente", fit);
  document.title = p.name;
  ui.title.textContent = p.name;
  await loadScene(0);
  const quicklook: unknown = Reflect.get(doc, "quicklook");
  const canQuickLook = typeof quicklook === "string" && document.createElement("a").relList.supports("ar");
  const imageFirst = targetOf(0) !== null;

  let xrOk = false;
  try {
    xrOk = !!navigator.xr && (await navigator.xr.isSessionSupported("immersive-ar"));
  } catch {
    xrOk = false;
  }
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && navigator.userAgent.includes("Mac"));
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
  if (canQuickLook && !imageFirst && !xrOk && typeof quicklook === "string") {
    // iPhone : Quick Look (vraie AR, scène fixe) en premier ; la version interactive reste proposée.
    ui.start.textContent = "Voir dans ma pièce";
    ui.quicklook.hidden = false;
    ui.start.addEventListener("click", (e) => {
      e.stopImmediatePropagation();
      openQuickLook(quicklook);
    });
    ui.quicklook.addEventListener("click", () => {
      ui.overlay.style.display = "none";
      startCamera()
        .catch((err: unknown) => {
          console.warn(err);
          start3d();
        })
        .finally(() => renderer.setAnimationLoop(frame));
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
    const go = imageFirst ? startImage() : xrOk ? startXR() : mobile ? startCamera() : Promise.resolve(start3d());
    go.catch((e: unknown) => {
      console.warn(e);
      start3d();
    }).finally(() => renderer.setAnimationLoop(frame));
  });
}

void main();
