// Serveur de l'appli AR (conteneur railpack de la plateforme d'hébergement, port 3000). Sans état pour la
// publication : il ne garde aucun projet publié.
// - sert l'éditeur (dist/, PWA hors ligne) ;
// - relaie la diffusion (POST /api/target, clé AR_TEST_KEY) : l'éditeur envoie une archive et sa cible (bucket S3 ou
//   serveur FTP, réglés dans la PWA sur le poste de chacun, jamais sur le serveur) ; le serveur dépose les fichiers et
//   oublie tout ;
// - sert le lecteur unique du template de l'adresse (/lecteur/), qui ouvre un projet où qu'il soit hébergé ;
// - réserve l'éditeur d'un template « private » à son mot de passe ; son lecteur et ses liens
//   de test restent publics (voir « accès réservé ») ;
// - seule exception : « Tester sur mon téléphone » (POST /api/tests) garde la scène 10 minutes sur le disque,
//   servie sous /test/<code>/, puis l'efface. Pas de clé : le serveur se protège par la taille (MAX_UPLOAD) et
//   le nombre de tests actifs (MAX_TESTS).
// Sans dépendance de serveur (node:http) ; fflate pour lire l'archive envoyée.

import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { unzipSync } from "fflate";
import { connect, isFtp, parseTarget, safeRel, type Target, type TargetClient, TargetError } from "./targets.js";

const PORT = Number(process.env.PORT ?? 3000);
const ROOT = path.resolve(process.env.AR_DIST ?? "dist");
// Clé du relais (variable de l'appli sur la plateforme d'hébergement) : sans elle, le serveur ne dépose rien nulle part.
const KEY = (process.env.AR_TEST_KEY ?? "").trim();
const MAX_UPLOAD = 80 * 1024 * 1024;
const MAX_FILES = 600;
// Nombre maximum de tests actifs simultanément (protection contre le remplissage du disque).
const MAX_TESTS = 100;
const RUNTIME = path.join(ROOT, "runtime");
// Tests (seule donnée gardée, 10 minutes) : volume persistant de la plateforme s'il existe, sinon le disque du conteneur.
const DATA = path.resolve(process.env.AR_DATA ?? "/app/prisma");
const TESTS = path.join(DATA, "ar-tests");
const TEST_TTL = 10 * 60;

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
  otf: "font/otf",
  ttf: "font/ttf",
  woff: "font/woff",
};

const ext = (p: string): string => path.extname(p).slice(1).toLowerCase();
const get = (o: unknown, k: string): unknown => (typeof o === "object" && o !== null ? Reflect.get(o, k) : undefined);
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
  if (/(^\/|\/)chunks\//.test(file)) return "public, max-age=31536000, immutable";
  if (/(^\/|\/)assets\//.test(file)) return "public, max-age=600";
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
  let target: Target;
  try {
    const raw: unknown = JSON.parse(Buffer.from(String(req.headers["x-ar-target"] ?? ""), "base64url").toString("utf8") || "null");
    target = parseTarget(raw);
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
      const file = safeRel(url.searchParams.get("path") ?? "", true);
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
        const rel = safeRel(n, dir === "");
        const data = entries[n];
        if (!rel || !data) return json(res, 400, { error: `Nom de fichier refusé : ${n}` });
        files.push({ path: rel ? `${dir ? `${dir}/` : ""}${rel}` : dir, data });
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

// ---------- tests (seule exception : gardés 10 minutes) ----------

/** Fichiers acceptés pour un test : la scène, sa version Quick Look et les médias (jamais de HTML ni de script). */
function testEntry(name: string): boolean {
  if (name === "scene.json" || name === "scene.usdz") return true;
  const m = /^assets\/([^/]+)$/.exec(name);
  return !!m?.[1] && !m[1].startsWith(".") && ext(m[1]) in TARGET_TYPES && !["html", "js", "css", "svg", "webmanifest"].includes(ext(m[1]));
}

/** Thème du projet testé (celui de l'éditeur qui l'a créé), pour servir la page à ses couleurs dès le départ. */
const isTestTemplate = (v: unknown): v is string => typeof v === "string" && THEMES.some((t) => t.id === v);

interface TestMeta {
  name: string;
  expiresAt: string;
  template?: string;
}

async function readMeta(code: string): Promise<TestMeta | null> {
  try {
    const raw: unknown = JSON.parse(await fs.readFile(path.join(TESTS, code, "meta.json"), "utf8"));
    const expiresAt = get(raw, "expiresAt");
    const name = get(raw, "name");
    const template = get(raw, "template");
    if (typeof expiresAt !== "string") return null;
    return { expiresAt, name: typeof name === "string" ? name : "Expérience AR", ...(isTestTemplate(template) ? { template } : {}) };
  } catch {
    return null;
  }
}

async function createTest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  if (!KEY) return json(res, 503, { error: "Les tests en ligne ne sont pas activés sur ce serveur (AR_TEST_KEY)." });
  // Pas de clé : le serveur se protège par la taille de l'envoi (MAX_UPLOAD) et le nombre de tests actifs (MAX_TESTS).
  let activeCount = 0;
  try { activeCount = (await fs.readdir(TESTS)).length; } catch { /* dossier absent */ }
  if (activeCount >= MAX_TESTS) return json(res, 429, { error: "Trop de tests actifs. Réessayez dans quelques minutes." });
  const body = await readBody(req);
  if (!body) return json(res, 413, { error: `Envoi trop lourd (plus de ${MAX_UPLOAD / 1024 / 1024} Mo).` });
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(body));
  } catch {
    return json(res, 400, { error: "Archive illisible." });
  }
  const sceneRaw = entries["scene.json"];
  if (!sceneRaw) return json(res, 400, { error: "scene.json manquant." });
  let doc: unknown;
  try {
    doc = JSON.parse(Buffer.from(sceneRaw).toString("utf8"));
  } catch {
    return json(res, 400, { error: "scene.json illisible." });
  }
  const names = Object.keys(entries).filter((n) => !n.endsWith("/"));
  if (names.length > MAX_FILES) return json(res, 400, { error: "Trop de fichiers." });
  const code = randomBytes(6).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "").padEnd(8, "x").slice(0, 8);
  const dir = path.join(TESTS, code);
  await fs.mkdir(path.join(dir, "assets"), { recursive: true });
  for (const n of names) {
    const data = entries[n];
    const target = inside(dir, n);
    if (data && target && testEntry(n)) await fs.writeFile(target, data);
  }
  const pname = get(get(doc, "project"), "name");
  const ptemplate = get(get(doc, "project"), "template");
  const meta: TestMeta = {
    name: typeof pname === "string" && pname.trim() ? pname.trim().slice(0, 80) : "Expérience AR",
    expiresAt: new Date(Date.now() + TEST_TTL * 1000).toISOString(),
    ...(isTestTemplate(ptemplate) ? { template: ptemplate } : {}),
  };
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(meta));
  console.log(`test ${code} créé (${names.length} fichiers, ${(body.length / 1024 / 1024).toFixed(1)} Mo, jusqu'au ${meta.expiresAt})`);
  json(res, 201, { code, path: `test/${code}/`, expiresAt: meta.expiresAt });
}

/**
 * Page du lecteur (runtime/index.html) avec le titre donné, au thème du projet (sinon à celui de l'adresse) : posé dans
 * la page elle-même, le visiteur ne voit pas d'abord le thème par défaut le temps que scene.json arrive.
 */
async function servePlayer(res: http.ServerResponse, title: string, template: string | null, meta: Record<string, string> = {}, head = ""): Promise<void> {
  const html = await fs.readFile(path.join(RUNTIME, "index.html"), "utf8").catch(() => null);
  if (!html) return page(res, 500, "Lecteur absent", "Le lecteur WebAR n'est pas construit sur ce serveur.");
  const tags = Object.entries(meta)
    .map(([k, v]) => `<meta name="${k}" content="${escAttr(v)}">`)
    .join("");
  // Une icône d'onglet fournie par l'appelant remplace l'icône vide de la page.
  const page0 = head.includes('rel="icon"') ? html.replace('<link rel="icon" href="data:,">', "") : html;
  const out = page0.replaceAll("Expérience AR", escHtml(title)).replace(/<head>/, `<head>${tags}${head}`);
  const theme = THEMES.find((t) => t.id === template);
  send(res, 200, !theme ? out : out.replace(/<html\b/, `<html data-template="${theme.id}"`), "text/html; charset=utf-8", { "x-robots-tag": "noindex" });
}

/** Fichier du lecteur (viewer.js, chunks/, themes/), pris dans celui de l'appli. */
async function serveRuntime(req: http.IncomingMessage, res: http.ServerResponse, file: string): Promise<void> {
  const target = inside(RUNTIME, file);
  const type = STATIC_TYPES[ext(file)];
  if (target && type && (await serveFile(req, res, target, type, cacheFor(file)))) return;
  send(res, 404, "introuvable");
}

/**
 * Lecteur unique du template de l'adresse (sinon de ?template=, sinon le template par défaut) : /lecteur/. Il ouvre un
 * projet fait avec ce template où qu'il soit hébergé (src/viewer/main.ts, page « reader » ; core/scene-doc.ts). Le
 * serveur ne lit pas le projet : c'est le navigateur du visiteur qui le charge chez son hébergeur.
 */
async function serveReader(req: http.IncomingMessage, res: http.ServerResponse, url: URL, rest: string): Promise<void> {
  if (rest === "") {
    res.writeHead(301, { location: `/lecteur/${url.search}` });
    res.end();
    return;
  }
  const file = rest.replace(/^\//, "");
  const fallback = THEMES.find((t) => t.default) ?? null;
  const byHost = hostTheme(req);
  const theme = byHost ?? THEMES.find((t) => t.id === url.searchParams.get("template")) ?? fallback;
  if (file === "manifest.webmanifest" && theme) return send(res, 200, readerManifest(theme, !byHost), "application/manifest+json", { "cache-control": "no-cache" });
  if (file !== "" && file !== "index.html") return serveRuntime(req, res, file);
  if (!theme || !fallback) return page(res, 500, "Lecteur indisponible", "Les templates de l'appli sont absents de ce serveur.");
  // Le lecteur ne fait confiance qu'au catalogue de son template (docs/catalogue.md).
  const meta: Record<string, string> = { "ar-page": "reader", "ar-template": theme.id, "ar-default-template": fallback.id };
  if (theme.catalogue) meta["ar-catalogue"] = theme.catalogue;
  const id = url.searchParams.get("p") ?? "";
  const preview = theme.catalogue && /^[a-z0-9]{10}$/.test(id) ? await projectPreview(theme.catalogue, id) : null;
  return servePlayer(res, theme.name, theme.id, meta, readerHead(theme, !byHost) + previewTags(theme, req, url, preview));
}

// ---------- aperçu d'un lien ----------
// Un lien /lecteur/?p=<id> collé dans une messagerie (WhatsApp, iMessage…) montre le titre et la miniature du projet, pas
// ceux du lecteur : le serveur demande le projet au catalogue du template (même réponse que celle que lit le lecteur)
// et pose les balises Open Graph. Réponses gardées 10 minutes ; catalogue lent ou injoignable : aperçu du lecteur.

interface Preview {
  name: string;
  description: string;
  thumb: string | null;
}

const PREVIEW_TTL = 10 * 60 * 1000;
const previews = new Map<string, { at: number; value: Preview | null }>();

async function projectPreview(catalogue: string, id: string): Promise<Preview | null> {
  const key = `${catalogue}${id}`;
  const hit = previews.get(key);
  if (hit && Date.now() - hit.at < PREVIEW_TTL) return hit.value;
  let value: Preview | null = null;
  try {
    const r = await fetch(`${catalogue}projects/${id}`, { signal: AbortSignal.timeout(3000), headers: { accept: "application/json" } });
    if (r.ok) {
      const p: unknown = await r.json();
      const name = get(p, "name");
      const thumb = get(p, "thumb");
      const card = get(p, "card");
      const authors = get(card, "authors");
      const year = get(card, "year");
      const names = Array.isArray(authors) ? authors.map((a: unknown) => get(a, "name")).filter((n): n is string => typeof n === "string" && n !== "") : [];
      if (typeof name === "string" && name.trim()) {
        value = {
          name: name.trim().slice(0, 120),
          description: [names.join(", "), typeof year === "number" ? String(year) : ""].filter(Boolean).join(" · ").slice(0, 200),
          thumb: typeof thumb === "string" && /^https:\/\/\S+$/.test(thumb) ? thumb : null,
        };
      }
    }
  } catch {
    // Catalogue lent ou injoignable : aperçu du lecteur, sans garder l'échec.
    return null;
  }
  if (previews.size > 500) previews.clear();
  previews.set(key, { at: Date.now(), value });
  return value;
}

/** Balises Open Graph du lien : celles du projet ouvert (?p=), sinon celles du lecteur du template. */
function previewTags(t: ServerTheme, req: http.IncomingMessage, url: URL, p: Preview | null): string {
  const host = req.headers.host ?? "";
  const origin = /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `https://${host}` : "";
  const og: Record<string, string> = {
    "og:type": "website",
    "og:site_name": t.readerName,
    "og:title": p ? p.name : t.readerName,
    "og:description": p ? p.description || t.readerName : t.tagline.replace(/\n/g, " "),
    ...(origin ? { "og:url": `${origin}/lecteur/${url.search}` } : {}),
  };
  const image = p?.thumb ?? (origin ? `${origin}${readerIcon(t, 512)}` : null);
  if (image) og["og:image"] = image;
  const tags = Object.entries(og).map(([k, v]) => `<meta property="${k}" content="${escAttr(v)}">`).join("");
  return `${tags}<meta name="twitter:card" content="${p?.thumb ? "summary_large_image" : "summary"}">`;
}

/** Icônes du lecteur installé (dessinées à la construction : build/modules.ts, d'après public/reader-icon.svg). */
const readerIcon = (t: ServerTheme, size: number): string => (t.files ? `/${t.id}/reader-icon-${size}.png` : `/icon-${size}.png`);

/**
 * Le lecteur s'installe comme une appli (écran d'accueil du téléphone), distincte de l'éditeur : son propre manifeste,
 * limité à /lecteur/, au nom et à l'icône du lecteur du template. Hors de l'adresse du template, ?template= est gardé
 * pour que l'appli installée rouvre le bon lecteur.
 */
function readerManifest(t: ServerTheme, keepTemplate: boolean): string {
  const start = keepTemplate ? `/lecteur/?template=${t.id}` : "/lecteur/";
  return `${JSON.stringify(
    {
      id: start,
      name: t.readerName,
      short_name: t.readerName,
      description: t.tagline.replace(/\n/g, " "),
      lang: "fr",
      start_url: start,
      scope: "/lecteur/",
      display: "standalone",
      background_color: t.themeColor,
      theme_color: t.themeColor,
      icons: [
        { src: readerIcon(t, 192), sizes: "192x192", type: "image/png", purpose: "any" },
        { src: readerIcon(t, 512), sizes: "512x512", type: "image/png", purpose: "any" },
        { src: readerIcon(t, 512), sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    null,
    2,
  )}\n`;
}

/** Balises de la page du lecteur pour l'installer : manifeste, icônes (iPhone compris), nom sur l'écran d'accueil. */
function readerHead(t: ServerTheme, keepTemplate: boolean): string {
  const manifest = keepTemplate ? `manifest.webmanifest?template=${t.id}` : "manifest.webmanifest";
  const favicon = t.files ? `<link rel="icon" href="/${t.id}/favicon.svg" type="image/svg+xml">` : "";
  return (
    `<link rel="manifest" href="/lecteur/${escAttr(manifest)}">${favicon}<link rel="apple-touch-icon" href="${readerIcon(t, 192)}">` +
    `<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">` +
    `<meta name="apple-mobile-web-app-status-bar-style" content="black"><meta name="apple-mobile-web-app-title" content="${escAttr(t.readerName)}">`
  );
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
  if (file === "" || file === "index.html") return servePlayer(res, meta.name, meta.template ?? hostTheme(req)?.id ?? null);
  if (testEntry(file)) {
    const target = inside(path.join(TESTS, code), file);
    const type = TARGET_TYPES[ext(file)];
    if (target && type && (await serveFile(req, res, target, type, file === "scene.json" ? "no-cache" : "public, max-age=600"))) return;
    return send(res, 404, "introuvable");
  }
  // Lecteur : celui de l'appli (viewer.js, chunks/).
  return serveRuntime(req, res, file);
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

// ---------- thèmes ----------
// Même règle que src/sdk/themes.ts, d'après dist/themes.json (écrit à la construction par build/modules.ts) : une
// adresse réclamée par un thème (« host » de son theme.json) sert ce thème. Le navigateur reçoit alors le manifeste, les
// icônes et la page d'accueil du thème (dist/<id>/), même hors ligne : le service worker les a mis en cache depuis
// cette adresse. Le serveur ne nomme aucun thème.

interface ServerTheme {
  id: string;
  default: boolean;
  host: RegExp | null;
  /** Template réservé : son éditeur demande un mot de passe (voir « accès réservé »). */
  private: boolean;
  name: string;
  tagline: string;
  themeColor: string;
  files: boolean;
  /** Catalogue des projets du thème (adresse de son API) ; null : pas de catalogue. */
  catalogue: string | null;
  /** Nom du lecteur installé comme une appli (écran d'accueil). */
  readerName: string;
}

function loadThemes(): ServerTheme[] {
  try {
    const raw: unknown = JSON.parse(readFileSync(path.join(ROOT, "themes.json"), "utf8"));
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((t: unknown): ServerTheme[] => {
      const id = get(t, "id");
      const host = get(t, "host");
      const name = get(t, "name");
      const tagline = get(t, "tagline");
      const color = get(t, "themeColor");
      const catalogue = get(t, "catalogue");
      const readerName = get(t, "readerName");
      if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(id) || typeof name !== "string" || typeof tagline !== "string" || typeof color !== "string") return [];
      return [{ id, default: get(t, "default") === true, host: typeof host === "string" && host ? new RegExp(host, "i") : null, private: get(t, "private") === true && typeof host === "string" && host !== "", name, tagline, themeColor: color, files: get(t, "files") === true, catalogue: typeof catalogue === "string" && /^https:\/\/\S+\/$/.test(catalogue) ? catalogue : null, readerName: typeof readerName === "string" && readerName ? readerName : name }];
    });
  } catch {
    console.warn("dist/themes.json absent ou illisible : thème par défaut seulement");
    return [];
  }
}

const THEMES = loadThemes();

const hostTheme = (req: http.IncomingMessage): ServerTheme | null => THEMES.find((t) => t.host?.test(req.headers.host ?? "")) ?? null;

/** Fichiers de l'éditeur remplacés par ceux du thème de l'adresse. */
const THEME_FILES = ["manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"];

const escAttr = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Page de l'éditeur au thème de l'adresse (titre, couleur du navigateur, description, icônes). */
function themedEditorPage(html: string, t: ServerTheme): string {
  return html
    .replace(/<html\b/, `<html data-template="${t.id}"`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escAttr(t.name)}</title>`)
    .replace(/(<meta name="theme-color" content=")[^"]*/, `$1${escAttr(t.themeColor)}`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${escAttr(t.tagline.replace(/\n/g, " "))}`)
    .replace('href="./icon.svg"', `href="./${t.id}/icon.svg"`)
    .replace('href="./icon-192.png"', `href="./${t.id}/icon-192.png"`);
}

// ---------- accès réservé ----------
// À l'adresse d'un template « private », l'éditeur ne s'ouvre qu'avec le mot de passe de ce template. Son empreinte
// (scrypt, jamais le mot de passe) est dans themes/<id>/password.json, écrite sur le poste de Rudy par
// scripts/mot-de-passe.mjs ; elle n'est pas copiée dans dist/ (donc jamais servie). Sans ce fichier, l'éditeur reste
// fermé. La session (cookie de 30 jours) est signée par une clé tirée au hasard et gardée dans AR_DATA ; changer le mot
// de passe change la signature attendue, ce qui ferme toutes les sessions.
// Sont fermés les points d'entrée de l'éditeur : sa page, son manifeste et son service worker. Le reste (scripts,
// styles, icônes) est le code ouvert de l'appli, sans donnée : le lecteur public de cette adresse en a besoin (icônes,
// polices du template). Un appareil qui avait gardé l'éditeur hors ligne reçoit à la place un service worker qui vide le
// cache de l'appli et se désinstalle (les projets, dans IndexedDB, ne sont pas touchés).

const LOGIN = "/connexion";
const LOGOUT = "/deconnexion";
const SESSION_COOKIE = "ar_editeur";
const SESSION_DAYS = 30;
const EDITOR_ENTRIES = new Set(["/", "/index.html", "/manifest.webmanifest", "/sw.js"]);
const LOGIN_TRIES = 10;
const LOGIN_WINDOW = 15 * 60 * 1000;
const loginTries = new Map<string, { n: number; until: number }>();
const THEMES_DIR = path.resolve(process.env.AR_THEMES ?? "themes");

interface PasswordHash {
  N: number;
  r: number;
  p: number;
  salt: Buffer;
  hash: Buffer;
}

/** Empreinte du mot de passe d'un template (themes/<id>/password.json) ; null : absente ou illisible. */
function readPassword(id: string): PasswordHash | null {
  try {
    const raw: unknown = JSON.parse(readFileSync(path.join(THEMES_DIR, id, "password.json"), "utf8"));
    const [algo, N, r, p, salt, hash] = ["algo", "N", "r", "p", "salt", "hash"].map((k) => get(raw, k));
    if (algo !== "scrypt" || typeof N !== "number" || typeof r !== "number" || typeof p !== "number" || typeof salt !== "string" || typeof hash !== "string") throw new Error("format inconnu");
    const out = { N, r, p, salt: Buffer.from(salt, "base64"), hash: Buffer.from(hash, "base64") };
    if (out.salt.length < 16 || out.hash.length < 32 || N < 2 ** 15) throw new Error("empreinte trop faible");
    return out;
  } catch (e) {
    console.warn(`template ${id} réservé sans mot de passe lisible (${e instanceof Error ? e.message : String(e)}) : éditeur fermé`);
    return null;
  }
}

const PASSWORDS = new Map(THEMES.filter((t) => t.private).map((t) => [t.id, readPassword(t.id)] as const));

/** Clé de signature des sessions : gardée dans AR_DATA (volume persistant), créée au premier démarrage. */
function sessionKey(): Buffer {
  const file = path.join(DATA, "session-key");
  try {
    const k = readFileSync(file);
    if (k.length >= 32) return k;
  } catch {
    // pas encore de clé
  }
  const k = randomBytes(32);
  try {
    mkdirSync(DATA, { recursive: true });
    writeFileSync(file, k, { mode: 0o600 });
  } catch (e) {
    console.warn(`clé de session non enregistrée (${e instanceof Error ? e.message : String(e)}) : les sessions finiront au redémarrage`);
  }
  return k;
}

const SESSION_KEY = sessionKey();

const isPrivateHost = (req: http.IncomingMessage): boolean => hostTheme(req)?.private === true;

function cookie(req: http.IncomingMessage, name: string): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

const sessionMac = (id: string, exp: number, pw: PasswordHash): string => createHmac("sha256", SESSION_KEY).update(`${id}.${exp}.`).update(pw.hash).digest("base64url");

function signedIn(req: http.IncomingMessage): boolean {
  const t = hostTheme(req);
  const pw = t ? PASSWORDS.get(t.id) : null;
  const value = cookie(req, SESSION_COOKIE);
  if (!t || !pw || !value) return false;
  const [id, expRaw, mac] = value.split(".");
  const exp = Number(expRaw);
  if (id !== t.id || !Number.isInteger(exp) || exp * 1000 < Date.now() || !mac) return false;
  const [a, b] = [Buffer.from(mac), Buffer.from(sessionMac(id, exp, pw))];
  return a.length === b.length && timingSafeEqual(a, b);
}

const scryptAsync = (password: string, pw: PasswordHash): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(password, pw.salt, pw.hash.length, { N: pw.N, r: pw.r, p: pw.p, maxmem: 256 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key)));
  });

const KILL_SW =
  `self.addEventListener("install", () => self.skipWaiting());\n` +
  `self.addEventListener("activate", (e) => e.waitUntil((async () => {\n` +
  `  for (const k of await caches.keys()) await caches.delete(k);\n` +
  `  await self.registration.unregister();\n` +
  `  for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url);\n` +
  `})()));\n`;

/** Point d'entrée de l'éditeur demandé sans session : page de connexion, ou service worker qui se désinstalle. */
function lockedEntry(res: http.ServerResponse, p: string): void {
  if (p === "/sw.js") return send(res, 200, KILL_SW, "text/javascript; charset=utf-8");
  if (p === "/manifest.webmanifest") return send(res, 401, "connexion requise");
  res.writeHead(303, { location: LOGIN, "cache-control": "no-store" });
  res.end();
}

function clientIp(req: http.IncomingMessage): string {
  const fwd = req.headers["x-forwarded-for"];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(",")[0]?.trim();
  if (first) return first;
  return req.socket.remoteAddress ?? "?";
}

/** Vrai si cette adresse IP a encore droit à un essai (10 par quart d'heure). */
function loginAllowed(req: http.IncomingMessage): boolean {
  const ip = clientIp(req);
  const now = Date.now();
  const t = loginTries.get(ip);
  if (!t || t.until < now) {
    if (loginTries.size > 5000) loginTries.clear();
    loginTries.set(ip, { n: 1, until: now + LOGIN_WINDOW });
    return true;
  }
  t.n++;
  return t.n <= LOGIN_TRIES;
}

async function readForm(req: http.IncomingMessage): Promise<URLSearchParams> {
  let body = "";
  for await (const chunk of req) {
    body += String(chunk);
    if (body.length > 2048) throw new Error("formulaire trop long");
  }
  return new URLSearchParams(body);
}

/** Page de connexion : le mot de passe du template. */
function loginPage(res: http.ServerResponse, t: ServerTheme | null, note = "", status = 200): void {
  const name = t?.name ?? "Éditeur";
  const color = t?.themeColor ?? "#17181b";
  const fonts = t?.files ? `<link rel="stylesheet" href="/${t.id}/fonts.css">` : "";
  const icon = t?.files ? `<link rel="icon" href="/${t.id}/favicon.svg" type="image/svg+xml">` : "";
  send(
    res,
    status,
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">` +
      `<title>${escHtml(name)} · connexion</title>${icon}${fonts}<meta name="theme-color" content="${escAttr(color)}">` +
      `<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:${escAttr(color)};color:#f4f4f6;font-family:Jost,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px;box-sizing:border-box}` +
      `main{width:100%;max-width:360px}h1{font-weight:500;letter-spacing:.08em;margin:0 0 16px}p{color:#aaa;line-height:1.5}` +
      `form{display:grid;gap:10px;margin:20px 0}input,button{font:inherit;padding:12px 14px;border:1px solid #555;background:transparent;color:inherit}` +
      `button{background:#f4f4f6;color:#000;border-color:#f4f4f6;cursor:pointer}.note{color:#ffb547}.hidden{display:none}</style>` +
      `</head><body><main><h1>${escHtml(name)}</h1>${note ? `<p class="note">${escHtml(note)}</p>` : ""}` +
      `<p>Éditeur réservé.</p><form method="post" action="${LOGIN}">` +
      `<input class="hidden" type="text" name="username" autocomplete="username" value="${escAttr(t?.id ?? "")}" tabindex="-1" aria-hidden="true">` +
      `<input type="password" name="password" required autocomplete="current-password" autofocus placeholder="Mot de passe" aria-label="Mot de passe">` +
      `<button type="submit">Entrer</button></form></main></body></html>`,
    "text/html; charset=utf-8",
  );
}

async function serveLogin(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const theme = hostTheme(req);
  const pw = theme ? PASSWORDS.get(theme.id) : null;
  if (req.method !== "POST") {
    if (signedIn(req)) {
      res.writeHead(303, { location: "/" });
      res.end();
      return;
    }
    return pw ? loginPage(res, theme) : loginPage(res, theme, "Aucun mot de passe n'est réglé pour cet éditeur.", 503);
  }
  if (!theme || !pw) return loginPage(res, theme, "Aucun mot de passe n'est réglé pour cet éditeur.", 503);
  if (!loginAllowed(req)) return loginPage(res, theme, "Trop d'essais. Réessayez dans un quart d'heure.", 429);
  let password: string;
  try {
    password = (await readForm(req)).get("password") ?? "";
  } catch {
    return loginPage(res, theme, "Formulaire illisible.", 400);
  }
  const key = password ? await scryptAsync(password.normalize("NFC"), pw) : null;
  if (!key || !timingSafeEqual(key, pw.hash)) return loginPage(res, theme, "Mot de passe incorrect.", 401);
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 24 * 3600;
  res.writeHead(303, {
    location: "/",
    "cache-control": "no-store",
    "set-cookie": `${SESSION_COOKIE}=${theme.id}.${exp}.${sessionMac(theme.id, exp, pw)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 3600}`,
  });
  res.end();
}

function serveLogout(res: http.ServerResponse): void {
  res.writeHead(303, { location: LOGIN, "cache-control": "no-store", "set-cookie": `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
  res.end();
}

// ---------- éditeur ----------

async function serveEditor(req: http.IncomingMessage, res: http.ServerResponse, pathname: string): Promise<void> {
  let rel = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  const theme = hostTheme(req);
  if (theme && !theme.default && theme.files) {
    if (rel === "index.html") {
      const html = await fs.readFile(path.join(ROOT, "index.html"), "utf8").catch(() => null);
      if (html) return send(res, 200, themedEditorPage(html, theme), "text/html; charset=utf-8", { "cache-control": "no-cache" });
    }
    if (THEME_FILES.includes(rel)) rel = `${theme.id}/${rel}`;
  }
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
    if (p === "/api/health") return json(res, 200, { ok: true, relay: !!KEY, tests: !!KEY });
    if (p === "/api/target" && req.method === "POST") return relay(req, res, url);
    if (p === "/api/tests" && req.method === "POST") return createTest(req, res);
    if (p.startsWith("/api/")) return json(res, 404, { error: "Service retiré : la diffusion passe maintenant par la cible réglée dans l'éditeur (S3 ou FTP)." });
    const t = /^\/test\/([^/]+)(\/.*)?$/.exec(p);
    if (t && read) return serveTest(req, res, t[1] ?? "", t[2] ?? "");
    const r = /^\/lecteur(\/.*)?$/.exec(p);
    if (r && read) return serveReader(req, res, url, r[1] ?? "");
    if (isPrivateHost(req)) {
      if (p === LOGIN && (read || req.method === "POST")) return serveLogin(req, res);
      if (p === LOGOUT && read) return serveLogout(res);
      if (read && EDITOR_ENTRIES.has(p) && !signedIn(req)) return lockedEntry(res, p);
    }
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

await fs.mkdir(TESTS, { recursive: true }).catch((e: unknown) => console.error("dossier", TESTS, e));
void cleanup();
// Nettoyage toutes les 5 minutes (un lien expiré est refusé dès son expiration, même avant).
setInterval(() => void cleanup(), 5 * 60 * 1000).unref();
server.listen(PORT, () => console.log(`AR sur le port ${PORT} (relais et tests ${KEY ? "activés" : "désactivés"})`));
