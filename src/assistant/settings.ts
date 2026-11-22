// Réglages de l'assistant : l'IA choisie, puis une clé API et un modèle pour chacune (changer d'IA ne fait pas
// perdre la clé de l'autre). Gardés dans ce navigateur seulement (comme les réglages de publication), jamais dans le
// projet ni sur le serveur.

import { isProviderId, PROVIDER_IDS, PROVIDERS, type ProviderId } from "./providers.ts";

const KEY = "ar:assistant";

export interface AssistantSettings {
  provider: ProviderId;
  keys: Record<ProviderId, string>;
  models: Record<ProviderId, string>;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

export function defaultSettings(): AssistantSettings {
  return { provider: "claude", keys: { claude: "", gemini: "", mistral: "" }, models: { claude: PROVIDERS.claude.defaultModel, gemini: PROVIDERS.gemini.defaultModel, mistral: PROVIDERS.mistral.defaultModel } };
}

/** Relit des réglages enregistrés, y compris ceux d'avant la 0.26 (`apiKey` et `model` de Claude seuls). */
export function parseSettings(raw: unknown): AssistantSettings {
  const s = defaultSettings();
  if (typeof raw !== "object" || raw === null) return s;
  const provider: unknown = Reflect.get(raw, "provider");
  const keys: unknown = Reflect.get(raw, "keys");
  const models: unknown = Reflect.get(raw, "models");
  if (isProviderId(provider)) s.provider = provider;
  for (const p of PROVIDER_IDS) {
    if (typeof keys === "object" && keys !== null) s.keys[p] = str(Reflect.get(keys, p));
    const m = typeof models === "object" && models !== null ? str(Reflect.get(models, p)).trim() : "";
    if (m) s.models[p] = m;
  }
  const oldKey = str(Reflect.get(raw, "apiKey"));
  const oldModel = str(Reflect.get(raw, "model"));
  if (oldKey && !s.keys.claude) s.keys.claude = oldKey;
  if (PROVIDERS.claude.models.some((m) => m.id === oldModel) && models === undefined) s.models.claude = oldModel;
  return s;
}

export function loadSettings(): AssistantSettings {
  try {
    return parseSettings(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    // Stockage indisponible ou illisible : réglages vides.
    return defaultSettings();
  }
}

export function saveSettings(s: AssistantSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Stockage indisponible : les réglages valent pour cette session seulement.
  }
}
