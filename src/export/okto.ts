// Publication dans un espace okto.it : chaque projet devient une appli de l'espace, à son adresse
// https://<id>.app.okto.page, avec ses versions (retour à une version précédente depuis app.okto.it).
// - Clé d'API okto.it (okto.it › Mon espace › Clés d'API, service « app » coché), gardée sur ce poste seulement
//   (localStorage), comme les réglages de la cible S3 ou FTP ; envoyée à app.okto.it seulement.
// - Fichiers : ceux du lien de test (webar.ts, buildExport), mis dans une archive .tar.gz faite ici ; 50 Mo au plus.
// - API d'app.okto.it (0.31.0, docs/applis.md § 7 ter) : GET /api/v1/upload-apps (clé et espace),
//   POST /api/v1/upload-apps (nouvelle appli), POST /api/v1/upload-apps/<id>/releases (nouvelle version).
// - L'appli du projet est notée dans le projet (publish.okto) : republier met à jour la même appli, depuis n'importe quel
//   poste, avec une clé du même espace. app.okto.it rend à la création un jeton de publication propre à l'appli, gardé
//   dans le projet (publish.okto.token) et exigé à chaque envoi : une clé partagée par une classe ne permet pas de
//   publier le projet d'un autre. Appli supprimée, ou jeton refusé : une nouvelle est créée, et c'est signalé.

import type { OktoPublish, Project } from "../core/model.ts";
import type { AssetUrl } from "../core/views.ts";
import type { ProjectStore } from "../storage/store.ts";
import { buildExport, type ExportFile } from "./webar.ts";

export const OKTO_APP_URL = "https://app.okto.it";
export const OKTO_MAX_BYTES = 50 * 1024 * 1024;
const STORE = "ar:okto-key";
const KEY = /^okto_key_[0-9a-f]{12}_[A-Za-z0-9]{32,64}$/;

export const isOktoKey = (k: string): boolean => KEY.test(k);

export function loadOktoKey(): string {
  try {
    return localStorage.getItem(STORE) ?? "";
  } catch {
    return "";
  }
}

export function saveOktoKey(key: string): void {
  try {
    if (key) localStorage.setItem(STORE, key);
    else localStorage.removeItem(STORE);
  } catch {
    // stockage indisponible (navigation privée) : la clé ne sera pas retenue
  }
  window.dispatchEvent(new Event("ar-okto"));
}

export const megabytes = (n: number): string => `${(Math.round((n / 1024 / 1024) * 10) / 10).toLocaleString("fr-FR")} Mo`;

// ---------- archive .tar.gz ----------

const BLOCK = 512;
const enc = new TextEncoder();

function header(name: string, size: number, type: "0" | "x", prefix = ""): Uint8Array<ArrayBuffer> {
  const h = new Uint8Array(BLOCK);
  const put = (s: string, at: number, len: number) => h.set(enc.encode(s).subarray(0, len), at);
  const oct = (n: number, len: number) => `${n.toString(8).padStart(len - 1, "0")}\0`;
  put(name, 0, 100);
  put(oct(0o644, 8), 100, 8);
  put(oct(0, 8), 108, 8);
  put(oct(0, 8), 116, 8);
  put(oct(size, 12), 124, 12);
  put(oct(0, 12), 136, 12);
  h.fill(0x20, 148, 156);
  put(type, 156, 1);
  put("ustar\0", 257, 6);
  put("00", 263, 2);
  put(prefix, 345, 155);
  let sum = 0;
  for (const b of h) sum += b;
  put(`${sum.toString(8).padStart(6, "0")}\0 `, 148, 8);
  return h;
}

const padding = (n: number): Uint8Array<ArrayBuffer> => new Uint8Array((BLOCK - (n % BLOCK)) % BLOCK);

/** Enregistrement pax « <longueur> path=<chemin>\n » (la longueur compte ses propres chiffres). */
function paxPath(path: string): Uint8Array<ArrayBuffer> {
  const body = enc.encode(` path=${path}\n`).length;
  let len = body + String(body).length;
  if (String(len).length !== String(body).length) len = body + String(len).length;
  return enc.encode(`${len} path=${path}\n`);
}

/** Archive .tar (ustar, pax pour les chemins longs) des fichiers, compressée en gzip par le navigateur. */
export async function tarGz(files: readonly ExportFile[]): Promise<Blob> {
  const parts: BlobPart[] = [];
  for (const f of files) {
    const size = f.data.size;
    const bytes = enc.encode(f.path).length;
    if (bytes > 100) {
      const rec = paxPath(f.path);
      parts.push(header("PaxHeader", rec.length, "x"), rec, padding(rec.length));
    }
    parts.push(header(bytes > 100 ? f.path.slice(0, 99) : f.path, size, "0"), f.data, padding(size));
  }
  parts.push(new Uint8Array(BLOCK * 2));
  const tar = new Blob(parts);
  return new Response(tar.stream().pipeThrough(new CompressionStream("gzip"))).blob();
}

// ---------- API d'app.okto.it ----------

export interface OktoSpace {
  space: { id: string; name: string };
  apps: { id: string; name: string; url: string | null }[];
}

const isObj = (v: unknown): v is object => typeof v === "object" && v !== null;
const field = (o: unknown, k: string): unknown => (isObj(o) ? Reflect.get(o, k) : undefined);
const text = (o: unknown, k: string): string => {
  const v = field(o, k);
  return typeof v === "string" ? v : "";
};

class OktoError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, message: string, code = "") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function call(key: string, method: "GET" | "POST", path: string, body?: BodyInit, headers: Record<string, string> = {}): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${OKTO_APP_URL}${path}`, { method, headers: { authorization: `Bearer ${key}`, ...headers }, body, cache: "no-store" });
  } catch {
    throw new OktoError(0, "app.okto.it ne répond pas : vérifiez la connexion à Internet.");
  }
  const out: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new OktoError(res.status, text(out, "message") || `app.okto.it a refusé l'envoi (${res.status}).`, text(out, "error"));
  return out;
}

/**
 * Envoi de l'archive : XMLHttpRequest plutôt que fetch, seul moyen de suivre l'avancement d'un envoi dans un navigateur.
 * Mêmes erreurs que call() (OktoError avec statut et code).
 */
function upload(key: string, path: string, archive: Blob, headers: Record<string, string>, onProgress?: (sent: number, total: number) => void): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${OKTO_APP_URL}${path}`);
    xhr.setRequestHeader("authorization", `Bearer ${key}`);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.responseType = "text";
    xhr.upload.onprogress = (e) => onProgress?.(e.loaded, e.lengthComputable ? e.total : archive.size);
    xhr.upload.onload = () => onProgress?.(archive.size, archive.size);
    const cut = () =>
      reject(
        new OktoError(
          0,
          `L'envoi vers app.okto.it a été coupé (${megabytes(archive.size)}) : connexion interrompue, ou envoi refusé en route. Réessayez ; si cela se répète, signalez-le avec la taille indiquée.`,
        ),
      );
    xhr.onerror = cut;
    xhr.ontimeout = cut;
    xhr.onabort = cut;
    xhr.onload = () => {
      let out: unknown = null;
      try {
        out = JSON.parse(xhr.responseText);
      } catch {
        out = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(out);
      else reject(new OktoError(xhr.status, text(out, "message") || `app.okto.it a refusé l'envoi (${xhr.status}).`, text(out, "error")));
    };
    xhr.send(archive);
  });
}

/** Vérifie la clé : espace et applis déjà publiées depuis AR. */
export async function oktoSpace(key: string): Promise<OktoSpace> {
  if (!isOktoKey(key)) throw new Error("Clé d'API okto.it attendue : elle commence par okto_key_.");
  const out = await call(key, "GET", "/api/v1/upload-apps");
  const space = field(out, "space");
  const apps = field(out, "apps");
  return {
    space: { id: text(space, "id"), name: text(space, "name") },
    apps: Array.isArray(apps) ? apps.map((a: unknown) => ({ id: text(a, "id"), name: text(a, "name"), url: text(a, "url") || null })) : [],
  };
}

export interface OktoPublishOptions {
  key: string;
  project: Project;
  store: ProjectStore;
  assetUrl: AssetUrl;
  onStep?: (msg: string) => void;
  /** Avancement de l'envoi de l'archive (octets envoyés, total). */
  onProgress?: (sent: number, total: number) => void;
  /**
   * Appli créée, avant l'envoi : à noter tout de suite dans le projet (published_at vide), pour qu'un envoi raté puis
   * relancé reprenne la même appli au lieu d'en créer une autre.
   */
  onCreated?: (okto: OktoPublish) => void | Promise<void>;
}

export interface OktoPublishResult {
  okto: OktoPublish;
  created: boolean;
  /** Faux : version gardée mais pas mise en ligne (une version plus récente l'était déjà). */
  active: boolean;
  files: number;
  bytes: number;
  warnings: string[];
}

async function createApp(key: string, name: string): Promise<{ id: string; url: string; token: string }> {
  const out = await call(key, "POST", "/api/v1/upload-apps", JSON.stringify({ name }), { "content-type": "application/json" });
  const id = text(out, "id");
  const url = text(out, "url");
  const token = text(out, "token");
  if (!id || !url.startsWith("https://") || !token) throw new Error("Réponse inattendue d'app.okto.it à la création de l'appli.");
  return { id, url, token };
}

/** Publie le projet dans l'espace de la clé : crée son appli au besoin, puis envoie une nouvelle version. */
export async function publishToOkto(o: OktoPublishOptions): Promise<OktoPublishResult> {
  if (!isOktoKey(o.key)) throw new Error("Ajoutez votre clé d'API okto.it dans Réglages › Publication.");
  const { files, missing } = await buildExport(o.project, o.store, { assetUrl: o.assetUrl, quickLook: true, onStep: o.onStep });
  o.onStep?.("Préparation de l'archive…");
  const archive = await tarGz(files);
  if (archive.size > OKTO_MAX_BYTES) {
    throw new Error(`Le projet fait ${megabytes(archive.size)} une fois préparé : ${megabytes(OKTO_MAX_BYTES)} au plus sur okto.it. Allégez les vidéos ou les modèles 3D.`);
  }
  const known = o.project.publish.okto;
  let app = known ? { id: known.app, url: known.url, token: known.token } : null;
  let created = false;
  const warnings = missing.map((m) => `Fichier introuvable, non publié : ${m}`);
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!app) {
      o.onStep?.("Création de l'appli dans votre espace okto.it…");
      app = await createApp(o.key, o.project.name);
      created = true;
      await o.onCreated?.({ app: app.id, url: app.url, published_at: "", token: app.token });
    }
    o.onStep?.(`Envoi : 0 Mo sur ${megabytes(archive.size)}…`);
    try {
      const out = await upload(
        o.key,
        `/api/v1/upload-apps/${encodeURIComponent(app.id)}/releases`,
        archive,
        {
          "content-type": "application/gzip",
          "x-okto-app-token": app.token,
          "x-okto-message": encodeURIComponent(`Publication depuis AR : ${o.project.name}`),
        },
        (sent, total) => {
          o.onProgress?.(sent, total);
          o.onStep?.(sent < total ? `Envoi : ${megabytes(sent)} sur ${megabytes(total)}…` : "Archive reçue : contrôle et mise en ligne par okto.it…");
        },
      );
      const url = text(out, "url") || app.url;
      return {
        okto: { app: app.id, url, published_at: new Date().toISOString(), token: app.token },
        created,
        active: field(out, "active") !== false,
        files: files.length,
        bytes: archive.size,
        warnings,
      };
    } catch (e) {
      // Appli supprimée, clé d'un autre espace, ou jeton refusé : une nouvelle appli, une seule fois.
      const gone = e instanceof OktoError && e.status === 404;
      const badToken = e instanceof OktoError && e.status === 403 && e.code === "jeton";
      if ((gone || badToken) && !created) {
        warnings.push(
          gone
            ? "L'appli précédente de ce projet n'existe plus dans cet espace : une nouvelle a été créée."
            : "L'appli précédente de ce projet n'accepte pas ce projet (jeton de publication refusé) : une nouvelle a été créée.",
        );
        app = null;
        continue;
      }
      throw e;
    }
  }
  throw new Error("La publication n'a pas abouti.");
}
