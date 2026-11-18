// Cibles de diffusion : un bucket S3 (Garage, MinIO, AWS…) ou un serveur FTP. Le serveur de l'appli ne garde rien :
// chaque appel apporte la configuration de la cible (réglée dans l'éditeur, ou le bucket NoCode réglé sur le serveur)
// et repart une fois les fichiers déposés.
// S3 : signature AWS v4 écrite ici (node:crypto), adresses « path-style » (endpoint/bucket/clé), comme Garage l'attend.
// FTP : client minimal (node:net, node:tls) en mode passif, avec FTPS explicite (AUTH TLS) en option.

import { createHash, createHmac } from "node:crypto";
import net from "node:net";
import tls from "node:tls";

export interface S3Target {
  kind: "s3";
  endpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  prefix: string;
}

export interface FtpTarget {
  kind: "ftp";
  host: string;
  port: number;
  user: string;
  password: string;
  /** FTPS explicite (AUTH TLS) : conseillé, le mot de passe ne passe pas en clair. */
  secure: boolean;
  /** Dossier de départ sur le serveur FTP (ex. /www/ar). */
  dir: string;
}

export type Target = S3Target | FtpTarget;

/**
 * Cible réglée sur le serveur, avec les mêmes variables que l'appli punchlines (bucket NoCode) : MINIO_ENDPOINT (hôte,
 * sans https://), MINIO_USE_SSL, MINIO_REGION, MINIO_BUCKET_NAME, MINIO_ACCESS_KEY, MINIO_SECRET_KEY ; AR_S3_PREFIX
 * (dossier dans le bucket, « ar » par défaut). Ses clés ne quittent jamais le serveur. null si elle n'est pas réglée.
 */
export function serverTarget(env: NodeJS.ProcessEnv = process.env): S3Target | null {
  const host = (env.MINIO_ENDPOINT ?? "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const bucket = (env.MINIO_BUCKET_NAME ?? "").trim();
  const accessKey = (env.MINIO_ACCESS_KEY ?? "").trim();
  const secretKey = (env.MINIO_SECRET_KEY ?? "").trim();
  if (!host || !bucket || !accessKey || !secretKey) return null;
  const ssl = (env.MINIO_USE_SSL ?? "true").trim() !== "false";
  return parseS3({ endpoint: `${ssl ? "https" : "http"}://${host}`, region: env.MINIO_REGION ?? "eu-west-1", bucket, accessKey, secretKey, prefix: env.AR_S3_PREFIX ?? "ar" });
}

/** Erreur à montrer telle quelle dans l'éditeur. */
export class TargetError extends Error {}

const get = (o: unknown, k: string): unknown => (typeof o === "object" && o !== null ? Reflect.get(o, k) : undefined);
const str = (o: unknown, k: string): string => {
  const v = get(o, k);
  return typeof v === "string" ? v.trim() : "";
};

/** Chemin relatif sûr (pas de .., pas de chemin absolu, pas de fichier caché). "" : la racine de la cible. */
export function safeRel(p: string): string | null {
  const clean = p.replace(/^\/+|\/+$/g, "");
  if (clean === "") return "";
  if (clean.length > 400 || clean.split("/").some((s) => s === "" || s === "." || s === ".." || s.startsWith(".") || /[\\\0\r\n]/.test(s))) return null;
  return clean;
}

const join = (...parts: string[]): string => parts.filter((p) => p !== "").join("/");

function parseS3(raw: unknown): S3Target {
  const endpoint = str(raw, "endpoint").replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+(:\d+)?$/.test(endpoint)) throw new TargetError("Adresse S3 invalide : https://hôte (sans chemin), par exemple https://s3.garage.exemple.fr");
  const bucket = str(raw, "bucket");
  if (!/^[a-z0-9][a-z0-9.-]{1,62}$/.test(bucket)) throw new TargetError("Nom de bucket invalide.");
  const accessKey = str(raw, "accessKey");
  const secretKey = str(raw, "secretKey");
  if (!accessKey || !secretKey) throw new TargetError("Clé d'accès S3 manquante.");
  const prefix = safeRel(str(raw, "prefix"));
  if (prefix === null) throw new TargetError("Dossier dans le bucket invalide.");
  return { kind: "s3", endpoint, region: str(raw, "region") || "garage", bucket, accessKey, secretKey, prefix };
}

export function parseTarget(raw: unknown): Target {
  const kind = str(raw, "kind");
  if (kind === "s3") return parseS3(raw);
  if (kind === "ftp") {
    const host = str(raw, "host");
    if (!/^[A-Za-z0-9.-]+$/.test(host)) throw new TargetError("Nom du serveur FTP invalide (sans ftp:// ni chemin).");
    const port = Number(get(raw, "port") ?? 21) || 21;
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new TargetError("Port FTP invalide.");
    const user = str(raw, "user");
    if (!user) throw new TargetError("Identifiant FTP manquant.");
    const dir = str(raw, "dir");
    const rel = safeRel(dir);
    if (rel === null) throw new TargetError("Dossier FTP invalide.");
    const password = get(raw, "password");
    return { kind, host, port, user, password: typeof password === "string" ? password : "", secure: get(raw, "secure") !== false, dir: dir.startsWith("/") ? `/${rel}` : rel };
  }
  throw new TargetError("Type de diffusion inconnu (S3 ou FTP).");
}

/** Ce qu'on sait faire sur une cible. Les chemins sont relatifs à la racine de la cible (préfixe ou dossier). */
export interface TargetClient {
  put(path: string, data: Uint8Array, type: string, cache: string): Promise<void>;
  /** null : fichier absent. */
  read(path: string): Promise<Uint8Array | null>;
  /** Fichiers sous `dir` (chemins relatifs à la racine de la cible). */
  list(dir: string): Promise<string[]>;
  remove(path: string): Promise<void>;
  /** Vérifie l'accès (identifiants, bucket ou dossier). */
  check(): Promise<void>;
  close(): Promise<void>;
}

export async function connect(t: Target): Promise<TargetClient> {
  if (t.kind === "s3") return new S3Client(t);
  const c = new FtpClient(t);
  await c.open();
  return c;
}

// ---------- S3 ----------

const sha256 = (d: Uint8Array | string): string => createHash("sha256").update(d).digest("hex");
const hmac = (k: Uint8Array | string, d: string): Buffer => createHmac("sha256", k).update(d).digest();
/** Encodage des adresses S3 (RFC 3986 : seuls A-Z a-z 0-9 - _ . ~ restent tels quels). */
const enc = (s: string): string => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const xmlText = (s: string): string =>
  s.replace(/&(lt|gt|amp|quot|apos|#(\d+)|#x([0-9a-f]+));/gi, (m: string, name: string, dec?: string, hex?: string) => {
    if (dec) return String.fromCodePoint(Number(dec));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return ENTITIES[name.toLowerCase()] ?? m;
  });
const xmlAll = (xml: string, tag: string): string[] => [...xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, "g"))].map((m) => xmlText(m[1] ?? ""));

export class S3Client implements TargetClient {
  constructor(private readonly t: S3Target) {}

  private key(path: string): string {
    return join(this.t.prefix, path);
  }

  /** Lecture brute d'un fichier (pages publiées servies par l'appli), avec Range pour les vidéos sur Safari. */
  async raw(path: string, range?: string): Promise<Response> {
    return this.request("GET", this.key(path), {}, undefined, range ? { range } : {});
  }

  private async request(method: string, key: string, query: Record<string, string>, body?: Uint8Array, headers: Record<string, string> = {}): Promise<Response> {
    const t = this.t;
    const url = new URL(t.endpoint);
    const canonicalUri = `/${enc(t.bucket)}${key ? `/${key.split("/").map(enc).join("/")}` : ""}`;
    const canonicalQuery = Object.keys(query)
      .sort()
      .map((k) => `${enc(k)}=${enc(query[k] ?? "")}`)
      .join("&");
    const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const day = now.slice(0, 8);
    const payload = sha256(body ?? "");
    const h: Record<string, string> = { ...headers, host: url.host, "x-amz-content-sha256": payload, "x-amz-date": now };
    const names = Object.keys(h)
      .map((k) => k.toLowerCase())
      .sort();
    const lower = Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v.trim()]));
    const canonicalHeaders = names.map((k) => `${k}:${lower[k] ?? ""}\n`).join("");
    const signed = names.join(";");
    const scope = `${day}/${t.region}/s3/aws4_request`;
    const canonical = [method, canonicalUri, canonicalQuery, canonicalHeaders, signed, payload].join("\n");
    const toSign = ["AWS4-HMAC-SHA256", now, scope, sha256(canonical)].join("\n");
    const kSigning = hmac(hmac(hmac(hmac(`AWS4${t.secretKey}`, day), t.region), "s3"), "aws4_request");
    const signature = createHmac("sha256", kSigning).update(toSign).digest("hex");
    // fetch fixe lui-même l'en-tête host.
    const sent = Object.fromEntries(Object.entries(lower).filter(([k]) => k !== "host"));
    sent.authorization = `AWS4-HMAC-SHA256 Credential=${t.accessKey}/${scope}, SignedHeaders=${signed}, Signature=${signature}`;
    let res: Response;
    try {
      res = await fetch(`${t.endpoint}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ""}`, { method, headers: sent, body, signal: AbortSignal.timeout(60_000) });
    } catch (e) {
      throw new TargetError(`Serveur S3 injoignable (${t.endpoint}) : ${e instanceof Error ? e.message : String(e)}`);
    }
    return res;
  }

  private async fail(res: Response, what: string): Promise<never> {
    const text = await res.text().catch(() => "");
    const code = xmlAll(text, "Code")[0] ?? "";
    const msg = xmlAll(text, "Message")[0] ?? "";
    const known: Record<string, string> = {
      InvalidAccessKeyId: "clé d'accès inconnue",
      SignatureDoesNotMatch: "clé secrète refusée",
      AccessDenied: "accès refusé à ce bucket",
      NoSuchBucket: "bucket introuvable",
      AuthorizationHeaderMalformed: "région refusée (Garage : « garage » en général)",
    };
    throw new TargetError(`S3, ${what} : ${known[code] ?? (msg || code || `erreur ${res.status}`)}.`);
  }

  async put(path: string, data: Uint8Array, type: string, cache: string): Promise<void> {
    const res = await this.request("PUT", this.key(path), {}, data, { "content-type": type, "cache-control": cache });
    if (!res.ok) await this.fail(res, `envoi de ${path}`);
    await res.arrayBuffer();
  }

  async read(path: string): Promise<Uint8Array | null> {
    const res = await this.request("GET", this.key(path), {});
    if (res.status === 404) {
      const text = await res.text();
      if (xmlAll(text, "Code")[0] === "NoSuchBucket") throw new TargetError("S3 : bucket introuvable.");
      return null;
    }
    if (!res.ok) await this.fail(res, `lecture de ${path}`);
    return new Uint8Array(await res.arrayBuffer());
  }

  async list(dir: string): Promise<string[]> {
    const root = this.t.prefix ? `${this.t.prefix}/` : "";
    const prefix = join(this.t.prefix, dir);
    const out: string[] = [];
    let token = "";
    for (let page = 0; page < 200; page++) {
      const q: Record<string, string> = { "list-type": "2", prefix: prefix ? `${prefix}/` : "", "max-keys": "1000" };
      if (token) q["continuation-token"] = token;
      const res = await this.request("GET", "", q);
      if (!res.ok) await this.fail(res, "liste des fichiers");
      const xml = await res.text();
      for (const k of xmlAll(xml, "Key")) if (k.startsWith(root)) out.push(k.slice(root.length));
      token = xmlAll(xml, "NextContinuationToken")[0] ?? "";
      if (!token || xmlAll(xml, "IsTruncated")[0] !== "true") break;
    }
    return out;
  }

  async remove(path: string): Promise<void> {
    const res = await this.request("DELETE", this.key(path), {});
    if (!res.ok && res.status !== 404) await this.fail(res, `suppression de ${path}`);
    await res.arrayBuffer();
  }

  async check(): Promise<void> {
    const res = await this.request("GET", "", { "list-type": "2", "max-keys": "1", prefix: this.t.prefix ? `${this.t.prefix}/` : "" });
    if (!res.ok) await this.fail(res, "connexion");
    await res.arrayBuffer();
  }

  async close(): Promise<void> {
    // rien à fermer : une requête HTTP par opération
  }
}

// ---------- FTP ----------

interface Reply {
  code: number;
  text: string;
}

class FtpClient implements TargetClient {
  private socket: net.Socket | tls.TLSSocket | null = null;
  private buffer = "";
  private waiting: ((r: Reply) => void) | null = null;
  private queue: Reply[] = [];
  private failure: Error | null = null;
  private dirs = new Set<string>();
  /** Dossier de départ, en chemin absolu sur le serveur FTP. */
  private base = "/";

  constructor(private readonly t: FtpTarget) {}

  private abs(path: string): string {
    if (!path) return this.base;
    return `${this.base.replace(/\/+$/, "")}/${path}`;
  }

  private attach(s: net.Socket | tls.TLSSocket): void {
    this.socket = s;
    s.setEncoding("utf8");
    s.on("data", (chunk: string) => this.onData(chunk));
    s.on("error", (e: Error) => this.onFailure(e));
    s.on("close", () => this.onFailure(new TargetError("FTP : connexion fermée par le serveur.")));
  }

  private onFailure(e: Error): void {
    this.failure ??= e;
    const w = this.waiting;
    this.waiting = null;
    w?.({ code: 0, text: e.message });
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    // Réponse : « 123 texte », ou sur plusieurs lignes « 123-… » jusqu'à « 123 … ».
    for (;;) {
      const m = /^(\d{3})([ -])/.exec(this.buffer);
      if (!m) {
        const nl = this.buffer.indexOf("\n");
        if (nl < 0) return;
        this.buffer = this.buffer.slice(nl + 1);
        continue;
      }
      const code = m[1] ?? "000";
      let end: number;
      if (m[2] === " ") end = this.buffer.indexOf("\n");
      else {
        const last = new RegExp(`(^|\\n)${code} [^\\n]*\\n`).exec(this.buffer);
        end = last ? last.index + last[0].length - 1 : -1;
      }
      if (end < 0) return;
      const text = this.buffer.slice(0, end).trim();
      this.buffer = this.buffer.slice(end + 1);
      const reply = { code: Number(code), text };
      const w = this.waiting;
      if (w) {
        this.waiting = null;
        w(reply);
      } else this.queue.push(reply);
    }
  }

  private next(): Promise<Reply> {
    const r = this.queue.shift();
    if (r) return Promise.resolve(r);
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting = null;
        reject(new TargetError("FTP : le serveur ne répond pas."));
      }, 30_000);
      this.waiting = (reply) => {
        clearTimeout(timer);
        if (reply.code === 0) reject(this.failure ?? new TargetError("FTP : connexion perdue."));
        else resolve(reply);
      };
    });
  }

  /** Envoie une commande et attend la réponse finale (les réponses 1xx sont des étapes). */
  private async send(cmd: string): Promise<Reply> {
    if (!this.socket || this.failure) throw this.failure ?? new TargetError("FTP : pas connecté.");
    this.socket.write(`${cmd}\r\n`);
    let r = await this.next();
    while (r.code < 200) r = await this.next();
    return r;
  }

  private async expect(cmd: string, ok: (code: number) => boolean, what: string): Promise<Reply> {
    const r = await this.send(cmd);
    if (!ok(r.code)) throw new TargetError(`FTP, ${what} : ${r.text.replace(/^\d{3}[ -]?/, "")}`);
    return r;
  }

  async open(): Promise<void> {
    const t = this.t;
    const s = net.connect({ host: t.host, port: t.port });
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new TargetError(`FTP : ${t.host}:${t.port} injoignable.`)), 20_000);
      s.once("connect", () => {
        clearTimeout(timer);
        resolve();
      });
      s.once("error", (e) => {
        clearTimeout(timer);
        reject(new TargetError(`FTP : ${t.host}:${t.port} injoignable (${e.message}).`));
      });
    });
    this.attach(s);
    const hello = await this.next();
    if (hello.code !== 220) throw new TargetError(`FTP : accueil inattendu (${hello.text}).`);
    if (t.secure) {
      await this.expect("AUTH TLS", (c) => c === 234, "chiffrement (FTPS) refusé — décochez « FTPS » si le serveur ne le propose pas");
      s.removeAllListeners("data");
      s.removeAllListeners("error");
      s.removeAllListeners("close");
      const secured = tls.connect({ socket: s, servername: t.host });
      await new Promise<void>((resolve, reject) => {
        secured.once("secureConnect", resolve);
        secured.once("error", (e: Error) => reject(new TargetError(`FTPS : ${e.message}`)));
      });
      this.attach(secured);
    }
    const u = await this.send(`USER ${t.user}`);
    if (u.code === 331) await this.expect(`PASS ${t.password}`, (c) => c === 230 || c === 202, "identifiants refusés");
    else if (u.code !== 230) throw new TargetError(`FTP, identifiants refusés : ${u.text}`);
    if (t.secure) {
      await this.send("PBSZ 0");
      await this.expect("PROT P", (c) => c === 200, "chiffrement des transferts refusé");
    }
    await this.expect("TYPE I", (c) => c === 200, "mode binaire refusé");
    // Chemins absolus partout : un CWD (test de dossier) ne change pas la destination des fichiers.
    const pwd = /"((?:[^"]|"")*)"/.exec((await this.send("PWD")).text);
    const home = (pwd?.[1] ?? "/").replace(/""/g, '"') || "/";
    const dir = t.dir.replace(/\/+$/, "");
    this.base = dir.startsWith("/") ? dir : dir ? `${home.replace(/\/+$/, "")}/${dir}` : home;
    if (this.base !== "/" && (await this.send(`CWD ${this.base}`)).code !== 250) {
      // Dossier de départ absent : on le crée, niveau par niveau.
      const parts = this.base.split("/").filter((p) => p !== "");
      for (let i = 1; i <= parts.length; i++) await this.send(`MKD /${parts.slice(0, i).join("/")}`);
      if ((await this.send(`CWD ${this.base}`)).code !== 250) throw new TargetError(`FTP : impossible de créer le dossier « ${this.base} ».`);
    }
  }

  /** Connexion de données (mode passif), chiffrée comme la connexion de contrôle. */
  private async data(): Promise<net.Socket | tls.TLSSocket> {
    const r = await this.send("PASV");
    let port: number;
    let host = this.t.host;
    const m = /(\d+),(\d+),(\d+),(\d+),(\d+),(\d+)/.exec(r.text);
    if (r.code === 227 && m) {
      port = Number(m[5]) * 256 + Number(m[6]);
      const ip = `${m[1]}.${m[2]}.${m[3]}.${m[4]}`;
      // Un serveur derrière un routeur annonce souvent son adresse privée : on garde alors celle du serveur.
      if (!/^(10|127|0)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(ip)) host = ip;
    } else {
      const e = await this.send("EPSV");
      const p = /\(\|\|\|(\d+)\|\)/.exec(e.text);
      if (e.code !== 229 || !p) throw new TargetError("FTP : mode passif refusé.");
      port = Number(p[1]);
    }
    const plain = net.connect({ host, port });
    await new Promise<void>((resolve, reject) => {
      plain.once("connect", resolve);
      plain.once("error", (e) => reject(new TargetError(`FTP : transfert impossible (${e.message}).`)));
    });
    if (!this.t.secure || !(this.socket instanceof tls.TLSSocket)) return plain;
    // Beaucoup de serveurs FTPS exigent de reprendre la session TLS de la connexion de contrôle.
    return tls.connect({ socket: plain, servername: this.t.host, session: this.socket.getSession() });
  }

  private async mkdirs(dir: string): Promise<void> {
    if (!dir || this.dirs.has(dir)) return;
    const parts = dir.split("/");
    for (let i = 1; i <= parts.length; i++) {
      const sub = parts.slice(0, i).join("/");
      if (this.dirs.has(sub)) continue;
      await this.send(`MKD ${this.abs(sub)}`); // 257 créé, 550 s'il existe déjà
      this.dirs.add(sub);
    }
  }

  private async transfer(cmd: string, write?: Uint8Array): Promise<Uint8Array> {
    const sock = await this.data();
    const chunks: Buffer[] = [];
    const done = new Promise<void>((resolve, reject) => {
      sock.on("data", (c: Buffer) => chunks.push(c));
      sock.once("end", resolve);
      sock.once("close", () => resolve());
      sock.once("error", (e: Error) => reject(new TargetError(`FTP : transfert interrompu (${e.message}).`)));
    });
    // Une erreur de transfert pendant l'attente de la réponse du serveur ne doit pas arrêter le serveur de l'appli.
    void done.catch(() => undefined);
    if (!this.socket) throw new TargetError("FTP : pas connecté.");
    this.socket.write(`${cmd}\r\n`);
    const start = await this.next();
    if (start.code >= 300) {
      sock.destroy();
      throw new TargetError(`FTP : ${start.text.replace(/^\d{3}[ -]?/, "")}`);
    }
    if (write) sock.end(Buffer.from(write));
    await done;
    const end = start.code >= 200 ? start : await this.next();
    if (end.code >= 300) throw new TargetError(`FTP : ${end.text.replace(/^\d{3}[ -]?/, "")}`);
    return new Uint8Array(Buffer.concat(chunks));
  }

  async put(path: string, data: Uint8Array): Promise<void> {
    const slash = path.lastIndexOf("/");
    await this.mkdirs(slash > 0 ? path.slice(0, slash) : "");
    await this.transfer(`STOR ${this.abs(path)}`, data);
  }

  async read(path: string): Promise<Uint8Array | null> {
    const size = await this.send(`SIZE ${this.abs(path)}`);
    if (size.code === 550) return null;
    try {
      return await this.transfer(`RETR ${this.abs(path)}`);
    } catch (e) {
      if (e instanceof TargetError && /no such|not found|introuvable|n'existe|550/i.test(e.message)) return null;
      throw e;
    }
  }

  private async isDir(path: string): Promise<boolean> {
    const r = await this.send(`CWD ${this.abs(path)}`);
    return r.code === 250;
  }

  /** Noms contenus dans un dossier ([] s'il est absent ou vide). */
  private async names(dir: string): Promise<string[]> {
    try {
      return Buffer.from(await this.transfer(`NLST ${this.abs(dir)}`))
        .toString("utf8")
        .split(/\r?\n/)
        .map((n) => n.trim().split("/").pop() ?? "")
        .filter((n) => n && n !== "." && n !== "..");
    } catch {
      return [];
    }
  }

  async list(dir: string): Promise<string[]> {
    const out: string[] = [];
    const walk = async (d: string, depth: number): Promise<void> => {
      if (depth > 6) return;
      for (const n of await this.names(d)) {
        const p = join(d, n);
        if (await this.isDir(p)) await walk(p, depth + 1);
        else out.push(p);
      }
    };
    await walk(dir, 0);
    return out;
  }

  async remove(path: string): Promise<void> {
    await this.send(`DELE ${this.abs(path)}`);
  }

  /** Retire `dir` et ses sous-dossiers, vidés auparavant (les plus profonds d'abord). */
  async removeDirs(dir: string): Promise<void> {
    const walk = async (d: string, depth: number): Promise<void> => {
      if (depth > 6) return;
      for (const n of await this.names(d)) {
        const p = join(d, n);
        if (await this.isDir(p)) await walk(p, depth + 1);
      }
      await this.send(`RMD ${this.abs(d)}`);
    };
    if (await this.isDir(dir)) await walk(dir, 0);
  }

  async check(): Promise<void> {
    if (!(await this.isDir(""))) throw new TargetError(`FTP : le dossier « ${this.base} » est inaccessible.`);
  }

  async close(): Promise<void> {
    try {
      if (this.socket && !this.failure) {
        this.socket.write("QUIT\r\n");
        this.socket.end();
      }
    } catch {
      // déjà fermé
    }
    this.socket?.destroy();
  }
}

export function isFtp(c: TargetClient): c is FtpClient {
  return c instanceof FtpClient;
}
