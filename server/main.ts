// Serveur de l'appli AR (appli avec serveur d'app.okto.it : conteneur railpack, port 3000). Sans état : il ne garde
// aucun projet ni aucun fichier envoyé.
// - sert l'éditeur (dist/, PWA hors ligne) ;
// - relaie la diffusion (POST /api/target, clé AR_TEST_KEY) : l'éditeur envoie une archive et la configuration de sa
//   cible (bucket S3 ou serveur FTP, réglés dans l'éditeur) ; le serveur dépose les fichiers et oublie tout. Les pages
//   publiées (page de scan, projets, liens de test) sont servies par la cible, pas par ce serveur.
// Sans dépendance de serveur (node:http) ; fflate pour lire l'archive envoyée.

import { timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { unzipSync } from "fflate";
import { connect, isFtp, parseTarget, safeRel, type TargetClient, TargetError } from "./targets.js";

const PORT = Number(process.env.PORT ?? 3000);
const ROOT = path.resolve(process.env.AR_DIST ?? "dist");
// Clé du relais (variable de l'appli dans app.okto.it) : sans elle, le serveur ne dépose rien nulle part.
const KEY = (process.env.AR_TEST_KEY ?? "").trim();
const MAX_UPLOAD = 80 * 1024 * 1024;
const MAX_FILES = 600;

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

/** Types des fichiers déposés sur la cible (ce sont eux que la cible renverra aux visiteurs). */
const TARGET_TYPES: Record<string, string> = {
  ...STATIC_TYPES,
  usdz: "model/vnd.usdz+zip",
  mind: "application/octet-stream",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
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

const ext = (p: string): string => path.extname(p).slice(1).toLowerCase();

// ---------- réponses ----------

function send(res: http.ServerResponse, status: number, body: string | Uint8Array, type = "text/plain; charset=utf-8", headers: Record<string, string> = {}): void {
  res.writeHead(status, { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "no-store", ...headers });
  res.end(body);
}

function json(res: http.ServerResponse, status: number, body: unknown): void {
  send(res, status, JSON.stringify(body), "application/json");
}

/**
 * Sert un fichier de l'éditeur, avec les requêtes partielles (Range). ETag (taille + date) : un navigateur qui a déjà
 * le fichier reçoit 304 sans le recharger.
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

// ---------- relais de diffusion ----------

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

/** En-tête de cache déposé avec chaque fichier : les fichiers sans empreinte dans leur nom sont revérifiés à chaque visite. */
function cacheFor(file: string): string {
  if (/(^|\/)chunks\//.test(file)) return "public, max-age=31536000, immutable";
  if (/(^|\/)assets\//.test(file)) return "public, max-age=600";
  return "no-cache";
}

/** Fichiers sous `dir` qui ne sont pas dans `keep` : restes d'une version précédente (médias retirés du projet). */
async function sweep(client: TargetClient, dir: string, keep: Set<string>): Promise<number> {
  let n = 0;
  for (const f of await client.list(dir)) {
    if (keep.has(f)) continue;
    await client.remove(f);
    n++;
  }
  return n;
}

async function relay(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<void> {
  if (!KEY) return json(res, 503, { error: "La diffusion n'est pas activée sur ce serveur (variable AR_TEST_KEY)." });
  if (!keyOk(req)) return json(res, 401, { error: "Clé de l'appli refusée." });
  const op = url.searchParams.get("op") ?? "";
  let target;
  try {
    const raw = Buffer.from(String(req.headers["x-ar-target"] ?? ""), "base64url").toString("utf8");
    target = parseTarget(JSON.parse(raw || "null"));
  } catch (e) {
    return json(res, 400, { error: e instanceof TargetError ? e.message : "Réglages de diffusion illisibles." });
  }
  const dir = safeRel(url.searchParams.get("dir") ?? "");
  if (dir === null) return json(res, 400, { error: "Dossier invalide." });

  // Pour un envoi, on lit l'archive avant d'ouvrir la connexion vers la cible.
  let entries: Record<string, Uint8Array> = {};
  let size = 0;
  if (op === "put") {
    const body = await readBody(req);
    if (!body) return json(res, 413, { error: `Envoi trop lourd (plus de ${MAX_UPLOAD / 1024 / 1024} Mo).` });
    size = body.length;
    try {
      entries = unzipSync(new Uint8Array(body));
    } catch {
      return json(res, 400, { error: "Archive illisible." });
    }
  }

  const client = await connect(target);
  try {
    if (op === "check") {
      await client.check();
      return json(res, 200, { ok: true });
    }
    if (op === "read") {
      const file = safeRel(url.searchParams.get("path") ?? "");
      if (!file) return json(res, 400, { error: "Fichier invalide." });
      const data = await client.read(file);
      if (!data) return json(res, 404, { error: "Fichier absent." });
      return send(res, 200, data, "application/octet-stream");
    }
    if (op === "put") {
      const names = Object.keys(entries).filter((n) => !n.endsWith("/"));
      if (names.length > MAX_FILES) return json(res, 400, { error: "Trop de fichiers." });
      const files: { path: string; data: Uint8Array }[] = [];
      for (const n of names) {
        const rel = safeRel(n);
        const data = entries[n];
        if (!rel || !data) return json(res, 400, { error: `Nom de fichier refusé : ${n}` });
        files.push({ path: dir ? `${dir}/${rel}` : rel, data });
      }
      // FTP : une seule connexion, un fichier à la fois. S3 : quatre envois en parallèle.
      const lanes = isFtp(client) ? 1 : 4;
      let next = 0;
      await Promise.all(
        Array.from({ length: lanes }, async () => {
          for (let f = files[next++]; f; f = files[next++]) await client.put(f.path, f.data, TARGET_TYPES[ext(f.path)] ?? "application/octet-stream", cacheFor(f.path));
        }),
      );
      const removed = url.searchParams.get("clean") === "1" && dir ? await sweep(client, dir, new Set(files.map((f) => f.path))) : 0;
      console.log(`diffusion ${target.kind} : ${files.length} fichier(s) dans « ${dir || "/"} » (${(size / 1024 / 1024).toFixed(1)} Mo${removed ? `, ${removed} ancien(s) retiré(s)` : ""})`);
      return json(res, 200, { files: files.length, bytes: size, removed });
    }
    if (op === "remove") {
      if (!dir) return json(res, 400, { error: "Dossier à retirer manquant." });
      const n = await sweep(client, dir, new Set());
      if (isFtp(client)) await client.removeDirs(dir);
      console.log(`diffusion ${target.kind} : « ${dir} » retiré (${n} fichier(s))`);
      return json(res, 200, { removed: n });
    }
    return json(res, 400, { error: "Opération inconnue." });
  } finally {
    await client.close();
  }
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
    if (p === "/api/health") return json(res, 200, { ok: true, relay: !!KEY });
    if (p === "/api/target" && req.method === "POST") return relay(req, res, url);
    if (p.startsWith("/api/")) return json(res, 404, { error: "Service retiré : la diffusion passe maintenant par la cible réglée dans l'éditeur (S3 ou FTP)." });
    if (read) return serveEditor(req, res, p);
    send(res, 405, "méthode non permise");
  };
  handle().catch((e: unknown) => {
    if (e instanceof TargetError) {
      if (!res.headersSent) json(res, 502, { error: e.message });
      else res.end();
      return;
    }
    console.error("erreur", p, e);
    if (!res.headersSent) send(res, 500, "erreur interne");
    else res.end();
  });
});

server.listen(PORT, () => console.log(`AR sur le port ${PORT} (relais de diffusion ${KEY ? "activé" : "désactivé"})`));
