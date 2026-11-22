import { describe, expect, it } from "vitest";
import { API_URL, AssistantError, type ChatMessage, runTurn } from "./claude.ts";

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

describe("assistant IA : conversation", () => {
  it("exécute les outils demandés puis rend la réponse finale", async () => {
    const api = fakeApi([
      { status: 200, body: { content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "tool_use", id: "t1", name: "get_project", input: {} }], stop_reason: "tool_use" } },
      { status: 200, body: { content: [{ type: "text", text: "J'ai lu le projet." }], stop_reason: "end_turn" } },
    ]);
    const history: ChatMessage[] = [];
    const texts: string[] = [];
    const tools: string[] = [];
    await runTurn("sk-ant-test", "claude-opus-5-5", history, "Que contient le projet ?", {
      onText: (t) => texts.push(t),
      runTool: (name) => {
        tools.push(name);
        return { content: "{}", isError: false };
      },
      fetchImpl: api.fetchImpl,
    });
    expect(texts).toEqual(["J'ai lu le projet."]);
    expect(tools).toEqual(["get_project"]);
    expect(history.map((m) => m.role)).toEqual(["user", "assistant", "user", "assistant"]);
    // Le bloc de réflexion est renvoyé tel quel à l'API, et le résultat de l'outil suit son appel.
    expect(history[1]?.content[0]).toMatchObject({ type: "thinking", signature: "s" });
    expect(history[2]?.content[0]).toMatchObject({ type: "tool_result", tool_use_id: "t1", content: "{}" });

    const first = api.calls[0];
    expect(first?.url).toBe(API_URL);
    expect(first?.headers).toMatchObject({ "x-api-key": "sk-ant-test", "anthropic-version": "2026-10-21", "anthropic-dangerous-direct-browser-access": "true", "anthropic-beta": "server-side-fallback-2026-07-01" });
    expect(first?.body).toMatchObject({ model: "claude-opus-5-5", fallbacks: "default", cache_control: { type: "ephemeral" }, output_config: { effort: "medium" } });
    expect(first?.body).not.toHaveProperty("temperature");
  });

  it("annule le tour et explique l'erreur si l'API refuse la clé", async () => {
    const api = fakeApi([{ status: 401, body: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } }]);
    const history: ChatMessage[] = [{ role: "user", content: [{ type: "text", text: "avant" }] }, { role: "assistant", content: [{ type: "text", text: "ok" }] }];
    await expect(runTurn("sk-ant-mauvaise", "claude-haiku-5-5", history, "Bonjour", { onText: () => undefined, runTool: () => ({ content: "", isError: false }), fetchImpl: api.fetchImpl })).rejects.toThrow(AssistantError);
    expect(history).toHaveLength(2);
    // Haiku : pas de repli côté serveur.
    expect(api.calls[0]?.headers).not.toHaveProperty("anthropic-beta");
    expect(api.calls[0]?.body).not.toHaveProperty("fallbacks");
  });
});
