// Diffusion sur la cible (bucket S3 ou FTP réglés sur ce poste, voir target.ts) : publication des projets, liste
// projects.json lue par la page de scan (et par le catalogue du template : interrupteur « publié »), inscription au
// catalogue du template après chaque envoi (docs/catalogue.md). Les liens de test, eux, restent sur le serveur de l'appli (10 minutes, TestDialog.tsx).
// Tout est décidé ici, dans l'éditeur : le serveur de l'appli ne fait que déposer les fichiers.
// Le lecteur (page de scan, viewer.js, chunks/) est déposé à la racine de la cible, une fois par version de l'appli :
// les pages des projets le chargent depuis là (../../viewer.js).

import { megabytes } from "./archive.ts";
import { projectWeightError } from "./weight.ts";
import { parseCard, type ProjectCard, publicCard } from "../core/card.ts";
import { type CatalogueAnswer, requestListing } from "./catalogue.ts";
import { findAsset, geoHeading, geoRadius, isFixedView, type Project } from "../core/model.ts";
import type { AssetUrl } from "../core/views.ts";
import type { ProjectStore } from "../storage/store.ts";
import { DEFAULT_THEME, projectTheme, type ThemeManifest, themePage } from "../sdk/themes.ts";
import { LEGACY_TARGET_LIST, publicBase, putTargetFiles, readTargetFile, removeTargetDir, type PutFile, TARGET_LIST, type TargetSettings } from "./target.ts";
import { buildExport, runtimeList as filesOf, runtimeThemes } from "./webar.ts";

export interface TargetImage {
  scene: number;
  sceneName: string;
  /** Fichier de suivi (.mind), relatif à la racine de la cible. */
  target: string;
  /** Empreinte (SHA-256) de l'image repère : deux scènes sur la même image se gêneraient. */
  hash: string;
  /** L'image repère elle-même, relative à la racine : la page de scan la montre dans « Images à chercher ». */
  image?: string;
}

export interface TargetEntry {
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
  /** Scène « World » en « Point de vue fixe » : la liste « World » l'ouvre avec la caméra et le gyroscope. */
  fixed: boolean;
  /** Scène « World » géolocalisée : lieu, rayon d'apparition (m) et orientation (degrés depuis le nord). */
  geo: { lat: number; lng: number; radius: number; heading: number } | null;
  images: TargetImage[];
  /** Interrupteur du tableau de bord : un projet désactivé reste sur la cible mais n'est plus montré ni ouvert. */
  published: boolean;
  /** Projet de l'éditeur d'où vient la publication (clé des projets récents) : relie le tableau de bord au catalogue. */
  source: string;
  /** Cartel public (auteurs, année, promo, liens ; sans la description ni les crédits) : liste « World », annuaire. */
  card?: ProjectCard;
  /**
   * Template du projet (absent avant la 0.36) : la page de scan ne montre que ceux du template par défaut, et le
   * catalogue du template est prévenu quand le projet est masqué ou retiré.
   */
  template?: string;
}

export interface TargetList {
  /** Version du lecteur déposé à la racine (empreinte de ses fichiers). */
  runtime: string;
  projects: TargetEntry[];
}

const WORLD_ANCHORS = new Set(["Horizontal", "Vertical", "Geo"]);
const o = (v: unknown): object => (typeof v === "object" && v !== null ? v : {});
const str = (x: object, k: string): string => {
  const v: unknown = Reflect.get(x, k);
  return typeof v === "string" ? v : "";
};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function parseTargetList(raw: unknown): TargetList {
  const root = o(raw);
  const projects = arr(Reflect.get(root, "projects")).flatMap((p): TargetEntry[] => {
    const e = o(p);
    const id = str(e, "id");
    if (!/^[a-z0-9]{10}$/.test(id)) return [];
    const world: unknown = Reflect.get(e, "world");
    const g = o(Reflect.get(e, "geo"));
    const gn = (k: string): number | null => {
      const v: unknown = Reflect.get(g, k);
      return typeof v === "number" && Number.isFinite(v) ? v : null;
    };
    const lat = gn("lat");
    const lng = gn("lng");
    const images = arr(Reflect.get(e, "images")).flatMap((i): TargetImage[] => {
      const x = o(i);
      const scene: unknown = Reflect.get(x, "scene");
      const image = str(x, "image");
      return typeof scene === "number" && str(x, "target") ? [{ scene, sceneName: str(x, "sceneName") || "Scène", target: str(x, "target"), hash: str(x, "hash"), ...(image ? { image } : {}) }] : [];
    });
    const card = parseCard(Reflect.get(e, "card"));
    const template = str(e, "template");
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
        fixed: Reflect.get(e, "fixed") === true,
        geo: lat !== null && lng !== null ? { lat, lng, radius: gn("radius") ?? 30, heading: gn("heading") ?? 0 } : null,
        images,
        published: Reflect.get(e, "published") !== false,
        source: str(e, "source"),
        ...(card ? { card } : {}),
        ...(template ? { template } : {}),
      },
    ];
  });
  return { runtime: str(root, "runtime"), projects };
}

export async function readTargetList(t: TargetSettings): Promise<TargetList> {
  const blob = (await readTargetFile(t, TARGET_LIST)) ?? (await readTargetFile(t, LEGACY_TARGET_LIST));
  if (!blob) return { runtime: "", projects: [] };
  try {
    return parseTargetList(JSON.parse(await blob.text()));
  } catch {
    throw new Error(`La liste des projets (${TARGET_LIST}) de la cible est illisible.`);
  }
}

async function writeTargetList(t: TargetSettings, c: TargetList): Promise<void> {
  c.projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  await putTargetFiles(t, "", [{ path: TARGET_LIST, data: new Blob([JSON.stringify({ ...c, updatedAt: new Date().toISOString() }, null, 1)], { type: "application/json" }) }]);
}

// ---------- lecteur ----------

async function runtimeFile(name: string): Promise<Blob> {
  const res = await fetch(new URL(`runtime/${name}`, document.baseURI));
  if (!res.ok) throw new Error(`Lecteur WebAR introuvable (${name}) : rechargez l'appli connectée.`);
  return res.blob();
}

async function runtimeList(): Promise<string[]> {
  const raw: unknown = JSON.parse(await (await runtimeFile("files.json")).text());
  // À la racine de la cible : le lecteur et tous les thèmes (chaque projet de la page de scan garde le sien).
  const all = [...filesOf(raw, "core"), ...filesOf(raw, "tracking"), ...Object.values(runtimeThemes(raw)).flat()];
  return [...new Set(all)].filter((x) => x !== "index.html");
}

async function sha256(data: Blob | string): Promise<string> {
  const buf = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(await data.arrayBuffer());
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Page du lecteur : `page` dit au lecteur ce qu'il affiche (scan ou projet) ; `root` mène de la page au lecteur
 * déposé à la racine (« ../../ » pour p/<id>/). `og` : aperçu du lien partagé (titre, miniature), lu par les messageries
 * et les réseaux sociaux.
 */
export async function playerPage(title: string, page: "scan" | "project", root: string, meta: Record<string, string> = {}, og: Record<string, string> = {}, theme?: ThemeManifest): Promise<Blob> {
  const html = await (await runtimeFile("index.html")).text();
  // ar-root : chemin du lecteur, lu par la page pour charger son thème (src/viewer/index.html).
  const tags =
    Object.entries({ "ar-page": page, "ar-root": root, ...meta })
      .map(([k, v]) => `<meta name="${k}" content="${escapeHtml(v)}">`)
      .join("") +
    Object.entries(og)
      .map(([k, v]) => `<meta property="${k}" content="${escapeHtml(v)}">`)
      .join("");
  const out = themePage(html, theme)
    .replaceAll("Expérience AR", escapeHtml(title))
    .replace(/src="\.\/viewer\.js"/, `src="${root}viewer.js"`)
    .replace(/<head>/, `<head>${tags}`);
  return new Blob([out], { type: "text/html" });
}

/**
 * Dépose le lecteur et la page de scan à la racine de la cible s'ils datent d'une autre version de l'appli. La page de
 * scan appartient au template par défaut (le template ouvert, sans catalogue) : à ses couleurs, elle ne montre que ses
 * projets (meta ar-template). Les templates avec catalogue ont leur lecteur (docs/catalogue.md).
 */
async function ensureRuntime(t: TargetSettings, c: TargetList, onStep?: (msg: string) => void): Promise<boolean> {
  const names = await runtimeList();
  const files: PutFile[] = [{ path: "index.html", data: await playerPage("Scanner", "scan", "./", { "ar-template": DEFAULT_THEME.id }, {}, DEFAULT_THEME) }];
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

// ---------- .htaccess (hébergement FTP) ----------

/**
 * Fichier .htaccess déposé à la racine d'une cible FTP (serveur Apache) : autorise le lecteur du template et le
 * catalogue à lire les projets (CORS), donne leur type aux modèles 3D (Quick Look). Même contenu que dans Aide › Publier.
 */
export const HTACCESS = `# Déposé par l'éditeur AR : lecture des projets depuis le lecteur et le catalogue du template (CORS),
# types des modèles 3D (Quick Look sur iPhone).
<IfModule mod_headers.c>
  Header set Access-Control-Allow-Origin "*"
</IfModule>
AddType model/vnd.usdz+zip .usdz
AddType model/gltf-binary .glb
`;

/**
 * Cible FTP : dépose le .htaccess s'il n'y en a pas. Un .htaccess déjà là n'est jamais remplacé (il peut contenir
 * d'autres réglages) : s'il n'autorise pas la lecture par le lecteur, l'avertissement le dit.
 */
async function ensureHtaccess(t: TargetSettings): Promise<string | null> {
  if (t.kind !== "ftp") return null;
  const have = await readTargetFile(t, ".htaccess");
  if (!have) {
    await putTargetFiles(t, "", [{ path: ".htaccess", data: new Blob([HTACCESS], { type: "text/plain" }) }]);
    return null;
  }
  return /Access-Control-Allow-Origin/i.test(await have.text())
    ? null
    : "Le fichier .htaccess de l'hébergement n'autorise pas la lecture des projets par le lecteur : ajoutez-y les lignes données dans Aide › Publier (« Hébergement FTP : le fichier .htaccess »).";
}

// ---------- catalogue du template ----------

/** Prévient le catalogue du template (adresse de son API) : le projet `id` publié sur `t` est à jour, masqué ou retiré. */
async function syncCatalogue(t: TargetSettings, id: string, catalogue: string | null | undefined): Promise<CatalogueAnswer | null> {
  const base = publicBase(t);
  if (!catalogue || !base) return null;
  return requestListing(catalogue, `${base}p/${id}/`);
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
  /** Miniature (editor/cover.ts) : liste « World », cartel, annuaire, aperçu du lien partagé. */
  thumb: Blob | null;
  /** Clé du projet dans les projets récents de l'éditeur. */
  source: string;
  /** Catalogue du template (adresse de son API) : le projet y est inscrit après l'envoi. */
  catalogue?: string | null;
  onStep?: (msg: string) => void;
}

export interface PublishResult {
  id: string;
  updatedAt: string;
  images: number;
  world: boolean;
  warnings: string[];
  /** Réponse du catalogue du template ; null sans catalogue. */
  listing: CatalogueAnswer | null;
}

/**
 * Publie le projet (ou le met à jour, sous le même identifiant) : ses fichiers sous p/<id>/, puis son entrée dans
 * projects.json. Les médias retirés du projet depuis la dernière publication sont effacés de la cible.
 */
export async function publishProject(t: TargetSettings, opts: PublishOptions): Promise<PublishResult> {
  const p = opts.project;
  const step = opts.onStep;
  step?.("Lecture de la liste des projets publiés…");
  const cat = await readTargetList(t);
  const { files, cover } = await buildExport(p, opts.store, { assetUrl: opts.assetUrl, quickLook: true, cover: opts.thumb, onStep: step });
  // Trop lourd pour un téléphone : refusé avant tout envoi.
  const heavy = projectWeightError(files);
  if (heavy) throw new Error(heavy);
  const keep: PutFile[] = files.filter((f) => f.path === "scene.json" || f.path === "scene.usdz" || f.path.startsWith("assets/"));
  // Miniature : celle du cartel (assets/, nom tiré de son contenu, pour qu'un cache ne garde pas l'ancienne).
  const thumb = opts.thumb && cover ? cover : null;

  let id = p.publish.server_id ?? "";
  if (!/^[a-z0-9]{10}$/.test(id)) id = "";
  const prev = cat.projects.find((e) => e.id === id);
  if (!id) id = randomId(10);
  // Aperçu du lien partagé : le titre et la miniature (adresse complète, exigée par les messageries).
  const base = publicBase(t);
  const og: Record<string, string> = { "og:type": "website", "og:title": p.name, ...(thumb && base ? { "og:image": `${base}p/${id}/${thumb}` } : {}) };
  keep.push({ path: "index.html", data: await playerPage(p.name, "project", "../../", { "ar-id": id }, og) });

  // Ce que la page de scan doit savoir : la scène « World » et les images repères.
  const warnings: string[] = [];
  const worldScene = p.scenes.find((s) => WORLD_ANCHORS.has(s.anchor));
  const world = worldScene?.id ?? null;
  const geo = worldScene?.anchor === "Geo" ? { lat: worldScene.geo[0], lng: worldScene.geo[1], radius: geoRadius(worldScene), heading: geoHeading(worldScene) } : null;
  const byPath = new Map(keep.map((f) => [f.path, f.data]));
  const images: TargetImage[] = [];
  for (const s of p.scenes) {
    if (s.anchor !== "Image") continue;
    const a = findAsset(p, s.anchor_image);
    const img = a ? byPath.get(`assets/${a.file}`) : undefined;
    if (!a?.target || !img || !byPath.has(`assets/${a.target}`)) {
      warnings.push(`La scène « ${s.name} » est ancrée sur une image sans suivi préparé : elle ne sera pas reconnue.`);
      continue;
    }
    images.push({ scene: s.id, sceneName: s.name, target: `p/${id}/assets/${encodeURIComponent(a.target)}`, hash: await sha256(img), image: `p/${id}/assets/${encodeURIComponent(a.file)}` });
  }
  const seen = new Map<string, string>();
  for (const im of images) {
    const other = seen.get(im.hash);
    if (other) warnings.push(`Les scènes « ${other} » et « ${im.sceneName} » utilisent la même image repère : seule l'une des deux sera reconnue.`);
    else seen.set(im.hash, im.sceneName);
  }
  const template = projectTheme(p).id;
  for (const e of cat.projects) {
    // Seulement les projets montrés ensemble : même template (la page de scan, ou le lecteur d'un catalogue).
    if (e.id === id || !e.published || (e.template && e.template !== template)) continue;
    for (const im of e.images) {
      const mine = images.find((x) => x.hash === im.hash);
      if (mine) warnings.push(`L'image repère de « ${mine.sceneName} » est déjà utilisée par « ${e.name} » (scène « ${im.sceneName} ») : seule l'une des deux sera reconnue.`);
    }
  }

  const htaccess = await ensureHtaccess(t);
  if (htaccess) warnings.push(htaccess);
  await ensureRuntime(t, cat, step);
  const total = keep.reduce((n, f) => n + f.data.size, 0);
  step?.(`Envoi du projet (${megabytes(total)})…`);
  await putTargetFiles(t, `p/${id}`, keep, true);

  const now = new Date().toISOString();
  const entry: TargetEntry = {
    id,
    name: p.name,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
    path: `p/${id}/`,
    thumb: thumb ? `p/${id}/${thumb}` : null,
    world,
    // Quick Look pose la scène n'importe où : pas pour une scène qui doit apparaître sur place.
    quicklook: world !== null && !geo && byPath.has("scene.usdz"),
    fixed: worldScene ? isFixedView(worldScene) : false,
    geo,
    images,
    published: true,
    source: opts.source,
    ...(p.card ? { card: publicCard(p.card) } : {}),
    template,
  };
  cat.projects = [entry, ...cat.projects.filter((e) => e.id !== id)];
  step?.("Mise à jour de la liste des projets…");
  await writeTargetList(t, cat);
  if (opts.catalogue) step?.("Mise à jour du catalogue (il vérifie le projet en ligne)…");
  const listing = await syncCatalogue(t, id, opts.catalogue);
  return { id, updatedAt: now, images: images.length, world: world !== null, warnings, listing };
}

/**
 * Interrupteur « publié » : le projet reste sur la cible, mais la page de scan et son lien direct ne l'ouvrent plus.
 * `catalogueOf` : catalogue du template d'un projet (adresse de son API), prévenu du changement.
 */
export async function setPublished(t: TargetSettings, id: string, on: boolean, catalogueOf?: (template: string | undefined) => string | null | undefined): Promise<void> {
  const cat = await readTargetList(t);
  const e = cat.projects.find((x) => x.id === id);
  if (!e) throw new Error("Ce projet n'est plus sur la cible de diffusion : publiez-le à nouveau.");
  e.published = on;
  // Le lecteur déposé doit savoir lire l'interrupteur.
  await ensureRuntime(t, cat);
  await writeTargetList(t, cat);
  await syncCatalogue(t, id, catalogueOf?.(e.template));
}

/** Retire complètement un projet de la cible (fichiers et entrée du catalogue) ; `catalogue` (son API) est prévenu. */
export async function removeProject(t: TargetSettings, id: string, catalogue?: string | null): Promise<void> {
  const cat = await readTargetList(t);
  cat.projects = cat.projects.filter((e) => e.id !== id);
  await writeTargetList(t, cat);
  await removeTargetDir(t, `p/${id}`);
  await syncCatalogue(t, id, catalogue);
}
