// Plugins installés : gardés sur ce poste seulement (IndexedDB du navigateur), comme les réglages de publication ;
// jamais envoyés au serveur. Chaque entrée garde la fiche du plugin, son état (activé ou non) et l'archive .arplugin
// d'origine, pour que le logiciel Mac/PC puisse les reprendre et les faire tourner plus tard.
// La fiche est relue avec parsePluginManifest à chaque lecture : une entrée abîmée est ignorée.

import { get, set } from "idb-keyval";
import { parsePluginManifest, type PluginManifest } from "../plugins/plugin.ts";

export interface InstalledPlugin {
  manifest: PluginManifest;
  enabled: boolean;
  /** Date d'installation (ms). */
  installedAt: number;
  /** Archive .arplugin telle qu'installée. */
  archive: Uint8Array;
}

const KEY = "ar:plugins";
/** Événement envoyé sur window quand la liste change (dans cette fenêtre). */
export const PLUGINS_EVENT = "ar-plugins";

function revive(v: unknown): InstalledPlugin | null {
  if (typeof v !== "object" || v === null) return null;
  const f = new Map<string, unknown>(Object.entries(v));
  const parsed = parsePluginManifest(f.get("manifest"), "");
  const archive = f.get("archive");
  const installedAt = f.get("installedAt");
  if (!parsed.ok || !(archive instanceof Uint8Array)) return null;
  return { manifest: parsed.manifest, enabled: f.get("enabled") === true, installedAt: typeof installedAt === "number" ? installedAt : 0, archive };
}

export async function listPlugins(): Promise<InstalledPlugin[]> {
  const raw = await get<unknown>(KEY);
  if (!Array.isArray(raw)) return [];
  const list: InstalledPlugin[] = [];
  for (const v of raw) {
    const p = revive(v);
    if (p) list.push(p);
  }
  return list;
}

async function save(list: InstalledPlugin[]): Promise<void> {
  await set(KEY, list);
  window.dispatchEvent(new Event(PLUGINS_EVENT));
}

/** Installe un plugin (activé) ; un plugin de même id est remplacé. */
export async function installPlugin(manifest: PluginManifest, archive: Uint8Array): Promise<void> {
  const list = (await listPlugins()).filter((p) => p.manifest.id !== manifest.id);
  list.push({ manifest, enabled: true, installedAt: Date.now(), archive });
  list.sort((a, b) => a.manifest.name.localeCompare(b.manifest.name, "fr"));
  await save(list);
}

export async function setPluginEnabled(id: string, enabled: boolean): Promise<void> {
  await save((await listPlugins()).map((p) => (p.manifest.id === id ? { ...p, enabled } : p)));
}

export async function removePlugin(id: string): Promise<void> {
  await save((await listPlugins()).filter((p) => p.manifest.id !== id));
}
