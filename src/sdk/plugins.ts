// Plugins intégrés : un dossier plugins/<id>/ chacun (voir plugins/README.md), fourni avec AR, listé en tête de
// Réglages › Plugins, qu'on active ou désactive (pas de retrait). Le cœur n'en nomme aucun : la liste vient des
// dossiers présents à la construction. Fiche plugin.json au format des .arplugin (arplugin.ts) ; code dans index.tsx,
// chargé seulement si le plugin est activé (import dynamique, src/editor/targetPlugins.tsx).
// État gardé sur ce poste (localStorage) ; tant qu'il n'a pas été changé, il suit le thème (« plugins » de theme.json).

import { APP_VERSION } from "../editor/Changelog.tsx";
import { PLUGINS_EVENT } from "../storage/plugins.ts";
import { parsePluginManifest, type PluginManifest } from "./arplugin.ts";
import { appliedThemes, THEME, type ThemeManifest } from "./themes.ts";
import type { PluginModule } from "./types.ts";

export interface BuiltinPlugin {
  /** Dossier sous plugins/. */
  dir: string;
  manifest: PluginManifest;
  /** Charge le code du plugin (index.tsx). */
  load: () => Promise<PluginModule>;
}

const manifests = import.meta.glob<unknown>("../../plugins/*/plugin.json", { eager: true, import: "default" });
const entries = import.meta.glob<PluginModule>("../../plugins/*/index.tsx", { import: "default" });
const dirOf = (file: string): string => /plugins\/([^/]+)\//.exec(file)?.[1] ?? "";

export const BUILTIN_PLUGINS: readonly BuiltinPlugin[] = Object.entries(manifests)
  .map(([file, raw]): BuiltinPlugin => {
    const dir = dirOf(file);
    const parsed = parsePluginManifest(raw, APP_VERSION);
    if (!parsed.ok) throw new Error(`plugins/${dir}/plugin.json : ${parsed.error}`);
    const load = Object.entries(entries).find(([f]) => dirOf(f) === dir)?.[1];
    if (!load) throw new Error(`plugins/${dir} : index.tsx manquant`);
    return { dir, manifest: parsed.manifest, load };
  })
  .sort((a, b) => a.manifest.name.localeCompare(b.manifest.name));

const storeKey = (id: string): string => `ar:builtin:${id}`;

/** Activé d'office avec ce thème (ou un thème qu'il reprend), avant tout choix sur ce poste. */
export const onByDefault = (id: string, theme: ThemeManifest = THEME): boolean => appliedThemes(theme).some((t) => t.plugins.includes(id));

export function isBuiltinEnabled(id: string, theme: ThemeManifest = THEME): boolean {
  if (!BUILTIN_PLUGINS.some((p) => p.manifest.id === id)) return false;
  try {
    const v = localStorage.getItem(storeKey(id));
    if (v === "on") return true;
    if (v === "off") return false;
  } catch {
    // stockage indisponible : réglage du thème
  }
  return onByDefault(id, theme);
}

export function setBuiltinEnabled(id: string, on: boolean): void {
  try {
    localStorage.setItem(storeKey(id), on ? "on" : "off");
  } catch {
    // stockage indisponible (navigation privée) : le choix ne sera pas retenu
  }
  window.dispatchEvent(new Event(PLUGINS_EVENT));
}
