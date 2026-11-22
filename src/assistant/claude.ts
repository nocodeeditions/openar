// Conversation avec Claude par l'API d'Anthropic (Messages API), appelée directement depuis le navigateur avec la clé
// API de l'utilisateur : la clé ne passe jamais par le serveur de l'appli. Pas de SDK : l'appli n'ajoute aucune
// dépendance (et le logiciel Mac/PC reprendra ce même fichier) ; la requête est celle de la documentation d'Anthropic
// (en-têtes x-api-key, anthropic-version, accès direct depuis un navigateur).
//
// Un tour : le message de l'utilisateur, puis autant d'allers-retours que Claude appelle d'outils (tools.ts), jusqu'à
// sa réponse finale. Si un tour échoue, l'historique revient à son état d'avant le tour.

import { TOOLS } from "./tools.ts";

export const API_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2026-10-21";
/** Repli automatique sur un autre modèle quand une demande est refusée par les filtres de sécurité. */
const FALLBACK_BETA = "server-side-fallback-2026-07-01";
const MAX_STEPS = 25;

export const MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 : le plus capable" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 : rapide, moins cher" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 : le plus rapide, le moins cher" },
] as const;
export type ModelId = (typeof MODELS)[number]["id"];
export const DEFAULT_MODEL: ModelId = "claude-opus-5-5";
/** Haiku n'a pas de repli côté serveur ; un autre nom de modèle (saisi à la main) non plus. */
const WITH_FALLBACK: ReadonlySet<string> = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);

export const SYSTEM_PROMPT = [
  "Tu es l'assistant intégré à un éditeur de réalité augmentée (AR) qui fonctionne dans le navigateur.",
  "Un projet contient des scènes ; chaque scène a un ancrage (sol, mur, image repère ou lieu GPS), des objets (formes, textes, modèles 3D, images, vidéos, animations) et des comportements (un déclencheur puis des actions).",
  "Le visiteur ouvre l'expérience sur son téléphone, avec la caméra.",
  "Tu agis sur le projet ouvert avec les outils fournis. Lis le projet (get_project) avant de le modifier, et relis-le à chaque nouveau message : l'utilisateur a pu le changer entre-temps.",
  "Fais ce qui est demandé, sans plus ; ne supprime rien qui n'ait été demandé. Si une demande est ambiguë, pose une question courte plutôt que de deviner.",
  "Tu ne peux pas créer de fichiers (modèles 3D, images, sons, vidéos) : propose à l'utilisateur de les importer (bouton « Importer des fichiers » du panneau Contenu), puis utilise-les.",
  "Si une demande dépasse ce que les outils permettent (publier, tester sur téléphone, exporter, réglages), dis-le et indique où le faire dans l'éditeur.",
  "Chacune de tes modifications peut être annulée avec le bouton Annuler de l'éditeur.",
  "Réponds en français, en quelques phrases simples, sans jargon technique, et dis ce que tu as changé.",
].join("\n");

export class AssistantError extends Error {}

/** Message de la conversation, tel que l'API l'attend : blocs de contenu gardés tels quels (texte, outils, réflexion). */
export interface ChatMessage {
  role: "user" | "assistant";
  content: unknown[];
}

export interface ToolRun {
  content: string;
  isError: boolean;
}

export interface TurnHooks {
  /** Texte de Claude, bloc par bloc. */
  onText: (text: string) => void;
  /** Exécute un outil demandé par Claude. */
  runTool: (name: string, input: unknown) => ToolRun;
  signal?: AbortSignal;
  /** Pour les tests. */
  fetchImpl?: typeof fetch;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Corps de la requête : invite et outils d'abord, identiques d'un appel à l'autre (mis en cache par l'API). */
export function requestBody(model: string, history: readonly ChatMessage[]): Obj {
  return {
    model,
    max_tokens: 16000,
    system: SYSTEM_PROMPT,
    tools: TOOLS,
    messages: history,
    cache_control: { type: "ephemeral" },
    output_config: { effort: "medium" },
    ...(WITH_FALLBACK.has(model) ? { fallbacks: "default" } : {}),
  };
}

export function requestHeaders(apiKey: string, model: string): Record<string, string> {
  return {
    "content-type": "application/json",
    "x-api-key": apiKey,
    "anthropic-version": API_VERSION,
    "anthropic-dangerous-direct-browser-access": "true",
    ...(WITH_FALLBACK.has(model) ? { "anthropic-beta": FALLBACK_BETA } : {}),
  };
}

/** Message d'erreur lisible pour une réponse HTTP en échec. */
function httpError(status: number, body: unknown): AssistantError {
  const detail = isObj(body) && isObj(body.error) && typeof body.error.message === "string" ? body.error.message : "";
  if (status === 401) return new AssistantError("Clé API refusée : vérifiez-la dans les réglages de l'assistant.");
  if (status === 403) return new AssistantError(`Cette clé n'a pas accès à ce modèle. ${detail}`.trim());
  if (status === 429) return new AssistantError("Trop de demandes pour cette clé : patientez un peu, puis réessayez.");
  if (status === 529 || status >= 500) return new AssistantError("Le service de Claude est surchargé ou indisponible : réessayez dans un moment.");
  return new AssistantError(detail ? `Demande refusée par l'API : ${detail}` : `Demande refusée par l'API (erreur ${status}).`);
}

async function callApi(apiKey: string, model: string, history: readonly ChatMessage[], hooks: TurnHooks): Promise<Obj> {
  const doFetch = hooks.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(API_URL, { method: "POST", headers: requestHeaders(apiKey, model), body: JSON.stringify(requestBody(model, history)), signal: hooks.signal });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new AssistantError("Connexion à Claude impossible : vérifiez la connexion à Internet.");
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Réponse sans JSON : l'état HTTP suffit.
  }
  if (!res.ok) throw httpError(res.status, body);
  if (!isObj(body) || !Array.isArray(body.content)) throw new AssistantError("Réponse inattendue de l'API.");
  return body;
}

/**
 * Joue un tour de conversation. `history` est complété sur place (message de l'utilisateur, réponses de Claude,
 * résultats des outils) ; en cas d'erreur ou d'arrêt, il revient à son état d'avant le tour.
 */
export async function runTurn(apiKey: string, model: string, history: ChatMessage[], userText: string, hooks: TurnHooks): Promise<void> {
  const start = history.length;
  history.push({ role: "user", content: [{ type: "text", text: userText }] });
  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const msg = await callApi(apiKey, model, history, hooks);
      const content: unknown[] = Array.isArray(msg.content) ? msg.content : [];
      const stop = msg.stop_reason;
      for (const block of content) if (isObj(block) && block.type === "text" && typeof block.text === "string" && block.text.trim()) hooks.onText(block.text);
      history.push({ role: "assistant", content });

      if (stop === "end_turn" || stop === "stop_sequence") return;
      if (stop === "pause_turn") continue;
      if (stop === "refusal") {
        hooks.onText("(Claude a refusé cette demande.)");
        return;
      }
      if (stop === "max_tokens") throw new AssistantError("Réponse trop longue, coupée : reformulez la demande en plus petites étapes.");

      const uses = content.filter((b): b is Obj => isObj(b) && b.type === "tool_use");
      if (uses.length === 0) return;
      const results = uses.map((u) => {
        const run = typeof u.name === "string" ? hooks.runTool(u.name, u.input) : { content: "Outil sans nom.", isError: true };
        return { type: "tool_result", tool_use_id: u.id, content: run.content, ...(run.isError ? { is_error: true } : {}) };
      });
      history.push({ role: "user", content: results });
    }
    throw new AssistantError("La demande a demandé trop d'étapes : découpez-la en plusieurs messages.");
  } catch (e) {
    history.length = start;
    throw e;
  }
}
