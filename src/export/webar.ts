// Fichiers WebAR d'un projet, envoyés par Tester et Publier (lecteur, scène, médias). « Exporter » ne s'en sert plus :
// il copie le projet lui-même (project-copy.ts), mais reprend download, exportZip et writeExportToDir.
//   index.html   page de l'expérience (lecteur AR), aux couleurs du template du projet (celui de l'éditeur qui l'a
//                créé ; à défaut, celui de cet éditeur, theme.ts)
//   viewer.js    lecteur (three.js inclus) ; chunks/ : suivi d'image, seulement si une scène est ancrée sur une image
//   sonar.css    polices du template Sonar (chargées par la page seulement si elle est en Sonar)
//   scene.usdz   version Quick Look de la première scène posée au sol ou au mur (AR native iPhone, sans comportements)
//   scene.json   le projet
//   assets/      modèles, images et sons utilisés, et la miniature du cartel (scene.json la nomme : `cover`)
// Le lecteur est servi par l'appli elle-même (public/runtime/) et mis en cache : ces fichiers se préparent hors ligne.

import { zipSync } from "fflate";
import { FIT_SIZE, findAsset, nodeAssetId, nodeFontId, type Project, type SceneDocument } from "../core/model.ts";
import type { AssetUrl } from "../core/views.ts";
import { type ProjectStore, writeFile } from "../storage/store.ts";
import { TEMPLATE, TEMPLATES, templateHtml } from "../theme.ts";
import { sceneUsdz } from "./usdz.ts";

export interface ExportFile {
  path: string;
  data: Blob;
}

/** Fichiers réellement utilisés par les scènes (objets, sons, images repères, polices des murs de phrases). */
export function usedAssetIds(p: Project): Set<number> {
  const used = new Set<number>();
  for (const s of p.scenes) {
    if (s.anchor === "Image" && s.anchor_image) used.add(s.anchor_image);
    for (const n of s.nodes) {
      const id = nodeAssetId(n.kind);
      if (id !== null) used.add(id);
      const font = nodeFontId(n.kind);
      if (font !== null) used.add(font);
    }
    for (const b of s.behaviors) for (const a of b.actions) if (a.kind === "PlayAudio" && a.asset) used.add(a.asset);
  }
  return used;
}

async function runtimeFile(name: string): Promise<Blob> {
  const res = await fetch(new URL(`runtime/${name}`, document.baseURI));
  if (!res.ok) throw new Error(`Lecteur WebAR introuvable (${name}) : relancez l'appli connectée une fois.`);
  return res.blob();
}

/** Fichiers du lecteur (public/runtime/files.json, écrit par vite.viewer.config.ts). */
async function runtimeFiles(): Promise<{ core: string[]; tracking: string[] }> {
  const raw: unknown = JSON.parse(await (await runtimeFile("files.json")).text());
  const list = (k: string): string[] => {
    const v: unknown = typeof raw === "object" && raw !== null ? Reflect.get(raw, k) : null;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  };
  return { core: list("core").filter((f) => f !== "index.html"), tracking: list("tracking") };
}

export interface ExportOptions {
  /** Adresse lisible d'un fichier du projet (pour fabriquer la version Quick Look). */
  assetUrl: AssetUrl;
  /** Ajoute scene.usdz : la première scène posée au sol ou au mur, en AR native sur iPhone (Quick Look). */
  quickLook: boolean;
  /** Miniature du projet (editor/cover.ts), montrée en haut du cartel du lecteur. */
  cover?: Blob | null;
  onStep?: (msg: string) => void;
}

export async function buildExport(p: Project, store: ProjectStore, opts: ExportOptions): Promise<{ files: ExportFile[]; missing: string[] }> {
  const used = usedAssetIds(p);
  const runtime = await runtimeFiles();
  const tracking = p.scenes.some((s) => s.anchor === "Image" && findAsset(p, s.anchor_image)?.target);
  const files: ExportFile[] = [];
  const doc: SceneDocument & { cover?: string } = { fit_size: FIT_SIZE, project: p };
  // Même scène que celle que la page de scan ouvre dans « World » : la première qui n'est pas ancrée sur une image.
  const world = p.scenes.find((s) => s.anchor !== "Image");
  if (opts.quickLook && world?.nodes.some((n) => n.visible)) {
    opts.onStep?.("Préparation de la version iPhone (Quick Look)…");
    try {
      files.push({ path: "scene.usdz", data: await sceneUsdz(p, world, opts.assetUrl) });
      doc.quicklook = "scene.usdz";
    } catch (e) {
      console.warn("Quick Look", e);
    }
  }
  if (opts.cover) {
    // Un nom que les fichiers du projet n'utilisent pas.
    const taken = new Set(p.assets.flatMap((a) => [a.file, a.alt ?? "", a.target ?? ""]).map((f) => f.toLowerCase()));
    let name = "miniature.jpg";
    for (let i = 2; taken.has(name); i++) name = `miniature-${i}.jpg`;
    files.push({ path: `assets/${name}`, data: opts.cover });
    doc.cover = `assets/${name}`;
  }
  opts.onStep?.("Copie des fichiers…");
  const html = templateHtml((await (await runtimeFile("index.html")).text()).replaceAll("Expérience AR", escapeHtml(p.name)), TEMPLATES[p.template ?? TEMPLATE.id]);
  files.push({ path: "index.html", data: new Blob([html], { type: "text/html" }) });
  for (const f of [...runtime.core, ...(tracking ? runtime.tracking : [])]) files.push({ path: f, data: await runtimeFile(f) });
  files.push({ path: "scene.json", data: new Blob([JSON.stringify(doc)], { type: "application/json" }) });
  const missing: string[] = [];
  for (const a of p.assets) {
    if (!used.has(a.id)) continue;
    for (const file of [a.file, a.alt, a.target]) {
      if (!file) continue;
      const blob = await store.readAsset(file);
      if (blob) files.push({ path: `assets/${file}`, data: blob });
      else missing.push(`${a.name} (${file})`);
    }
  }
  return { files, missing };
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Écrit l'export dans un dossier (sous-dossiers créés au besoin). */
export async function writeExportToDir(dir: FileSystemDirectoryHandle, files: ExportFile[]): Promise<void> {
  for (const f of files) {
    const parts = f.path.split("/");
    const name = parts.pop() ?? f.path;
    let d = dir;
    for (const part of parts) d = await d.getDirectoryHandle(part, { create: true });
    await writeFile(d, name, f.data);
  }
}

export async function exportZip(files: ExportFile[]): Promise<Blob> {
  const entries: Record<string, Uint8Array> = {};
  for (const f of files) entries[f.path] = new Uint8Array(await f.data.arrayBuffer());
  // Médias déjà compressés : on ne les recompresse pas.
  const zipped = zipSync(entries, { level: 6 });
  return new Blob([zipped], { type: "application/zip" });
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function slug(s: string): string {
  return (
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "projet"
  );
}
