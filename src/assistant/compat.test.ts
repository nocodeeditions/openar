import { describe, expect, it } from "vitest";
import { AssistantError } from "./claude.ts";
import { COMPAT_URL, type CompatMessage, messageText, runCompatTurn } from "./compat.ts";
import { parseSettings } from "./settings.ts";

/** Faux serveur : renvoie les réponses dans l'ordre et garde les requêtes reçues. */
function fakeApi(responses: { status: number; body: unknown }[]) {
  const calls: { url: string; headers: Record<string, string>; body: unknown }[] = [];
  const fetchImpl: typeof fetch = (input, init) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((v, k) => (headers[k] = v));
    const url = input instanceof Request ? input.url : input.toString();
    calls.push({ url, headers, body: JSON.parse(typeof init?.body === "string" ? init.body : "null") });
    const r = responses.shift() ?? { status: 500, body: {} };
    return Promise.resolve(new Response(JSON.stringify(r.body), { status: r.status }));
  };
  return { calls, fetchImpl };
}

const noTool = () => ({ content: "", isError: false });

describe("assistant IA : Gemini et Mistral", () => {
  it("Gemini : exécute les outils, renvoie la signature de réflexion, rend la réponse finale", async () => {
    const call = { id: "c1", type: "function", function: { name: "add_shape", arguments: '{"shape":"Cube"}' }, extra_content: { google: { thought_signature: "sig" } } };
    const api = fakeApi([
      { status: 200, body: { choices: [{ finish_reason: "tool_calls", message: { role: "assistant", content: null, tool_calls: [call] } }] } },
      { status: 200, body: { choices: [{ finish_reason: "stop", message: { role: "assistant", content: "J'ai ajouté un cube." } }] } },
    ]);
    const history: CompatMessage[] = [];
    const texts: string[] = [];
    const inputs: unknown[] = [];
    await runCompatTurn("gemini", "AIza-test-0123456789-0123456789", "gemini-flash-latest", history, "Ajoute un cube", {
      onText: (t) => texts.push(t),
      runTool: (name, input) => {
        inputs.push([name, input]);
        return { content: "Cube ajouté (id 7).", isError: false };
      },
      fetchImpl: api.fetchImpl,
    });
    expect(texts).toEqual(["J'ai ajouté un cube."]);
    expect(inputs).toEqual([["add_shape", { shape: "Cube" }]]);
    expect(history.map((m) => m.role)).toEqual(["user", "assistant", "tool", "assistant"]);
    expect(history[2]).toEqual({ role: "tool", tool_call_id: "c1", content: "Cube ajouté (id 7)." });

    const [first, second] = api.calls;
    expect(first?.url).toBe(COMPAT_URL.gemini);
    expect(first?.headers).toMatchObject({ authorization: "Bearer AIza-test-0123456789-0123456789" });
    expect(first?.body).toMatchObject({ model: "gemini-flash-latest", tool_choice: "auto", messages: [{ role: "system" }, { role: "user", content: "Ajoute un cube" }] });
    expect(first?.body).toHaveProperty("tools.0.function.parameters.type", "object");
    // Le message de l'IA revient tel quel, signature comprise.
    expect(second?.body).toHaveProperty("messages.2.tool_calls.0.extra_content.google.thought_signature", "sig");
  });

  it("Mistral : signale une erreur d'outil et garde le texte, pas la réflexion", async () => {
    const api = fakeApi([
      { status: 200, body: { choices: [{ finish_reason: "tool_calls", message: { role: "assistant", content: "", tool_calls: [{ id: "abc123XYZ", function: { name: "delete_object", arguments: "{pas du json" } }] } }] } },
      { status: 200, body: { choices: [{ finish_reason: "stop", message: { role: "assistant", content: [{ type: "thinking", thinking: [] }, { type: "text", text: "Je n'ai rien supprimé." }] } }] } },
    ]);
    const history: CompatMessage[] = [];
    const texts: string[] = [];
    await runCompatTurn("mistral", "0123456789abcdef0123456789abcdef", "mistral-large-4", history, "Supprime", { onText: (t) => texts.push(t), runTool: noTool, fetchImpl: api.fetchImpl });
    expect(api.calls[0]?.url).toBe(COMPAT_URL.mistral);
    expect(history[2]).toMatchObject({ role: "tool", tool_call_id: "abc123XYZ", content: "Erreur : Entrées illisibles : envoie un objet JSON valide." });
    expect(texts).toEqual(["Je n'ai rien supprimé."]);
    expect(messageText([{ type: "text", text: "a" }, { type: "text", text: "b" }])).toBe("ab");
  });

  it("annule le tour et explique l'erreur si Google refuse la clé", async () => {
    const api = fakeApi([{ status: 400, body: [{ error: { code: 400, message: "API key not valid. Please pass a valid API key.", status: "INVALID_ARGUMENT" } }] }]);
    const history: CompatMessage[] = [{ role: "user", content: "avant" }, { role: "assistant", content: "ok" }];
    const turn = runCompatTurn("gemini", "AIza-mauvaise-0123456789-012345", "gemini-flash-latest", history, "Bonjour", { onText: () => undefined, runTool: noTool, fetchImpl: api.fetchImpl });
    await expect(turn).rejects.toThrow(AssistantError);
    await expect(turn).rejects.toThrow(/Clé API refusée/);
    expect(history).toHaveLength(2);
  });
});

describe("assistant IA : réglages", () => {
  it("reprend la clé Claude des versions d'avant et garde une clé par IA", () => {
    const old = parseSettings({ apiKey: "sk-ant-ancienne", model: "claude-haiku-5-5" });
    expect(old.provider).toBe("claude");
    expect(old.keys).toEqual({ claude: "sk-ant-ancienne", gemini: "", mistral: "" });
    expect(old.models.claude).toBe("claude-haiku-5-5");
    expect(old.models.gemini).toBe("gemini-flash-latest");

    const s = parseSettings({ provider: "mistral", keys: { claude: "k1", mistral: "k3" }, models: { mistral: "mistral-small-2603", gemini: "  " } });
    expect(s.provider).toBe("mistral");
    expect(s.keys).toEqual({ claude: "k1", gemini: "", mistral: "k3" });
    expect(s.models).toMatchObject({ mistral: "mistral-small-2603", gemini: "gemini-flash-latest" });
    expect(parseSettings({ provider: "autre" }).provider).toBe("claude");
  });
});
