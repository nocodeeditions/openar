// Publication dans un espace okto.it : chaque projet devient une appli de l'espace, à son adresse
// https://<id>.app.okto.page, avec ses versions (retour à une version précédente depuis app.okto.it).
// Plugin intégré « okto.it » (src/plugins/builtin.ts), qu'on active ou désactive dans Réglages › Plugins.
// - Connexion okto.it (okto-auth.ts) : la personne publie dans les espaces dont elle est membre et qu'elle a ouverts
//   à AR ; tout membre de l'espace met à jour ses applis, comme sur app.okto.it.
// - Fichiers : ceux du lien de test (webar.ts, buildExport), mis dans une archive .tar.gz faite ici ; 50 Mo au plus.
// - API d'app.okto.it (0.32.0, docs/applis.md § 7 ter) : GET /api/v1/upload-apps (compte, espaces et leurs applis),
//   POST /api/v1/upload-apps { name, space } (nouvelle appli), POST /api/v1/upload-apps/<id>/releases (nouvelle version).
// - L'appli du projet est notée dans le projet (publish.okto, avec son espace) dès sa création : republier met à jour la
//   même appli, depuis n'importe quel poste. Appli supprimée entre-temps : une nouvelle est créée, et c'est signalé.
// - Avant d'envoyer l'archive, AR renouvelle le jeton et relit la liste des applis : un refus rendu en cours d'envoi
//   peut arriver au navigateur comme une simple coupure (proxy), on l'évite.

import type { OktoPublish, Project } from "../core/model.ts";
import type { AssetUrl } from "../core/views.ts";
import type { ProjectStore } from "../storage/store.ts";
import { buildExport, type ExportFile } from "./webar.ts";
import { OktoAuthError, oktoAccess, oktoLogout, rememberOktoEmail } from "./okto-auth.ts";

export const OKTO_APP_URL = "https://app.okto.it";
export const OKTO_MAX_BYTES = 50 * 1024 * 1024;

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

export interface OktoApp {
  id: string;
  name: string;
  url: string | null;
}
export interface OktoSpace {
  id: string;
  name: string;
  apps: OktoApp[];
}
export interface OktoAccount {
  email: string;
  spaces: OktoSpace[];
}

const isObj = (v: unknown): v is object => typeof v === "object" && v !== null;
const field = (o: unknown, k: string): unknown => (isObj(o) ? Reflect.get(o, k) : undefined);
const text = (o: unknown, k: string): string => {
  const v = field(o, k);
  return typeof v === "string" ? v : "";
};

export class OktoError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, message: string, code = "") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Réponse d'app.okto.it : 401 `session` = connexion expirée ou retirée (oubliée ici, à refaire). */
function refused(status: number, out: unknown, fallback: string): Error {
  if (status === 401) {
    oktoLogout();
    return new OktoAuthError("Connexion okto.it expirée ou retirée : reconnectez-vous.");
  }
  return new OktoError(status, text(out, "message") || fallback, text(out, "error"));
}

async function call(method: "GET" | "POST", path: string, body?: BodyInit, headers: Record<string, string> = {}): Promise<unknown> {
  const access = await oktoAccess();
  let res: Response;
  try {
    res = await fetch(`${OKTO_APP_URL}${path}`, { method, headers: { authorization: `Bearer ${access}`, ...headers }, body, cache: "no-store" });
  } catch {
    throw new OktoError(0, "app.okto.it ne répond pas : vérifiez la connexion à Internet.");
  }
  const out: unknown = await res.json().catch(() => null);
  if (!res.ok) throw refused(res.status, out, `app.okto.it a refusé la demande (${res.status}).`);
  return out;
}

/**
 * Envoi de l'archive : XMLHttpRequest plutôt que fetch, seul moyen de suivre l'avancement d'un envoi dans un navigateur.
 * Mêmes erreurs que call().
 */
function upload(access: string, path: string, archive: Blob, headers: Record<string, string>, onProgress?: (sent: number, total: number) => void): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${OKTO_APP_URL}${path}`);
    xhr.setRequestHeader("authorization", `Bearer ${access}`);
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
      else reject(refused(xhr.status, out, `app.okto.it a refusé l'envoi (${xhr.status}).`));
    };
    xhr.send(archive);
  });
}

const appOf = (a: unknown): OktoApp => ({ id: text(a, "id"), name: text(a, "name"), url: text(a, "url") || null });

/** Compte connecté : adresse, et espaces ouverts à AR avec les applis qui y sont publiées depuis AR. */
export async function oktoAccount(): Promise<OktoAccount> {
  const out = await call("GET", "/api/v1/upload-apps");
  const spaces = field(out, "spaces");
  const email = text(field(out, "user"), "email");
  if (email) rememberOktoEmail(email);
  return {
    email,
    spaces: Array.isArray(spaces)
      ? spaces.map((s: unknown) => {
          const apps = field(s, "apps");
          return { id: text(s, "id"), name: text(s, "name"), apps: Array.isArray(apps) ? apps.map(appOf) : [] };
        })
      : [],
  };
}

/** Espace où se trouve l'appli, d'après le compte (null : appli absente, supprimée ou espace plus ouvert). */
export const spaceOfApp = (account: OktoAccount, appId: string): OktoSpace | null => account.spaces.find((s) => s.apps.some((a) => a.id === appId)) ?? null;

export interface OktoPublishOptions {
  project: Project;
  store: ProjectStore;
  assetUrl: AssetUrl;
  /** Espace choisi pour une première publication (id d'un des espaces du compte). */
  space?: string;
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

async function createApp(name: string, space: string): Promise<{ id: string; url: string }> {
  const out = await call("POST", "/api/v1/upload-apps", JSON.stringify({ name, space }), { "content-type": "application/json" });
  const id = text(out, "id");
  const url = text(out, "url");
  if (!id || !url.startsWith("https://")) throw new Error("Réponse inattendue d'app.okto.it à la création de l'appli.");
  return { id, url };
}

/** Publie le projet : crée son appli au besoin (dans l'espace choisi), puis envoie une nouvelle version. */
export async function publishToOkto(o: OktoPublishOptions): Promise<OktoPublishResult> {
  const { files, missing } = await buildExport(o.project, o.store, { assetUrl: o.assetUrl, quickLook: true, onStep: o.onStep });
  o.onStep?.("Préparation de l'archive…");
  const archive = await tarGz(files);
  if (archive.size > OKTO_MAX_BYTES) {
    throw new Error(`Le projet fait ${megabytes(archive.size)} une fois préparé : ${megabytes(OKTO_MAX_BYTES)} au plus sur okto.it. Allégez les vidéos ou les modèles 3D.`);
  }
  o.onStep?.("Vérification de votre compte okto.it…");
  const account = await oktoAccount();
  const warnings = missing.map((m) => `Fichier introuvable, non publié : ${m}`);
  const known = o.project.publish.okto;
  let app: { id: string; url: string; space: string } | null = null;
  if (known) {
    const where = spaceOfApp(account, known.app);
    if (where) app = { id: known.app, url: known.url, space: where.id };
    else warnings.push("L'appli précédente de ce projet n'est plus accessible (supprimée, ou espace plus ouvert à AR) : une nouvelle a été créée.");
  }
  let created = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!app) {
      const space = account.spaces.find((s) => s.id === o.space) ?? (account.spaces.length === 1 ? account.spaces[0] : undefined);
      if (!space) throw new OktoError(400, account.spaces.length ? "Choisissez l'espace okto.it où publier ce projet." : "Aucun espace okto.it ouvert à AR : reconnectez-vous et cochez un espace.", "espace");
      o.onStep?.(`Création de l'appli dans « ${space.name} »…`);
      const made = await createApp(o.project.name, space.id);
      app = { ...made, space: space.id };
      created = true;
      await o.onCreated?.({ app: app.id, url: app.url, published_at: "", space: app.space });
    }
    o.onStep?.(`Envoi : 0 Mo sur ${megabytes(archive.size)}…`);
    try {
      // Jeton relu juste avant l'envoi : valable au moins deux minutes (renouvelé au besoin).
      const access = await oktoAccess();
      const out = await upload(
        access,
        `/api/v1/upload-apps/${encodeURIComponent(app.id)}/releases`,
        archive,
        { "content-type": "application/gzip", "x-okto-message": encodeURIComponent(`Publication depuis AR : ${o.project.name}`) },
        (sent, total) => {
          o.onProgress?.(sent, total);
          o.onStep?.(sent < total ? `Envoi : ${megabytes(sent)} sur ${megabytes(total)}…` : "Archive reçue : contrôle et mise en ligne par okto.it…");
        },
      );
      const url = text(out, "url") || app.url;
      return {
        okto: { app: app.id, url, published_at: new Date().toISOString(), space: app.space },
        created,
        active: field(out, "active") !== false,
        files: files.length,
        bytes: archive.size,
        warnings,
      };
    } catch (e) {
      // Appli supprimée pendant la publication : une nouvelle, une seule fois.
      if (e instanceof OktoError && e.status === 404 && !created) {
        warnings.push("L'appli précédente de ce projet n'existe plus : une nouvelle a été créée.");
        const space = app.space;
        app = null;
        o.space = o.space ?? space;
        continue;
      }
      throw e;
    }
  }
  throw new Error("La publication n'a pas abouti.");
}
