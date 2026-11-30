// État de l'éditeur : projet ouvert, scène et objet sélectionnés, historique (annuler/rétablir),
// enregistrement automatique. Les composants React s'y abonnent avec useEditor().

import { useSyncExternalStore } from "react";
import { type Asset, FIT_SIZE, makeNode, newId, nodeAssetId, type AssetKind, type NodeKind, type Project, type Scene, type SceneNode, type Vec3 } from "../core/model.ts";
import { renameRecent, type ProjectStore } from "../storage/store.ts";
import { compileImageTarget } from "./image-target.ts";
import { canDecodeAnimations, decodeAnimation, embedGltf, LIMITS, probeVideo } from "./media-import.ts";
import { fileWeightWarning, WEIGHT } from "../export/weight.ts";
import { megabytes } from "../export/archive.ts";

export type Mode = "edit" | "preview";
export type Tool = "select" | "move" | "rotate" | "scale";
export type SaveState = "saved" | "pending" | "saving" | "error";

export interface EditorState {
  project: Project;
  sceneId: number;
  selection: number | null;
  mode: Mode;
  tool: Tool;
  save: SaveState;
  saveError: string;
  canUndo: boolean;
  canRedo: boolean;
  /** Incrémenté quand un fichier du projet change (les vues rechargent leurs médias). */
  assetsVersion: number;
  /** Incrémenté quand la vue 3D a fini de charger un objet (voir nodeInfo). */
  infoVersion: number;
}

/** Ce que la vue 3D a appris d'un objet en le chargeant. */
export interface NodeInfo {
  /** Nombre d'animations d'un modèle. */
  clips: number;
  /** Pourquoi l'objet ne s'affiche pas (fichier manquant ou illisible) ; null s'il s'affiche. */
  error: string | null;
}

export interface ImportOptions {
  /** false : les fichiers vont seulement dans la bibliothèque (ex. une image repère), sans objet dans la scène. */
  addToScene?: boolean;
}

const HISTORY_MAX = 100;
const SAVE_DELAY = 800;

export const IMPORT_KINDS: Record<string, AssetKind> = {
  glb: "Model",
  gltf: "Model",
  png: "Image",
  jpg: "Image",
  jpeg: "Image",
  webp: "Image",
  mp3: "Audio",
  wav: "Audio",
  m4a: "Audio",
  ogg: "Audio",
  aac: "Audio",
  webm: "Video",
  mp4: "Video",
  mov: "Video",
  gif: "Sequence",
  otf: "Font",
  ttf: "Font",
  woff: "Font",
  woff2: "Font",
};
// .bin : seulement avec le .gltf qui l'utilise (intégré à l'import).
export const IMPORT_ACCEPT = [...Object.keys(IMPORT_KINDS), "bin"].map((e) => `.${e}`).join(",");

export class Editor {
  private state: EditorState;
  private listeners = new Set<() => void>();
  // Les projets de l'historique ne sont jamais modifiés : chaque changement travaille sur une copie.
  private undoStack: Project[] = [];
  private redoStack: Project[] = [];
  private lastMerge: { key: string; at: number } | null = null;
  private saveTimer = 0;
  private urls = new Map<string, string>();
  private info = new Map<number, NodeInfo>();
  /** Fichiers retirés de la bibliothèque pendant la session : effacés à la fermeture s'ils ne servent plus (annuler reste possible d'ici là). */
  private removedFiles = new Set<string>();

  constructor(
    readonly store: ProjectStore,
    project: Project,
  ) {
    this.state = {
      project,
      sceneId: project.scenes[0]?.id ?? 0,
      selection: null,
      mode: "edit",
      tool: "move",
      save: "saved",
      saveError: "",
      canUndo: false,
      canRedo: false,
      assetsVersion: 0,
      infoVersion: 0,
    };
  }

  // ---------- abonnement ----------
  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  get = (): EditorState => this.state;
  private set(patch: Partial<EditorState>): void {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }

  get scene(): Scene {
    const p = this.state.project;
    return p.scenes.find((s) => s.id === this.state.sceneId) ?? p.scenes[0] ?? { id: 0, name: "", anchor: "Horizontal", anchor_image: 0, anchor_size: 0.2, geo: [0, 0], nodes: [], behaviors: [] };
  }

  get selected(): SceneNode | null {
    const id = this.state.selection;
    return id === null ? null : (this.scene.nodes.find((n) => n.id === id) ?? null);
  }

  /** Renseigné par la vue 3D quand un objet a fini de se charger. */
  setNodeInfo(id: number, info: NodeInfo): void {
    const old = this.info.get(id);
    if (old?.clips === info.clips && old.error === info.error) return;
    this.info.set(id, info);
    this.set({ infoVersion: this.state.infoVersion + 1 });
  }

  nodeInfo(id: number): NodeInfo | undefined {
    return this.info.get(id);
  }

  // ---------- modifications ----------
  /**
   * Modifie le projet (sur une copie) et l'inscrit dans l'historique.
   * `merge` regroupe les changements rapprochés d'un même champ (glisser un curseur) en une seule étape.
   */
  update(fn: (p: Project, scene: Scene) => void, merge?: string): void {
    const prev = this.state.project;
    const before = JSON.stringify(prev);
    const next = structuredClone(prev);
    const scene = next.scenes.find((s) => s.id === this.state.sceneId) ?? next.scenes[0];
    if (!scene) return;
    fn(next, scene);
    const after = JSON.stringify(next);
    if (after === before) return;
    const now = Date.now();
    const merged = merge !== undefined && this.lastMerge?.key === merge && now - this.lastMerge.at < 1500;
    if (!merged) {
      this.undoStack.push(prev);
      if (this.undoStack.length > HISTORY_MAX) this.undoStack.shift();
    }
    this.lastMerge = merge !== undefined ? { key: merge, at: now } : null;
    this.redoStack = [];
    this.commit(next);
  }

  private commit(project: Project): void {
    const sceneOk = project.scenes.some((s) => s.id === this.state.sceneId);
    const sceneId = sceneOk ? this.state.sceneId : (project.scenes[0]?.id ?? 0);
    const scene = project.scenes.find((s) => s.id === sceneId);
    const selection = scene?.nodes.some((n) => n.id === this.state.selection) ? this.state.selection : null;
    this.set({ project, sceneId, selection, canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0, save: "pending" });
    this.scheduleSave();
  }

  undo = (): void => {
    const prev = this.undoStack.pop();
    if (prev === undefined) return;
    this.redoStack.push(this.state.project);
    this.lastMerge = null;
    this.commit(prev);
  };

  redo = (): void => {
    const next = this.redoStack.pop();
    if (next === undefined) return;
    this.undoStack.push(this.state.project);
    this.lastMerge = null;
    this.commit(next);
  };

  // ---------- enregistrement ----------
  private scheduleSave(): void {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => void this.saveNow(), SAVE_DELAY);
  }

  saveNow = async (): Promise<void> => {
    window.clearTimeout(this.saveTimer);
    if (this.state.save === "saved") return;
    const p = this.state.project;
    this.set({ save: "saving" });
    try {
      await this.store.writeProject(p);
      await renameRecent(this.store.key, p.name);
      // Une modification faite pendant l'écriture reste à enregistrer.
      this.set({ save: this.state.project === p ? "saved" : "pending", saveError: "" });
      if (this.state.save === "pending") this.scheduleSave();
    } catch (e) {
      this.set({ save: "error", saveError: e instanceof Error ? e.message : String(e) });
    }
  };

  get hasUnsaved(): boolean {
    return this.state.save !== "saved";
  }

  // ---------- navigation ----------
  select = (id: number | null): void => {
    if (id !== this.state.selection) this.set({ selection: id });
  };
  setTool = (tool: Tool): void => this.set({ tool });
  setMode = (mode: Mode): void => this.set({ mode, selection: mode === "preview" ? null : this.state.selection });
  setScene = (sceneId: number): void => this.set({ sceneId, selection: null });

  // ---------- fichiers ----------
  /** Adresse blob d'un fichier du projet (mise en cache). */
  assetUrl = async (file: string): Promise<string | null> => {
    const hit = this.urls.get(file);
    if (hit) return hit;
    const blob = await this.store.readAsset(file);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    this.urls.set(file, url);
    return url;
  };

  dispose(): void {
    window.clearTimeout(this.saveTimer);
    for (const u of this.urls.values()) URL.revokeObjectURL(u);
    this.urls.clear();
    this.listeners.clear();
  }

  /** Tous les fichiers déjà dans assets/ (versions iPhone et suivis d'image compris), en minuscules. */
  private takenFiles(): Set<string> {
    return new Set(
      this.state.project.assets
        .flatMap((a) => [a.file, a.alt ?? "", a.target ?? ""])
        .filter((x) => x !== "")
        .map((x) => x.toLowerCase()),
    );
  }

  // ---------- bibliothèque ----------
  /**
   * Ajoute à la scène en cours un objet qui affiche ce fichier (modèle, image, vidéo, animation), à `pos` (fichier
   * déposé dans la vue 3D) ou à côté des autres objets.
   */
  addAssetToScene(assetId: number, pos?: Vec3): void {
    const a = this.state.project.assets.find((x) => x.id === assetId);
    const kind = a ? nodeKindFor(a.kind, assetId) : null;
    if (!a || !kind) return;
    let nodeId: number | null = null;
    this.update((p, scene) => {
      const n = makeNode(p, kind, a.name.slice(0, 40), pos ?? freeSpot(scene), [255, 255, 255]);
      scene.nodes.push(n);
      nodeId = n.id;
    });
    if (nodeId !== null) this.select(nodeId);
  }

  renameAsset(assetId: number, name: string): void {
    this.update((p) => {
      const a = p.assets.find((x) => x.id === assetId);
      if (a) a.name = name.slice(0, 40);
    });
  }

  /**
   * Retire des fichiers du projet, avec les objets qui les affichent (et leurs comportements). Les actions
   * « Lire le son » et les images repères qui les utilisaient reviennent à « aucun ». Annulable : les fichiers
   * ne sont effacés du disque qu'à la fermeture (purgeFiles).
   */
  removeAssets(ids: number[]): void {
    const drop = new Set(ids);
    for (const a of this.state.project.assets) if (drop.has(a.id)) for (const f of [a.file, a.alt, a.target]) if (f) this.removedFiles.add(f);
    this.update((p) => {
      p.assets = p.assets.filter((a) => !drop.has(a.id));
      for (const s of p.scenes) {
        const gone = new Set(
          s.nodes
            .filter((n) => {
              const id = nodeAssetId(n.kind);
              return id !== null && drop.has(id);
            })
            .map((n) => n.id),
        );
        s.nodes = s.nodes.filter((n) => !gone.has(n.id));
        // Police retirée : les murs de phrases reprennent celle de l'appli.
        for (const n of s.nodes) if ("Wall" in n.kind && drop.has(n.kind.Wall.font)) n.kind.Wall.font = 0;
        s.behaviors = s.behaviors.filter((b) => !gone.has(b.owner));
        if (drop.has(s.anchor_image)) s.anchor_image = 0;
        for (const b of s.behaviors) {
          if (gone.has(b.trigger.target)) b.trigger.target = 0;
          for (const x of b.actions) {
            if (x.kind === "PlayAudio" && drop.has(x.asset)) x.asset = 0;
            if (gone.has(x.subject)) x.subject = 0;
            if (gone.has(x.target)) x.target = 0;
          }
        }
      }
    });
  }

  /**
   * À la fermeture du projet : efface les fichiers retirés qui ne servent plus. Dans le stockage du navigateur, le
   * dossier assets/ n'appartient qu'à l'appli : on y efface aussi les restes (imports interrompus). Dans un dossier
   * de l'ordinateur, on ne touche qu'aux fichiers retirés pendant la session.
   */
  async purgeFiles(): Promise<number> {
    const used = this.takenFiles();
    const candidates = new Set(this.removedFiles);
    if (this.store.kind === "browser") for (const f of await this.store.listAssets()) candidates.add(f);
    let n = 0;
    for (const f of candidates) {
      if (used.has(f.toLowerCase())) continue;
      await this.store.deleteAsset(f);
      n++;
    }
    this.removedFiles.clear();
    return n;
  }

  /**
   * Importe des fichiers : copie dans assets/, puis ajoute un objet pour les modèles, images, vidéos et animations
   * (sauf `addToScene: false`). Deux vidéos du même nom (ex. danse.webm + danse.mov) deviennent une seule vidéo avec
   * sa version iPhone. Un .gltf importé avec son .bin et ses textures devient un seul fichier.
   */
  async importFiles(files: File[], opts: ImportOptions = {}): Promise<ImportReport> {
    const report: ImportReport = { added: 0, refused: [], warnings: [], ids: [] };
    // Un import ne doit jamais écraser un fichier du projet, quel que soit son rôle.
    const taken = this.takenFiles();
    const store = async (name: string, data: Blob): Promise<string> => {
      const heavy = fileWeightWarning(name, data.size);
      if (heavy) report.warnings.push(heavy);
      const file = uniqueName(safeFileName(name), taken);
      taken.add(file.toLowerCase());
      await this.store.writeAsset(file, data);
      return file;
    };
    const ready: { label: string; asset: Omit<Asset, "id"> }[] = [];
    const videos = new Map<string, File[]>();

    // Les .gltf d'abord : leurs .bin et textures sont intégrés, pas importés à part.
    const skip = new Set<File>();
    const gltfData = new Map<File, Blob>();
    for (const g of files.filter((f) => extOf(f.name) === "gltf")) {
      skip.add(g);
      try {
        const r = await embedGltf(
          g,
          files.filter((f) => f !== g),
        );
        for (const u of r.used) skip.add(u);
        if (r.missing.length) report.warnings.push(`${g.name} non importé : il manque ${r.missing.join(", ")}. Importez le .gltf avec son .bin et ses textures en même temps, ou exportez le modèle en .glb.`);
        else gltfData.set(g, r.blob);
      } catch (e) {
        report.warnings.push(`${g.name} non importé : ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    for (const f of files) {
      const ext = extOf(f.name);
      const label = f.name.replace(/\.[^.]+$/, "");
      const gltf = gltfData.get(f);
      if (gltf) {
        ready.push({ label, asset: { name: label, file: await store(f.name, gltf), kind: "Model" } });
        continue;
      }
      if (skip.has(f)) continue;
      const kind = IMPORT_KINDS[ext];
      if (!kind) {
        report.refused.push(f.name);
        continue;
      }
      if (kind === "Video") {
        videos.set(label.toLowerCase(), [...(videos.get(label.toLowerCase()) ?? []), f]);
        continue;
      }
      if (kind === "Sequence" || ext === "webp") {
        if (!canDecodeAnimations) {
          if (ext === "webp") ready.push({ label, asset: { name: label, file: await store(f.name, f), kind: "Image" } });
          else report.warnings.push(`${f.name} : les GIF animés s'importent avec Chrome ou Edge`);
          continue;
        }
        try {
          const anim = await decodeAnimation(f);
          if (!anim) ready.push({ label, asset: { name: label, file: await store(f.name, f), kind: "Image" } });
          else {
            // anim.gif.sheet.png : le format d'origine reste lisible dans le nom.
            const file = await store(`${f.name}.sheet.png`, anim.png);
            ready.push({ label, asset: { name: label, file, kind: "Sequence", sheet: anim.sheet } });
            if (anim.sheet.frames >= LIMITS.frames) report.warnings.push(`${f.name} : réduit à ${LIMITS.frames} images`);
          }
        } catch (e) {
          report.warnings.push(`${f.name} : ${e instanceof Error ? e.message : String(e)}`);
        }
        continue;
      }
      ready.push({ label, asset: { name: label, file: await store(f.name, f), kind } });
    }

    for (const group of videos.values()) {
      const pair = pickVideoPair(group);
      const main = pair.main;
      const label = main.name.replace(/\.[^.]+$/, "");
      const probe = await probeVideo(main);
      if (!probe.ok) {
        report.warnings.push(`${main.name} non importé : ce navigateur ne sait pas le lire. Un .mov ProRes doit être exporté en WebM (et en HEVC avec transparence pour l'iPhone).`);
        continue;
      }
      const asset: Omit<Asset, "id"> = { name: label, file: await store(main.name, main), kind: "Video" };
      if (pair.alt) asset.alt = await store(pair.alt.name, pair.alt);
      else if (extOf(main.name) === "webm") report.warnings.push(`${label} : ajoutez la version iPhone (.mov HEVC) dans ses propriétés pour la transparence sur iPhone`);
      ready.push({ label, asset });
    }

    if (ready.length === 0) return report;
    const addToScene = opts.addToScene !== false;
    let lastNode: number | null = null;
    this.update((p, scene) => {
      for (const r of ready) {
        const id = newId(p);
        p.assets.push({ ...r.asset, id });
        report.ids.push(id);
        const kind = nodeKindFor(r.asset.kind, id);
        if (!kind || !addToScene) continue;
        const n = makeNode(p, kind, r.label.slice(0, 40), freeSpot(scene), [255, 255, 255]);
        scene.nodes.push(n);
        lastNode = n.id;
      }
    });
    report.added = ready.length;
    this.set({ assetsVersion: this.state.assetsVersion + 1 });
    const total = await this.assetsBytes();
    if (total > WEIGHT.projectMax) report.warnings.push(`Le projet pèse maintenant ${megabytes(total)} : au-delà de ${megabytes(WEIGHT.projectMax)}, il ne pourra pas être publié.`);
    if (lastNode !== null) this.select(lastNode);
    return report;
  }

  /** Poids des fichiers du projet (vidéos en double version comprises). */
  async assetsBytes(): Promise<number> {
    const names = this.state.project.assets.flatMap((a) => (a.alt ? [a.file, a.alt] : [a.file]));
    const blobs = await Promise.all(names.map((n) => this.store.readAsset(n)));
    return blobs.reduce((n, b) => n + (b?.size ?? 0), 0);
  }

  /** Remplace un fichier d'une vidéo : la version principale (WebM/MP4) ou la version iPhone (HEVC). */
  async setVideoFile(assetId: number, slot: "file" | "alt", f: File): Promise<string[]> {
    const warnings: string[] = [];
    const file = uniqueName(safeFileName(f.name), this.takenFiles());
    const heavy = fileWeightWarning(f.name, f.size);
    if (heavy) warnings.push(heavy);
    if (slot === "file" && !(await probeVideo(f)).ok) warnings.push(`${f.name} ne se lit pas dans ce navigateur`);
    const old = this.state.project.assets.find((x) => x.id === assetId);
    const replaced = slot === "file" ? old?.file : old?.alt;
    if (replaced) this.removedFiles.add(replaced);
    await this.store.writeAsset(file, f);
    this.update((p) => {
      const a = p.assets.find((x) => x.id === assetId);
      if (!a) return;
      if (slot === "file") a.file = file;
      else a.alt = file;
    });
    this.urls.delete(file);
    this.set({ assetsVersion: this.state.assetsVersion + 1 });
    return warnings;
  }

  /** Images repères des scènes ancrées sur une image, pas encore compilées pour le suivi. */
  pendingTargets(): Asset[] {
    const p = this.state.project;
    const ids = new Set(p.scenes.filter((s) => s.anchor === "Image" && s.anchor_image).map((s) => s.anchor_image));
    return p.assets.filter((a) => ids.has(a.id) && a.kind === "Image" && !a.target);
  }

  /** Compile une image repère (.mind) et la range à côté de l'image. Quelques secondes à une minute. */
  async prepareTarget(assetId: number, onProgress: (percent: number) => void): Promise<void> {
    const a = this.state.project.assets.find((x) => x.id === assetId);
    if (!a) throw new Error("Image introuvable.");
    const img = await this.store.readAsset(a.file);
    if (!img) throw new Error(`Fichier ${a.file} introuvable dans le projet.`);
    const mind = await compileImageTarget(img, onProgress);
    const file = `${a.file.replace(/\.[^.]+$/, "")}.mind`;
    await this.store.writeAsset(file, mind);
    this.update((p) => {
      const x = p.assets.find((y) => y.id === assetId);
      if (x) x.target = file;
    });
  }
}

export interface ImportReport {
  added: number;
  refused: string[];
  warnings: string[];
  /** Identifiants des fichiers ajoutés au projet, dans l'ordre. */
  ids: number[];
}

const extOf = (name: string): string => name.split(".").pop()?.toLowerCase() ?? "";

/**
 * Version principale : WebM, sinon MP4, sinon MOV. Version iPhone : le .mov (HEVC avec transparence), ou le
 * .mp4 à côté d'un WebM. Un seul fichier : il sert partout.
 */
function pickVideoPair(files: File[]): { main: File; alt: File | null } {
  const by = (e: string) => files.find((f) => extOf(f.name) === e);
  const webm = by("webm");
  const mp4 = by("mp4");
  const mov = by("mov");
  const main = webm ?? mp4 ?? mov ?? files[0];
  if (!main) throw new Error("aucune vidéo");
  const second = mov ?? (webm ? mp4 : undefined);
  return { main, alt: second && second !== main ? second : null };
}

function nodeKindFor(kind: AssetKind, asset: number): NodeKind | null {
  switch (kind) {
    case "Model":
      return { Model: { asset } };
    case "Image":
      return { Image: { asset } };
    case "Video":
      return { Video: { asset } };
    case "Sequence":
      return { Sequence: { asset } };
    case "Audio":
    case "Font":
      return null;
  }
}

function safeFileName(name: string): string {
  const clean = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+/, "");
  return clean || "fichier";
}

function uniqueName(name: string, taken: Set<string>): string {
  if (!taken.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  for (let i = 2; ; i++) {
    const n = `${base}-${i}${ext}`;
    if (!taken.has(n.toLowerCase())) return n;
  }
}

/**
 * Place un nouvel objet à côté des autres plutôt que dessus : on essaie des positions en spirale autour de
 * l'ancrage.
 */
export function freeSpot(scene: Scene): Vec3 {
  const step = FIT_SIZE * 1.4;
  const busy = (x: number, z: number): boolean => scene.nodes.some((n) => Math.hypot(n.pos[0] - x, n.pos[2] - z) < step * 0.8);
  if (!busy(0, 0)) return [0, 0, 0];
  for (let ring = 1; ring < 8; ring++) {
    for (let i = -ring; i <= ring; i++) {
      for (const [x, z] of [
        [i, -ring],
        [i, ring],
        [-ring, i],
        [ring, i],
      ] as const) {
        if (!busy(x * step, z * step)) return [x * step, 0, z * step];
      }
    }
  }
  return [0, 0, 0];
}

export function useEditor(ed: Editor): EditorState {
  return useSyncExternalStore(ed.subscribe, ed.get);
}
