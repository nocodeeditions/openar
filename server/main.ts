// Serveur de l'appli AR (appli avec serveur d'app.okto.it : conteneur nixpacks, port 3000).
// - sert l'éditeur (dist/, PWA hors ligne) ;
// - reçoit les tests « Tester sur mon téléphone » (POST /api/tests, clé AR_TEST_KEY) : la scène et ses
//   médias, rangés sur le volume avec une date d'expiration, servis sous /test/<code>/ ;
// - publie les projets (POST /api/projects, même clé) : rangés sur le volume sans expiration, listés dans
//   GET /api/catalog et servis sous /p/<id>/ ;
// - sert la page de scan /scan/ (lecteur sans projet : images reconnues, liste « World »).
// Les fichiers HTML/JS envoyés ne sont jamais servis : un projet ne peut pas devenir une page arbitraire.
// Sans dépendance de serveur (node:http) ; fflate pour lire l'archive envoyée.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { unzipSync } from "fflate";

const PORT = Number(process.env.PORT ?? 3000);
const ROOT = path.resolve(process.env.AR_DIST ?? "dist");
const RUNTIME = path.join(ROOT, "runtime");
// Volume persistant d'app.okto.it (case « base de données ») : monté sur /app/prisma.
const DATA = path.resolve(process.env.AR_DATA ?? "/app/prisma");
const TESTS = path.join(DATA, "ar-tests");
const PUBLISHED = path.join(DATA, "ar-published");
// Clé des tests et de la publication (variable de l'appli dans app.okto.it).
const KEY = (process.env.AR_TEST_KEY ?? "").trim();
const MAX_UPLOAD = 60 * 1024 * 1024;
const MAX_FILES = 400;
const TTL: Record<string, number> = { "1h": 3600, "24h": 86_400, "7d": 7 * 86_400 };

/** Types servis pour les fichiers envoyés (liste fermée : jamais de HTML ni de script). */
const UPLOAD_TYPES: Record<string, string> = {
  json: "application/json",
  usdz: "model/vnd.usdz+zip",
  mind: "application/octet-stream",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  webm: "video/webm",
  mp4: "video/mp4",
  mov: "video/quicktime",
};

const STATIC_TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json",
  webmanifest: "application/manifest+json",
  svg: "image/svg+xml",
  png: "image/png",
  ico: "image/x-icon",
  txt: "text/plain; charset=utf-8",
  woff2: "font/woff2",
};

const ext = (p: string): string => path.extname(p).slice(1).toLowerCase();

interface TestMeta {
  name: string;
  createdAt: string;
  expiresAt: string;
}

/** Une scène ancrée sur une image, dans un projet publié : ce que la page de scan doit reconnaître. */
interface PublishedImage {
  scene: number;
  sceneName: string;
  /** Fichier de suivi (.mind) dans assets/. */
  target: string;
  /** Empreinte (SHA-256) de l'image repère : deux scènes sur la même image se gêneraient. */
  hash: string;
}

interface ProjectMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  /** Première scène posée sur une surface (sol, mur, géolocalisation) : le projet apparaît dans « World ». */
  world: number | null;
  /** Version Quick Look (scene.usdz) de cette scène : proposée sur iPhone dans la liste « World ». */
  quicklook: boolean;
  images: PublishedImage[];
  thumb: boolean;
  size: number;
}

// ---------- réponses ----------

function send(res: http.ServerResponse, status: number, body: string, type = "text/plain; charset=utf-8", headers: Record<string, string> = {}): void {
  res.writeHead(status, { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "no-store", ...headers });
  res.end(body);
}

function json(res: http.ServerResponse, status: number, body: unknown): void {
  send(res, status, JSON.stringify(body), "application/json");
}

const escHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(res: http.ServerResponse, status: number, title: string, text: string): void {
  send(
    res,
    status,
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(title)}</title>` +
      `<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#17181b;color:#eee;font-family:-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;padding:24px;box-sizing:border-box}p{color:#aab;max-width:420px;line-height:1.5}</style>` +
      `</head><body><main><h1>${escHtml(title)}</h1><p>${escHtml(text)}</p></main></body></html>`,
    "text/html; charset=utf-8",
  );
}

/**
 * Sert un fichier, avec les requêtes partielles (Range) : Safari les exige pour lire une vidéo.
 * ETag (taille + date) : un navigateur qui a déjà le fichier reçoit 304 sans le recharger, ce qui permet de
 * redemander à chaque visite (« no-cache ») les fichiers sans empreinte dans leur nom, comme le lecteur.
 */
async function serveFile(req: http.IncomingMessage, res: http.ServerResponse, file: string, type: string, cache: string): Promise<boolean> {
  let st;
  try {
    st = await fs.stat(file);
  } catch {
    return false;
  }
  if (!st.isFile()) return false;
  const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const headers: Record<string, string> = { "content-type": type, "x-content-type-options": "nosniff", "cache-control": cache, "accept-ranges": "bytes", etag, "last-modified": st.mtime.toUTCString() };
  if (req.headers["if-none-match"]?.split(",").some((t) => t.trim() === etag)) {
    res.writeHead(304, { etag, "cache-control": cache });
    res.end();
    return true;
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (range?.[1] || range?.[2]) {
    let start = range[1] ? Number(range[1]) : st.size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : st.size - 1;
    start = Math.max(0, start);
    end = Math.min(st.size - 1, end);
    if (start > end) {
      res.writeHead(416, { "content-range": `bytes */${st.size}` });
      res.end();
      return true;
    }
    res.writeHead(206, { ...headers, "content-range": `bytes ${start}-${end}/${st.size}`, "content-length": String(end - start + 1) });
    if (req.method === "HEAD") res.end();
    else createReadStream(file, { start, end }).pipe(res);
    return true;
  }
  res.writeHead(200, { ...headers, "content-length": String(st.size) });
  if (req.method === "HEAD") res.end();
  else createReadStream(file).pipe(res);
  return true;
}

/** Chemin sûr sous `base` (refuse .., chemins absolus, fichiers cachés). */
function inside(base: string, rel: string): string | null {
  const clean = rel.replace(/^\/+/, "");
  if (!clean || clean.split("/").some((p) => p === "" || p === ".." || p.startsWith("."))) return null;
  const full = path.resolve(base, clean);
  return full.startsWith(base + path.sep) ? full : null;
}

// ---------- envois (tests et publication) ----------

function keyOk(req: http.IncomingMessage): boolean {
  if (!KEY) return false;
  const given = Buffer.from((req.headers.authorization ?? "").replace(/^Bearer\s+/i, ""));
  const want = Buffer.from(KEY);
  return given.length === want.length && timingSafeEqual(given, want);
}

async function readBody(req: http.IncomingMessage): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    const b = Buffer.isBuffer(c) ? c : Buffer.from(String(c));
    size += b.length;
    if (size > MAX_UPLOAD) return null;
    chunks.push(b);
  }
  return Buffer.concat(chunks);
}

/** Fichiers acceptés : la scène, sa version Quick Look, l'aperçu (projets publiés) et les médias. */
function allowedEntry(name: string): boolean {
  if (name === "scene.json" || name === "scene.usdz" || name === "thumb.jpg") return true;
  const m = /^assets\/([^/]+)$/.exec(name);
  return !!m?.[1] && !m[1].startsWith(".") && ext(m[1]) in UPLOAD_TYPES;
}

const get = (o: unknown, k: string): unknown => (typeof o === "object" && o !== null ? Reflect.get(o, k) : undefined);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? (v as unknown[]) : []);

interface Upload {
  entries: Record<string, Uint8Array>;
  names: string[];
  size: number;
  doc: unknown;
}

/** Lit l'archive envoyée ; en cas d'erreur, répond lui-même et rend null. */
async function readUpload(req: http.IncomingMessage, res: http.ServerResponse): Promise<Upload | null> {
  const body = await readBody(req);
  if (!body) {
    json(res, 413, { error: `Envoi trop lourd (plus de ${MAX_UPLOAD / 1024 / 1024} Mo).` });
    return null;
  }
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(body));
  } catch {
    json(res, 400, { error: "Archive illisible." });
    return null;
  }
  const names = Object.keys(entries).filter((n) => !n.endsWith("/"));
  if (names.length > MAX_FILES) {
    json(res, 400, { error: "Trop de fichiers." });
    return null;
  }
  const sceneRaw = entries["scene.json"];
  if (!sceneRaw) {
    json(res, 400, { error: "scene.json manquant." });
    return null;
  }
  let doc: unknown;
  try {
    doc = JSON.parse(Buffer.from(sceneRaw).toString("utf8"));
  } catch {
    json(res, 400, { error: "scene.json illisible." });
    return null;
  }
  return { entries, names, size: body.length, doc };
}

function projectName(doc: unknown): string {
  const n = get(get(doc, "project"), "name");
  return typeof n === "string" && n.trim() ? n.trim().slice(0, 80) : "Expérience AR";
}

/** Copie les fichiers autorisés de l'archive dans `dir`. */
async function writeEntries(dir: string, up: Upload): Promise<void> {
  await fs.mkdir(path.join(dir, "assets"), { recursive: true });
  for (const n of up.names) {
    const data = up.entries[n];
    if (!data || !allowedEntry(n)) continue;
    const target = inside(dir, n);
    if (target) await fs.writeFile(target, data);
  }
}

// ---------- tests ----------

async function createTest(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<void> {
  if (!KEY) return json(res, 503, { error: "Les tests en ligne ne sont pas activés sur ce serveur (AR_TEST_KEY)." });
  if (!keyOk(req)) return json(res, 401, { error: "Clé de test refusée." });
  const ttl = TTL[url.searchParams.get("ttl") ?? "24h"];
  if (!ttl) return json(res, 400, { error: "Durée inconnue (1h, 24h ou 7d)." });
  const up = await readUpload(req, res);
  if (!up) return;
  const code = randomBytes(6).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "").padEnd(8, "x").slice(0, 8);
  const dir = path.join(TESTS, code);
  await writeEntries(dir, up);
  const now = Date.now();
  const meta: TestMeta = { name: projectName(up.doc), createdAt: new Date(now).toISOString(), expiresAt: new Date(now + ttl * 1000).toISOString() };
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(meta));
  console.log(`test ${code} créé (${up.names.length} fichiers, ${(up.size / 1024 / 1024).toFixed(1)} Mo, jusqu'au ${meta.expiresAt})`);
  json(res, 201, { code, path: `test/${code}/`, expiresAt: meta.expiresAt });
}

async function readMeta(code: string): Promise<TestMeta | null> {
  try {
    const raw: unknown = JSON.parse(await fs.readFile(path.join(TESTS, code, "meta.json"), "utf8"));
    const expiresAt = get(raw, "expiresAt");
    const name = get(raw, "name");
    const createdAt = get(raw, "createdAt");
    if (typeof expiresAt !== "string") return null;
    return { expiresAt, name: typeof name === "string" ? name : "Expérience AR", createdAt: typeof createdAt === "string" ? createdAt : "" };
  } catch {
    return null;
  }
}

/** Page du lecteur (runtime/index.html) avec le titre donné. */
async function servePlayer(res: http.ServerResponse, title: string, robots: boolean): Promise<void> {
  const html = await fs.readFile(path.join(RUNTIME, "index.html"), "utf8").catch(() => null);
  if (!html) return page(res, 500, "Lecteur absent", "Le lecteur WebAR n'est pas construit sur ce serveur.");
  send(res, 200, html.replaceAll("Expérience AR", escHtml(title)), "text/html; charset=utf-8", robots ? {} : { "x-robots-tag": "noindex" });
}

/**
 * Fichiers du lecteur (viewer.js, chunks/…) : ceux de l'appli, jamais un fichier envoyé.
 * viewer.js n'a pas d'empreinte dans son nom : il est redemandé à chaque visite (304 s'il n'a pas changé), sinon un
 * téléphone garderait l'ancienne version après une mise à jour. Les chunks/ portent une empreinte : gardés.
 */
async function serveRuntime(req: http.IncomingMessage, res: http.ServerResponse, file: string): Promise<void> {
  const target = inside(RUNTIME, file);
  const type = STATIC_TYPES[ext(file)];
  const cache = file.startsWith("chunks/") ? "public, max-age=31536000, immutable" : "no-cache";
  if (target && type && (await serveFile(req, res, target, type, cache))) return;
  send(res, 404, "introuvable");
}

/** Sert le lecteur et les fichiers d'une expérience rangée dans `dir` (test ou projet publié). */
async function serveExperience(req: http.IncomingMessage, res: http.ServerResponse, dir: string, name: string, rest: string, slugForRedirect: string, robots: boolean): Promise<void> {
  if (rest === "") {
    res.writeHead(301, { location: `${slugForRedirect}/` });
    res.end();
    return;
  }
  const file = rest.replace(/^\//, "");
  if (file === "" || file === "index.html") return servePlayer(res, name, robots);
  if (allowedEntry(file)) {
    const target = inside(dir, file);
    const type = file === "thumb.jpg" ? "image/jpeg" : UPLOAD_TYPES[ext(file)];
    if (target && type && (await serveFile(req, res, target, type, file === "scene.json" || file === "thumb.jpg" ? "no-cache" : "public, max-age=600"))) return;
    return send(res, 404, "introuvable");
  }
  return serveRuntime(req, res, file);
}

/** Page de scan : le lecteur seul ; il lit /api/catalog et ouvre les projets publiés sous /p/<id>/. */
async function serveScan(req: http.IncomingMessage, res: http.ServerResponse, rest: string): Promise<void> {
  if (rest === "") {
    res.writeHead(301, { location: "/scan/" });
    res.end();
    return;
  }
  const file = rest.replace(/^\//, "");
  if (file === "" || file === "index.html") return servePlayer(res, "Scanner", true);
  return serveRuntime(req, res, file);
}

async function serveTest(req: http.IncomingMessage, res: http.ServerResponse, code: string, rest: string): Promise<void> {
  const meta = /^[a-z0-9]{8}$/.test(code) ? await readMeta(code) : null;
  if (!meta) return page(res, 404, "Aperçu introuvable", "Ce lien de test n'existe pas. Demandez un nouveau QR code à la personne qui a créé l'expérience.");
  if (Date.parse(meta.expiresAt) < Date.now()) {
    void fs.rm(path.join(TESTS, code), { recursive: true, force: true });
    return page(res, 410, "Aperçu expiré", "Ce lien de test a expiré. Demandez un nouveau QR code à la personne qui a créé l'expérience.");
  }
  return serveExperience(req, res, path.join(TESTS, code), meta.name, rest, code, false);
}

async function cleanup(): Promise<void> {
  let codes: string[];
  try {
    codes = await fs.readdir(TESTS);
  } catch {
    return;
  }
  let removed = 0;
  for (const code of codes) {
    const meta = await readMeta(code);
    if (!meta || Date.parse(meta.expiresAt) < Date.now()) {
      await fs.rm(path.join(TESTS, code), { recursive: true, force: true });
      removed++;
    }
  }
  if (removed) console.log(`nettoyage : ${removed} test(s) expiré(s) supprimé(s)`);
}

// ---------- projets publiés ----------

const PROJECT_ID = /^[a-z0-9]{10}$/;
const newProjectId = (): string => randomBytes(8).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "").padEnd(10, "0").slice(0, 10);
const WORLD_ANCHORS = new Set(["Horizontal", "Vertical", "Geo"]);

/** Ce que la page de scan doit savoir d'un projet : sa première scène « World » et ses images repères. */
function analyze(up: Upload): { world: number | null; images: PublishedImage[]; missing: string[] } {
  const project = get(up.doc, "project");
  const assets = list(get(project, "assets"));
  let world: number | null = null;
  const images: PublishedImage[] = [];
  const missing: string[] = [];
  for (const s of list(get(project, "scenes"))) {
    const id = get(s, "id");
    const anchor = get(s, "anchor");
    const sceneName = typeof get(s, "name") === "string" ? String(get(s, "name")) : "Scène";
    if (typeof id !== "number") continue;
    if (typeof anchor === "string" && WORLD_ANCHORS.has(anchor)) {
      world ??= id;
      continue;
    }
    if (anchor !== "Image") continue;
    const asset = assets.find((a) => get(a, "id") === get(s, "anchor_image"));
    const file = get(asset, "file");
    const target = get(asset, "target");
    const data = typeof file === "string" ? up.entries[`assets/${file}`] : undefined;
    if (typeof target !== "string" || !data || !up.entries[`assets/${target}`]) {
      missing.push(sceneName);
      continue;
    }
    images.push({ scene: id, sceneName, target, hash: createHash("sha256").update(data).digest("hex") });
  }
  return { world, images, missing };
}

async function readProjectMeta(id: string): Promise<ProjectMeta | null> {
  try {
    const raw: unknown = JSON.parse(await fs.readFile(path.join(PUBLISHED, id, "meta.json"), "utf8"));
    const name = get(raw, "name");
    const world = get(raw, "world");
    const images = list(get(raw, "images")).flatMap((i): PublishedImage[] => {
      const scene = get(i, "scene");
      const target = get(i, "target");
      const hash = get(i, "hash");
      const sceneName = get(i, "sceneName");
      return typeof scene === "number" && typeof target === "string" && typeof hash === "string" ? [{ scene, target, hash, sceneName: typeof sceneName === "string" ? sceneName : "Scène" }] : [];
    });
    const str = (k: string): string => (typeof get(raw, k) === "string" ? String(get(raw, k)) : "");
    return {
      id,
      name: typeof name === "string" ? name : "Expérience AR",
      createdAt: str("createdAt"),
      updatedAt: str("updatedAt"),
      world: typeof world === "number" ? world : null,
      quicklook: get(raw, "quicklook") === true,
      images,
      thumb: get(raw, "thumb") === true,
      size: typeof get(raw, "size") === "number" ? Number(get(raw, "size")) : 0,
    };
  } catch {
    return null;
  }
}

async function allProjects(): Promise<ProjectMeta[]> {
  let ids: string[];
  try {
    ids = await fs.readdir(PUBLISHED);
  } catch {
    return [];
  }
  const metas = await Promise.all(ids.filter((i) => PROJECT_ID.test(i)).map(readProjectMeta));
  return metas.filter((m): m is ProjectMeta => m !== null).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Publie un nouveau projet (id null) ou remplace un projet publié. L'ancienne version reste servie jusqu'à l'échange. */
async function publish(req: http.IncomingMessage, res: http.ServerResponse, id: string | null): Promise<void> {
  if (!KEY) return json(res, 503, { error: "La publication n'est pas activée sur ce serveur (AR_TEST_KEY)." });
  if (!keyOk(req)) return json(res, 401, { error: "Clé de publication refusée." });
  const prev = id ? await readProjectMeta(id) : null;
  if (id && !prev) return json(res, 404, { error: "Ce projet n'est plus publié sur le serveur." });
  const up = await readUpload(req, res);
  if (!up) return;
  const info = analyze(up);
  const pid = id ?? newProjectId();
  const now = new Date().toISOString();
  const meta: ProjectMeta = {
    id: pid,
    name: projectName(up.doc),
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
    world: info.world,
    // L'éditeur fabrique scene.usdz à partir de la première scène qui n'est pas ancrée sur une image : la scène « World ».
    quicklook: info.world !== null && typeof get(up.doc, "quicklook") === "string" && !!up.entries["scene.usdz"],
    images: info.images,
    thumb: !!up.entries["thumb.jpg"],
    size: up.size,
  };
  // Écrit à côté puis échange : un visiteur ne voit jamais un projet à moitié copié.
  const tmp = path.join(PUBLISHED, `.${pid}-${Date.now()}`);
  await writeEntries(tmp, up);
  await fs.writeFile(path.join(tmp, "meta.json"), JSON.stringify(meta));
  const final = path.join(PUBLISHED, pid);
  await fs.rm(final, { recursive: true, force: true });
  await fs.rename(tmp, final);

  // Même image repère deux fois : dans ce projet ou dans un autre projet publié.
  const warnings: string[] = [];
  const seen = new Map<string, string>();
  for (const im of info.images) {
    const other = seen.get(im.hash);
    if (other) warnings.push(`Les scènes « ${other} » et « ${im.sceneName} » utilisent la même image repère : seule l'une des deux sera reconnue.`);
    else seen.set(im.hash, im.sceneName);
  }
  for (const p of await allProjects()) {
    if (p.id === pid) continue;
    for (const im of p.images) {
      const mine = info.images.find((x) => x.hash === im.hash);
      if (mine) warnings.push(`L'image repère de « ${mine.sceneName} » est déjà utilisée par « ${p.name} » (scène « ${im.sceneName} ») : seule l'une des deux sera reconnue.`);
    }
  }
  for (const s of info.missing) warnings.push(`La scène « ${s} » est ancrée sur une image sans suivi préparé : elle ne sera pas reconnue.`);
  console.log(`projet ${pid} ${prev ? "mis à jour" : "publié"} (« ${meta.name} », ${up.names.length} fichiers, ${(up.size / 1024 / 1024).toFixed(1)} Mo, ${info.images.length} image(s), world ${info.world !== null ? "oui" : "non"})`);
  json(res, prev ? 200 : 201, { id: pid, path: `p/${pid}/`, updatedAt: now, world: info.world !== null, images: info.images.length, warnings });
}

async function unpublish(req: http.IncomingMessage, res: http.ServerResponse, id: string): Promise<void> {
  if (!KEY) return json(res, 503, { error: "La publication n'est pas activée sur ce serveur (AR_TEST_KEY)." });
  if (!keyOk(req)) return json(res, 401, { error: "Clé de publication refusée." });
  await fs.rm(path.join(PUBLISHED, id), { recursive: true, force: true });
  console.log(`projet ${id} dépublié`);
  json(res, 200, { ok: true });
}

/** Liste publique des projets publiés : la page de scan y trouve les images à reconnaître et la liste « World ». */
async function catalog(res: http.ServerResponse): Promise<void> {
  const projects = (await allProjects()).map((p) => ({
    id: p.id,
    name: p.name,
    updatedAt: p.updatedAt,
    path: `p/${p.id}/`,
    thumb: p.thumb ? `p/${p.id}/thumb.jpg` : null,
    world: p.world,
    quicklook: p.quicklook,
    images: p.images.map((i) => ({ scene: i.scene, target: `p/${p.id}/assets/${encodeURIComponent(i.target)}` })),
  }));
  json(res, 200, { projects });
}

async function serveProject(req: http.IncomingMessage, res: http.ServerResponse, id: string, rest: string): Promise<void> {
  const meta = PROJECT_ID.test(id) ? await readProjectMeta(id) : null;
  if (!meta) return page(res, 404, "Expérience introuvable", "Cette expérience n'est pas (ou plus) publiée.");
  return serveExperience(req, res, path.join(PUBLISHED, id), meta.name, rest, id, true);
}

// ---------- éditeur ----------

async function serveEditor(req: http.IncomingMessage, res: http.ServerResponse, pathname: string): Promise<void> {
  const rel = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  const target = inside(ROOT, rel);
  const type = STATIC_TYPES[ext(rel)] ?? "application/octet-stream";
  // Le service worker et la page doivent toujours être relus ; les fichiers à empreinte sont immuables.
  const cache = rel === "index.html" || rel === "sw.js" || rel.endsWith(".webmanifest") || rel.startsWith("runtime/") ? "no-cache" : rel.startsWith("assets/") ? "public, max-age=31536000, immutable" : "public, max-age=3600";
  if (target && (await serveFile(req, res, target, type, cache))) return;
  send(res, 404, "introuvable");
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const p = url.pathname;
  const read = req.method === "GET" || req.method === "HEAD";
  const handle = async () => {
    if (p === "/api/health") return json(res, 200, { ok: true, tests: !!KEY, publish: !!KEY });
    if (p === "/api/tests" && req.method === "POST") return createTest(req, res, url);
    if (p === "/api/catalog" && read) return catalog(res);
    if (p === "/api/projects" && req.method === "POST") return publish(req, res, null);
    const pr = /^\/api\/projects\/([a-z0-9]{10})$/.exec(p);
    if (pr?.[1] && req.method === "POST") return publish(req, res, pr[1]);
    if (pr?.[1] && req.method === "DELETE") return unpublish(req, res, pr[1]);
    const t = /^\/test\/([^/]+)(\/.*)?$/.exec(p);
    if (t && read) return serveTest(req, res, t[1] ?? "", t[2] ?? "");
    const pp = /^\/p\/([^/]+)(\/.*)?$/.exec(p);
    if (pp && read) return serveProject(req, res, pp[1] ?? "", pp[2] ?? "");
    const sc = /^\/scan(\/.*)?$/.exec(p);
    if (sc && read) return serveScan(req, res, sc[1] ?? "");
    if (read) return serveEditor(req, res, p);
    send(res, 405, "méthode non permise");
  };
  handle().catch((e: unknown) => {
    console.error("erreur", p, e);
    if (!res.headersSent) send(res, 500, "erreur interne");
    else res.end();
  });
});

for (const dir of [TESTS, PUBLISHED]) await fs.mkdir(dir, { recursive: true }).catch((e: unknown) => console.error("dossier", dir, e));
void cleanup();
setInterval(() => void cleanup(), 3600 * 1000).unref();
server.listen(PORT, () => console.log(`AR sur le port ${PORT} (tests et publication ${KEY ? "activés" : "désactivés"}, données ${DATA})`));
