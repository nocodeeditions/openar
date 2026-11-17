// Serveur de l'appli AR (appli avec serveur d'app.okto.it : conteneur nixpacks, port 3000).
// - sert l'éditeur (dist/, PWA hors ligne) ;
// - reçoit les tests « Tester sur mon téléphone » (POST /api/tests, clé AR_TEST_KEY) : la scène et ses
//   médias, rangés sur le volume avec une date d'expiration ;
// - sert chaque test sous /test/<code>/ : le lecteur WebAR de l'appli (dist/runtime) + les fichiers envoyés.
//   Les fichiers HTML/JS envoyés ne sont jamais servis : un test ne peut pas devenir une page arbitraire.
// Sans dépendance de serveur (node:http) ; fflate pour lire l'archive envoyée.

import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { unzipSync } from "fflate";

const PORT = Number(process.env.PORT ?? 3000);
const ROOT = path.resolve(process.env.AR_DIST ?? "dist");
const RUNTIME = path.join(ROOT, "runtime");
// Volume persistant d'app.okto.it (case « base de données ») : monté sur /app/prisma.
const DATA = path.resolve(process.env.AR_DATA ?? "/app/prisma");
const TESTS = path.join(DATA, "ar-tests");
// Clé des liens de test (variable de l'appli dans app.okto.it).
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

// ---------- réponses ----------

function send(res: http.ServerResponse, status: number, body: string, type = "text/plain; charset=utf-8", headers: Record<string, string> = {}): void {
  res.writeHead(status, { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "no-store", ...headers });
  res.end(body);
}

function json(res: http.ServerResponse, status: number, body: unknown): void {
  send(res, status, JSON.stringify(body), "application/json");
}

function page(res: http.ServerResponse, status: number, title: string, text: string): void {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  send(
    res,
    status,
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>` +
      `<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#17181b;color:#eee;font-family:-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;padding:24px;box-sizing:border-box}p{color:#aab;max-width:420px;line-height:1.5}</style>` +
      `</head><body><main><h1>${esc(title)}</h1><p>${esc(text)}</p></main></body></html>`,
    "text/html; charset=utf-8",
  );
}

/** Sert un fichier, avec les requêtes partielles (Range) : Safari les exige pour lire une vidéo. */
async function serveFile(req: http.IncomingMessage, res: http.ServerResponse, file: string, type: string, cache: string): Promise<boolean> {
  let st;
  try {
    st = await fs.stat(file);
  } catch {
    return false;
  }
  if (!st.isFile()) return false;
  const headers: Record<string, string> = { "content-type": type, "x-content-type-options": "nosniff", "cache-control": cache, "accept-ranges": "bytes" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (range && (range[1] || range[2])) {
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

// ---------- tests ----------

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

/** Fichiers acceptés dans un test : la scène, sa version Quick Look et les médias. */
function allowedEntry(name: string): boolean {
  if (name === "scene.json" || name === "scene.usdz") return true;
  const m = /^assets\/([^/]+)$/.exec(name);
  return !!m?.[1] && !m[1].startsWith(".") && ext(m[1]) in UPLOAD_TYPES;
}

async function createTest(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<void> {
  if (!KEY) return json(res, 503, { error: "Les tests en ligne ne sont pas activés sur ce serveur (AR_TEST_KEY)." });
  if (!keyOk(req)) return json(res, 401, { error: "Clé de test refusée." });
  const ttl = TTL[url.searchParams.get("ttl") ?? "24h"];
  if (!ttl) return json(res, 400, { error: "Durée inconnue (1h, 24h ou 7d)." });
  const body = await readBody(req);
  if (!body) return json(res, 413, { error: `Envoi trop lourd (plus de ${MAX_UPLOAD / 1024 / 1024} Mo).` });
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(body));
  } catch {
    return json(res, 400, { error: "Archive illisible." });
  }
  const names = Object.keys(entries).filter((n) => !n.endsWith("/"));
  if (names.length > MAX_FILES) return json(res, 400, { error: "Trop de fichiers." });
  const sceneRaw = entries["scene.json"];
  if (!sceneRaw) return json(res, 400, { error: "scene.json manquant." });
  let name = "Expérience AR";
  try {
    const doc: unknown = JSON.parse(Buffer.from(sceneRaw).toString("utf8"));
    const project: unknown = typeof doc === "object" && doc !== null ? Reflect.get(doc, "project") : null;
    const n: unknown = typeof project === "object" && project !== null ? Reflect.get(project, "name") : null;
    if (typeof n === "string" && n.trim()) name = n.trim().slice(0, 80);
  } catch {
    return json(res, 400, { error: "scene.json illisible." });
  }
  const code = randomBytes(6).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "").padEnd(8, "x").slice(0, 8);
  const dir = path.join(TESTS, code);
  await fs.mkdir(path.join(dir, "assets"), { recursive: true });
  for (const n of names) {
    const data = entries[n];
    if (!data || !allowedEntry(n)) continue;
    const target = inside(dir, n);
    if (target) await fs.writeFile(target, data);
  }
  const now = Date.now();
  const meta: TestMeta = { name, createdAt: new Date(now).toISOString(), expiresAt: new Date(now + ttl * 1000).toISOString() };
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(meta));
  console.log(`test ${code} créé (${names.length} fichiers, ${(body.length / 1024 / 1024).toFixed(1)} Mo, jusqu'au ${meta.expiresAt})`);
  json(res, 201, { code, path: `test/${code}/`, expiresAt: meta.expiresAt });
}

async function readMeta(code: string): Promise<TestMeta | null> {
  try {
    const raw: unknown = JSON.parse(await fs.readFile(path.join(TESTS, code, "meta.json"), "utf8"));
    if (typeof raw !== "object" || raw === null) return null;
    const expiresAt: unknown = Reflect.get(raw, "expiresAt");
    const name: unknown = Reflect.get(raw, "name");
    const createdAt: unknown = Reflect.get(raw, "createdAt");
    if (typeof expiresAt !== "string") return null;
    return { expiresAt, name: typeof name === "string" ? name : "Expérience AR", createdAt: typeof createdAt === "string" ? createdAt : "" };
  } catch {
    return null;
  }
}

async function serveTest(req: http.IncomingMessage, res: http.ServerResponse, code: string, rest: string): Promise<void> {
  const meta = /^[a-z0-9]{8}$/.test(code) ? await readMeta(code) : null;
  if (!meta) return page(res, 404, "Aperçu introuvable", "Ce lien de test n'existe pas. Demandez un nouveau QR code à la personne qui a créé l'expérience.");
  if (Date.parse(meta.expiresAt) < Date.now()) {
    void fs.rm(path.join(TESTS, code), { recursive: true, force: true });
    return page(res, 410, "Aperçu expiré", "Ce lien de test a expiré. Demandez un nouveau QR code à la personne qui a créé l'expérience.");
  }
  if (rest === "") {
    res.writeHead(301, { location: `${code}/` });
    res.end();
    return;
  }
  const file = rest.replace(/^\//, "");
  if (file === "" || file === "index.html") {
    const html = await fs.readFile(path.join(RUNTIME, "index.html"), "utf8").catch(() => null);
    if (!html) return page(res, 500, "Lecteur absent", "Le lecteur WebAR n'est pas construit sur ce serveur.");
    const esc = meta.name.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    return send(res, 200, html.replaceAll("Expérience AR", esc), "text/html; charset=utf-8", { "x-robots-tag": "noindex" });
  }
  if (allowedEntry(file)) {
    const target = inside(path.join(TESTS, code), file);
    const type = UPLOAD_TYPES[ext(file)];
    if (target && type && (await serveFile(req, res, target, type, file === "scene.json" ? "no-store" : "private, max-age=3600"))) return;
    return send(res, 404, "introuvable");
  }
  // Lecteur (viewer.js, chunks/…) : celui de l'appli, jamais un fichier envoyé.
  const target = inside(RUNTIME, file);
  const type = STATIC_TYPES[ext(file)];
  if (target && type && (await serveFile(req, res, target, type, "public, max-age=3600"))) return;
  send(res, 404, "introuvable");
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
  const handle = async () => {
    if (p === "/api/health") return json(res, 200, { ok: true, tests: !!KEY });
    if (p === "/api/tests" && req.method === "POST") return createTest(req, res, url);
    const t = /^\/test\/([^/]+)(\/.*)?$/.exec(p);
    if (t && (req.method === "GET" || req.method === "HEAD")) return serveTest(req, res, t[1] ?? "", t[2] ?? "");
    if (req.method === "GET" || req.method === "HEAD") return serveEditor(req, res, p);
    send(res, 405, "méthode non permise");
  };
  handle().catch((e: unknown) => {
    console.error("erreur", p, e);
    if (!res.headersSent) send(res, 500, "erreur interne");
    else res.end();
  });
});

await fs.mkdir(TESTS, { recursive: true }).catch((e: unknown) => console.error("dossier des tests", TESTS, e));
void cleanup();
setInterval(() => void cleanup(), 3600 * 1000).unref();
server.listen(PORT, () => console.log(`AR sur le port ${PORT} (tests ${KEY ? "activés" : "désactivés"}, données ${TESTS})`));
