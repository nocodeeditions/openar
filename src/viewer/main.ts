// Lecteur WebAR : lit scene.json et joue les comportements avec le même moteur que l'éditeur.
// Servi par la cible de diffusion (bucket S3 ou FTP), sans serveur d'appli. La balise <meta name="ar-page"> dit quelle
// page il affiche :
// - « project » (p/<id>/) ou « test » (t/<code>/), ou rien (export autonome) : un seul projet, ses fichiers à côté de
//   la page. Un projet désactivé dans le tableau de bord (projects.json) ou un test expiré ne s'ouvre pas ;
// - « reader » (/lecteur/ du serveur de l'appli) : le lecteur unique d'un template (meta ar-template). Il ouvre un projet
//   fait avec ce template où qu'il soit hébergé, d'après l'en-tête de son scene.json (core/scene-doc.ts) ; l'hébergeur
//   doit autoriser la lecture depuis ce lecteur (CORS). Template avec catalogue (meta ar-catalogue, docs/catalogue.md) :
//   ?p=<id>, le lecteur demande l'adresse du projet à ce catalogue seulement ; sans catalogue : ?src=<adresse du dossier
//   du projet> ;
// - « scan » (racine de la cible) : tous les projets publiés. « Image » reconnaît toutes leurs images repères à la fois
//   et ouvre la bonne scène du bon projet ; « World » liste les projets posés au sol, au mur ou géolocalisés.
//   Le lecteur unique d'un template avec catalogue fait de même, sans ?p= : avec tous les projets du catalogue, où
//   qu'ils soient hébergés (un seul QR code pour une exposition), ou ceux d'une année (?annee=2026).
// Modes d'affichage : suivi du sol 8th Wall (téléphones ; voir xr8.ts), WebXR avec détection des surfaces (Android
// Chrome, si 8th Wall échoue), caméra + gyroscope (scène en « Point de vue fixe », ou en dernier recours), vue 3D
// (ordinateur, ou ?vue3d), image repère (MindAR, tous les téléphones).
// Scène géolocalisée : le visiteur voit la distance et la direction du lieu ; dans le rayon, il pose la scène, orientée
// avec la boussole du téléphone.
// Photo et vidéo : un déclencheur toujours présent une fois la scène posée, comme l'appareil photo du téléphone, filme
// ce que voit le visiteur (caméra et objets), en haute définition ; il peut l'enregistrer ou la partager. La photo est
// au format de l'écran, ou carrée si le projet le demande. Rien n'est envoyé, sauf si le projet propose de publier
// les photos sur un site (réglage « photos ») et que le visiteur le choisit : pseudo, et sa position s'il l'accepte.
// Cartel : le bouton « i » (page d'accueil, barre du haut) montre la miniature, le titre, les auteurs, l'année, la
// promo, les liens, la description et les crédits du projet (card.ts). Page de scan, mode Image : le bouton « Images »
// montre les images repères à chercher.

import * as THREE from "three";
import { cardByline, instagramUrl, parseCard } from "../core/card.ts";
import { BehaviorEngine } from "../core/engine.ts";
import { bearingDeg, direction, distanceM, formatDistance, isNear, norm360, sceneYaw } from "../core/geo.ts";
import { sceneRefusal } from "../core/scene-doc.ts";
import { CAMERA_FEED, FIT_SIZE, findAsset, geoHeading, geoRadius, isFixedView, parseProject, type Project, type Scene, type Vec3, type WallSettings } from "../core/model.ts";
import { TREE_HEIGHT } from "../core/tree.ts";
import { PhraseWall } from "../core/wall.ts";
import { addLights, NodeView, shadowFloor } from "../core/views.ts";
import type { Controller } from "../vendor/mindar/mindar-image.prod.js";
import { type Gps, readExifGps, writeExif } from "./exif.ts";
import { mergeMindFiles } from "./mind-merge.ts";
import { createPhotoQueue } from "./photo-queue.ts";
import { isXrScene, loadXR8, XR8_CREDIT, XR8_LICENSE, type XR8Api, type XR8Module } from "./xr8.ts";

const DEG = Math.PI / 180;
const meta = (name: string): string => document.querySelector(`meta[name="${name}"]`)?.getAttribute("content") ?? "";
const PAGE = meta("ar-page");
const READER = PAGE === "reader";
/** Accueil du lecteur d'un template avec catalogue (sans ?p=) : la page de scan de tout le catalogue. */
const READER_HOME = READER && meta("ar-catalogue") !== "" && !new URLSearchParams(location.search).has("p");
const SCAN = PAGE === "scan" || READER_HOME;
/** Template dont la page de scan d'une cible montre les projets (le template par défaut) ; "" : tous (avant la 0.36). */
const SCAN_TEMPLATE = PAGE === "scan" ? meta("ar-template") : "";
/** Page de scan (« Accueil », « Retour ») : celle où l'on est, sans paramètres (le lecteur garde son ?annee=). */
const SCAN_HOME = location.pathname + (READER_HOME ? location.search : "");
/** Accueil du lecteur, pour un projet qu'il a ouvert (?p=) : même adresse sans ?p= (le reste, ?template= compris, est
 * gardé). "" hors du lecteur d'un catalogue. */
const READER_BACK = ((): string => {
  if (!READER || READER_HOME || meta("ar-catalogue") === "") return "";
  const q = new URLSearchParams(location.search);
  q.delete("p");
  q.delete("via");
  const s = q.toString();
  return location.pathname + (s ? `?${s}` : "");
})();
/** Projet ouvert depuis la liste du lecteur (&via=lecteur, ajouté par sa carte) et non depuis le site du projet : le
 * retour mène au lecteur, d'où vient le visiteur, au lieu du site (projet à double entrée, demande de Rudy). */
const FROM_READER = READER_BACK !== "" && new URLSearchParams(location.search).get("via") === "lecteur";

/** Typographie française : espace insécable avant « : ; ! ? » et à l'intérieur des guillemets, pour qu'une ligne ne
 * commence pas par un signe isolé. */
function fr(text: string): string {
  return text.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
}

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
  readerBack: el("reader-back", HTMLAnchorElement),
  backLink: el("back-link", HTMLAnchorElement),
  overlayBack: el("overlay-back", HTMLAnchorElement),
  sceneMenu: el("scene-menu", HTMLDivElement),
  sceneToggle: el("scene-toggle", HTMLButtonElement),
  madeWith: el("made-with", HTMLParagraphElement),
  help3d: el("help3d", HTMLDivElement),
  help3dText: el("help3d-text", HTMLParagraphElement),
  help3dClose: el("help3d-close", HTMLButtonElement),
  fullscreen: el("fullscreen", HTMLButtonElement),
  allow: el("allow", HTMLParagraphElement),
  scan: el("scan", HTMLDivElement),
  geo: el("geo", HTMLDivElement),
  geoArrow: el("geo-arrow", HTMLDivElement),
  geoText: el("geo-text", HTMLParagraphElement),
  geoHere: el("geo-here", HTMLButtonElement),
  xr8: el("xr8", HTMLCanvasElement),
  credit: el("credit", HTMLAnchorElement),
  flash: el("flash", HTMLDivElement),
  photo: el("photo", HTMLDivElement),
  photoImg: el("photo-img", HTMLImageElement),
  photoTip: el("photo-tip", HTMLParagraphElement),
  photoShare: el("photo-share", HTMLButtonElement),
  photoSave: el("photo-save", HTMLButtonElement),
  photoClose: el("photo-close", HTMLButtonElement),
  photoVideo: el("photo-video", HTMLVideoElement),
  photoPublish: el("photo-publish", HTMLButtonElement),
  photoPost: el("photo-post", HTMLDivElement),
  photoPseudo: el("photo-pseudo", HTMLInputElement),
  photoGeo: el("photo-geo", HTMLButtonElement),
  photoSend: el("photo-send", HTMLButtonElement),
  shoot: el("shoot", HTMLDivElement),
  shootPhoto: el("shoot-photo", HTMLButtonElement),
  shootVideo: el("shoot-video", HTMLButtonElement),
  shootBtn: el("shoot-btn", HTMLButtonElement),
  shootTime: el("shoot-time", HTMLSpanElement),
  viewfinder: el("viewfinder", HTMLDivElement),
  focusRing: el("focus-ring", HTMLDivElement),
  expo: el("expo", HTMLDivElement),
  expoSlider: el("expo-slider", HTMLInputElement),
  infoOpen: el("info-open", HTMLButtonElement),
  info: el("info", HTMLButtonElement),
  infoCard: el("info-card", HTMLDivElement),
  infoTitle: el("info-title", HTMLHeadingElement),
  infoAuthors: el("info-authors", HTMLUListElement),
  infoMeta: el("info-meta", HTMLParagraphElement),
  infoSite: el("info-site", HTMLParagraphElement),
  infoDesc: el("info-desc", HTMLParagraphElement),
  infoCredits: el("info-credits", HTMLParagraphElement),
  infoClose: el("info-close", HTMLButtonElement),
  infoCover: el("info-cover", HTMLImageElement),
  targets: el("targets", HTMLButtonElement),
  targetsList: el("targets-list", HTMLDivElement),
  targetCards: el("target-cards", HTMLDivElement),
  targetsBack: el("targets-back", HTMLButtonElement),
};
ui.credit.textContent = XR8_CREDIT;
ui.credit.href = XR8_LICENSE;

let toastTimer = 0;
function toast(msg: string): void {
  ui.toast.textContent = fr(msg);
  ui.toast.style.display = "block";
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (ui.toast.style.display = "none"), 2500);
}
// ---------- diagnostic (?debug) ----------
// Ajouter ?debug à l'adresse affiche, en haut de l'écran, la vidéo de la caméra trouvée, ce que la caméra permet de
// régler et le résultat de la dernière photo : pour comprendre, sur un téléphone, pourquoi une photo est floue.
const DEBUG = new URLSearchParams(location.search).has("debug");
/** Nom du lecteur (titre de la page avant qu'un projet ne le remplace) : le bouton de retour au catalogue le porte. */
/** Titre de la page tel quel (en capitales s'il y est) : la phrase vers le catalogue l'écrit comme le logo. */
const READER_TITLE = document.title.trim();
const READER_NAME = ((t: string) => (/^[A-ZÀ-Ý]{2,}$/.test(t) ? t[0] + t.slice(1).toLowerCase() : t))(document.title.trim());
/** Téléphone ou tablette : sur ordinateur, la vue 3D n'a ni photo ni vidéo (rien que l'écran, sans caméra derrière). */
const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && navigator.userAgent.includes("Mac"));
const diagLines = new Map<string, string>();
function diag(key: string, value: string): void {
  if (!DEBUG) return;
  diagLines.set(key, value);
  const box = document.getElementById("diag");
  if (!box) return;
  box.hidden = false;
  box.textContent = [...diagLines].map(([k, v]) => `${k} : ${v}`).join("\n");
}
diag("version", meta("ar-version") || "?");

function hint(msg: string): void {
  ui.hint.textContent = fr(msg);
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
// `base` : dossier du projet affiché ("" sur la page d'un projet, "p/<id>/" sur la page de scan, adresse complète du
// dossier dans le lecteur unique).
interface Doc {
  project: Project;
  quicklook: string | null;
  /** Miniature du cartel (assets/…), relative au dossier du projet ; null s'il n'y en a pas. */
  cover: string | null;
}
let base = "";
let project: Project | null = null;
let sceneIndex = 0;
/** Scène où « Recommencer » ramène : la première, ou celle de l'image reconnue / la scène « World » choisie. */
let entryIndex = 0;
const views = new Map<number, NodeView>();
const fileUrl = (file: string): string => `${base}assets/${encodeURIComponent(file)}`;
const assetUrl = async (file: string): Promise<string> => fileUrl(file);

/** scene.json lisible, mais que ce lecteur n'ouvre pas (autre template, format plus récent) : le message dit pourquoi. */
class Refused extends Error {}

/** scene.json injoignable après plusieurs essais (réseau coupé, serveur en panne) : le projet n'a pas forcément disparu. */
class Offline extends Error {}

/**
 * scene.json lu, avec deux nouveaux essais (après 0,8 puis 2 s) si le réseau coupe, si le serveur flanche (5xx) ou si
 * le fichier arrive tronqué : sur un téléphone qui passe du wifi à la 4G, un seul échec ne doit pas faire croire que
 * l'expérience a disparu (test de Rudy, 3 décembre). Un 404 ou un 403 répond tout de suite.
 */
async function fetchSceneJson(dir: string): Promise<unknown> {
  const waits = [800, 2000];
  for (let attempt = 0; ; attempt++) {
    let retry: string;
    try {
      const res = await fetch(`${dir}scene.json`, { cache: "no-store" });
      if (res.ok) {
        try {
          const raw: unknown = await res.json();
          return raw;
        } catch {
          retry = "scene.json illisible";
        }
      } else if (res.status >= 500 || res.status === 408 || res.status === 429) {
        retry = `scene.json (${res.status})`;
      } else {
        throw new Error(`scene.json (${res.status})`);
      }
    } catch (e) {
      // fetch rejette (TypeError) quand le réseau ne répond pas ; les autres erreurs viennent d'au-dessus.
      if (!(e instanceof TypeError)) throw e;
      retry = `réseau (${e.message})`;
    }
    const wait = waits[attempt];
    if (wait === undefined) throw new Offline(retry);
    console.warn("nouvel essai", retry);
    await new Promise((r) => setTimeout(r, wait));
  }
}

const docs = new Map<string, Promise<Doc>>();
function loadDoc(dir: string): Promise<Doc> {
  let d = docs.get(dir);
  if (!d) {
    d = (async () => {
      const raw = await fetchSceneJson(dir);
      if (READER) {
        const why = sceneRefusal(raw, meta("ar-template"), meta("ar-default-template"));
        if (why) throw new Refused(why);
      }
      const doc = typeof raw === "object" && raw !== null ? raw : {};
      const fit: unknown = Reflect.get(doc, "fit_size");
      if (typeof fit === "number" && fit !== FIT_SIZE) console.warn("taille d'ajustement différente", fit);
      const ql: unknown = Reflect.get(doc, "quicklook");
      const cover: unknown = Reflect.get(doc, "cover");
      return { project: parseProject(Reflect.get(doc, "project")), quicklook: typeof ql === "string" ? ql : null, cover: typeof cover === "string" && /^assets\/[^/]+$/.test(cover) ? cover : null };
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
  // Page d'un projet (ou lien de test) : au thème de l'éditeur qui l'a créé. La page de scan garde le sien (celui de
  // l'éditeur qui publie).
  if (!SCAN && doc.project.template) void window.arTheme?.(doc.project.template);
  renderCard(doc.project, doc.cover ? `${dir}${doc.cover}` : "");
}

declare global {
  interface Window {
    /** Thème de la page (chargé depuis runtime/themes/<id>/, voir index.html). */
    arTheme?: (id: string) => Promise<void>;
  }
}

// ---------- cartel (bouton « i ») ----------

function link(href: string, label: string): HTMLAnchorElement {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = label;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

/** Remplit la fenêtre du cartel ; sans auteur (projet d'avant la 0.27), pas de bouton « i ». `cover` : miniature. */
function renderCard(p: Project, cover: string): void {
  const c = p.card;
  const has = !!c && c.authors.length > 0;
  ui.infoOpen.hidden = !has;
  ui.info.hidden = !has;
  if (!c || !has) {
    ui.infoCard.hidden = true;
    return;
  }
  ui.infoCover.hidden = !cover;
  ui.infoCard.style.removeProperty("--cover-ratio");
  if (cover) ui.infoCover.src = cover;
  else ui.infoCover.removeAttribute("src");
  ui.infoTitle.textContent = p.name;
  ui.infoAuthors.setAttribute("aria-label", c.authors.length > 1 ? "Auteurs" : "Auteur");
  ui.infoAuthors.replaceChildren(
    ...c.authors.map((a) => {
      const li = document.createElement("li");
      li.textContent = a.name;
      if (a.instagram) li.appendChild(link(instagramUrl(a.instagram), `@${a.instagram}`));
      return li;
    }),
  );
  ui.infoMeta.textContent = [c.year ? String(c.year) : "", c.promo ?? "", c.group ? "Projet de groupe" : ""].filter(Boolean).join(" · ");
  ui.infoSite.replaceChildren(...(c.website ? [link(c.website, c.website.replace(/^https:\/\//, "").replace(/\/$/, ""))] : []));
  ui.infoDesc.textContent = c.description ?? "";
  ui.infoCredits.textContent = c.credits ? `Crédits : ${c.credits}` : "";
}

function showCard(on: boolean): void {
  ui.infoCard.hidden = !on;
  if (on) ui.infoClose.focus();
}
ui.infoOpen.addEventListener("click", () => showCard(true));
ui.info.addEventListener("click", (e) => {
  e.stopPropagation();
  showCard(true);
});
ui.infoClose.addEventListener("click", () => showCard(false));
// Toucher le fond (hors de la fenêtre) ferme aussi ; un toucher sur le cartel ne pose ni ne touche la scène.
ui.infoCard.addEventListener("click", (e) => {
  if (e.target === ui.infoCard) showCard(false);
});
ui.infoCard.addEventListener("pointerup", (e) => e.stopPropagation());
ui.infoCover.addEventListener("error", () => (ui.infoCover.hidden = true));
// Proportions de la miniature : le cartel prend sa largeur, pour la même marge autour d'elle (CSS de #info-card).
ui.infoCover.addEventListener("load", () => {
  const { naturalWidth: w, naturalHeight: h } = ui.infoCover;
  if (w > 0 && h > 0) ui.infoCard.style.setProperty("--cover-ratio", String(w / h));
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !ui.infoCard.hidden) showCard(false);
});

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
  markSceneMenu();
  fit3d();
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
const ndc = (x: number, y: number): THREE.Vector2 => new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
function tapAt(x: number, y: number): void {
  raycaster.setFromCamera(ndc(x, y), viewCamera());
  const id = pick();
  if (id !== null) engine.tap(id);
}

// ---------- boucle ----------
type Mode = "none" | "3d" | "xr" | "8w" | "camera" | "image";
let mode: Mode = "none";
let placed = false;
const timer = new THREE.Timer();
const eyeWorld = new THREE.Vector3();
/** Modes où la scène se pose devant le visiteur (et où une scène géolocalisée guide vers son lieu). */
const arMode = (): boolean => mode === "camera" || mode === "xr" || mode === "8w";
/** Caméra qui voit la scène : celle de WebXR, celle de 8th Wall, ou la nôtre. */
function viewCamera(): THREE.Camera {
  if (mode === "8w" && xrCam) return xrCam;
  return renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;
}

function frame(time?: number): void {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.1);
  cinema(dt);
  // L'image de la caméra est-elle derrière la scène ? Les objets qui en tiennent compte le lisent (CAMERA_FEED).
  const feed = mode === "camera" || mode === "xr" || mode === "8w" || mode === "image";
  world.userData[CAMERA_FEED] = feed;
  if (xrWorld) xrWorld.userData[CAMERA_FEED] = feed;
  if (mode === "camera") updateDeviceCamera();
  if (mode === "xr") updateReticle();
  if (!ui.geo.hidden) pointGeoArrow();
  if (placed) {
    const cam = viewCamera();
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
  // 8th Wall dessine lui-même la caméra et la scène (dans son canevas).
  if (mode !== "8w") {
    renderer.render(world, camera);
    recordFrame();
  }
}

function showBar(): void {
  ui.bar.style.display = "flex";
  showSceneMenu(ui.sceneMenu.childElementCount > 0);
  // Pas de photo ni de vidéo en réalité augmentée WebXR (pas d'image de la caméra), ni dans la vue 3D d'un ordinateur
  // (une photo n'y serait qu'une capture d'écran sur fond gris ; à revoir avec un décor virtuel derrière la scène).
  showShoot(mode !== "xr" && (mode !== "3d" || MOBILE));
  startMedia();
}

// ---------- menu des scènes, lien de retour (réglages « viewer » du projet) ----------
/** Boutons des scènes : changer de scène garde la scène posée et la caméra (comme l'action « Changer de scène »). */
function buildSceneMenu(p: Project): void {
  ui.sceneMenu.replaceChildren();
  if (p.viewer?.scenes !== true || p.scenes.length < 2) return;
  p.scenes.forEach((sc, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = sc.name;
    b.addEventListener("pointerup", (e) => e.stopPropagation());
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      // Le choix fait, la colonne se replie : il ne reste que le bouton « Scènes » (demande de Rudy, 4 décembre).
      if (sceneMenuOpen) {
        sceneMenuOpen = false;
        showSceneMenu(sceneMenuOn);
      }
      if (i === sceneIndex) return;
      void loadScene(i).then(() => {
        if (sceneIndex === i) entryIndex = i;
      });
    });
    ui.sceneMenu.append(b);
  });
  markSceneMenu();
}
function markSceneMenu(): void {
  [...ui.sceneMenu.children].forEach((b, i) => {
    b.setAttribute("aria-pressed", String(i === sceneIndex));
    // La scène en cours reste visible quand le menu défile.
    if (i === sceneIndex && !ui.sceneMenu.hidden) b.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  fitSceneMenu();
}
/** Menu des scènes proposé (projet à plusieurs scènes, scène posée) ; déplié ou non par le bouton « Scènes ». */
let sceneMenuOn = false;
let sceneMenuOpen = false;
function showSceneMenu(on: boolean): void {
  sceneMenuOn = on;
  // Vue 3D : la rangée des scènes reste en bas. Pendant l'expérience : un bouton « Scènes » déplie la colonne.
  const folding = !document.documentElement.classList.contains("view3d");
  ui.sceneToggle.hidden = !(on && folding);
  ui.sceneToggle.setAttribute("aria-expanded", String(sceneMenuOpen));
  ui.sceneMenu.hidden = !(on && (!folding || sceneMenuOpen));
  // Colonne des scènes à droite (pendant l'expérience) : le curseur d'exposition passe à gauche.
  document.documentElement.classList.toggle("has-scene-menu", on);
  if (!ui.sceneMenu.hidden) markSceneMenu();
}
ui.sceneToggle.addEventListener("pointerup", (e) => e.stopPropagation());
ui.sceneToggle.addEventListener("click", (e) => {
  e.stopPropagation();
  sceneMenuOpen = !sceneMenuOpen;
  showSceneMenu(sceneMenuOn);
});
/**
 * Le menu ne prend les gestes que s'il a de quoi défiler (sinon l'espace autour des boutons reste à la scène) ; fondu
 * en haut ou en bas s'il reste des scènes cachées de ce côté.
 */
function fitSceneMenu(): void {
  const m = ui.sceneMenu;
  if (m.hidden) return;
  const scroll = m.scrollHeight > m.clientHeight + 1 || m.scrollWidth > m.clientWidth + 1;
  m.classList.toggle("is-scroll", scroll);
  m.classList.toggle("more-up", scroll && m.scrollTop > 2);
  m.classList.toggle("more-down", scroll && m.scrollTop + m.clientHeight < m.scrollHeight - 2);
}
ui.sceneMenu.addEventListener("scroll", fitSceneMenu, { passive: true });
window.addEventListener("resize", fitSceneMenu);
function setBackLink(p: Project): void {
  // Un seul retour, vers là d'où l'on vient : le lecteur pour un visiteur venu de sa liste, sinon le site du projet.
  const b = p.viewer?.back && FROM_READER ? { label: READER_NAME || "Accueil", url: READER_BACK } : p.viewer?.back;
  ui.backLink.hidden = !b;
  // Le même retour sur l'écran d'ouverture, en haut à gauche (demande de Rudy, 2 décembre).
  ui.overlayBack.hidden = !b;
  ui.overlay.classList.toggle("has-back", !!b);
  if (!b) return;
  for (const a of [ui.backLink, ui.overlayBack]) {
    a.href = b.url;
    a.textContent = `‹ ${b.label}`;
  }
}

/**
 * « Sculptures réalisées avec … » (projet venu d'un site) : centrée dans l'espace libre entre le dernier texte de
 * l'écran d'ouverture et la mention du bas (logo), au lieu de suivre le texte (demande de Rudy).
 */
function placeMadeWith(): void {
  const m = ui.madeWith;
  if (m.hidden || !m.classList.contains("is-floating")) return;
  const last = ui.allow.hidden ? ui.start : ui.allow;
  const above = last.getBoundingClientRect().bottom;
  const brand = document.querySelector("#overlay .brand");
  const below = brand ? brand.getBoundingClientRect().top : window.innerHeight;
  const top = ui.overlay.getBoundingClientRect().top;
  m.style.top = `${Math.max(above + 8, (above + below - m.offsetHeight) / 2) - top}px`;
}

/**
 * Scène d'ouverture demandée par l'adresse ; 0 sinon. `?sid=7` : l'identifiant de la scène, qui ne change ni quand
 * on change l'ordre des scènes ni quand on les renomme (liens d'un site) ; `?scene=2` : la place de la scène, ou son nom.
 */
function sceneParam(p: Project): number {
  const q = new URLSearchParams(location.search);
  const sid = Number(q.get("sid") ?? "");
  const byId = Number.isInteger(sid) && sid > 0 ? p.scenes.findIndex((s) => s.id === sid) : -1;
  if (byId >= 0) return byId;
  const v = q.get("scene")?.trim() ?? "";
  if (!v) return 0;
  const n = Number(v);
  if (Number.isInteger(n) && n >= 1 && n <= p.scenes.length) return n - 1;
  const i = p.scenes.findIndex((s) => s.name.trim().toLowerCase() === v.toLowerCase());
  return Math.max(0, i);
}

/** Retire la scène placée (changement de projet dans « World ») : le visiteur la replace. */
function unplace(): void {
  placed = false;
  showGeo(false);
  root.visible = false;
  ui.bar.style.display = "none";
  showSceneMenu(false);
  showShoot(false);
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
/** Grille au sol de la vue 3D (absente sous un tapis de phrases, qui est déjà un sol). */
let grid3d: THREE.GridHelper | null = null;
/** Fond de la vue 3D en place : « night » (noir), « site » (blanc), « work » (gris foncé). */
let look3dNow = "";

/**
 * Fond et grille de la vue 3D. Projet venu d'un site : fond blanc et grille de carreaux de 50 cm en noir, comme la
 * prévisualisation de l'ancienne page AR de ce site ; sinon fond gris foncé, carreaux de 10 cm. Scène avec une orbe :
 * fond noir et grille blanche, comme la page d'où vient l'orbe (demande de Rudy : sur fond blanc, elle ne se voit pas).
 */
function look3d(night: boolean): void {
  const want = night ? "night" : tu ? "site" : "work";
  if (want === look3dNow) return;
  look3dNow = want;
  if (grid3d) {
    world.remove(grid3d);
    grid3d.dispose();
  }
  renderer.setClearColor(want === "night" ? 0x000000 : want === "site" ? 0xffffff : 0x2b2d31, 1);
  grid3d =
    want === "night"
      ? new THREE.GridHelper(8, 16, 0xffffff, 0xffffff)
      : want === "site"
        ? new THREE.GridHelper(8, 16, 0x000000, 0x000000)
        : new THREE.GridHelper(4, 40, 0x777780, 0x444448);
  world.add(grid3d);
}

/** Murs de phrases de la scène en cours, avec la hauteur et l'échelle de leur objet (ils règlent la vue 3D). */
function sceneWalls(): { wall: WallSettings; y: number; scale: number }[] {
  const sc = project?.scenes[sceneIndex];
  return (sc?.nodes ?? []).flatMap((n) => ("Wall" in n.kind ? [{ wall: n.kind.Wall, y: n.pos[1], scale: n.scale[1] }] : []));
}

/**
 * Vue 3D adaptée à la scène : fond noir pour une orbe (look3d), grille absente sous un tapis (déjà un sol). Les
 * sculptures s'ouvrent au même cadrage, celui des Tropiques et de l'orbe (demande de Rudy du 03/12) : recul de
 * 1,3 × leur taille + 1 m, un peu plus sur un écran étroit pour garder la largeur ; les tours, très hautes, restent
 * vues de plus loin. Le visiteur arrive toujours du même côté de l'objet, celui d'où le tapis se lit à l'endroit
 * (rotation de l'objet comprise) ; les autres scènes gardent la vue en cours.
 */
function fit3d(): void {
  if (mode !== "3d") return;
  const all = sceneWalls();
  const walls = all.map((w) => w.wall.layout);
  look3d(walls.includes("Orb"));
  if (grid3d) grid3d.visible = !walls.includes("Rug");
  const main =
    all.find((w) => w.wall.layout === "Globe" || w.wall.layout === "Orb") ??
    all.find((w) => w.wall.layout === "Tree") ??
    all.find((w) => w.wall.layout === "Rug") ??
    all.find((w) => w.wall.layout === "Cube" || w.wall.layout === "Towers");
  if (!main) return;
  const g = main.wall;
  const k = Math.abs(main.scale) || 1;
  const narrow = (need: number) => Math.max(1, need / (innerWidth / Math.max(1, innerHeight)));
  /** Recul pour une sculpture de taille `size` (m), comme les Tropiques : 2,5 m vus à 4,25 m. */
  const frame = (size: number, need = 0.8) => Math.min(20, (size * 1.3 + 1) * k * narrow(need));
  if (g.layout === "Globe" || g.layout === "Orb") {
    // La sphère entière, vue d'un peu plus haut que son centre (objet monté par sa position compris).
    orbit.dist = (g.globeDiameter * 1.3 + 1) * k;
    orbit.pitch = 0.3;
    orbit.target.set(0, main.y + (g.globeLift + g.globeDiameter / 2) * k, 0);
  } else if (g.layout === "Tree") {
    // Tout l'arbre et ses bandes qui pendent, vu d'un peu plus bas que son milieu. Hauteur réelle de l'arbre affiché
    // (branches hautes si le texte est haut), sinon celle d'un arbre ordinaire.
    const H = [...views.values()].map((v) => v.media).find((m): m is PhraseWall => m instanceof PhraseWall && m.treeHeight > 0)?.treeHeight ?? TREE_HEIGHT;
    orbit.dist = frame(H);
    orbit.pitch = 0.18;
    orbit.target.set(0, main.y + H * 0.45 * k, 0);
  } else if (g.layout === "Rug") {
    // Vu d'assez haut pour lire les rangées ; le tapis (7,5 m de large par défaut, vu à 8 m) remplit l'écran.
    orbit.dist = Math.min(20, (g.rugWidth * 1.07) * k * narrow(1.2));
    orbit.pitch = 0.75;
    orbit.target.set(0, main.y, 0);
  } else if (g.layout === "Cube") {
    // Cube : son pied et sa hauteur, d'après ses réglages (tours aux coins à ± `spacing`, arrêtées à `cubeHeight`).
    orbit.dist = frame(Math.max(2 * g.spacing + g.width, g.cubeHeight), 0.85);
    orbit.pitch = 0.28;
    orbit.target.set(0, main.y + (g.cubeHeight / 2) * k, 0);
  } else {
    // Tours : plus reculées que les autres, elles sont très hautes (choix de Rudy du 03/12).
    orbit.dist = 7.5;
    orbit.pitch = 0.28;
    orbit.target.set(0, 1.6, 0);
  }
  // Même côté pour toutes : le tapis se lit de face (texte le long de son axe X, lu depuis son côté +Z).
  const node = project?.scenes[sceneIndex]?.nodes.find((n) => "Wall" in n.kind && n.kind.Wall === g);
  orbit.yaw = 0.55 + (node?.rot[1] ?? 0) * (Math.PI / 180);
  placeOrbitCamera();
}

function start3d(): void {
  mode = "3d";
  placed = true;
  root.visible = true;
  showBar();
  if (ready3d) return;
  ready3d = true;
  fit3d();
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
  for (const t of ["pointerdown", "pointermove", "wheel"] as const) canvas.addEventListener(t, () => (lastInput = performance.now()), { passive: true });
  if (MOBILE) {
    hint("Faites glisser pour tourner, pincez pour approcher, touchez les objets");
    window.setTimeout(() => hint(""), 5000);
    return;
  }
  // Ordinateur : l'aide reste en bandeau en haut jusqu'à ce qu'on la ferme ; plein écran en bas à droite ; menu des
  // scènes en bas.
  document.documentElement.classList.add("view3d");
  // Le menu a pu être réglé avant (barre montée avant la vue 3D) : sans ça, le bouton « Scènes » du téléphone restait.
  showSceneMenu(sceneMenuOn);
  document.documentElement.classList.toggle("view-light", tu);
  ui.help3dText.textContent = say("Faites glisser pour tourner, molette pour approcher, cliquez sur les objets", "Cliquer-glisser : orbiter — Molette : zoom");
  ui.help3d.hidden = false;
  ui.fullscreen.hidden = !document.fullscreenEnabled;
}

// ---------- plein écran (vue 3D sur ordinateur) ----------
// Comme la prévisualisation de l'ancienne page AR d'un site partenaire : la scène seule ; après 10 s sans geste, la caméra
// tourne lentement autour de la scène, jusqu'au prochain geste.
const CINEMA = { idle: 10_000, speed: 0.05 };
let lastInput = performance.now();
let uiTimer = 0;
function showFullUi(): void {
  document.documentElement.classList.add("ui-shown");
  window.clearTimeout(uiTimer);
  uiTimer = window.setTimeout(() => document.documentElement.classList.remove("ui-shown"), 1500);
}
/** Rotation lente de la caméra, en plein écran, après un moment sans geste. */
function cinema(dt: number): void {
  if (mode !== "3d" || !document.fullscreenElement || performance.now() - lastInput < CINEMA.idle) return;
  // La caméra tourne vers la gauche (demande de Rudy).
  orbit.yaw -= CINEMA.speed * dt;
  placeOrbitCamera();
}
ui.help3dClose.addEventListener("click", (e) => {
  e.stopPropagation();
  ui.help3d.hidden = true;
});
ui.fullscreen.addEventListener("click", (e) => {
  e.stopPropagation();
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  else void document.documentElement.requestFullscreen().catch(() => toast("Plein écran impossible dans ce navigateur"));
});
document.addEventListener("fullscreenchange", () => {
  const full = document.fullscreenElement !== null;
  document.documentElement.classList.toggle("is-full", full);
  ui.fullscreen.setAttribute("aria-label", full ? "Quitter le plein écran" : "Plein écran");
  ui.fullscreen.title = full ? "Quitter le plein écran" : "Plein écran";
  lastInput = performance.now();
  if (full) showFullUi();
  // Passage en plein écran : la fenêtre finit de grandir après l'événement (animation de macOS) ; sans un nouveau
  // calcul, la vue gardait l'ancienne hauteur et laissait une bande noire en bas.
  for (const ms of [0, 150, 500, 1000]) window.setTimeout(resizeView, ms);
});
document.addEventListener("mousemove", () => {
  if (document.fullscreenElement) showFullUi();
});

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
      if (!reticle.visible || !geoAllows()) return;
      root.position.setFromMatrixPosition(reticle.matrix);
      const cp = renderer.xr.getCamera().getWorldPosition(new THREE.Vector3());
      root.rotation.set(0, geoYaw(renderer.xr.getCamera()) ?? Math.atan2(cp.x - root.position.x, cp.z - root.position.z), 0);
      geoPlaced();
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
  // Loin du lieu d'une scène géolocalisée, c'est le panneau de guidage qui s'affiche (updateGeo).
  if (ui.geo.hidden) hint("Visez le sol puis touchez l'écran pour placer la scène");
  else updateGeo();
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
  camera.position.set(0, 1.4, 0);
  if (readyCamera) {
    // Déjà lancé (autre projet de la liste World) ; la caméra a pu être rendue à 8th Wall entre-temps.
    if (!ui.cam.srcObject) await openCamera();
    return;
  }
  readyCamera = true;
  await askMotionPermission();
  window.addEventListener("deviceorientation", (e) => {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    devOri.a = e.alpha * DEG;
    devOri.b = e.beta * DEG;
    devOri.g = e.gamma * DEG;
    devOri.ok = true;
  });
  await openCamera();
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (mode !== "camera") return;
    if (!placed) {
      if (!geoAllows()) return;
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      fwd.y = 0;
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
      fwd.normalize();
      const vertical = project?.scenes[sceneIndex]?.anchor === "Vertical";
      root.position.set(fwd.x * 1.5, vertical ? 0.9 : 0, fwd.z * 1.5);
      root.rotation.set(0, geoYaw(camera) ?? Math.atan2(-fwd.x, -fwd.z), 0);
      geoPlaced();
      root.visible = true;
      placed = true;
      hint("");
      showBar();
      return;
    }
    tapAt(e.clientX, e.clientY);
  });
}

/** Caméra arrière dans la vidéo du fond (mode gyroscope). */
async function openCamera(): Promise<void> {
  try {
    // Assez de pixels pour une photo nette si le capteur ne donne pas mieux.
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    ui.cam.srcObject = stream;
    ui.cam.style.display = "block";
    renderer.setClearColor(0x000000, 0);
    await ui.cam.play();
  } catch {
    toast("Caméra indisponible : vue 3D seule");
    renderer.setClearColor(0x2b2d31, 1);
  }
}

/** Rend la caméra (passage au suivi du sol, qui ouvre la sienne). */
function stopCamera(): void {
  const s = ui.cam.srcObject;
  if (s instanceof MediaStream) for (const t of s.getTracks()) t.stop();
  ui.cam.srcObject = null;
  ui.cam.style.display = "none";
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

// ---------- 8th Wall : suivi du sol (iPhone, Android sans WebXR) ----------
// Avec l'échelle « responsive », le sol est le plan Y = 0 et le téléphone part à PHONE_HEIGHT au-dessus : les objets
// gardent à peu près leur taille réelle. La scène (root) passe dans la scène three.js créée par le moteur.
const PHONE_HEIGHT = 1.4;
const PLACE_HINT_VOUS = "Visez le sol puis touchez l'écran pour placer la scène";
/**
 * Projet venu d'un site (bouton de retour) : le lecteur tutoie et reprend les textes de l'ancienne page AR
 * de ce site (demande de Rudy, 2 décembre). Fixé à l'ouverture du projet.
 */
let tu = false;
const say = (vous: string, toi: string): string => (tu ? toi : vous);
const placeHint = (): string => say(PLACE_HINT_VOUS, "Pointe vers le sol, clique pour activer");
let xr8: XR8Api | null = null;
let xrCam: THREE.PerspectiveCamera | null = null;
/** Scène three.js du moteur (photo : rendue une seconde fois en haute définition). */
let xrWorld: THREE.Scene | null = null;
/** Rendu du moteur (?debug : textures et formes gardées dans la carte graphique, au moment de la photo). */
let xrRenderer: THREE.WebGLRenderer | null = null;

/**
 * Taille du canevas de 8th Wall en pixels de l'écran (le moteur ne la règle pas lui-même). Le moteur recopie cette
 * taille dans le style du canevas : le CSS (#xr8, !important) le garde en plein écran.
 */
function fit8w(): void {
  const r = Math.min(window.devicePixelRatio, 2);
  ui.xr8.width = Math.round(window.innerWidth * r);
  ui.xr8.height = Math.round(window.innerHeight * r);
}

/** Message lisible d'une erreur du moteur (souvent un objet : { type, status, permission }). */
function xr8Error(e: unknown): Error {
  if (e instanceof Error) return e;
  let text = String(e);
  try {
    text = JSON.stringify(e);
  } catch {
    // objet circulaire : on garde String(e)
  }
  return new Error(`8th Wall : ${text}`);
}

async function start8w(): Promise<void> {
  // iPhone : la permission des mouvements doit être demandée pendant le geste du visiteur, avant toute attente.
  const motion = askMotionPermission();
  mode = "8w";
  unplace();
  if (xr8 && xrCam) {
    // Déjà lancé (autre projet de la liste World) : on repose simplement la scène.
    if (ui.geo.hidden) hint(placeHint());
    return;
  }
  hint("Chargement du suivi du sol…");
  const x = await loadXR8();
  await motion;
  xr8 = x;
  fit8w();
  ui.xr8.hidden = false;
  renderer.domElement.style.display = "none";
  // Notre rendu ne sert plus tant que 8th Wall dessine : sa mémoire plein écran est rendue.
  renderer.setSize(1, 1);
  ui.credit.hidden = false;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("8th Wall : démarrage trop long")), 20_000);
      const fail = (e: unknown): void => {
        window.clearTimeout(timer);
        reject(xr8Error(e));
      };
      const scene: XR8Module = {
        name: "ar-scene",
        onStart: () => {
          const s: unknown = x.Threejs.xrScene();
          if (!isXrScene(s)) return fail(new Error("8th Wall : scène inattendue"));
          root.removeFromParent();
          s.scene.add(root);
          addLights(s.scene);
          s.renderer.shadowMap.enabled = true;
          s.camera.position.set(0, PHONE_HEIGHT, 0);
          x.XrController.updateCameraProjectionMatrix({ origin: s.camera.position, facing: s.camera.quaternion });
          xrCam = s.camera;
          xrWorld = s.scene;
          xrRenderer = s.renderer;
          window.clearTimeout(timer);
          resolve();
        },
        onCameraStatusChange: ({ status }) => {
          if (status === "denied" || status === "failed") fail(new Error(`8th Wall : caméra ${status}`));
        },
        onException: fail,
        // Juste après le dessin de l'image (caméra puis scène) : le canevas est lisible, c'est le moment de la photo.
        onRender: () => {
          recordFrame();
          const take = pendingShot;
          if (!take) return;
          pendingShot = null;
          take(copyCanvas(ui.xr8));
        },
      };
      x.XrController.configure({ scale: "responsive", disableWorldTracking: false });
      x.addCameraPipelineModules([x.GlTextureRenderer.pipelineModule(), x.Threejs.pipelineModule(), x.XrController.pipelineModule(), scene]);
      x.run({ canvas: ui.xr8, allowedDevices: x.XrConfig.device().MOBILE });
    });
  } catch (e) {
    stop8w();
    throw e;
  }
  if (mode !== "8w") return;
  if (ui.geo.hidden) hint(placeHint());
  else updateGeo();
}

/** Arrête le moteur et rend la main à notre rendu (repli sur le gyroscope). */
function stop8w(): void {
  // 8th Wall peut lâcher son contexte WebGL en s'arrêtant : ce n'est pas un manque de mémoire.
  xr8Stopped = true;
  try {
    xr8?.stop();
    xr8?.clearCameraPipelineModules();
  } catch (e) {
    console.warn("arrêt de 8th Wall", e);
  }
  xr8 = null;
  xrCam = null;
  xrWorld = null;
  xrRenderer = null;
  ui.xr8.hidden = true;
  ui.credit.hidden = true;
  renderer.domElement.style.display = "";
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (root.parent !== world) {
    root.removeFromParent();
    world.add(root);
  }
}

ui.xr8.addEventListener("pointerup", (e) => {
  const cam = xrCam;
  if (mode !== "8w" || !cam) return;
  if (placed) return tapAt(e.clientX, e.clientY);
  if (!geoAllows()) return;
  const eye = cam.getWorldPosition(new THREE.Vector3());
  const p = new THREE.Vector3();
  if (project?.scenes[sceneIndex]?.anchor === "Vertical") {
    // Scène au mur : devant le visiteur, à hauteur d'yeux moins un peu (comme en mode gyroscope).
    const fwd = cam.getWorldDirection(new THREE.Vector3()).setY(0);
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    p.set(eye.x + fwd.x * 1.5, 0.9, eye.z + fwd.z * 1.5);
  } else {
    raycaster.setFromCamera(ndc(e.clientX, e.clientY), cam);
    const hit = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p);
    if (!hit || hit.distanceTo(eye) > 15) {
      toast("Visez le sol devant vous");
      return;
    }
  }
  root.position.copy(p);
  root.rotation.set(0, geoYaw(cam) ?? Math.atan2(eye.x - p.x, eye.z - p.z), 0);
  geoPlaced();
  root.visible = true;
  placed = true;
  hint("");
  showBar();
});

/**
 * Scène posée au sol ou au mur, sur téléphone : 8th Wall (comme l'ancienne page AR : il laisse filmer la caméra, pour les photos
 * et les vidéos du visiteur). S'il échoue (réseau, caméra, appareil) : WebXR (Android, sans photo ni vidéo), sinon
 * caméra + gyroscope. Scène en « Point de vue fixe » (`fixed`) : caméra + gyroscope d'emblée, sur tous les téléphones.
 * Sur ordinateur : vue 3D.
 */
function startWorld(dev: Device, fixed: boolean): Promise<void> {
  if (!dev.mobile) return Promise.resolve(start3d());
  // « Point de vue fixe » (réglage de la scène) : caméra + gyroscope sur tous les téléphones, sans suivi du sol.
  if (fixed) {
    if (mode === "8w") stop8w();
    return startCamera();
  }
  // Suivi du sol déjà essayé sans succès (autre projet de la liste World) : on garde le repli.
  if (noTracking && mode === "camera") return startCamera();
  if (mode === "camera") stopCamera();
  return start8w().catch((e: unknown) => {
    console.warn(e);
    noTracking = true;
    if (dev.xrOk) return startXR().catch(() => startCamera());
    toast("Suivi du sol indisponible : la scène suit les mouvements du téléphone");
    return startCamera();
  });
}
/** 8th Wall a échoué une fois : les projets suivants de la liste World restent en caméra + gyroscope. */
let noTracking = false;

/** Charge 8th Wall en avance (bouton de départ, liste World) : prêt au moment du toucher. */
function preload8w(dev: Device): void {
  if (dev.mobile) void loadXR8().catch((e: unknown) => console.warn(e));
}

function resizeView(): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (mode !== "8w" || !xr8) renderer.setSize(window.innerWidth, window.innerHeight);
  if (mode === "image") fitImageCamera();
  if (mode === "8w") fit8w();
}
window.addEventListener("resize", () => {
  // Tourner le téléphone pendant une vidéo : on l'arrête (sa taille ne peut plus changer).
  stopVideo();
  resizeView();
});

// ---------- scène géolocalisée ----------
// Avant la pose : distance et direction du lieu (GPS), flèche orientée avec la boussole. Dans le rayon (ou « Voir ici
// quand même »), le visiteur pose la scène ; son fond (-Z) est tourné vers la direction choisie dans l'éditeur.
interface GeoGoal {
  at: [number, number];
  radius: number;
  heading: number;
  name: string;
}
let geoGoal: GeoGoal | null = null;
/** « Voir ici quand même » : la scène se pose sans être sur place (essai, salle de classe). */
let geoAnywhere = false;
let geoFix: { at: [number, number]; accuracy: number } | null = null;
let geoError = "";
let geoWatch = -1;
/** Abonnés aux positions (liste « World » : distances des projets). */
const geoListeners = new Set<() => void>();
/** Direction où regarde la caméra arrière, en degrés depuis le nord (null : pas de boussole). */
let compass: number | null = null;
let compassOn = false;

const geoOfScene = (sc: Scene | undefined, name: string): GeoGoal | null => (sc?.anchor === "Geo" ? { at: [sc.geo[0], sc.geo[1]], radius: geoRadius(sc), heading: geoHeading(sc), name } : null);

function startGeoWatch(): void {
  if (geoWatch >= 0) return;
  if (!("geolocation" in navigator)) {
    geoError = "Ce navigateur ne donne pas la position du téléphone.";
    return;
  }
  geoWatch = navigator.geolocation.watchPosition(
    (p) => {
      geoFix = { at: [p.coords.latitude, p.coords.longitude], accuracy: p.coords.accuracy };
      geoError = "";
      for (const fn of geoListeners) fn();
      updateGeo();
    },
    (e) => {
      geoError = e.code === e.PERMISSION_DENIED ? "Localisation refusée : autorisez-la pour savoir où apparaît l'expérience." : "Recherche de votre position… (dehors, c'est plus rapide)";
      for (const fn of geoListeners) fn();
      updateGeo();
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 30_000 },
  );
}

function stopGeoWatch(): void {
  if (geoWatch < 0 || geoListeners.size > 0 || (geoGoal && !placed)) return;
  navigator.geolocation.clearWatch(geoWatch);
  geoWatch = -1;
}

/** Boussole : iPhone (webkitCompassHeading) ; Android (orientation absolue, ramenée à la direction de la caméra). */
function startCompass(): void {
  if (compassOn) return;
  compassOn = true;
  const onEvent = (e: DeviceOrientationEvent, absolute: boolean) => {
    const ios: unknown = Reflect.get(e, "webkitCompassHeading");
    if (typeof ios === "number" && !Number.isNaN(ios)) {
      compass = norm360(ios + (screen.orientation.angle || 0));
      return;
    }
    if (!absolute || e.alpha === null || e.beta === null || e.gamma === null) return;
    // Même rotation que la caméra gyroscope, mais dans le repère absolu : -Z au nord, +X à l'est.
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.beta * DEG, e.alpha * DEG, -e.gamma * DEG, "YXZ"));
    q.multiply(q1).multiply(new THREE.Quaternion().setFromAxisAngle(zee, -(screen.orientation.angle || 0) * DEG));
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    compass = norm360(Math.atan2(f.x, -f.z) / DEG);
  };
  window.addEventListener("deviceorientationabsolute", (e) => onEvent(e, true));
  window.addEventListener("deviceorientation", (e) => onEvent(e, e.absolute));
}

const geoDistance = (): number | null => (geoGoal && geoFix ? distanceM(geoFix.at, geoGoal.at) : null);
function geoNear(): boolean {
  const d = geoDistance();
  return d !== null && geoGoal !== null && geoFix !== null && isNear(d, geoGoal.radius, geoFix.accuracy);
}

/** La scène peut-elle être posée ? Sinon, on rappelle où se trouve le lieu. */
function geoAllows(): boolean {
  if (!geoGoal || geoAnywhere || geoNear()) return true;
  toast("Rapprochez-vous du lieu de l'expérience");
  return false;
}

/** Rotation de la scène d'après la boussole ; null si ce n'est pas une scène géolocalisée ou sans boussole. */
function geoYaw(cam: THREE.Camera): number | null {
  if (!geoGoal) return null;
  if (compass === null) {
    toast("Boussole indisponible : la scène est tournée vers vous");
    return null;
  }
  const f = cam.getWorldDirection(new THREE.Vector3());
  return sceneYaw(Math.atan2(-f.x, -f.z), compass, geoGoal.heading);
}

/** Scène posée : plus de guidage ni de suivi de la position (batterie). */
function geoPlaced(): void {
  showGeo(false);
  window.setTimeout(stopGeoWatch, 0);
}

/** Démarre le guidage vers le lieu (au lancement d'une scène géolocalisée sur téléphone). */
function startGeo(goal: GeoGoal | null): void {
  geoGoal = goal;
  geoAnywhere = false;
  if (!goal || !arMode()) return showGeo(false);
  startGeoWatch();
  startCompass();
  updateGeo();
}

function showGeo(on: boolean): void {
  ui.geo.hidden = !on;
}

function updateGeo(): void {
  if (!geoGoal || placed || geoAnywhere || !arMode()) return showGeo(false);
  if (geoNear()) {
    showGeo(false);
    hint(mode === "camera" ? "Vous y êtes : touchez l'écran pour placer la scène" : "Vous y êtes : visez le sol puis touchez l'écran");
    return;
  }
  hint("");
  showGeo(true);
  const d = geoDistance();
  if (d === null || !geoFix) {
    ui.geoText.textContent = fr(geoError || "Recherche de votre position…");
    ui.geoArrow.hidden = true;
    return;
  }
  const b = bearingDeg(geoFix.at, geoGoal.at);
  ui.geoText.textContent = `« ${geoGoal.name} » apparaît à ${formatDistance(d)}, vers le ${direction(b).name}.`;
  ui.geoArrow.hidden = compass === null;
  pointGeoArrow();
}

function pointGeoArrow(): void {
  if (!geoGoal || !geoFix || compass === null) return;
  ui.geoArrow.hidden = false;
  ui.geoArrow.style.transform = `rotate(${norm360(bearingDeg(geoFix.at, geoGoal.at) - compass)}deg)`;
}

ui.geoHere.addEventListener("click", (e) => {
  e.stopPropagation();
  geoAnywhere = true;
  showGeo(false);
  hint(mode === "camera" ? say("Touchez l'écran pour placer la scène devant vous", "Touche l'écran pour placer la scène devant toi") : placeHint());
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

/** Aucune image repère ne se charge (hébergeur hors ligne ou qui refuse la lecture depuis ce lecteur). */
class TargetsUnreadable extends Error {}

/** Échec venu de la caméra elle-même (accès refusé, absente, occupée), et pas du suivi d'image. */
function cameraError(e: unknown): boolean {
  return e instanceof DOMException && ["NotAllowedError", "NotFoundError", "NotReadableError", "OverconstrainedError", "SecurityError", "AbortError"].includes(e.name);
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
  if (!ok.length) throw new TargetsUnreadable();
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
    return a?.target ? [{ dir: base, sceneId: sc.id, url: fileUrl(a.target) }] : [];
  });
}

// ---------- Quick Look (iPhone/iPad : AR native, sans comportements) ----------
/**
 * Bouton « Version simple (Quick Look) » : masqué partout depuis la 0.44.4 (décision de Rudy, 2 décembre 2026) ; le suivi
 * du sol 8th Wall joue la version complète sur iPhone. scene.usdz est toujours fabriqué et publié : passer à true suffit.
 */
const SHOW_QUICKLOOK = false;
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
  // Scène posée par le visiteur (sol, mur, lieu) : elle est retirée, puis reposée là où il vise, comme au début.
  if (arMode()) {
    unplace();
    if (geoGoal && !geoAnywhere) updateGeo();
    else hint(mode === "camera" ? say("Touchez l'écran pour placer la scène devant vous", "Touche l'écran pour placer la scène devant toi") : placeHint());
  }
  void loadScene(entryIndex);
});

// ---------- photo ----------
// Photo à la taille maximale, comme dans l'ancienne page AR : l'image du capteur en pleine résolution (ImageCapture, sinon
// l'image de la vidéo, agrandie), recadrée comme à l'écran, puis les objets rendus à nouveau à cette taille (jusqu'à
// PHOTO_3D_MAX) par notre rendu three.js, sur fond transparent. Le canevas WebGL n'est lisible que juste après son
// dessin : on le recopie dans la même tâche. Sans vidéo de caméra en mode 8th Wall : copie de son canevas (taille de
// l'écran). WebXR ne donne pas l'image de la caméra.

/** Côté long maximal de la photo, et nombre de pixels au plus (limite des canevas sur iPhone). */
const PHOTO_MAX = 4032;
const PHOTO_PIXELS = 16_000_000;
/** Côté long maximal du rendu des objets (cartes graphiques des téléphones). */
const PHOTO_3D_MAX = 3072;
/**
 * Pixels au plus du rendu des objets, agrandi ensuite à la taille de la photo. Au-delà, l'iPhone manque de mémoire
 * graphique avec une scène lourde (tours de 290 phrases, photo carrée de 3024 × 3024 en 0.41.0) : photo noire et
 * textures de la scène perdues.
 */
const PHOTO_3D_PIXELS = 3_000_000;
/** Côté d'une photo carrée (comme les photos AR de l'ancienne page). */
const PHOTO_SQUARE = 3024;

/** Part de la largeur et de la hauteur de l'écran gardée sur la photo : tout l'écran, ou son carré central. */
function photoKeep(): { fx: number; fy: number } {
  const a = window.innerWidth / Math.max(window.innerHeight, 1);
  if (project?.photos?.square !== true) return { fx: 1, fy: 1 };
  return a > 1 ? { fx: 1 / a, fy: 1 } : { fx: 1, fy: a };
}

/** Partie centrale d'un rectangle : fx de sa largeur, fy de sa hauteur. */
function centerPart(r: Rect, fx: number, fy: number): Rect {
  return { x: r.x + (r.w * (1 - fx)) / 2, y: r.y + (r.h * (1 - fy)) / 2, w: r.w * fx, h: r.h * fy };
}

let pendingShot: ((c: HTMLCanvasElement) => void) | null = null;
let photoBusy = false;

function copyCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  c.getContext("2d")?.drawImage(src, 0, 0);
  return c;
}

/** Partie d'une image. */
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Recadrage centré d'une image w × h au rapport largeur/hauteur `aspect` (comme object-fit: cover). */
function coverRect(w: number, h: number, aspect: number): Rect {
  if (w / h > aspect) {
    const cw = h * aspect;
    return { x: (w - cw) / 2, y: 0, w: cw, h };
  }
  const ch = w / aspect;
  return { x: 0, y: (h - ch) / 2, w, h: ch };
}

/** Vidéo de la caméra : la nôtre (caméra + gyroscope, image repère) ou celle que 8th Wall a créée. */
function cameraVideo(): HTMLVideoElement | null {
  if (ui.cam.style.display === "block" && ui.cam.videoWidth > 0) return ui.cam;
  for (const v of document.querySelectorAll("video")) if (v.srcObject && v.videoWidth > 0) return v;
  return null;
}

/** Image de la caméra, la partie qui correspond à la vidéo, et la position GPS lue dans la photo du capteur. */
interface CameraShot {
  src: CanvasImageSource;
  part: Rect;
  gps: Gps | null;
  close: () => void;
}

/** Photo JPEG décodée par une balise <img>, qui suit l'orientation EXIF (createImageBitmap l'ignore sur iPhone). */
async function decodePhoto(blob: Blob): Promise<{ img: HTMLImageElement; close: () => void }> {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
  return { img, close: () => URL.revokeObjectURL(url) };
}

/**
 * Photo du capteur (ImageCapture.takePhoto(), comme l'ancienne page AR : iPhone, Chrome sur Android) ; sinon l'image en cours
 * de la vidéo. La vidéo est un recadrage centré du capteur : on garde la même partie, pour que
 * les objets tombent au bon endroit.
 */
async function cameraShot(video: HTMLVideoElement): Promise<CameraShot> {
  const fromVideo: CameraShot = { src: video, part: { x: 0, y: 0, w: video.videoWidth, h: video.videoHeight }, gps: null, close: () => undefined };
  const stream = video.srcObject;
  const track = stream instanceof MediaStream ? stream.getVideoTracks()[0] : undefined;
  const IC: unknown = Reflect.get(window, "ImageCapture");
  const vid = `vidéo ${video.videoWidth}×${video.videoHeight}`;
  if (!track || typeof IC !== "function") {
    diag("photo", `${vid} agrandie (${track ? "ImageCapture absent du navigateur" : "pas de piste vidéo"})`);
    return fromVideo;
  }
  // Sans réglage, comme l'ancienne page AR. Sur iPhone, Safari rend alors la taille du flux de 8th Wall (768 × 1024) ; lui
  // demander la taille maximale du capteur (4032 × 3024), sur la piste ou sur une copie, coupe la caméra de 8th Wall
  // (« Track has ended », essais de 0.30.16 et 0.30.17) : la photo en pleine taille n'est pas possible pendant le
  // suivi du sol. Chrome sur Android rend la photo du capteur.
  try {
    const capture: unknown = Reflect.construct(IC, [track]);
    const take: unknown = typeof capture === "object" && capture !== null ? Reflect.get(capture, "takePhoto") : null;
    if (typeof capture !== "object" || capture === null || typeof take !== "function") {
      diag("photo", `${vid} agrandie (pas de takePhoto)`);
      return fromVideo;
    }
    const blob: unknown = await Reflect.apply(take, capture, []);
    if (!(blob instanceof Blob)) {
      diag("photo", `${vid} agrandie (takePhoto n'a pas rendu d'image)`);
      return fromVideo;
    }
    const [photo, bytes] = await Promise.all([decodePhoto(blob), blob.arrayBuffer()]);
    const { naturalWidth: w, naturalHeight: h } = photo.img;
    const gps = readExifGps(new Uint8Array(bytes));
    // Photo encore tournée autrement que la vidéo (portrait / paysage) : les objets ne tomberaient pas au bon endroit.
    if (!w || !h || w > h !== video.videoWidth > video.videoHeight) {
      console.warn("photo du capteur tournée autrement que la vidéo, image de la vidéo", w, h, video.videoWidth, video.videoHeight);
      diag("photo", `${vid} agrandie (capteur ${w}×${h} tourné autrement que la vidéo)`);
      photo.close();
      return fromVideo;
    }
    diag("photo", `capteur ${w}×${h} (${Math.round(blob.size / 1024)} Ko, ${blob.type || "?"}), ${vid}, GPS capteur : ${gps ? "oui" : "non"}`);
    return { src: photo.img, part: coverRect(w, h, video.videoWidth / video.videoHeight), gps, close: photo.close };
  } catch (e) {
    console.warn("photo du capteur impossible, image de la vidéo", e);
    diag("photo", `${vid} agrandie (erreur : ${e instanceof Error ? `${e.name} ${e.message}` : String(e)})`);
    return fromVideo;
  }
}

/** Réduction du rendu des objets pour une photo w × h (limites des cartes graphiques des téléphones). */
function photoScale(r: THREE.WebGLRenderer, w: number, h: number): number {
  const k = Math.min(1, Math.min(PHOTO_3D_MAX, r.capabilities.maxTextureSize) / Math.max(w, h), Math.sqrt(PHOTO_3D_PIXELS / (w * h)));
  diag("objets", `rendus en ${Math.round(w * k)}×${Math.round(h * k)} pour une photo de ${w}×${h}`);
  return k;
}

/** Les objets, rendus à nouveau à la taille de la photo (fond transparent), dessinés sur `g`. */
function drawObjects(g: CanvasRenderingContext2D, w: number, h: number, fx = 1, fy = 1): void {
  const scene = mode === "8w" && xrWorld ? xrWorld : world;
  const cam = viewCamera();
  // Photo carrée : seul le centre de l'écran est rendu (projection agrandie autour du centre, le temps de ce rendu).
  const cropped = fx !== 1 || fy !== 1;
  const proj = cam.projectionMatrix.clone();
  const projInv = cam.projectionMatrixInverse.clone();
  if (cropped) {
    cam.projectionMatrix.premultiply(new THREE.Matrix4().makeScale(1 / fx, 1 / fy, 1));
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  // 8th Wall dessine la scène avec son propre rendu ; le nôtre, caché, gardait après chaque photo une seconde copie de
  // toute la sculpture dans la carte graphique, et un tampon plein écran. Un rendu jetable, dont la mémoire est rendue
  // aussitôt la photo faite : l'iPhone plantait (page relancée) à la photo après quelques changements de scène.
  if (mode === "8w") {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    try {
      r.shadowMap.enabled = true;
      const k = photoScale(r, w, h);
      r.setPixelRatio(1);
      r.setSize(Math.round(w * k), Math.round(h * k), false);
      r.setClearColor(0x000000, 0);
      r.render(scene, cam);
      g.drawImage(r.domElement, 0, 0, w, h);
    } finally {
      if (cropped) {
        cam.projectionMatrix.copy(proj);
        cam.projectionMatrixInverse.copy(projInv);
      }
      r.dispose();
      r.forceContextLoss();
      r.domElement.width = 1;
      r.domElement.height = 1;
    }
    return;
  }
  const k = photoScale(renderer, w, h);
  const color = renderer.getClearColor(new THREE.Color());
  const alpha = renderer.getClearAlpha();
  const display = renderer.domElement.style.display;
  renderer.setPixelRatio(1);
  renderer.setSize(Math.round(w * k), Math.round(h * k), false);
  renderer.setClearColor(0x000000, 0);
  try {
    renderer.render(scene, cam);
    g.drawImage(renderer.domElement, 0, 0, w, h);
  } finally {
    if (cropped) {
      cam.projectionMatrix.copy(proj);
      cam.projectionMatrixInverse.copy(projInv);
    }
    renderer.setClearColor(color, alpha);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.display = display;
  }
}

/** Copie du canevas de 8th Wall (caméra et objets, à la taille de l'écran), juste après son dessin. */
function screen8w(): Promise<HTMLCanvasElement> {
  return new Promise((resolve) => {
    pendingShot = resolve;
    // Moteur arrêté entre-temps : on rend ce que le canevas a gardé.
    window.setTimeout(() => {
      if (pendingShot !== resolve) return;
      pendingShot = null;
      resolve(copyCanvas(ui.xr8));
    }, 1000);
  });
}

/** Copie agrandie à la taille maximale de la photo (canevas de 8th Wall sans vidéo de caméra lisible). */
function enlarge(src: HTMLCanvasElement): HTMLCanvasElement {
  const k = Math.min(PHOTO_MAX / Math.max(src.width, src.height, 1), Math.sqrt(PHOTO_PIXELS / Math.max(src.width * src.height, 1)));
  if (k <= 1) return src;
  const c = document.createElement("canvas");
  c.width = Math.round(src.width * k);
  c.height = Math.round(src.height * k);
  const g = c.getContext("2d");
  if (!g) return src;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** Centre d'une copie de l'écran (fx de sa largeur, fy de sa hauteur), au plus PHOTO_SQUARE de côté si elle est carrée. */
function cropCenter(src: HTMLCanvasElement, fx: number, fy: number): HTMLCanvasElement {
  if (fx === 1 && fy === 1) return src;
  const r = centerPart({ x: 0, y: 0, w: src.width, h: src.height }, fx, fy);
  const k = Math.min(1, PHOTO_SQUARE / Math.max(r.w, r.h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(r.w * k));
  c.height = Math.max(1, Math.round(r.h * k));
  c.getContext("2d")?.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return c;
}

/** La photo : caméra et objets, cadrés comme à l'écran (ou son carré central), et la position lue dans la photo du capteur. */
interface Capture {
  canvas: HTMLCanvasElement;
  gps: Gps | null;
}

/** La photo ; null si ce mode ne le permet pas (WebXR). */
async function capture(): Promise<Capture | null> {
  if (mode === "xr") return null;
  const video = mode === "3d" ? null : cameraVideo();
  if (mode === "8w" && !video) {
    diag("photo", "écran de 8th Wall agrandi (aucune vidéo de caméra trouvée)");
    const { fx, fy } = photoKeep();
    return { canvas: cropCenter(enlarge(await screen8w()), fx, fy), gps: null };
  }
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  const { fx, fy } = photoKeep();
  const shot = video ? await cameraShot(video) : null;
  // Partie de l'image de la caméra visible à l'écran (ou son carré central) ; sans caméra (vue 3D), 3 fois la taille de
  // l'écran.
  const view = shot ? centerPart(coverRect(shot.part.w, shot.part.h, aspect), fx, fy) : null;
  let w = view ? view.w : window.innerWidth * 3 * fx;
  let h = view ? view.h : window.innerHeight * 3 * fy;
  // Toujours à la taille maximale (comme l'ancienne page AR) : côté long de PHOTO_MAX (PHOTO_SQUARE si carrée), 16
  // millions de pixels au plus. Sans photo du capteur (iPhone), l'image de la caméra est agrandie ; les objets, rendus à
  // cette taille, restent nets.
  const max = fx !== 1 || fy !== 1 ? PHOTO_SQUARE : PHOTO_MAX;
  const k = Math.min(max / Math.max(w, h), Math.sqrt(PHOTO_PIXELS / (w * h)));
  w = Math.max(1, Math.round(w * k));
  h = Math.max(1, Math.round(h * k));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) {
    shot?.close();
    return null;
  }
  if (shot && view) {
    g.drawImage(shot.src, shot.part.x + view.x, shot.part.y + view.y, view.w, view.h, 0, 0, w, h);
    shot.close();
  } else {
    g.fillStyle = "#2b2d31";
    g.fillRect(0, 0, w, h);
  }
  drawObjects(g, w, h, fx, fy);
  return { canvas: c, gps: shot?.gps ?? null };
}

/** Nom du fichier d'une photo ou d'une vidéo : le projet et la date. */
function mediaName(ext: string): string {
  const name = (project?.name ?? "photo").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "photo";
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${name}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
}

/** Photo ou vidéo montrée au visiteur. */
interface Shot {
  blob: Blob;
  ext: string;
  video: boolean;
  /** Photo à publier sur le site du projet : sans position dans ses métadonnées (envoyée à part, si le visiteur le veut). */
  post?: { blob: Blob; at: number; gps: Gps | null };
}
let shot: Shot | null = null;
let shotUrl = "";

function shotFile(): File | null {
  return shot ? new File([shot.blob], mediaName(shot.ext), { type: shot.blob.type }) : null;
}

/** Montre la photo ou la vidéo, avec Partager (si le téléphone le permet), Enregistrer et Fermer. */
function showShot(s: Shot): void {
  shot = s;
  if (shotUrl) URL.revokeObjectURL(shotUrl);
  shotUrl = URL.createObjectURL(s.blob);
  ui.photo.setAttribute("aria-label", s.video ? "Vidéo" : "Photo");
  ui.photoImg.hidden = s.video;
  ui.photoVideo.hidden = !s.video;
  if (s.video) {
    ui.photoImg.removeAttribute("src");
    ui.photoVideo.src = shotUrl;
    void ui.photoVideo.play().catch(() => undefined);
  } else {
    ui.photoVideo.pause();
    ui.photoVideo.removeAttribute("src");
    ui.photoImg.src = shotUrl;
  }
  const share = canShareShot();
  // iPhone : « Enregistrer » ouvre déjà la feuille de partage ; un second bouton ferait la même chose.
  ui.photoShare.hidden = !share || IOS;
  ui.photoSave.classList.toggle("is-main", !share || IOS);
  ui.photoTip.textContent = IOS && share ? `Puis « Enregistrer ${s.video ? "la vidéo" : "l'image"} » pour la garder dans Photos.` : "";
  const site = project?.photos?.post;
  ui.photoPublish.hidden = !site || !s.post;
  ui.photoPublish.textContent = site ? say(`Publier sur ${site.name}`, "Géolocaliser ma photo") : "Publier";
  if (site && s.post) {
    // « Publier » devient le bouton principal ; Partager et Enregistrer restent à côté.
    ui.photoShare.classList.remove("is-main");
    ui.photoSave.classList.remove("is-main");
  } else ui.photoShare.classList.add("is-main");
  ui.photoPost.hidden = true;
  ui.photo.hidden = false;
}

/** iPhone, iPad : le navigateur ne range un fichier dans Photos que par la feuille de partage. */
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && navigator.userAgent.includes("Mac"));

function canShareShot(): boolean {
  const file = shotFile();
  return !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}

function shareShot(): void {
  const file = shotFile();
  if (!file) return;
  navigator.share({ files: [file], title: project?.name ?? "Photo" }).catch((e: unknown) => {
    // Partage annulé par le visiteur : rien à dire.
    if (e instanceof DOMException && e.name === "AbortError") return;
    toast("Partage impossible : gardez l'image appuyée pour l'enregistrer");
  });
}

async function takePhoto(): Promise<void> {
  if (photoBusy || recording || !ui.photo.hidden) return;
  photoBusy = true;
  try {
    if (mode === "xr") {
      toast("Photo impossible dans ce mode : faites une capture d'écran du téléphone");
      return;
    }
    // L'éclair d'abord : la photo du capteur peut prendre une seconde.
    ui.flash.classList.add("is-on");
    window.setTimeout(() => ui.flash.classList.remove("is-on"), 60);
    const at = new Date();
    const mem = (mode === "8w" ? xrRenderer : renderer)?.info.memory;
    if (mem) diag("mémoire", `${mem.textures} textures, ${mem.geometries} formes`);
    const c = await capture();
    if (!c) throw new Error("photo impossible");
    const jpeg = await new Promise<Blob | null>((resolve) => c.canvas.toBlob(resolve, "image/jpeg", 0.95));
    // Mémoire de la photo rendue tout de suite (l'iPhone limite la mémoire de toutes les toiles de la page).
    c.canvas.width = 0;
    c.canvas.height = 0;
    if (!jpeg) throw new Error("photo vide");
    // Le canevas n'a pas de métadonnées : date et position (celle de la photo du capteur, sinon celle du téléphone).
    const raw = new Uint8Array(await jpeg.arrayBuffer());
    const gps = c.gps ?? photoGps();
    const bytes = writeExif(raw, at, gps);
    const post = project?.photos?.post ? { blob: new Blob([writeExif(raw, at, null)], { type: "image/jpeg" }), at: at.getTime(), gps } : undefined;
    showShot({ blob: new Blob([bytes], { type: "image/jpeg" }), ext: "jpg", video: false, post });
  } catch (e) {
    console.warn("photo", e);
    toast("La photo n'a pas pu être prise");
  } finally {
    photoBusy = false;
  }
}

// ---------- vidéo ----------
// Chaque image de l'écran (caméra et objets), juste après son dessin, est recopiée dans un canevas de 1080 × 1920
// (1920 × 1080 en paysage), recadrée comme l'écran, et filmée par MediaRecorder. Le rendu garde sa taille : le
// grossir faisait tomber 8th Wall à 15 images/s sur iPhone. Chaque image recopiée est envoyée à l'encodeur
// (requestFrame) : pas d'image en double ni sautée. MP4 (H.264) quand le navigateur le permet (iPhone, Chrome
// récent), sinon WebM.

/** Taille de la vidéo (1080p), débit, durée maximale. */
const VIDEO_LONG = 1920;
const VIDEO_SHORT = 1080;
const VIDEO_BITS = 10_000_000;
const VIDEO_MAX_S = 60;

interface Recording {
  recorder: MediaRecorder;
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  /** Piste du canevas filmé : une image envoyée à chaque recopie (null : le navigateur échantillonne seul). */
  track: MediaStreamTrack | null;
  chunks: Blob[];
  start: number;
  timer: number;
  /** Images filmées depuis le dernier relevé (?debug : images par seconde de la vidéo). */
  frames: number;
  counted: number;
}
let recording: Recording | null = null;

/** Format de la vidéo : MP4 (H.264) d'abord, sinon WebM ; "" si le navigateur ne sait pas filmer. */
function videoType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const t of ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]) if (MediaRecorder.isTypeSupported(t)) return t;
  return "";
}

/** Dessine `src` (w × h) recadré comme object-fit: cover sur tout le canevas filmé. */
function drawCover(g: CanvasRenderingContext2D, c: HTMLCanvasElement, src: CanvasImageSource, w: number, h: number): void {
  if (w <= 0 || h <= 0) return;
  const v = coverRect(w, h, c.width / c.height);
  g.drawImage(src, v.x, v.y, v.w, v.h, 0, 0, c.width, c.height);
}

/** Recopie l'image qui vient d'être dessinée dans le canevas filmé (appelé juste après chaque rendu). */
function recordFrame(): void {
  const r = recording;
  if (!r) return;
  const { canvas: c, g } = r;
  if (DEBUG) {
    r.frames++;
    const now = performance.now();
    if (now - r.counted >= 1000) {
      diag("vidéo", `${Math.round((r.frames * 1000) / (now - r.counted))} images/s`);
      r.frames = 0;
      r.counted = now;
    }
  }
  if (mode === "8w") drawCover(g, c, ui.xr8, ui.xr8.width, ui.xr8.height);
  else {
    const video = cameraVideo();
    if (video) {
      // La vidéo couvre l'écran (object-fit: cover) : on la recadre d'abord comme l'écran, puis comme le canevas.
      const s = coverRect(video.videoWidth, video.videoHeight, window.innerWidth / Math.max(window.innerHeight, 1));
      const v = coverRect(s.w, s.h, c.width / c.height);
      g.drawImage(video, s.x + v.x, s.y + v.y, v.w, v.h, 0, 0, c.width, c.height);
    } else {
      g.fillStyle = "#2b2d31";
      g.fillRect(0, 0, c.width, c.height);
    }
    const d = renderer.domElement;
    drawCover(g, c, d, d.width, d.height);
  }
  const t = r.track;
  if (!t) return;
  const send: unknown = Reflect.get(t, "requestFrame");
  if (typeof send === "function") Reflect.apply(send, t, []);
}

function startVideo(): void {
  if (recording || photoBusy || !ui.photo.hidden) return;
  const type = videoType();
  if (mode === "xr" || !type) {
    toast(mode === "xr" ? "Vidéo impossible dans ce mode : utilisez l'enregistrement d'écran du téléphone" : "Ce navigateur ne sait pas filmer : utilisez l'enregistrement d'écran du téléphone");
    return;
  }
  const portrait = window.innerHeight >= window.innerWidth;
  const canvas = document.createElement("canvas");
  canvas.width = portrait ? VIDEO_SHORT : VIDEO_LONG;
  canvas.height = portrait ? VIDEO_LONG : VIDEO_SHORT;
  const g = canvas.getContext("2d", { alpha: false });
  if (!g) return;
  // captureStream(0) : aucune image prise d'office, recordFrame() envoie chacune (repli : 30 images/s).
  let stream = canvas.captureStream(0);
  let track: MediaStreamTrack | null = stream.getVideoTracks()[0] ?? null;
  if (!track || typeof Reflect.get(track, "requestFrame") !== "function") {
    for (const t of stream.getTracks()) t.stop();
    stream = canvas.captureStream(30);
    track = null;
  }
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: VIDEO_BITS });
  } catch (e) {
    console.warn("vidéo", e);
    for (const t of stream.getTracks()) t.stop();
    toast("La vidéo n'a pas pu démarrer");
    return;
  }
  const r: Recording = { recorder, canvas, g, track, chunks: [], start: Date.now(), timer: 0, frames: 0, counted: performance.now() };
  recorder.addEventListener("dataavailable", (e) => {
    if (e.data.size > 0) r.chunks.push(e.data);
  });
  recorder.addEventListener("stop", () => {
    const base = type.split(";")[0] ?? "video/webm";
    const blob = new Blob(r.chunks, { type: base });
    for (const t of stream.getTracks()) t.stop();
    if (blob.size > 0) showShot({ blob, ext: base.includes("mp4") ? "mp4" : "webm", video: true });
    else toast("La vidéo est vide");
  });
  recording = r;
  recorder.start(1000);
  recordFrame();
  r.timer = window.setInterval(() => {
    const s = Math.floor((Date.now() - r.start) / 1000);
    ui.shootTime.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    if (s >= VIDEO_MAX_S) stopVideo();
  }, 250);
  ui.shootTime.textContent = "0:00";
  updateShoot();
}

function stopVideo(): void {
  const r = recording;
  if (!r) return;
  recording = null;
  window.clearInterval(r.timer);
  if (r.recorder.state !== "inactive") r.recorder.stop();
  updateShoot();
}

// ---------- mise au point, exposition, position (comme l'ancienne page AR) ----------
// Toucher l'image fait la mise au point à cet endroit (sinon au centre), puis l'autofocus continu reprend après 3 s.
// Le curseur à droite règle l'exposition. Les deux n'apparaissent que si la caméra le permet (getCapabilities) ;
// sinon rien ne se passe. Toucher l'image garde son effet habituel (poser la scène, toucher un objet).

/** Piste vidéo de la caméra arrière et ce qu'elle permet de régler. */
interface CamControls {
  track: MediaStreamTrack;
  /** Nom de la contrainte du point de mise au point (« pointsOfInterest », ou l'ancien nom), "" si absente. */
  points: string;
  focusModes: string[];
  exposure: { min: number; max: number; step: number } | null;
}
let cam: CamControls | null = null;
let focusTimer = 0;
let focusBack = 0;
let tapFrom: { x: number; y: number; id: number } | null = null;

/** Réglages de la caméra ({} si le navigateur ne les donne pas). */
function capabilities(track: MediaStreamTrack): object {
  const fn: unknown = Reflect.get(track, "getCapabilities");
  if (typeof fn !== "function") return {};
  try {
    const c: unknown = Reflect.apply(fn, track, []);
    return typeof c === "object" && c !== null ? c : {};
  } catch {
    return {};
  }
}

/** Applique un réglage à la caméra ; refusé : sans rien dire (comme l'ancienne page AR). */
function constrain(set: Record<string, unknown>): void {
  const t = cam?.track;
  const fn: unknown = t ? Reflect.get(t, "applyConstraints") : null;
  if (!t || typeof fn !== "function") return;
  try {
    const p: unknown = Reflect.apply(fn, t, [{ advanced: [set] }]);
    if (p instanceof Promise) p.catch(() => undefined);
  } catch {
    // Réglage inconnu de ce navigateur.
  }
}

/** Lit les réglages de la caméra en cours ; montre le curseur d'exposition s'il y a lieu. */
function startCamControls(): void {
  const video = mode === "3d" ? null : cameraVideo();
  const stream = video?.srcObject;
  const track = stream instanceof MediaStream ? stream.getVideoTracks()[0] : undefined;
  if (DEBUG) {
    const all = [...document.querySelectorAll("video")].map((v) => `${v.id || "sans id"} ${v.videoWidth}×${v.videoHeight}${v.srcObject ? " flux" : ""}${v.isConnected ? "" : " hors page"}`);
    diag("mode", mode);
    diag("vidéos", all.join(" | ") || "aucune");
    diag("caméra", video ? `${video === ui.cam ? "lecteur" : "8th Wall"} ${video.videoWidth}×${video.videoHeight}, piste : ${track ? track.label || "oui" : "non"}` : "aucune vidéo trouvée");
  }
  if (!track) return stopCamControls();
  if (cam?.track === track) return;
  const caps = capabilities(track);
  if (DEBUG) {
    diag("réglages", Object.keys(caps).join(", ") || "aucun (getCapabilities absent ou vide)");
    diag("mise au point", `${JSON.stringify(Reflect.get(caps, "focusMode") ?? null)}, points : ${["pointsOfInterest", "focusPointsOfInterest"].filter((k) => Reflect.has(caps, k)).join(", ") || "non"}`);
    diag("exposition", JSON.stringify(Reflect.get(caps, "exposureCompensation") ?? null));
    diag("ImageCapture", typeof Reflect.get(window, "ImageCapture") === "function" ? "oui" : "non");
  }
  const points = ["pointsOfInterest", "focusPointsOfInterest"].find((k) => Reflect.has(caps, k)) ?? "";
  const focusModes = arr(Reflect.get(caps, "focusMode")).filter((m): m is string => typeof m === "string");
  const ev: unknown = Reflect.get(caps, "exposureCompensation");
  const num = (k: string): number | null => {
    const n: unknown = typeof ev === "object" && ev !== null ? Reflect.get(ev, k) : null;
    return typeof n === "number" && Number.isFinite(n) ? n : null;
  };
  const min = num("min");
  const max = num("max");
  const step = num("step");
  const exposure = min !== null && max !== null && max > min ? { min, max, step: step !== null && step > 0 ? step : 0.1 } : null;
  cam = { track, points, focusModes, exposure };
  ui.expo.hidden = !exposure;
  if (exposure) {
    ui.expoSlider.min = String(exposure.min);
    ui.expoSlider.max = String(exposure.max);
    ui.expoSlider.step = String(exposure.step);
    ui.expoSlider.value = "0";
  }
}

function stopCamControls(): void {
  cam = null;
  ui.expo.hidden = true;
  ui.focusRing.classList.remove("is-on");
  window.clearTimeout(focusBack);
}

/** Mise au point au point touché de l'écran (x, y en pixels). */
function focusAt(x: number, y: number): void {
  const c = cam;
  const video = cameraVideo();
  if (!c || !video) return;
  const set: Record<string, unknown> = {};
  if (c.points) {
    // La vidéo couvre l'écran (object-fit: cover) : le point est ramené dans l'image de la caméra.
    const s = coverRect(video.videoWidth, video.videoHeight, window.innerWidth / Math.max(window.innerHeight, 1));
    const px = (s.x + (x / window.innerWidth) * s.w) / video.videoWidth;
    const py = (s.y + (y / window.innerHeight) * s.h) / video.videoHeight;
    if (c.focusModes.includes("manual")) set.focusMode = "manual";
    else if (c.focusModes.includes("single-shot")) set.focusMode = "single-shot";
    set[c.points] = [{ x: Math.min(1, Math.max(0, px)), y: Math.min(1, Math.max(0, py)) }];
  } else if (c.focusModes.includes("single-shot")) set.focusMode = "single-shot";
  if (!Object.keys(set).length) return;
  constrain(set);
  ui.focusRing.style.left = `${x}px`;
  ui.focusRing.style.top = `${y}px`;
  ui.focusRing.classList.add("is-on");
  window.clearTimeout(focusTimer);
  focusTimer = window.setTimeout(() => ui.focusRing.classList.remove("is-on"), 1400);
  window.clearTimeout(focusBack);
  if (c.focusModes.includes("continuous")) focusBack = window.setTimeout(() => cam === c && constrain({ focusMode: "continuous" }), 3000);
}

window.addEventListener("pointerdown", (e) => (tapFrom = { x: e.clientX, y: e.clientY, id: e.pointerId }), { passive: true });
window.addEventListener(
  "pointerup",
  (e) => {
    const from = tapFrom;
    tapFrom = null;
    // Un toucher sur l'image (pas un glissé, pas un bouton), déclencheur affiché, aucune photo ouverte.
    if (from?.id !== e.pointerId || ui.shoot.hidden || !ui.photo.hidden || !(e.target instanceof HTMLCanvasElement)) return;
    if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 15) return;
    focusAt(e.clientX, e.clientY);
  },
  { passive: true },
);
ui.expoSlider.addEventListener("input", () => {
  const v = Number(ui.expoSlider.value);
  if (cam?.exposure && Number.isFinite(v)) constrain({ exposureCompensation: v });
});
// Double toucher sur le curseur : exposition normale.
ui.expo.addEventListener("dblclick", () => {
  ui.expoSlider.value = "0";
  if (cam?.exposure) constrain({ exposureCompensation: 0 });
});

/**
 * Position du téléphone pour les photos, quand la photo du capteur n'en a pas : celle déjà suivie (scène
 * géolocalisée), ou lue seulement si le visiteur l'a déjà autorisée. Jamais de demande d'autorisation pour une photo.
 * Elle ne sert qu'aux métadonnées du fichier : rien n'est envoyé.
 */
let photoFix: { gps: Gps; at: number } | null = null;
let photoFixAsked = 0;

/** Localisation déjà autorisée ? (Navigateur qui ne le dit pas : non.) */
async function geoGranted(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: "geolocation" })).state === "granted";
  } catch {
    return false;
  }
}

/** Lit la position (une fois toutes les 2 minutes au plus), sans attendre : prête pour la photo suivante. */
function refreshPhotoGps(): void {
  if (!("geolocation" in navigator) || !("permissions" in navigator) || Date.now() - photoFixAsked < 120_000) return;
  photoFixAsked = Date.now();
  void geoGranted().then((ok) => {
    diag("localisation", ok ? "autorisée" : "pas autorisée (aucune position dans les photos)");
    if (!ok) return;
    navigator.geolocation.getCurrentPosition(
      (p) => (photoFix = { gps: { lat: p.coords.latitude, lng: p.coords.longitude }, at: Date.now() }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 30_000 },
    );
  });
}

function photoGps(): Gps | null {
  if (geoWatch >= 0 && geoFix) return { lat: geoFix.at[0], lng: geoFix.at[1] };
  refreshPhotoGps();
  return photoFix && Date.now() - photoFix.at < 10 * 60_000 ? photoFix.gps : null;
}

// ---------- déclencheur ----------
let shootVideo = false;

function showShoot(on: boolean): void {
  if (!on) stopVideo();
  showViewfinder(false);
  if (on) {
    startCamControls();
    // Position lue dès que le déclencheur apparaît (si déjà autorisée), pour que la première photo l'ait.
    if (mode !== "3d") refreshPhotoGps();
  } else stopCamControls();
  ui.shoot.hidden = !on;
  document.body.classList.toggle("is-shooting", on);
  updateShoot();
}

function updateShoot(): void {
  const rec = !!recording;
  ui.shootPhoto.setAttribute("aria-pressed", String(!shootVideo));
  ui.shootVideo.setAttribute("aria-pressed", String(shootVideo));
  ui.shootPhoto.disabled = rec;
  ui.shootVideo.disabled = rec;
  ui.shootBtn.classList.toggle("is-video", shootVideo);
  ui.shootBtn.classList.toggle("is-rec", rec);
  ui.shootBtn.setAttribute("aria-label", rec ? "Arrêter la vidéo" : shootVideo ? "Filmer" : "Prendre une photo");
  ui.shootTime.hidden = !rec;
}

for (const b of [ui.shoot, ui.photo, ui.expo]) b.addEventListener("pointerup", (e) => e.stopPropagation());
ui.shootPhoto.addEventListener("click", () => {
  shootVideo = false;
  updateShoot();
});
ui.shootVideo.addEventListener("click", () => {
  shootVideo = true;
  showViewfinder(false);
  updateShoot();
});

// Viseur des photos carrées : un premier appui montre le carré gardé sur la photo (le centre de l'écran, le reste
// assombri), un second prend la photo.
function placeViewfinder(): void {
  const side = Math.min(window.innerWidth, window.innerHeight);
  Object.assign(ui.viewfinder.style, {
    width: `${side}px`,
    height: `${side}px`,
    left: `${(window.innerWidth - side) / 2}px`,
    top: `${(window.innerHeight - side) / 2}px`,
  });
}
function showViewfinder(on: boolean): void {
  if (on) placeViewfinder();
  ui.viewfinder.hidden = !on;
  ui.shootBtn.classList.toggle("is-armed", on);
  ui.shootBtn.setAttribute("aria-label", on ? "Prendre la photo carrée" : shootVideo ? "Filmer" : "Prendre une photo");
}
window.addEventListener("resize", () => {
  if (!ui.viewfinder.hidden) placeViewfinder();
});
ui.shootBtn.addEventListener("click", () => {
  if (recording) stopVideo();
  else if (shootVideo) startVideo();
  else if (project?.photos?.square === true && ui.viewfinder.hidden) showViewfinder(true);
  else {
    showViewfinder(false);
    void takePhoto();
  }
});

ui.photoClose.addEventListener("click", () => {
  ui.photoVideo.pause();
  ui.photo.hidden = true;
  if (gpuLost) location.reload();
});

// Mémoire graphique perdue (téléphone à court de mémoire) : les textures de la scène sont perdues et elle s'affiche
// abîmée. On recharge la page, mais pas sous une photo ou une vidéo encore affichée : à sa fermeture.
let gpuLost = false;
let xr8Stopped = false;
function onGpuLost(e: Event): void {
  if (gpuLost || (e.target === ui.xr8 && xr8Stopped)) return;
  gpuLost = true;
  console.warn("contexte WebGL perdu");
  if (ui.photo.hidden) {
    toast("Le téléphone a manqué de mémoire : la scène redémarre");
    window.setTimeout(() => location.reload(), 1500);
  }
}
for (const c of [renderer.domElement, ui.xr8]) c.addEventListener("webglcontextlost", onGpuLost);
ui.photoSave.addEventListener("click", () => {
  if (!shotUrl || !shot) return;
  // iPhone : un téléchargement irait dans Fichiers ; la feuille de partage propose « Enregistrer l'image » (Photos).
  if (IOS && canShareShot()) return shareShot();
  const a = document.createElement("a");
  a.href = shotUrl;
  a.download = mediaName(shot.ext);
  a.click();
});
ui.photoShare.addEventListener("click", shareShot);

// ---------- publier la photo sur le site du projet ----------
// Comme sur l'ancienne page AR : pseudo (précédé de @), position du téléphone si le visiteur l'accepte (déjà cochée si
// la photo du capteur l'avait), puis « Publier ». Sans réseau, la photo reste sur le téléphone et repart seule.
const photoQueue = createPhotoQueue(toast);
photoQueue.start();
const PSEUDO_KEY = "ar.photo.pseudo";
let postGps: Gps | null = null;

function setPostGps(gps: Gps | null, label?: string): void {
  postGps = gps;
  ui.photoGeo.setAttribute("aria-pressed", String(gps !== null));
  ui.photoGeo.textContent = label ?? (gps ? "Position partagée ✓" : "Géolocaliser ma photo");
}

ui.photoPublish.addEventListener("click", () => {
  if (!shot?.post) return;
  ui.photoPublish.hidden = true;
  ui.photoPost.hidden = false;
  try {
    ui.photoPseudo.value = localStorage.getItem(PSEUDO_KEY) ?? "";
  } catch {
    ui.photoPseudo.value = "";
  }
  setPostGps(shot.post.gps, shot.post.gps ? "Position détectée ✓" : undefined);
  ui.photoSend.disabled = false;
  ui.photoSend.textContent = "Publier";
});
ui.photoPseudo.addEventListener("input", () => {
  const v = ui.photoPseudo.value;
  if (v && !v.startsWith("@")) {
    const pos = (ui.photoPseudo.selectionStart ?? v.length) + 1;
    ui.photoPseudo.value = `@${v}`;
    ui.photoPseudo.setSelectionRange(pos, pos);
  } else if (v.startsWith("@@")) ui.photoPseudo.value = v.slice(1);
});
ui.photoGeo.addEventListener("click", () => {
  if (postGps) return setPostGps(null);
  if (!("geolocation" in navigator)) return toast("Position non disponible");
  ui.photoGeo.textContent = "Localisation…";
  navigator.geolocation.getCurrentPosition(
    (p) => setPostGps({ lat: p.coords.latitude, lng: p.coords.longitude }),
    (e) => {
      setPostGps(null);
      toast(e.code === e.PERMISSION_DENIED ? "Position refusée : autorisez-la dans les réglages du navigateur" : "Position non disponible");
    },
    { timeout: 20_000, enableHighAccuracy: false, maximumAge: 60_000 },
  );
});
ui.photoSend.addEventListener("click", () => {
  const site = project?.photos?.post;
  const p = shot?.post;
  if (!site || !p || ui.photoSend.disabled) return;
  const pseudo = ui.photoPseudo.value.trim();
  try {
    if (pseudo) localStorage.setItem(PSEUDO_KEY, pseudo);
  } catch {
    // stockage indisponible (navigation privée) : le pseudo sera redemandé
  }
  ui.photoSend.disabled = true;
  ui.photoSend.textContent = "Envoi…";
  const fields = { pseudo, lat: postGps?.lat ?? null, lng: postGps?.lng ?? null };
  photoQueue
    .send(site.url, p.blob, mediaName("jpg"), fields, p.at)
    .then((r) => {
      ui.photoVideo.pause();
      ui.photo.hidden = true;
      if (gpuLost) window.setTimeout(() => location.reload(), 2500);
      toast(
        r === "queued"
          ? say("Pas de réseau : la photo reste sur le téléphone, elle partira toute seule", "Pas de réseau : photo gardée sur le téléphone, elle sera envoyée automatiquement.")
          : say(`Photo publiée sur ${site.name} !`, "Photo partagée sur la carte !"),
      );
    })
    .catch((e: unknown) => {
      ui.photoSend.disabled = false;
      ui.photoSend.textContent = "Publier";
      toast(e instanceof Error && e.message ? `Publication impossible : ${e.message}` : "Publication impossible");
    });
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
      hint(
        cameraError(e)
          ? "Caméra indisponible : autorisez-la, ou ouvrez cette page sur un téléphone"
          : e instanceof TargetsUnreadable
            ? "Les images à reconnaître ne se chargent pas : réessayez plus tard"
            : "La reconnaissance d'image ne démarre pas : rechargez la page",
      );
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
function closed(text: string, retry = false): void {
  ui.mode.textContent = fr(text);
  ui.start.hidden = true;
  if (retry && !document.getElementById("retry")) {
    // Réseau coupé : on recharge la page plutôt que de reprendre à mi-chemin (même lien, mêmes paramètres).
    const b = document.createElement("button");
    b.id = "retry";
    b.type = "button";
    b.textContent = "Réessayer";
    b.addEventListener("click", () => location.reload());
    ui.start.after(b);
  }
  // Ouvert depuis le catalogue : le chemin du retour reste proposé.
  if (READER_BACK) ui.readerBack.hidden = false;
}

/**
 * Liste des projets de la cible (projects.json, ou catalog.json sur une cible publiée avant la 0.38). `base` : la
 * racine de la cible, relative à la page.
 */
async function fetchTargetList(base: string): Promise<Response> {
  const res = await fetch(`${base}projects.json`, { cache: "no-store" });
  return !res.ok ? fetch(`${base}catalog.json`, { cache: "no-store" }) : res;
}

/** Le projet `id` est-il publié (liste des projets à la racine de la cible) ? Sans liste lisible, on l'ouvre. */
async function publishedHere(id: string): Promise<boolean> {
  try {
    const res = await fetchTargetList("../../");
    if (!res.ok) return true;
    const raw: unknown = await res.json();
    const list = arr(typeof raw === "object" && raw !== null ? Reflect.get(raw, "projects") : null);
    const entry = list.find((o: unknown) => typeof o === "object" && o !== null && Reflect.get(o, "id") === id);
    return typeof entry === "object" && entry !== null && Reflect.get(entry, "published") !== false;
  } catch {
    return true;
  }
}

/**
 * Lecteur unique : dossier du projet, adresse complète terminée par « / ». Avec un catalogue, il la demande au catalogue
 * (?p=<id>) ; sans, il la prend dans le lien (?src=). Sinon, le message à afficher.
 */
async function readerSource(): Promise<string | { closed: string }> {
  const params = new URLSearchParams(location.search);
  const catalogue = meta("ar-catalogue");
  if (!catalogue) return projectDir(params.get("src") ?? "") ?? { closed: "Aucune expérience à ouvrir : ce lien est incomplet." };
  const id = params.get("p") ?? "";
  if (!/^[a-z0-9]{10}$/.test(id)) return { closed: "Aucune expérience à ouvrir : ce lien est incomplet." };
  let res: Response;
  try {
    // Paramètre unique : un cache devant le catalogue ne doit pas rouvrir un projet masqué.
    res = await fetch(`${catalogue}projects/${id}?_=${Date.now().toString(36)}`, { cache: "no-store" });
  } catch {
    return { closed: "Le catalogue ne répond pas : réessayez dans un moment." };
  }
  if (res.status === 404 || res.status === 410) return { closed: "Cette expérience n'est pas (ou plus) dans le catalogue." };
  if (!res.ok) return { closed: "Le catalogue ne répond pas : réessayez dans un moment." };
  const raw: unknown = await res.json().catch(() => null);
  const url: unknown = typeof raw === "object" && raw !== null ? Reflect.get(raw, "url") : null;
  return (typeof url === "string" ? projectDir(url) : null) ?? { closed: "Le catalogue a donné une adresse illisible pour cette expérience." };
}

/** Adresse du dossier d'un projet, terminée par « / » ; en https (http seulement si le lecteur l'est aussi, en développement). */
function projectDir(src: string): string | null {
  try {
    const u = new URL(src);
    if (u.protocol !== "https:" && !(u.protocol === "http:" && location.protocol === "http:")) return null;
    u.search = "";
    u.hash = "";
    if (u.pathname.endsWith("/index.html")) u.pathname = u.pathname.slice(0, -"index.html".length);
    if (u.pathname.endsWith("/scene.json")) u.pathname = u.pathname.slice(0, -"scene.json".length);
    if (!u.pathname.endsWith("/")) u.pathname += "/";
    return u.href;
  } catch {
    return null;
  }
}

async function mainProject(): Promise<void> {
  if (READER_BACK) {
    // Projet ouvert depuis le lecteur : les autres projets du catalogue restent à un geste (page et barre du haut).
    // Le lien vers le catalogue n'apparaît qu'une fois le projet lu (il est remplacé pour un projet venu d'un site) : pas
    // d'ancien bouton ni d'ancien texte le temps du chargement (demande de Rudy).
    ui.readerBack.href = READER_BACK;
    ui.title.textContent = "";
    // Nom du lecteur plutôt que « Accueil » : le visiteur sait qu'il quitte l'expérience pour le catalogue du lecteur.
    ui.home.textContent = `‹ ${READER_NAME || "Accueil"}`;
    ui.home.hidden = false;
    ui.home.addEventListener("click", (e) => {
      e.stopPropagation();
      location.assign(READER_BACK);
    });
  }
  if (PAGE === "test") {
    const until = Date.parse(meta("ar-expires"));
    if (Number.isFinite(until) && until < Date.now()) return closed("Ce lien de test a expiré. Demandez un nouveau QR code à la personne qui a créé l'expérience.");
  }
  if (PAGE === "project" && !(await publishedHere(meta("ar-id")))) return closed("Cette expérience n'est pas (ou plus) publiée.");
  const dir = READER ? await readerSource() : "";
  if (typeof dir !== "string") return closed(dir.closed);
  let doc: Doc;
  try {
    doc = await loadDoc(dir);
  } catch (e) {
    if (e instanceof Refused) return closed(e.message);
    if (e instanceof Offline) return closed("Connexion impossible : vérifiez votre réseau, puis réessayez.", true);
    if (READER) return closed("Impossible de lire cette expérience : elle n'est plus en ligne, ou son hébergeur n'autorise pas sa lecture depuis ce lecteur.");
    ui.mode.textContent = "Impossible de lire la scène (scene.json). Ouvrez cette page depuis un serveur web.";
    return;
  }
  setProject(dir, doc);
  const p = doc.project;
  // Scène d'ouverture : la première, ou celle que demande l'adresse (?scene=) ; « Recommencer » y ramène.
  const at = sceneParam(p);
  entryIndex = at;
  buildSceneMenu(p);
  setBackLink(p);
  // Projet qui a son propre bouton de retour (vers son site) : un seul retour dans la barre, pour ne pas sortir par
  // erreur ; le catalogue reste proposé sur l'écran d'ouverture (« ‹ Toutes les expériences »).
  // Projet venu d'un site (bouton de retour) : l'écran d'ouverture tutoie, comme ce site (demande de Rudy).
  tu = p.viewer?.back !== undefined;
  if (tu) {
    ui.start.textContent = "Active l'expérience AR";
    ui.restart.setAttribute("aria-label", "Réinitialiser");
    ui.restart.title = "Réinitialiser";
    const label = ui.restart.querySelector(".bar__label");
    if (label) label.textContent = "Réinitialiser";
  }
  if (p.viewer?.back) {
    ui.home.hidden = true;
    // Visiteur venu d'un site : l'écran d'ouverture dit avec quoi la sculpture est faite et mène au catalogue
    // (formulation de Rudy, 2 décembre).
    if (READER_BACK) ui.readerBack.hidden = true;
    // Venu du lecteur, le visiteur connaît déjà le catalogue : le retour en haut à gauche y mène, pas de phrase en plus.
    if (READER_BACK && !FROM_READER) {
      const a = document.createElement("a");
      a.href = READER_BACK;
      a.textContent = "toutes les expériences";
      ui.madeWith.replaceChildren(`Sculptures réalisées avec ${READER_TITLE || "ce lecteur"},`, document.createElement("br"), "découvre ", a, ".");
      // Placée dans l'écran d'ouverture lui-même (pas dans la colonne centrale) ; montrée avec le bouton, une fois tout
      // chargé, pour ne pas chevaucher « Chargement… ».
      ui.overlay.append(ui.madeWith);
      ui.madeWith.classList.add("is-floating");
      window.addEventListener("resize", placeMadeWith);
    }
    // Même voix que le reste de l'écran d'ouverture et que le site du projet : le tutoiement.
    if (READER_BACK) ui.allow.textContent = fr("Autorise l'accès à la caméra\net aux mouvements du téléphone\nsi on te le demande.");
  }
  await loadScene(at);
  // Quick Look ne connaît que la première scène.
  const quicklook = at === 0 ? doc.quicklook : null;
  const geo = geoOfScene(p.scenes[at], p.name);
  // Quick Look pose la scène n'importe où : pas pour une scène qui doit apparaître sur place.
  const canQuickLook = quicklook !== null && !geo && document.createElement("a").relList.supports("ar");
  const imageFirst = p.scenes[at]?.anchor === "Image" && projectTargets(p).length > 0;
  const first = p.scenes[at];
  const fixed = first !== undefined && isFixedView(first);
  const { xrOk, mobile } = await detect();
  ui.mode.textContent = fr(
    geo
    ? mobile
      ? "Réalité augmentée sur place : rendez-vous au lieu de l'expérience, le téléphone vous guide."
      : "Cette expérience apparaît sur place : ouvrez ce lien sur un téléphone, au lieu indiqué (ici, vue 3D)."
    : imageFirst
      ? mobile
        ? "Réalité augmentée : visez l'image avec votre téléphone."
        : "Visez l'image avec la caméra (ou ouvrez ce lien sur un téléphone)."
      : mobile
        ? fixed
          ? tu
            ? "Touche l'écran pour poser la scène devant toi,\npuis regarde autour en tournant le téléphone."
            : "Touchez l'écran pour poser la scène devant vous,\npuis regardez autour en tournant le téléphone."
          : tu
            ? "Vise le sol et touche l'écran\npour y poser la scène."
            : "Visez le sol et touchez l'écran\npour y poser la scène."
        : "Vue 3D interactive (ouvrez ce lien sur un téléphone pour la réalité augmentée).",
  );
  if (tu && !mobile) {
    // Ordinateur, projet venu d'un site : la page du site a déjà tout dit (« … voici tout de même un aperçu 3D ») ;
    // seul reste le bouton de l'ancienne page AR, et la phrase vers le catalogue (demande de Rudy).
    ui.mode.textContent = "";
    ui.mode.hidden = true;
    ui.start.textContent = "Prévisualisation 3D (desktop)";
    // Comme le bouton de l'ancienne page : petites capitales espacées, couleurs inversées au survol (thème).
    ui.start.classList.add("is-cta");
  }
  // Textes définitifs en place : bouton, phrase sur la caméra, lien vers le catalogue apparaissent ensemble.
  ui.allow.hidden = tu && !mobile;
  if (READER_BACK && !p.viewer?.back) ui.readerBack.hidden = false;
  ui.start.hidden = false;
  ui.start.disabled = false;
  if (ui.madeWith.classList.contains("is-floating")) ui.madeWith.hidden = false;
  placeMadeWith();
  // Police du thème arrivée après coup : les textes au-dessus changent de hauteur.
  void document.fonts.ready.then(placeMadeWith);
  if (!imageFirst && !fixed) preload8w({ xrOk, mobile });
  if (SHOW_QUICKLOOK && canQuickLook && !imageFirst && !xrOk && quicklook) {
    // iPhone : le suivi du sol (8th Wall) joue les comportements ; Quick Look (AR d'Apple, scène fixe) reste proposé.
    ui.quicklook.textContent = "Version simple (Quick Look)";
    ui.quicklook.hidden = false;
    ui.quicklook.addEventListener("click", () => openQuickLook(`${base}${quicklook}`));
  }

  if (new URLSearchParams(location.search).has("vue3d")) {
    ui.overlay.style.display = "none";
    start3d();
    renderer.setAnimationLoop(frame);
    return;
  }
  ui.start.addEventListener("click", () => {
    ui.overlay.style.display = "none";
    run(imageFirst ? startImage(projectTargets(p)) : startWorld({ xrOk, mobile }, fixed));
    if (!imageFirst) startGeo(geo);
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
  /** Scène « World » en « Point de vue fixe » : caméra + gyroscope au lieu du suivi du sol. */
  fixed: boolean;
  /** Images repères : scène, fichier de suivi (.mind) et image elle-même (absente des projets publiés avant la 0.28). */
  images: { scene: number; target: string; image: string | null }[];
  /** Scène « World » géolocalisée : son lieu, son rayon et son orientation. */
  geo: { at: [number, number]; radius: number; heading: number } | null;
  /** Auteurs, année et promo du cartel (« Léa et Tom · 2026 · MMI2 ») ; "" sans cartel. */
  byline: string;
}

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function parseTargetList(raw: unknown): Entry[] {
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
      return typeof scene === "number" && target ? [{ scene, target, image: str(i, "image") }] : [];
    });
    // Projet désactivé dans le tableau de bord de l'éditeur : ni reconnu, ni listé.
    if (Reflect.get(o, "published") === false) return [];
    // Page de scan : seulement les projets de son template (le template par défaut). Projet publié avant la 0.36 :
    // template inconnu, il reste montré jusqu'à sa prochaine publication.
    const template = str(o, "template");
    if (SCAN_TEMPLATE && template && template !== SCAN_TEMPLATE) return [];
    const g: unknown = Reflect.get(o, "geo");
    const num = (k: string): number | null => {
      const v: unknown = typeof g === "object" && g !== null ? Reflect.get(g, k) : null;
      return typeof v === "number" && Number.isFinite(v) ? v : null;
    };
    const lat = num("lat");
    const lng = num("lng");
    const geo = lat !== null && lng !== null ? { at: [lat, lng] satisfies [number, number], radius: num("radius") ?? 30, heading: num("heading") ?? 0 } : null;
    const byline = cardByline(parseCard(Reflect.get(o, "card")));
    // Chemins relatifs à la page de scan (racine de la cible).
    return [{ id, name: str(o, "name") ?? "Expérience AR", dir, thumb, world: typeof world === "number" ? world : null, quicklook: Reflect.get(o, "quicklook") === true && !geo, fixed: Reflect.get(o, "fixed") === true, images, geo, byline }];
  });
}

/** Adresse https (http seulement si le lecteur l'est aussi, en développement) ; null sinon. */
function webUrl(v: unknown): string | null {
  if (typeof v !== "string") return null;
  return v.startsWith("https://") || (v.startsWith("http://") && location.protocol === "http:") ? v : null;
}

/**
 * Projets d'une page de la liste du catalogue (docs/catalogue.md, « Projet ») : adresses complètes, chez l'hébergeur de
 * chaque projet. Les images repères et la scène « World » viennent du catalogue (plugin 1.2.0), qui les lit dans
 * scene.json : le lecteur n'ouvre un projet qu'une fois son image reconnue ou sa carte touchée.
 */
function parseCatalogue(raw: unknown): Entry[] {
  const list = arr(typeof raw === "object" && raw !== null ? Reflect.get(raw, "projects") : null);
  const get = (o: unknown, k: string): unknown => (typeof o === "object" && o !== null ? Reflect.get(o, k) : undefined);
  return list.flatMap((o: unknown): Entry[] => {
    const id = get(o, "id");
    const url = get(o, "url");
    const dir = typeof url === "string" ? projectDir(url) : null;
    if (typeof id !== "string" || !dir) return [];
    const images = arr(get(o, "images")).flatMap((i: unknown) => {
      const scene = get(i, "scene");
      const target = webUrl(get(i, "target"));
      return typeof scene === "number" && target ? [{ scene, target, image: webUrl(get(i, "image")) }] : [];
    });
    const w = get(o, "world");
    const ws = get(w, "scene");
    const g = get(w, "geo");
    const num = (k: string): number | null => {
      const v = get(g, k);
      return typeof v === "number" && Number.isFinite(v) ? v : null;
    };
    const lat = num("lat");
    const lng = num("lng");
    const geo = lat !== null && lng !== null ? { at: [lat, lng] satisfies [number, number], radius: num("radius") ?? 30, heading: num("heading") ?? 0 } : null;
    const name = get(o, "name");
    return [
      {
        id,
        name: typeof name === "string" && name ? name : "Expérience AR",
        dir,
        thumb: webUrl(get(o, "thumb")),
        world: typeof ws === "number" ? ws : null,
        quicklook: get(w, "quicklook") === true && !geo,
        fixed: get(w, "fixed") === true,
        images,
        geo,
        byline: cardByline(parseCard(get(o, "card"))),
      },
    ];
  });
}

/** Année demandée dans le lien du lecteur (?annee=2026, pour une exposition) ; null : tout le catalogue. */
function readerYear(): number | null {
  const y = new URLSearchParams(location.search).get("annee") ?? "";
  return /^\d{4}$/.test(y) && Number(y) >= 1990 && Number(y) <= 2100 ? Number(y) : null;
}

/** Tous les projets montrés par le catalogue du lecteur (ou ceux d'une année), 100 par page, 2 000 au plus. */
async function catalogueEntries(year: number | null): Promise<Entry[]> {
  const catalogue = meta("ar-catalogue");
  const out: Entry[] = [];
  for (let page = 1; page <= 20; page++) {
    const q = new URLSearchParams({ per_page: "100", page: String(page), _: Date.now().toString(36) });
    if (year !== null) q.set("year", String(year));
    const res = await fetch(`${catalogue}projects?${q.toString()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const raw: unknown = await res.json();
    const n = arr(typeof raw === "object" && raw !== null ? Reflect.get(raw, "projects") : null).length;
    out.push(...parseCatalogue(raw));
    const total: unknown = typeof raw === "object" && raw !== null ? Reflect.get(raw, "total") : null;
    if (n < 100 || (typeof total === "number" && page * 100 >= total)) break;
  }
  return out;
}

let worldEntries: Entry[] = [];
/** Distance affichée sous chaque projet géolocalisé de la liste « World ». */
const distLabels = new Map<string, HTMLSpanElement>();
let worldSorted = false;

function updateDistances(): void {
  const fix = geoFix;
  for (const e of worldEntries) {
    const label = distLabels.get(e.id);
    if (!label || !e.geo) continue;
    if (!fix) {
      label.textContent = geoError ? "Sur place" : "Sur place · recherche de votre position…";
      continue;
    }
    const d = distanceM(fix.at, e.geo.at);
    label.textContent = isNear(d, e.geo.radius, fix.accuracy) ? "Sur place · vous y êtes" : `Sur place · à ${formatDistance(d)}, vers le ${direction(bearingDeg(fix.at, e.geo.at)).name}`;
  }
  // Au premier relevé : les expériences géolocalisées les plus proches d'abord.
  if (fix && !worldSorted) {
    worldSorted = true;
    const dist = (e: Entry): number => (e.geo ? distanceM(fix.at, e.geo.at) : Infinity);
    worldEntries = [...worldEntries].sort((a, b) => dist(a) - dist(b));
    if (ui.list.style.display === "flex") renderList();
  }
}
let device: Device = { xrOk: false, mobile: false };

function showList(): void {
  renderList();
  preload8w(device);
  if (worldEntries.some((e) => e.geo)) {
    geoListeners.add(updateDistances);
    startGeoWatch();
  }
  ui.overlay.style.display = "none";
  ui.list.style.display = "flex";
  hint("");
}

/** iPhone/iPad sans WebXR : Quick Look (AR d'Apple, sans comportements) proposé en second choix. */
const quickLookFirst = (): boolean => SHOW_QUICKLOOK && !device.xrOk && document.createElement("a").relList.supports("ar");

function renderList(): void {
  const ql = quickLookFirst();
  distLabels.clear();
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
      if (e.byline) {
        const by = document.createElement("span");
        by.className = "card__by";
        by.textContent = e.byline;
        b.appendChild(by);
      }
      if (e.geo) {
        const dist = document.createElement("span");
        dist.className = "card__dist";
        distLabels.set(e.id, dist);
        b.appendChild(dist);
      }
      card.appendChild(b);
      b.addEventListener("click", () => openWorld(e));
      if (ql && e.quicklook) {
        // Comme sur la page d'un projet : Quick Look (AR d'Apple, sans comportements) en second choix.
        const alt = document.createElement("button");
        alt.type = "button";
        alt.className = "card__alt";
        alt.textContent = "Version simple (Quick Look)";
        alt.addEventListener("click", () => openQuickLook(`${e.dir}scene.usdz`));
        card.appendChild(alt);
      }
      return card;
    }),
  );
  updateDistances();
}

/** Ouvre un projet de la liste « World » (sans recharger la page : on peut passer d'un projet à l'autre). */
function openWorld(e: Entry): void {
  if (READER_HOME) {
    // Lecteur d'un catalogue : la page du projet (?p=), la même que celle où mène le site du projet (menu des scènes,
    // retour vers le site, photos…), et non une ouverture allégée ici (demande de Rudy, 3 décembre).
    const q = new URLSearchParams(location.search);
    q.set("p", e.id);
    // Le projet saura que le visiteur vient du lecteur : son bouton de retour y ramène (et non vers le site du projet).
    q.set("via", "lecteur");
    location.assign(`${location.pathname}?${q.toString()}`);
    return;
  }
  ui.list.style.display = "none";
  geoListeners.delete(updateDistances);
  hint("Chargement…");
  // Le geste du visiteur (toucher la carte) est requis pour WebXR et la caméra : on lance le mode tout de suite.
  const start = mode === "3d" ? Promise.resolve(start3d()) : startWorld(device, e.fixed);
  run(start);
  startGeo(e.geo ? { ...e.geo, name: e.name } : null);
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
  ui.allow.hidden = false;
  const year = READER_HOME ? readerYear() : null;
  // Accueil du lecteur : le titre (nom du lecteur) double le logo du thème quand il y en a un ; il reste pour les
  // lecteurs d'écran.
  if (READER_HOME) document.documentElement.classList.add("is-reader-home");
  if (!READER_HOME) {
    ui.title.textContent = "Scanner";
    document.title = "Scanner";
  }
  let entries: Entry[];
  try {
    if (READER_HOME) entries = await catalogueEntries(year);
    else {
      const res = await fetchTargetList("");
      if (!res.ok) throw new Error(String(res.status));
      entries = parseTargetList(await res.json());
    }
  } catch {
    ui.mode.textContent = READER_HOME ? "Le catalogue ne répond pas. Vérifiez la connexion puis rechargez la page." : "Impossible de lire la liste des expériences. Vérifiez la connexion puis rechargez la page.";
    return;
  }
  device = await detect();
  const images: ImageTarget[] = entries.flatMap((e) => e.images.map((i) => ({ dir: e.dir, sceneId: i.scene, url: i.target })));
  worldEntries = entries.filter((e) => e.world !== null);
  ui.mode.textContent = device.mobile ? fr("Visez une œuvre imprimée avec « Image », ou posez une expérience autour de vous avec « World ».") : "Ouvrez cette page sur un téléphone pour la réalité augmentée.";
  ui.goImage.disabled = images.length === 0;
  ui.goWorld.disabled = worldEntries.length === 0;
  ui.note.textContent = !images.length && !worldEntries.length ? (year !== null ? `Aucune expérience de ${year} dans le catalogue.` : "Aucune expérience publiée pour l'instant.") : year !== null ? `Expériences de ${year}.` : "";
  ui.choose.hidden = false;
  ui.projects.hidden = false;
  ui.home.hidden = false;

  // Les images à chercher (projets publiés depuis la 0.28 : le catalogue donne l'image elle-même).
  const gallery = entries.flatMap((e) => e.images.flatMap((i) => (i.image ? [{ src: i.image, name: e.name }] : [])));
  ui.goImage.addEventListener("click", () => {
    ui.overlay.style.display = "none";
    ui.projects.hidden = true;
    if (gallery.length) {
      ui.targets.hidden = false;
      ui.bar.style.display = "flex";
    }
    run(startImage(images));
  });
  ui.targets.addEventListener("click", (e) => {
    e.stopPropagation();
    ui.targetCards.replaceChildren(
      ...gallery.map((g) => {
        const fig = document.createElement("figure");
        fig.className = "target";
        const img = document.createElement("img");
        img.src = g.src;
        img.alt = `Image repère de « ${g.name} »`;
        img.loading = "lazy";
        const cap = document.createElement("figcaption");
        cap.textContent = g.name;
        fig.append(img, cap);
        return fig;
      }),
    );
    ui.targetsList.hidden = false;
  });
  ui.targetsBack.addEventListener("click", () => (ui.targetsList.hidden = true));
  ui.targetsList.addEventListener("pointerup", (e) => e.stopPropagation());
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
      if (mode === "camera" || mode === "8w") unplace();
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
