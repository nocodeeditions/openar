// Réglages de l'assistant : clé API Anthropic et modèle. Gardés dans ce navigateur seulement (comme les réglages de
// publication), jamais dans le projet ni sur le serveur.

import { DEFAULT_MODEL, MODELS, type ModelId } from "./claude.ts";

const KEY = "ar:assistant";

export interface AssistantSettings {
  apiKey: string;
  model: ModelId;
}

export function loadSettings(): AssistantSettings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (typeof raw === "object" && raw !== null) {
      const apiKey: unknown = Reflect.get(raw, "apiKey");
      const model: unknown = Reflect.get(raw, "model");
      return { apiKey: typeof apiKey === "string" ? apiKey : "", model: MODELS.find((m) => m.id === model)?.id ?? DEFAULT_MODEL };
    }
  } catch {
    // Stockage indisponible ou illisible : réglages vides.
  }
  return { apiKey: "", model: DEFAULT_MODEL };
}

export function saveSettings(s: AssistantSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Stockage indisponible : les réglages valent pour cette session seulement.
  }
}

/** Forme d'une clé API Anthropic (vérifiée pour de bon au premier message). */
export const looksLikeKey = (k: string): boolean => /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(k.trim());
