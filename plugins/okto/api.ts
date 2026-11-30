// Publication dans un espace okto.it : chaque projet devient une appli de l'espace, à son adresse
// https://<id>.app.okto.page, avec ses versions (retour à une version précédente depuis app.okto.it).
// Plugin intégré « okto.it » (plugins/okto/), qu'on active ou désactive dans Réglages › Plugins.
// - Connexion okto.it (auth.ts) : la personne publie dans les espaces dont elle est membre et qu'elle a ouverts
//   à AR ; tout membre de l'espace met à jour ses applis, comme sur app.okto.it.
// - Fichiers : ceux du lien de test (buildExport du cœur), mis dans une archive .tar.gz (tarGz du cœur) ; 50 Mo au plus.
// - API d'app.okto.it (0.32.0, docs/applis.md § 7 ter) : GET /api/v1/upload-apps (compte, espaces et leurs applis),
//   POST /api/v1/upload-apps { name, space } (nouvelle appli), POST /api/v1/upload-apps/<id>/releases (nouvelle version).
// - L'appli du projet est notée dans le projet (data.ts, avec son espace) dès sa création : republier met à jour la
//   même appli, depuis n'importe quel poste. Appli supprimée entre-temps : une nouvelle est créée, et c'est signalé.
// - Avant d'envoyer l'archive, AR renouvelle le jeton et relit la liste des applis : un refus rendu en cours d'envoi
//   peut arriver au navigateur comme une simple coupure (proxy), on l'évite.

import { type AssetUrl, buildExport, megabytes, type Project, projectWeightError, type ProjectStore, tarGz } from "../../src/sdk/index.ts";
import { OktoAuthError, oktoAccess, oktoLogout, rememberOktoEmail } from "./auth.ts";
import type { OktoPublish } from "./data.ts";

export const OKTO_APP_URL = "https://app.okto.it";
export const OKTO_MAX_BYTES = 50 * 1024 * 1024;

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
  /** Appli déjà notée dans le projet (null : première publication). */
  known: OktoPublish | null;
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
  const heavy = projectWeightError(files);
  if (heavy) throw new Error(heavy);
  o.onStep?.("Préparation de l'archive…");
  const archive = await tarGz(files);
  if (archive.size > OKTO_MAX_BYTES) {
    throw new Error(`Le projet fait ${megabytes(archive.size)} une fois préparé : ${megabytes(OKTO_MAX_BYTES)} au plus sur okto.it. Allégez les vidéos ou les modèles 3D.`);
  }
  o.onStep?.("Vérification de votre compte okto.it…");
  const account = await oktoAccount();
  const warnings = missing.map((m) => `Fichier introuvable, non publié : ${m}`);
  const known = o.known;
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
