// Conversation avec Gemini (Google) ou Mistral par leur API « compatible OpenAI » (chat completions), appelée
// directement depuis le navigateur avec la clé API de l'utilisateur, comme pour Claude (claude.ts) : la clé ne passe
// jamais par le serveur de l'appli. Mêmes invite, mêmes outils (tools.ts), même déroulé d'un tour.
//
// Les messages de l'IA sont renvoyés tels quels à l'API au tour suivant : Gemini y glisse des signatures de réflexion
// (champ `extra_content` des appels d'outils) qu'il exige de retrouver.

import { AssistantError, SYSTEM_PROMPT, type TurnHooks } from "./claude.ts";
import { TOOLS } from "./tools.ts";

export type CompatProvider = "gemini" | "mistral";

export const COMPAT_URL: Record<CompatProvider, string> = {
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  mistral: "https://api.mistral.ai/v1/chat/completions",
};

const NAME: Record<CompatProvider, string> = { gemini: "Gemini", mistral: "Mistral" };
const MAX_STEPS = 25;

/** Message de la conversation au format chat completions (system, user, assistant, tool). */
export type CompatMessage = Record<string, unknown>;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Les outils de tools.ts au format des fonctions OpenAI (le schéma JSON ne change pas). */
export const COMPAT_TOOLS = TOOLS.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } }));

export function compatBody(model: string, history: readonly CompatMessage[]): Obj {
  return { model, messages: [{ role: "system", content: SYSTEM_PROMPT }, ...history], tools: COMPAT_TOOLS, tool_choice: "auto" };
}

/** Texte d'une réponse : une chaîne, ou une liste de morceaux (Mistral) dont on garde le texte, pas la réflexion. */
export function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((c) => (isObj(c) && c.type === "text" && typeof c.text === "string" ? c.text : "")).join("");
}

/** Message d'erreur de l'API, quelle que soit sa forme (OpenAI, Google, Mistral). */
function errorDetail(body: unknown): string {
  const b: unknown = Array.isArray(body) ? body[0] : body;
  if (!isObj(b)) return "";
  if (isObj(b.error) && typeof b.error.message === "string") return b.error.message;
  if (typeof b.message === "string") return b.message;
  if (typeof b.detail === "string") return b.detail;
  return "";
}

function httpError(provider: CompatProvider, status: number, body: unknown): AssistantError {
  const detail = errorDetail(body);
  const badKey = status === 401 || (status === 400 && /api[ _-]?key/i.test(detail));
  if (badKey) return new AssistantError("Clé API refusée : vérifiez-la dans les réglages de l'assistant.");
  if (status === 403) return new AssistantError(`Cette clé n'a pas accès à ce modèle. ${detail}`.trim());
  if (status === 404) return new AssistantError(`Modèle introuvable chez ${NAME[provider]} : choisissez-en un autre dans les réglages de l'assistant.`);
  if (status === 429) return new AssistantError("Trop de demandes pour cette clé (ou limite de l'offre gratuite atteinte) : patientez un peu, puis réessayez.");
  if (status >= 500) return new AssistantError(`Le service de ${NAME[provider]} est surchargé ou indisponible : réessayez dans un moment.`);
  return new AssistantError(detail ? `Demande refusée par l'API : ${detail}` : `Demande refusée par l'API (erreur ${status}).`);
}

async function callApi(provider: CompatProvider, apiKey: string, model: string, history: readonly CompatMessage[], hooks: TurnHooks): Promise<Obj> {
  const doFetch = hooks.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(COMPAT_URL[provider], {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(compatBody(model, history)),
      signal: hooks.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new AssistantError(`Connexion à ${NAME[provider]} impossible : vérifiez la connexion à Internet.`);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Réponse sans JSON : l'état HTTP suffit.
  }
  if (!res.ok) throw httpError(provider, res.status, body);
  const choice: unknown = isObj(body) && Array.isArray(body.choices) ? body.choices[0] : undefined;
  if (!isObj(choice) || !isObj(choice.message)) throw new AssistantError("Réponse inattendue de l'API.");
  return choice;
}

/** Entrées d'un appel d'outil : un texte JSON à relire. */
function parseArguments(raw: unknown): { ok: true; input: unknown } | { ok: false } {
  if (isObj(raw)) return { ok: true, input: raw };
  if (typeof raw !== "string" || !raw.trim()) return { ok: true, input: {} };
  try {
    const input: unknown = JSON.parse(raw);
    return { ok: true, input };
  } catch {
    return { ok: false };
  }
}

/**
 * Joue un tour de conversation avec Gemini ou Mistral. `history` est complété sur place ; en cas d'erreur ou
 * d'arrêt, il revient à son état d'avant le tour.
 */
export async function runCompatTurn(provider: CompatProvider, apiKey: string, model: string, history: CompatMessage[], userText: string, hooks: TurnHooks): Promise<void> {
  const start = history.length;
  history.push({ role: "user", content: userText });
  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const choice = await callApi(provider, apiKey, model, history, hooks);
      const message = isObj(choice.message) ? choice.message : {};
      const text = messageText(message.content);
      if (text.trim()) hooks.onText(text);
      history.push(message);

      const calls = Array.isArray(message.tool_calls) ? message.tool_calls.filter(isObj) : [];
      if (calls.length === 0) {
        if (choice.finish_reason === "length") throw new AssistantError("Réponse trop longue, coupée : reformulez la demande en plus petites étapes.");
        if (choice.finish_reason === "content_filter" && !text.trim()) hooks.onText(`(${NAME[provider]} a refusé cette demande.)`);
        return;
      }
      for (const call of calls) {
        const fn = isObj(call.function) ? call.function : {};
        const args = parseArguments(fn.arguments);
        const run =
          typeof fn.name !== "string"
            ? { content: "Outil sans nom.", isError: true }
            : args.ok
              ? hooks.runTool(fn.name, args.input)
              : { content: "Entrées illisibles : envoie un objet JSON valide.", isError: true };
        history.push({ role: "tool", tool_call_id: typeof call.id === "string" ? call.id : "", content: run.isError ? `Erreur : ${run.content}` : run.content });
      }
    }
    throw new AssistantError("La demande a demandé trop d'étapes : découpez-la en plusieurs messages.");
  } catch (e) {
    history.length = start;
    throw e;
  }
}
