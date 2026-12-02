// Couche fichiers : tout accès disque de l'appli passe par ProjectStore.
// - "folder"  : un vrai dossier choisi par l'utilisateur (File System Access, Chrome/Edge), lu et écrit
//               directement, sans serveur. Les médias restent sur le disque.
// - "browser" : stockage privé du navigateur (OPFS). On n'y crée plus de projet (l'appli deviendra un logiciel à
//               installer, qui travaille dans des dossiers) ; ceux qui existent s'ouvrent, se dupliquent et se suppriment.
// Le logiciel (Electron ou Tauri) n'aura qu'à fournir une autre implémentation de ProjectStore.
// Dans le dossier d'un projet : « Nom du projet.ar » (le projet), assets/ (les médias), thumb.jpg (l'aperçu de
// l'accueil), miniature.jpg (la miniature importée pour le cartel, s'il y en a une) et webar/ (l'export). Un ancien
// project.json est lu, puis remplacé par le fichier .ar au premier enregistrement (project-file.ts).

import { del, get, set } from "idb-keyval";
import type { ProjectCard } from "../core/card.ts";
import { newProject, parseProject, type Project, setProjectCard } from "../core/model.ts";
import { COVER_FILE, isArFile, LEGACY_FILE, pickProjectFile, projectFileName } from "./project-file.ts";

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
  /** Aperçu du projet affiché sur l'accueil (thumb.jpg à côté du fichier .ar). */
  writeThumb(data: Blob): Promise<void>;
  /** Miniature importée pour le cartel (miniature.jpg à côté du fichier .ar) ; null s'il n'y en a pas. */
  readCover(): Promise<Blob | null>;
  writeCover(data: Blob): Promise<void>;
  /** Dossier où écrire l'export WebAR (`webar/` du projet), si le mode le permet. */
  exportDir(): Promise<FileSystemDirectoryHandle | null>;
}

const ASSETS = "assets";
const THUMB = "thumb.jpg";

/** Fichiers du dossier qui peuvent être le projet (.ar, ancien project.json), avec leur date de modification. */
async function projectFiles(dir: FileSystemDirectoryHandle): Promise<{ name: string; modified: number }[]> {
  const out: { name: string; modified: number }[] = [];
  for await (const [name, h] of dir.entries()) {
    if (!(h instanceof FileSystemFileHandle) || (!isArFile(name) && name !== LEGACY_FILE)) continue;
    out.push({ name, modified: (await h.getFile()).lastModified });
  }
  return out;
}

async function findProjectFile(dir: FileSystemDirectoryHandle): Promise<string | null> {
  return pickProjectFile(await projectFiles(dir));
}

class DirStore implements ProjectStore {
  /** Nom du fichier de projet lu ou écrit en dernier (null : pas encore cherché). */
  private file: string | null = null;

  constructor(
    readonly key: string,
    readonly kind: StoreKind,
    readonly label: string,
    private readonly dir: FileSystemDirectoryHandle,
  ) {}

  async readProject(): Promise<Project> {
    const file = await findProjectFile(this.dir);
    if (!file) throw new StoreError(`Aucun fichier de projet (.ar) dans « ${this.label} ».`);
    const text = await (await (await this.dir.getFileHandle(file)).getFile()).text();
    this.file = file;
    return parseProject(JSON.parse(text));
  }

  /**
   * Écrit « Nom du projet.ar ». Si le nom a changé (ou si c'était un ancien project.json), le nouveau fichier est
   * écrit d'abord, puis l'ancien retiré, sauf si c'est le même fichier (disque qui ne distingue pas les majuscules).
   */
  async writeProject(p: Project): Promise<void> {
    const target = projectFileName(p.name);
    const old = this.file ?? (await findProjectFile(this.dir));
    await writeFile(this.dir, target, new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }));
    this.file = target;
    if (!old || old === target) return;
    try {
      const [a, b] = await Promise.all([this.dir.getFileHandle(old), this.dir.getFileHandle(target)]);
      if (!(await a.isSameEntry(b))) await this.dir.removeEntry(old);
    } catch {
      // Ancien fichier déjà absent : rien à faire.
    }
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

  async writeThumb(data: Blob): Promise<void> {
    await writeFile(this.dir, THUMB, data);
  }

  async readCover(): Promise<Blob | null> {
    try {
      return await (await this.dir.getFileHandle(COVER_FILE)).getFile();
    } catch {
      return null;
    }
  }

  async writeCover(data: Blob): Promise<void> {
    await writeFile(this.dir, COVER_FILE, data);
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
  /** Auteur du projet (copie du fichier .ar, pour l'accueil). */
  author?: string;
  /** Template de l'éditeur utilisé pour créer le projet (id du thème, copie du fichier .ar, pour l'accueil). */
  template?: string;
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

/** Garde à jour le nom (et l'auteur, s'il est donné) d'un projet récent. */
export async function renameRecent(key: string, name: string, author?: string): Promise<void> {
  const all = await listRecents();
  const r = all.find((x) => x.key === key);
  if (!r || (r.name === name && (author === undefined || (r.author ?? "") === author))) return;
  r.name = name;
  if (author !== undefined) r.author = author;
  await set(RECENTS, all);
}

// ---------- capacités du navigateur ----------

export const canUseFolders = typeof window !== "undefined" && "showDirectoryPicker" in window;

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
  return (await findProjectFile(dir)) !== null;
}

/**
 * Ouvre un dossier de projet existant (avec un fichier .ar, ou project.json d'avant). Mode dossier uniquement.
 * `template` : celui de l'éditeur, pris par un ancien projet qui n'en a pas (enregistré dans le fichier à la sauvegarde).
 */
export async function openFolder(template: string): Promise<{ store: ProjectStore; project: Project } | null> {
  let dir: FileSystemDirectoryHandle;
  try {
    dir = await window.showDirectoryPicker({ id: "ar-project", mode: "readwrite" });
  } catch {
    return null; // annulé
  }
  if (!(await hasProjectFile(dir))) throw new StoreError(`Le dossier « ${dir.name} » ne contient pas de projet (fichier .ar).`);
  const store = new DirStore(`folder:${crypto.randomUUID()}`, "folder", dir.name, dir);
  const project = await store.readProject();
  project.template ??= template;
  await remember({ key: store.key, kind: "folder", name: project.name, author: project.author, template: project.template, handle: dir, opened: Date.now() });
  return { store, project };
}

/** Crée un projet dans un dossier choisi (vide ou nouveau), avec son cartel (auteurs, année…) et le template de l'éditeur. */
export async function createInFolder(name: string, card: ProjectCard, template: string): Promise<{ store: ProjectStore; project: Project } | null> {
  let dir: FileSystemDirectoryHandle;
  try {
    dir = await window.showDirectoryPicker({ id: "ar-project", mode: "readwrite" });
  } catch {
    return null;
  }
  if (await hasProjectFile(dir)) throw new StoreError(`Le dossier « ${dir.name} » contient déjà un projet : utilisez « Ouvrir un dossier ».`);
  const store = new DirStore(`folder:${crypto.randomUUID()}`, "folder", dir.name, dir);
  const project = newProject(name);
  project.template = template;
  setProjectCard(project, card);
  await store.writeProject(project);
  await remember({ key: store.key, kind: "folder", name, author: project.author, template, handle: dir, opened: Date.now() });
  return { store, project };
}

/** Ouvre un projet de la liste ; `template` : comme pour openFolder. */
export async function openRecent(r: RecentProject, template: string): Promise<{ store: ProjectStore; project: Project }> {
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
  project.template ??= template;
  await remember({ ...r, name: project.name, author: project.author, template: project.template, opened: Date.now() });
  return { store, project };
}

/** Supprime un projet stocké dans le navigateur (les projets en dossier ne sont qu'oubliés). */
export async function deleteRecent(r: RecentProject): Promise<void> {
  if (typeof r.handle === "string") await (await opfsProjects()).removeEntry(r.handle, { recursive: true });
  await forgetRecent(r.key);
}

// ---------- accueil : aperçu, renommer, dupliquer ----------

/** Dossier d'un projet récent ; null si l'accès n'est pas accordé. `ask` : le demander (seulement après un clic). */
async function recentDir(r: RecentProject, ask: boolean): Promise<FileSystemDirectoryHandle | null> {
  if (typeof r.handle === "string") {
    try {
      return await (await opfsProjects()).getDirectoryHandle(r.handle);
    } catch {
      return null;
    }
  }
  const opts = { mode: "readwrite" } as const;
  if ((await r.handle.queryPermission(opts)) === "granted") return r.handle;
  if (!ask) return null;
  return (await r.handle.requestPermission(opts)) === "granted" ? r.handle : null;
}

/** Aperçu enregistré à la dernière fermeture du projet ; null s'il n'y en a pas ou si le dossier n'est pas encore autorisé. */
export async function readRecentThumb(r: RecentProject): Promise<Blob | null> {
  const dir = await recentDir(r, false);
  if (!dir) return null;
  try {
    return await (await dir.getFileHandle(THUMB)).getFile();
  } catch {
    return null;
  }
}

/** Lit un projet récent sans rien demander (dossier déjà autorisé) ; null sinon. Pour la miniature de l'accueil. */
export async function peekRecentProject(r: RecentProject): Promise<{ project: Project; store: ProjectStore } | null> {
  const dir = await recentDir(r, false);
  if (!dir) return null;
  const store = new DirStore(r.key, r.kind, r.name, dir);
  return { project: await store.readProject(), store };
}

/** Lit un projet récent sans l'ouvrir (fenêtre « Modifier le projet ») : le projet et son stockage (miniature). */
export async function readRecentProject(r: RecentProject): Promise<{ project: Project; store: ProjectStore }> {
  const dir = await recentDir(r, true);
  if (!dir) throw new StoreError("Accès au projet refusé.");
  const store = new DirStore(r.key, r.kind, r.name, dir);
  return { project: await store.readProject(), store };
}

/** Change le nom du projet et son cartel (auteurs, année, promo, liens…) ; `cover` : nouvelle miniature importée. */
export async function updateProjectInfo(r: RecentProject, name: string, card: ProjectCard, cover?: Blob | null): Promise<void> {
  const dir = await recentDir(r, true);
  if (!dir) throw new StoreError("Accès au projet refusé.");
  const store = new DirStore(r.key, r.kind, name, dir);
  const p = await store.readProject();
  p.name = name;
  setProjectCard(p, card);
  if (cover) await store.writeCover(cover);
  await store.writeProject(p);
  await renameRecent(r.key, name, p.author ?? "");
}

async function copyDir(from: FileSystemDirectoryHandle, to: FileSystemDirectoryHandle, skip: ReadonlySet<string>): Promise<void> {
  for await (const [name, h] of from.entries()) {
    if (skip.has(name)) continue;
    if (h instanceof FileSystemFileHandle) await writeFile(to, name, await h.getFile());
    else if (h instanceof FileSystemDirectoryHandle) await copyDir(h, await to.getDirectoryHandle(name, { create: true }), new Set());
  }
}

/**
 * Duplique un projet. Dans le navigateur : une copie à côté. Dans un dossier : une copie dans un autre dossier,
 * choisi par l'utilisateur (vide, et pas à l'intérieur du projet). L'export WebAR (webar/) n'est pas copié, et la copie
 * n'est pas publiée : la publier crée un nouveau projet en ligne, sans toucher à celui de l'original. L'auteur est gardé.
 */
export async function duplicateRecent(r: RecentProject): Promise<RecentProject | null> {
  const src = await recentDir(r, true);
  if (!src) throw new StoreError("Accès au projet refusé.");
  const name = `${r.name} (copie)`.slice(0, 60);
  let dir: FileSystemDirectoryHandle;
  let key: string;
  let handle: FileSystemDirectoryHandle | string;
  if (r.kind === "browser") {
    const id = crypto.randomUUID();
    dir = await (await opfsProjects()).getDirectoryHandle(id, { create: true });
    key = `browser:${id}`;
    handle = id;
  } else {
    try {
      dir = await window.showDirectoryPicker({ id: "ar-project", mode: "readwrite" });
    } catch {
      return null; // annulé
    }
    if ((await src.isSameEntry(dir)) || (await src.resolve(dir)) !== null) throw new StoreError("Choisissez un dossier en dehors du projet à copier.");
    if (await hasProjectFile(dir)) throw new StoreError(`Le dossier « ${dir.name} » contient déjà un projet : choisissez un dossier vide.`);
    key = `folder:${crypto.randomUUID()}`;
    handle = dir;
  }
  await copyDir(src, dir, new Set(["webar"]));
  const store = new DirStore(key, r.kind, r.kind === "browser" ? name : dir.name, dir);
  const p = await store.readProject();
  p.name = name;
  delete p.publish.server_id;
  delete p.publish.published_at;
  await store.writeProject(p);
  const copy: RecentProject = { key, kind: r.kind, name, author: p.author, template: p.template, handle, opened: Date.now() };
  await remember(copy);
  return copy;
}

/** Oublie tout (tests). */
export async function clearRecents(): Promise<void> {
  await del(RECENTS);
}
