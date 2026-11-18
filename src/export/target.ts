// Cible de diffusion : où vont les projets publiés. Par défaut le bucket NoCode (Garage), réglé sur le serveur de
// l'appli avec les variables de punchlines : ses clés ne passent jamais par le navigateur, et le serveur sert ses pages
// en lecture seule sous /v/. Sinon, un autre bucket S3 ou un serveur FTP, réglés ici et gardés sur cet ordinateur
// (localStorage). Dans tous les cas le serveur ne garde rien : il relaie chaque envoi (POST /api/target).
// La cible contient :
//   index.html, viewer.js, chunks/   page de scan et lecteur
//   catalog.json                     liste des projets publiés
//   p/<id>/                          un projet (sa page, scene.json, assets/…)

import { zipSync } from "fflate";

export interface S3Settings {
  endpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  prefix: string;
}

export interface FtpSettings {
  host: string;
  port: number;
  user: string;
  password: string;
  secure: boolean;
  dir: string;
}

export interface TargetSettings {
  /** server : le bucket NoCode réglé sur le serveur de l'appli. */
  kind: "server" | "s3" | "ftp";
  s3: S3Settings;
  ftp: FtpSettings;
  /** Adresse publique où la cible sert ses fichiers (site web du bucket, domaine du FTP), avec / final. */
  publicUrl: string;
  /** Clé de l'appli (AR_TEST_KEY) : autorise le serveur à relayer les envois. */
  key: string;
}

const STORE = "ar:target";
const OLD_KEY = "ar:test-key";

export const DEFAULT_TARGET: TargetSettings = {
  kind: "server",
  s3: { endpoint: "", region: "garage", bucket: "", accessKey: "", secretKey: "", prefix: "" },
  ftp: { host: "", port: 21, user: "", password: "", secure: true, dir: "" },
  publicUrl: "",
  key: "",
};

const obj = (v: unknown): object => (typeof v === "object" && v !== null ? v : {});
const s = (o: object, k: string, d = ""): string => {
  const v: unknown = Reflect.get(o, k);
  return typeof v === "string" ? v : d;
};

export function loadTarget(): TargetSettings {
  let raw: unknown = null;
  let oldKey = "";
  try {
    raw = JSON.parse(localStorage.getItem(STORE) ?? "null");
    oldKey = localStorage.getItem(OLD_KEY) ?? "";
  } catch {
    raw = null;
  }
  const o = obj(raw);
  const s3 = obj(Reflect.get(o, "s3"));
  const ftp = obj(Reflect.get(o, "ftp"));
  const port: unknown = Reflect.get(ftp, "port");
  return {
    kind: s(o, "kind") === "ftp" ? "ftp" : s(o, "kind") === "s3" ? "s3" : "server",
    s3: { endpoint: s(s3, "endpoint"), region: s(s3, "region", "garage"), bucket: s(s3, "bucket"), accessKey: s(s3, "accessKey"), secretKey: s(s3, "secretKey"), prefix: s(s3, "prefix") },
    ftp: { host: s(ftp, "host"), port: typeof port === "number" ? port : 21, user: s(ftp, "user"), password: s(ftp, "password"), secure: Reflect.get(ftp, "secure") !== false, dir: s(ftp, "dir") },
    publicUrl: s(o, "publicUrl"),
    // Les versions précédentes gardaient la clé à part (fenêtres Tester et Publier).
    key: s(o, "key") || oldKey,
  };
}

export function saveTarget(t: TargetSettings): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(t));
    window.dispatchEvent(new Event("ar-target"));
  } catch {
    // stockage indisponible (navigation privée) : les réglages seront redemandés
  }
}

/** Adresse publique normalisée (avec / final), ou "" si elle n'est pas en https. */
export function publicBase(t: TargetSettings): string {
  if (t.kind === "server") return new URL("v/", document.baseURI).href;
  const u = t.publicUrl.trim();
  if (!/^https:\/\/[^\s]+$/.test(u)) return "";
  return u.endsWith("/") ? u : `${u}/`;
}

/** Ce qui manque pour diffuser ; "" si la cible est complète. */
export function targetProblem(t: TargetSettings): string {
  if (!t.key.trim()) return "Renseignez la clé de l'appli.";
  if (t.kind === "server") return "";
  if (t.kind === "s3") {
    const c = t.s3;
    if (!c.endpoint.trim() || !c.bucket.trim() || !c.accessKey.trim() || !c.secretKey.trim()) return "Renseignez l'adresse S3, le bucket et la clé d'accès.";
  } else if (!t.ftp.host.trim() || !t.ftp.user.trim()) return "Renseignez le serveur FTP et l'identifiant.";
  if (!publicBase(t)) return "Renseignez l'adresse publique (https://…) où les visiteurs ouvrent les pages.";
  return "";
}

export function targetLabel(t: TargetSettings): string {
  if (t.kind === "server") return "Bucket NoCode";
  if (t.kind === "s3") return `S3 · ${t.s3.bucket || "?"}${t.s3.prefix ? `/${t.s3.prefix.replace(/^\/+|\/+$/g, "")}` : ""}`;
  return `FTP · ${t.ftp.host || "?"}${t.ftp.dir ? ` ${t.ftp.dir}` : ""}`;
}

/** Réglages envoyés au relais (sans l'adresse publique ni la clé, qui part dans l'en-tête Authorization). */
function wire(t: TargetSettings): string {
  const body = t.kind === "server" ? { kind: "server" } : t.kind === "s3" ? { kind: "s3", ...t.s3 } : { kind: "ftp", ...t.ftp };
  const bytes = new TextEncoder().encode(JSON.stringify(body));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function call(t: TargetSettings, query: Record<string, string>, body?: Blob): Promise<Response> {
  if (!navigator.onLine) throw new Error("Pas de connexion : la diffusion demande Internet.");
  const problem = targetProblem(t);
  if (problem) throw new Error(`Réglages de diffusion incomplets. ${problem}`);
  const res = await fetch(new URL(`api/target?${new URLSearchParams(query).toString()}`, document.baseURI), {
    method: "POST",
    headers: { authorization: `Bearer ${t.key.trim()}`, "x-ar-target": wire(t), ...(body ? { "content-type": "application/zip" } : {}) },
    body,
  });
  if (res.ok || res.status === 404) return res;
  if (res.status === 405) throw new Error("La diffusion n'est pas disponible sur cette version de l'appli (sans serveur).");
  const b: unknown = await res.json().catch(() => null);
  const e: unknown = Reflect.get(obj(b), "error");
  throw new Error(typeof e === "string" ? e : `Refusé par le serveur (${res.status}).`);
}

export interface PutFile {
  path: string;
  data: Blob;
}

/** Vérifie les identifiants et l'accès au bucket ou au dossier. */
export async function checkTarget(t: TargetSettings): Promise<void> {
  const res = await call(t, { op: "check" });
  if (!res.ok) throw new Error("Relais de diffusion introuvable sur ce serveur.");
}

/** Lit un fichier de la cible ; null s'il n'existe pas. */
export async function readTargetFile(t: TargetSettings, path: string): Promise<Blob | null> {
  const res = await call(t, { op: "read", path });
  return res.status === 404 ? null : res.blob();
}

/**
 * Dépose des fichiers dans `dir` (chemins relatifs à ce dossier). `clean` : retire ensuite de `dir` les fichiers
 * qui ne font plus partie de l'envoi (médias retirés du projet).
 */
export async function putTargetFiles(t: TargetSettings, dir: string, files: PutFile[], clean = false): Promise<void> {
  const entries: Record<string, Uint8Array> = {};
  for (const f of files) entries[f.path] = new Uint8Array(await f.data.arrayBuffer());
  // Les médias sont déjà compressés : l'archive ne sert qu'à tout envoyer d'un coup.
  const zip = new Blob([zipSync(entries, { level: 0 })], { type: "application/zip" });
  const res = await call(t, { op: "put", dir, ...(clean ? { clean: "1" } : {}) }, zip);
  if (!res.ok) throw new Error("Relais de diffusion introuvable sur ce serveur.");
}

/** Ce que le serveur de l'appli sait faire : relais, tests, bucket NoCode réglé (bucket et dossier) ou non. */
export async function serverInfo(): Promise<{ relay: boolean; server: string | null }> {
  try {
    const res = await fetch(new URL("api/health", document.baseURI), { cache: "no-store" });
    const b: unknown = await res.json();
    const sv: unknown = Reflect.get(obj(b), "server");
    const label = typeof sv === "object" && sv !== null ? `${s(sv, "bucket")}${s(sv, "prefix") ? `/${s(sv, "prefix")}` : ""}` : null;
    return { relay: Reflect.get(obj(b), "relay") === true, server: label };
  } catch {
    return { relay: false, server: null };
  }
}

/** Retire un dossier de la cible (projet dépublié). */
export async function removeTargetDir(t: TargetSettings, dir: string): Promise<void> {
  await call(t, { op: "remove", dir });
}
