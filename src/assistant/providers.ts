// Les IA que l'assistant sait utiliser : Claude (Anthropic, claude.ts), Gemini (Google) et Mistral (compat.ts). Chaque
// fois avec la clé API de l'utilisateur, appelée directement depuis le navigateur (les trois API l'acceptent).
// Les noms de modèles changent souvent chez Google et Mistral : la liste propose les principaux, et « Autre modèle »
// permet de saisir le nom exact d'un modèle plus récent sans attendre une mise à jour de l'appli.

import { DEFAULT_MODEL as CLAUDE_DEFAULT, MODELS as CLAUDE_MODELS } from "./claude.ts";

export const PROVIDER_IDS = ["claude", "gemini", "mistral"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export interface ModelChoice {
  id: string;
  label: string;
}

export interface Provider {
  id: ProviderId;
  /** Nom de l'IA, affiché dans le panneau (« Gemini réfléchit… »). */
  name: string;
  /** Entreprise qui reçoit les demandes et les facture. */
  company: string;
  label: string;
  /** Où créer une clé API. */
  keyUrl: string;
  keySite: string;
  keyPlaceholder: string;
  keyPattern: RegExp;
  keyHint: string;
  /** Coût et données : affiché sous la clé. */
  note: string;
  models: readonly ModelChoice[];
  defaultModel: string;
}

export const PROVIDERS: Record<ProviderId, Provider> = {
  claude: {
    id: "claude",
    name: "Claude",
    company: "Anthropic",
    label: "Claude (Anthropic)",
    keyUrl: "https://platform.claude.com/",
    keySite: "platform.claude.com",
    keyPlaceholder: "sk-ant-…",
    keyPattern: /^sk-ant-[A-Za-z0-9_-]{20,}$/,
    keyHint: "Une clé Anthropic commence par « sk-ant- ».",
    note: "Payant : les demandes sont facturées par Anthropic sur ce compte, à part d'un abonnement Claude.",
    models: CLAUDE_MODELS,
    defaultModel: CLAUDE_DEFAULT,
  },
  gemini: {
    id: "gemini",
    name: "Gemini",
    company: "Google",
    label: "Gemini (Google)",
    keyUrl: "https://aistudio.google.com/apikey",
    keySite: "aistudio.google.com",
    keyPlaceholder: "AIza…",
    keyPattern: /^[A-Za-z0-9._-]{30,}$/,
    keyHint: "Une clé Gemini fait une quarantaine de caractères, sans espace.",
    note: "Google propose une offre gratuite limitée (nombre de demandes par minute et par jour). Avec elle, Google peut se servir des demandes pour améliorer ses produits : voir ses conditions.",
    models: [
      { id: "gemini-flash-latest", label: "Gemini Flash (dernière version) : rapide, offre gratuite" },
      { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen : le plus récent" },
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite : le plus rapide, le moins cher" },
    ],
    defaultModel: "gemini-flash-latest",
  },
  mistral: {
    id: "mistral",
    name: "Mistral",
    company: "Mistral AI",
    label: "Mistral (Mistral AI, France)",
    keyUrl: "https://console.mistral.ai/api-keys",
    keySite: "console.mistral.ai",
    keyPlaceholder: "Clé de 32 caractères",
    keyPattern: /^[A-Za-z0-9_-]{20,}$/,
    keyHint: "Une clé Mistral fait 32 lettres et chiffres, sans espace.",
    note: "Entreprise française, demandes traitées en Europe. Offre d'essai gratuite limitée ; avec elle, Mistral peut se servir des demandes pour entraîner ses modèles : voir ses conditions.",
    models: [
      { id: "mistral-large-4", label: "Mistral Large 4 : le plus capable" },
      { id: "mistral-small-2603", label: "Mistral Small 4 : rapide, moins cher" },
    ],
    defaultModel: "mistral-large-4",
  },
};

export const isProviderId = (v: unknown): v is ProviderId => PROVIDER_IDS.some((p) => p === v);

/** Nom de modèle saisi à la main : lettres, chiffres, points, tirets, deux-points, barres obliques. */
export const looksLikeModel = (m: string): boolean => /^[A-Za-z0-9][A-Za-z0-9._:/-]{1,79}$/.test(m.trim());

/** Forme d'une clé API (vérifiée pour de bon au premier message). */
export const looksLikeKey = (provider: ProviderId, k: string): boolean => PROVIDERS[provider].keyPattern.test(k.trim());
