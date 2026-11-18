// Diffusion sur la cible (S3 ou FTP, voir target.ts) : publication des projets, liste catalog.json lue par la page
// de scan, interrupteur « publié », liens de test qui expirent. Tout est décidé ici, dans l'éditeur : le serveur de
// l'appli ne fait que déposer les fichiers.
// Le lecteur (page de scan, viewer.js, chunks/) est déposé à la racine de la cible, une fois par version de l'appli :
// les pages des projets et des tests le chargent depuis là (../../viewer.js).

import { findAsset, type Project } from "../core/model.ts";
import type { AssetUrl } from "../core/views.ts";
import type { ProjectStore } from "../storage/store.ts";
import { putTargetFiles, readTargetFile, removeTargetDir, type PutFile, type TargetSettings } from "./target.ts";
import { buildExport } from "./webar.ts";

export interface CatalogImage {
  scene: number;
  sceneName: string;
  /** Fichier de suivi (.mind), relatif à la racine de la cible. */
  target: string;
  /** Empreinte (SHA-256) de l'image repère : deux scènes sur la même image se gêneraient. */
  hash: string;
}

export interface CatalogEntry {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  /** Dossier du projet, relatif à la racine de la cible (p/<id>/). */
  path: string;
  thumb: string | null;
  /** Première scène posée sur une surface (sol, mur, géolocalisation) : le projet apparaît dans « World ». */
  world: number | null;
  quicklook: boolean;
  images: CatalogImage[];
  /** Interrupteur du tableau de bord : un projet désactivé reste sur la cible mais n'est plus montré ni ouvert. */
  published: boolean;
  /** Projet de l'éditeur d'où vient la publication (clé des projets récents) : relie le tableau de bord au catalogue. */
  source: string;
}

export interface Catalog {
  /** Version du lecteur déposé à la racine (empreinte de ses fichiers). */
  runtime: string;
  projects: CatalogEntry[];
}

const WORLD_ANCHORS = new Set(["Horizontal", "Vertical", "Geo"]);
const o = (v: unknown): object => (typeof v === "object" && v !== null ? v : {});
const str = (x: object, k: string): string => {
  const v: unknown = Reflect.get(x, k);
  return typeof v === "string" ? v : "";
};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function parseCatalog(raw: unknown): Catalog {
  const root = o(raw);
  const projects = arr(Reflect.get(root, "projects")).flatMap((p): CatalogEntry[] => {
    const e = o(p);
    const id = str(e, "id");
    if (!/^[a-z0-9]{10}$/.test(id)) return [];
    const world: unknown = Reflect.get(e, "world");
    const images = arr(Reflect.get(e, "images")).flatMap((i): CatalogImage[] => {
      const x = o(i);
      const scene: unknown = Reflect.get(x, "scene");
      return typeof scene === "number" && str(x, "target") ? [{ scene, sceneName: str(x, "sceneName") || "Scène", target: str(x, "target"), hash: str(x, "hash") }] : [];
    });
    return [
      {
        id,
        name: str(e, "name") || "Expérience AR",
        createdAt: str(e, "createdAt"),
        updatedAt: str(e, "updatedAt"),
        path: `p/${id}/`,
        thumb: str(e, "thumb") || null,
        world: typeof world === "number" ? world : null,
        quicklook: Reflect.get(e, "quicklook") === true,
        images,
        published: Reflect.get(e, "published") !== false,
        source: str(e, "source"),
      },
    ];
  });
  return { runtime: str(root, "runtime"), projects };
}

export async function readCatalog(t: TargetSettings): Promise<Catalog> {
  const blob = await readTargetFile(t, "catalog.json");
  if (!blob) return { runtime: "", projects: [] };
  try {
    return parseCatalog(JSON.parse(await blob.text()));
  } catch {
    throw new Error("La liste des projets (catalog.json) de la cible est illisible.");
  }
}

async function writeCatalog(t: TargetSettings, c: Catalog): Promise<void> {
  c.projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  await putTargetFiles(t, "", [{ path: "catalog.json", data: new Blob([JSON.stringify({ ...c, updatedAt: new Date().toISOString() }, null, 1)], { type: "application/json" }) }]);
}

// ---------- lecteur ----------

async function runtimeFile(name: string): Promise<Blob> {
  const res = await fetch(new URL(`runtime/${name}`, document.baseURI));
  if (!res.ok) throw new Error(`Lecteur WebAR introuvable (${name}) : rechargez l'appli connectée.`);
  return res.blob();
}

async function runtimeList(): Promise<string[]> {
  const raw: unknown = JSON.parse(await (await runtimeFile("files.json")).text());
  return ["core", "tracking"].flatMap((k) => arr(Reflect.get(o(raw), k)).filter((x): x is string => typeof x === "string" && x !== "index.html"));
}

async function sha256(data: Blob | string): Promise<string> {
  const buf = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(await data.arrayBuffer());
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Page du lecteur : `page` dit au lecteur ce qu'il affiche (scan, projet, test) ; `root` mène de la page au lecteur
 * déposé à la racine (« ../../ » pour p/<id>/ et t/<code>/).
 */
export async function playerPage(title: string, page: "scan" | "project" | "test", root: string, meta: Record<string, string> = {}): Promise<Blob> {
  const html = await (await runtimeFile("index.html")).text();
  const tags = Object.entries({ "ar-page": page, ...meta })
    .map(([k, v]) => `<meta name="${k}" content="${escapeHtml(v)}">`)
    .join("");
  const out = html
    .replaceAll("Expérience AR", escapeHtml(title))
    .replace(/src="\.\/viewer\.js"/, `src="${root}viewer.js"`)
    .replace(/<head>/, `<head>${tags}`);
  return new Blob([out], { type: "text/html" });
}

/** Dépose le lecteur et la page de scan à la racine de la cible s'ils datent d'une autre version de l'appli. */
async function ensureRuntime(t: TargetSettings, c: Catalog, onStep?: (msg: string) => void): Promise<boolean> {
  const names = await runtimeList();
  const files: PutFile[] = [{ path: "index.html", data: await playerPage("Scanner", "scan", "./") }];
  for (const n of names) files.push({ path: n, data: await runtimeFile(n) });
  let stamp = "";
  for (const f of files) stamp += await sha256(f.data);
  stamp = (await sha256(stamp)).slice(0, 16);
  if (c.runtime === stamp) return false;
  onStep?.("Envoi du lecteur et de la page de scan…");
  await putTargetFiles(t, "", files);
  c.runtime = stamp;
  return true;
}

// ---------- projets ----------

const randomId = (n: number): string => {
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789";
  return [...crypto.getRandomValues(new Uint8Array(n))].map((b) => abc[b % abc.length] ?? "a").join("");
};

export interface PublishOptions {
  project: Project;
  store: ProjectStore;
  assetUrl: AssetUrl;
  /** Aperçu montré dans la liste « World » de la page de scan. */
  thumb: Blob | null;
  /** Clé du projet dans les projets récents de l'éditeur. */
  source: string;
  onStep?: (msg: string) => void;
}

export interface PublishResult {
  id: string;
  updatedAt: string;
  images: number;
  world: boolean;
  warnings: string[];
}

/**
 * Publie le projet (ou le met à jour, sous le même identifiant) : ses fichiers sous p/<id>/, puis son entrée dans
 * catalog.json. Les médias retirés du projet depuis la dernière publication sont effacés de la cible.
 */
export async function publishProject(t: TargetSettings, opts: PublishOptions): Promise<PublishResult> {
  const p = opts.project;
  const step = opts.onStep;
  step?.("Lecture de la liste des projets publiés…");
  const cat = await readCatalog(t);
  const { files } = await buildExport(p, opts.store, { assetUrl: opts.assetUrl, quickLook: true, onStep: step });
  const keep: PutFile[] = files.filter((f) => f.path === "scene.json" || f.path === "scene.usdz" || f.path.startsWith("assets/"));
  if (opts.thumb) keep.push({ path: "thumb.jpg", data: opts.thumb });

  let id = p.publish.server_id ?? "";
  if (!/^[a-z0-9]{10}$/.test(id)) id = "";
  const prev = cat.projects.find((e) => e.id === id);
  if (!id) id = randomId(10);
  keep.push({ path: "index.html", data: await playerPage(p.name, "project", "../../", { "ar-id": id }) });

  // Ce que la page de scan doit savoir : la scène « World » et les images repères.
  const warnings: string[] = [];
  const world = p.scenes.find((s) => WORLD_ANCHORS.has(s.anchor))?.id ?? null;
  const byPath = new Map(keep.map((f) => [f.path, f.data]));
  const images: CatalogImage[] = [];
  for (const s of p.scenes) {
    if (s.anchor !== "Image") continue;
    const a = findAsset(p, s.anchor_image);
    const img = a ? byPath.get(`assets/${a.file}`) : undefined;
    if (!a?.target || !img || !byPath.has(`assets/${a.target}`)) {
      warnings.push(`La scène « ${s.name} » est ancrée sur une image sans suivi préparé : elle ne sera pas reconnue.`);
      continue;
    }
    images.push({ scene: s.id, sceneName: s.name, target: `p/${id}/assets/${encodeURIComponent(a.target)}`, hash: await sha256(img) });
  }
  const seen = new Map<string, string>();
  for (const im of images) {
    const other = seen.get(im.hash);
    if (other) warnings.push(`Les scènes « ${other} » et « ${im.sceneName} » utilisent la même image repère : seule l'une des deux sera reconnue.`);
    else seen.set(im.hash, im.sceneName);
  }
  for (const e of cat.projects) {
    if (e.id === id || !e.published) continue;
    for (const im of e.images) {
      const mine = images.find((x) => x.hash === im.hash);
      if (mine) warnings.push(`L'image repère de « ${mine.sceneName} » est déjà utilisée par « ${e.name} » (scène « ${im.sceneName} ») : seule l'une des deux sera reconnue.`);
    }
  }

  await ensureRuntime(t, cat, step);
  const total = keep.reduce((n, f) => n + f.data.size, 0);
  step?.(`Envoi du projet (${(total / 1024 / 1024).toFixed(1).replace(".", ",")} Mo)…`);
  await putTargetFiles(t, `p/${id}`, keep, true);

  const now = new Date().toISOString();
  const entry: CatalogEntry = {
    id,
    name: p.name,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
    path: `p/${id}/`,
    thumb: opts.thumb ? `p/${id}/thumb.jpg` : null,
    world,
    quicklook: world !== null && byPath.has("scene.usdz"),
    images,
    published: true,
    source: opts.source,
  };
  cat.projects = [entry, ...cat.projects.filter((e) => e.id !== id)];
  step?.("Mise à jour de la liste des projets…");
  await writeCatalog(t, cat);
  return { id, updatedAt: now, images: images.length, world: world !== null, warnings };
}

/** Interrupteur « publié » : le projet reste sur la cible, mais la page de scan et son lien direct ne l'ouvrent plus. */
export async function setPublished(t: TargetSettings, id: string, on: boolean): Promise<void> {
  const cat = await readCatalog(t);
  const e = cat.projects.find((x) => x.id === id);
  if (!e) throw new Error("Ce projet n'est plus sur la cible de diffusion : publiez-le à nouveau.");
  e.published = on;
  // Le lecteur déposé doit savoir lire l'interrupteur.
  await ensureRuntime(t, cat);
  await writeCatalog(t, cat);
}

/** Retire complètement un projet de la cible (fichiers et entrée du catalogue). */
export async function removeProject(t: TargetSettings, id: string): Promise<void> {
  const cat = await readCatalog(t);
  cat.projects = cat.projects.filter((e) => e.id !== id);
  await writeCatalog(t, cat);
  await removeTargetDir(t, `p/${id}`);
}

// ---------- liens de test ----------

export interface TestOptions {
  project: Project;
  store: ProjectStore;
  assetUrl: AssetUrl;
  /** Durée de validité, en secondes. */
  ttl: number;
  onStep?: (msg: string) => void;
}

/**
 * Dépose un test sous t/<code>/, valable `ttl` secondes : sa page affiche « expiré » ensuite. Les tests expirés sont
 * effacés de la cible à l'envoi suivant (tests.json les liste).
 */
export async function sendTest(t: TargetSettings, opts: TestOptions): Promise<{ path: string; expiresAt: string; size: number }> {
  const step = opts.onStep;
  step?.("Lecture de la cible…");
  const cat = await readCatalog(t);
  const listBlob = await readTargetFile(t, "tests.json");
  const now = Date.now();
  let tests: { code: string; expiresAt: string }[] = [];
  try {
    tests = listBlob
      ? arr(Reflect.get(o(JSON.parse(await listBlob.text())), "tests")).flatMap((x) => {
          const code = str(o(x), "code");
          const expiresAt = str(o(x), "expiresAt");
          return /^[a-z0-9]{8}$/.test(code) && expiresAt ? [{ code, expiresAt }] : [];
        })
      : [];
  } catch {
    tests = [];
  }
  const { files } = await buildExport(opts.project, opts.store, { assetUrl: opts.assetUrl, quickLook: true, onStep: step });
  const keep: PutFile[] = files.filter((f) => f.path === "scene.json" || f.path === "scene.usdz" || f.path.startsWith("assets/"));
  const code = randomId(8);
  const expiresAt = new Date(now + opts.ttl * 1000).toISOString();
  keep.push({ path: "index.html", data: await playerPage(opts.project.name, "test", "../../", { "ar-expires": expiresAt }) });
  if (await ensureRuntime(t, cat, step)) await writeCatalog(t, cat);
  const size = keep.reduce((n, f) => n + f.data.size, 0);
  step?.(`Envoi (${(size / 1024 / 1024).toFixed(1).replace(".", ",")} Mo)…`);
  await putTargetFiles(t, `t/${code}`, keep);
  const expired = tests.filter((x) => Date.parse(x.expiresAt) < now);
  const live = tests.filter((x) => Date.parse(x.expiresAt) >= now);
  await putTargetFiles(t, "", [{ path: "tests.json", data: new Blob([JSON.stringify({ tests: [...live, { code, expiresAt }] })], { type: "application/json" }) }]);
  for (const x of expired) {
    step?.("Effacement des tests expirés…");
    await removeTargetDir(t, `t/${x.code}`).catch((e: unknown) => console.warn("test expiré", x.code, e));
  }
  return { path: `t/${code}/`, expiresAt, size };
}
