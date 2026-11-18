// Couche fichiers : tout accès disque de l'appli passe par ProjectStore.
// - "folder"  : un vrai dossier choisi par l'utilisateur (File System Access, Chrome/Edge), lu et écrit
//               directement, sans serveur. Les médias restent sur le disque.
// - "browser" : stockage privé du navigateur (OPFS), pour Safari/Firefox ou sans dossier.
// Une version Tauri n'aura qu'à fournir une autre implémentation de ProjectStore.

import { del, get, set } from "idb-keyval";
import { newProject, parseProject, type Project } from "../core/model.ts";

export type StoreKind = "folder" | "browser";

export interface ProjectStore {
  readonly key: string;
  readonly kind: StoreKind;
  /** Nom du dossier (mode dossier) ou du projet (mode navigateur). */
  readonly label: string;
  readProject(): Promise<Project>;
  writeProject(p: Project): Promise<void>;
  readAsset(file: string): Promise<Blob | null>;
  writeAsset(file: string, data: Blob): Promise<void>;
  /** Efface un fichier de assets/ (rien s'il n'existe pas). */
  deleteAsset(file: string): Promise<void>;
  /** Noms des fichiers de assets/. */
  listAssets(): Promise<string[]>;
  /** Dossier où écrire l'export WebAR (`webar/` du projet), si le mode le permet. */
  exportDir(): Promise<FileSystemDirectoryHandle | null>;
}

const PROJECT_FILE = "project.json";
const ASSETS = "assets";

class DirStore implements ProjectStore {
  constructor(
    readonly key: string,
    readonly kind: StoreKind,
    readonly label: string,
    private readonly dir: FileSystemDirectoryHandle,
  ) {}

  async readProject(): Promise<Project> {
    const fh = await this.dir.getFileHandle(PROJECT_FILE);
    const text = await (await fh.getFile()).text();
    return parseProject(JSON.parse(text));
  }

  async writeProject(p: Project): Promise<void> {
    await writeFile(this.dir, PROJECT_FILE, new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }));
  }

  async readAsset(file: string): Promise<Blob | null> {
    try {
      const assets = await this.dir.getDirectoryHandle(ASSETS);
      return await (await assets.getFileHandle(file)).getFile();
    } catch {
      return null;
    }
  }

  async writeAsset(file: string, data: Blob): Promise<void> {
    const assets = await this.dir.getDirectoryHandle(ASSETS, { create: true });
    await writeFile(assets, file, data);
  }

  async deleteAsset(file: string): Promise<void> {
    try {
      const assets = await this.dir.getDirectoryHandle(ASSETS);
      await assets.removeEntry(file);
    } catch {
      // Déjà absent : rien à faire.
    }
  }

  async listAssets(): Promise<string[]> {
    const out: string[] = [];
    try {
      const assets = await this.dir.getDirectoryHandle(ASSETS);
      for await (const [name, h] of assets.entries()) if (h.kind === "file") out.push(name);
    } catch {
      // Pas encore de dossier assets/.
    }
    return out;
  }

  async exportDir(): Promise<FileSystemDirectoryHandle | null> {
    return this.kind === "folder" ? this.dir.getDirectoryHandle("webar", { create: true }) : null;
  }
}

export async function writeFile(dir: FileSystemDirectoryHandle, name: string, data: Blob): Promise<void> {
  const fh = await dir.getFileHandle(name, { create: true });
  const w = await fh.createWritable();
  await w.write(data);
  await w.close();
}

// ---------- projets récents (IndexedDB : les poignées de dossier s'y conservent) ----------

export interface RecentProject {
  key: string;
  kind: StoreKind;
  name: string;
  /** Mode dossier : la poignée du dossier. Mode navigateur : le nom du sous-dossier OPFS. */
  handle: FileSystemDirectoryHandle | string;
  opened: number;
}

const RECENTS = "ar:recents";

export async function listRecents(): Promise<RecentProject[]> {
  const r = await get<RecentProject[]>(RECENTS);
  return (r ?? []).sort((a, b) => b.opened - a.opened);
}

async function remember(r: RecentProject): Promise<void> {
  const all = (await listRecents()).filter((x) => x.key !== r.key);
  await set(RECENTS, [r, ...all].slice(0, 30));
}

export async function forgetRecent(key: string): Promise<void> {
  const all = (await listRecents()).filter((x) => x.key !== key);
  await set(RECENTS, all);
}

export async function renameRecent(key: string, name: string): Promise<void> {
  const all = await listRecents();
  const r = all.find((x) => x.key === key);
  if (!r || r.name === name) return;
  r.name = name;
  await set(RECENTS, all);
}

// ---------- capacités du navigateur ----------

export const canUseFolders = typeof window !== "undefined" && "showDirectoryPicker" in window;
export const canUseBrowserStorage = typeof navigator !== "undefined" && typeof navigator.storage?.getDirectory === "function";

async function ensurePermission(dir: FileSystemDirectoryHandle): Promise<boolean> {
  const opts = { mode: "readwrite" } as const;
  if ((await dir.queryPermission(opts)) === "granted") return true;
  return (await dir.requestPermission(opts)) === "granted";
}

async function opfsProjects(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle("projects", { create: true });
}

/** Demande au navigateur de ne pas effacer les projets stockés en interne. */
export async function persistStorage(): Promise<boolean> {
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false;
  }
}

// ---------- ouvrir / créer ----------

export class StoreError extends Error {}

async function hasProjectFile(dir: FileSystemDirectoryHandle): Promise<boolean> {
  try {
    await dir.getFileHandle(PROJECT_FILE);
    return true;
  } catch {
    return false;
  }
}

/** Ouvre un dossier de projet existant (contient project.json). Mode dossier uniquement. */
export async function openFolder(): Promise<{ store: ProjectStore; project: Project } | null> {
  let dir: FileSystemDirectoryHandle;
  try {
    dir = await window.showDirectoryPicker({ id: "ar-project", mode: "readwrite" });
  } catch {
    return null; // annulé
  }
  if (!(await hasProjectFile(dir))) throw new StoreError(`Le dossier « ${dir.name} » ne contient pas de projet (project.json).`);
  const store = new DirStore(`folder:${crypto.randomUUID()}`, "folder", dir.name, dir);
  const project = await store.readProject();
  await remember({ key: store.key, kind: "folder", name: project.name, handle: dir, opened: Date.now() });
  return { store, project };
}

/** Crée un projet dans un dossier choisi (vide ou nouveau). */
export async function createInFolder(name: string): Promise<{ store: ProjectStore; project: Project } | null> {
  let dir: FileSystemDirectoryHandle;
  try {
    dir = await window.showDirectoryPicker({ id: "ar-project", mode: "readwrite" });
  } catch {
    return null;
  }
  if (await hasProjectFile(dir)) throw new StoreError(`Le dossier « ${dir.name} » contient déjà un projet : utilisez « Ouvrir un dossier ».`);
  const store = new DirStore(`folder:${crypto.randomUUID()}`, "folder", dir.name, dir);
  const project = newProject(name);
  await store.writeProject(project);
  await remember({ key: store.key, kind: "folder", name, handle: dir, opened: Date.now() });
  return { store, project };
}

export async function createInBrowser(name: string): Promise<{ store: ProjectStore; project: Project }> {
  const id = crypto.randomUUID();
  const dir = await (await opfsProjects()).getDirectoryHandle(id, { create: true });
  const store = new DirStore(`browser:${id}`, "browser", name, dir);
  const project = newProject(name);
  await store.writeProject(project);
  await remember({ key: store.key, kind: "browser", name, handle: id, opened: Date.now() });
  void persistStorage();
  return { store, project };
}

export async function openRecent(r: RecentProject): Promise<{ store: ProjectStore; project: Project }> {
  let dir: FileSystemDirectoryHandle;
  if (typeof r.handle === "string") {
    try {
      dir = await (await opfsProjects()).getDirectoryHandle(r.handle);
    } catch {
      throw new StoreError("Ce projet n'existe plus dans le navigateur.");
    }
  } else {
    dir = r.handle;
    if (!(await ensurePermission(dir))) throw new StoreError("Accès au dossier refusé.");
  }
  const store = new DirStore(r.key, r.kind, typeof r.handle === "string" ? r.name : dir.name, dir);
  let project: Project;
  try {
    project = await store.readProject();
  } catch {
    throw new StoreError(`Projet illisible ou introuvable dans « ${store.label} ».`);
  }
  await remember({ ...r, name: project.name, opened: Date.now() });
  return { store, project };
}

/** Supprime un projet stocké dans le navigateur (les projets en dossier ne sont qu'oubliés). */
export async function deleteRecent(r: RecentProject): Promise<void> {
  if (typeof r.handle === "string") await (await opfsProjects()).removeEntry(r.handle, { recursive: true });
  await forgetRecent(r.key);
}

/** Oublie tout (tests). */
export async function clearRecents(): Promise<void> {
  await del(RECENTS);
}
