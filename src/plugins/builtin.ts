// Plugins intégrés : fournis avec AR, listés en tête de Réglages › Plugins, qu'on active ou désactive (pas de retrait).
// Leur code est dans l'appli, chargé seulement s'ils sont activés (import dynamique, src/editor/targetPlugins.tsx).
// Ils suivent les mêmes sortes que les plugins .arplugin (plugin.ts) ; une cible de publication intégrée utilise
// l'interface que prendront les cibles .arplugin quand l'appli fera tourner leur code.
// État gardé sur ce poste (localStorage) ; tant qu'il n'a pas été changé, il suit le template (defaultOn).

import { TEMPLATE, type TemplateId } from "../theme.ts";
import type { PluginKind } from "./plugin.ts";
import { PLUGINS_EVENT } from "../storage/plugins.ts";

export interface BuiltinPlugin {
  id: string;
  name: string;
  author: string;
  description: string;
  kinds: PluginKind[];
  /** Activé par défaut dans ce template (avant tout choix sur ce poste). */
  defaultOn: (template: TemplateId) => boolean;
}

export const OKTO_PLUGIN = "it.okto.publish";

export const BUILTIN_PLUGINS: readonly BuiltinPlugin[] = [
  {
    id: OKTO_PLUGIN,
    name: "okto.it",
    author: "okto.it",
    description: "Publier chaque projet dans votre espace okto.it, en appli à son propre lien, avec la connexion okto.it.",
    kinds: ["target"],
    defaultOn: (t) => t === "okto",
  },
];

const storeKey = (id: string): string => `ar:builtin:${id}`;

export function isBuiltinEnabled(id: string, template: TemplateId = TEMPLATE.id): boolean {
  const plugin = BUILTIN_PLUGINS.find((p) => p.id === id);
  if (!plugin) return false;
  try {
    const v = localStorage.getItem(storeKey(id));
    if (v === "on") return true;
    if (v === "off") return false;
  } catch {
    // stockage indisponible : réglage du template
  }
  return plugin.defaultOn(template);
}

export function setBuiltinEnabled(id: string, on: boolean): void {
  try {
    localStorage.setItem(storeKey(id), on ? "on" : "off");
  } catch {
    // stockage indisponible (navigation privée) : le choix ne sera pas retenu
  }
  window.dispatchEvent(new Event(PLUGINS_EVENT));
}
