// Panneau « Assistant » de l'éditeur, à droite des Propriétés : une conversation avec une IA (Claude, Gemini ou
// Mistral, providers.ts) qui agit sur le projet ouvert (tools.ts) avec la clé API de l'utilisateur (claude.ts,
// compat.ts). Chaque modification de l'IA passe par l'historique de l'éditeur : Annuler la défait. Ordinateur
// seulement (masqué sous 860 px, assistant.css).

import { KeyRound, RotateCcw, Send, Settings2, Sparkles, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Editor } from "../editor/state.ts";
import { Select } from "../editor/ui.tsx";
import { HelpLink } from "../help/HelpDialog.tsx";
import "./assistant.css";
import { AssistantError, type ChatMessage, runTurn, type ToolRun } from "./claude.ts";
import { type CompatMessage, runCompatTurn } from "./compat.ts";
import { looksLikeKey, looksLikeModel, PROVIDER_IDS, PROVIDERS, type ProviderId } from "./providers.ts";
import { loadSettings, saveSettings, type AssistantSettings } from "./settings.ts";
import { READ_ONLY_TOOLS, runTool, ToolInputError, type ToolOutcome } from "./tools.ts";

type Entry = { kind: "user" | "assistant" | "action" | "error"; text: string };

const EXAMPLES = ["Ajoute un cube rouge qui tourne sans fin quand on le touche.", "Crée une scène au mur avec un texte « Bienvenue ».", "Que contient ce projet ?"];

export function AssistantPanel({ ed, onClose }: { ed: Editor; onClose: () => void }) {
  const [settings, setSettings] = useState<AssistantSettings>(loadSettings);
  const [setup, setSetup] = useState(() => {
    const s = loadSettings();
    return !s.keys[s.provider];
  });
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const history = useRef<ChatMessage[]>([]);
  const compatHistory = useRef<CompatMessage[]>([]);
  const provider = PROVIDERS[settings.provider];
  const apiKey = settings.keys[settings.provider];
  const abort = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);

  // Panneau fermé (ou projet fermé : l'éditeur entier est démonté) : la demande en cours s'arrête.
  useEffect(() => {
    const pending = abort;
    return () => pending.current?.abort();
  }, []);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [entries, busy]);

  const push = (e: Entry) => setEntries((xs) => [...xs, e]);

  /** Exécute un outil demandé par l'IA dans l'éditeur (historique compris). */
  const applyTool = (name: string, input: unknown): ToolRun => {
    const sceneId = ed.get().sceneId;
    const box: { out: ToolOutcome | null } = { out: null };
    try {
      if (READ_ONLY_TOOLS.has(name)) box.out = runTool(ed.get().project, sceneId, name, input);
      else
        ed.update((p) => {
          box.out = runTool(p, sceneId, name, input);
        });
    } catch (e) {
      const msg = e instanceof ToolInputError ? e.message : `Erreur : ${e instanceof Error ? e.message : String(e)}`;
      return { content: msg, isError: true };
    }
    const out = box.out;
    if (!out) return { content: "Rien n'a été fait.", isError: true };
    if (out.showScene !== undefined && out.showScene !== ed.get().sceneId) ed.setScene(out.showScene);
    if (out.select !== undefined) ed.select(out.select);
    if (name !== "get_project") push({ kind: "action", text: out.label });
    return { content: out.result, isError: false };
  };

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setDraft("");
    push({ kind: "user", text: t });
    setBusy(true);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const hooks = { onText: (x: string) => push({ kind: "assistant", text: x }), runTool: applyTool, signal: ctrl.signal };
      const model = settings.models[settings.provider];
      if (settings.provider === "claude") await runTurn(apiKey, model, history.current, t, hooks);
      else await runCompatTurn(settings.provider, apiKey, model, compatHistory.current, t, hooks);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") push({ kind: "error", text: "Demande arrêtée. Les modifications déjà faites restent (Annuler pour les défaire)." });
      else push({ kind: "error", text: e instanceof AssistantError ? e.message : `Erreur inattendue : ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      abort.current = null;
      setBusy(false);
    }
  };

  const reset = () => {
    abort.current?.abort();
    history.current = [];
    compatHistory.current = [];
    setEntries([]);
  };

  return (
    <aside className="assistant" aria-label="Assistant IA">
      <div className="assistant__head">
        <Sparkles size={16} />
        <strong>Assistant</strong>
        <span className="spacer" />
        <HelpLink page="assistant" />
        <button type="button" className="icon-btn" aria-label="Nouvelle conversation" title="Nouvelle conversation" disabled={entries.length === 0} onClick={reset}>
          <RotateCcw size={16} />
        </button>
        <button type="button" className="icon-btn" aria-label="Réglages de l'assistant" title="IA, clé API et modèle" aria-pressed={setup} onClick={() => setSetup((s) => !s)}>
          <Settings2 size={16} />
        </button>
        <button type="button" className="icon-btn" aria-label="Fermer l'assistant" title="Fermer" onClick={onClose}>
          <X size={16} />
        </button>
      </div>

      {setup ? (
        <SetupForm
          value={settings}
          onSave={(s) => {
            // Autre IA ou autre modèle : la conversation repart de zéro (chaque IA a son format d'historique).
            if (s.provider !== settings.provider || s.models[s.provider] !== settings.models[settings.provider]) reset();
            saveSettings(s);
            setSettings(s);
            setSetup(!s.keys[s.provider]);
          }}
          onCancel={apiKey ? () => setSetup(false) : undefined}
        />
      ) : (
        <>
          <div className="assistant__list" ref={list} aria-live="polite">
            {entries.length === 0 ? (
              <div className="assistant__intro">
                <p className="muted small">Demandez par écrit ce que vous voulez faire dans le projet. L'IA ajoute et règle les objets, les scènes et les comportements ; le bouton Annuler défait ses modifications.</p>
                {EXAMPLES.map((x) => (
                  <button key={x} type="button" className="assistant__example" onClick={() => void send(x)}>
                    {x}
                  </button>
                ))}
              </div>
            ) : (
              entries.map((e, i) => (
                <p key={i} className={`assistant__msg assistant__msg--${e.kind}`}>
                  {e.kind === "action" ? "✓ " : null}
                  {e.text}
                </p>
              ))
            )}
            {busy ? <p className="assistant__msg assistant__msg--wait">{provider.name} réfléchit…</p> : null}
          </div>
          <form
            className="assistant__form"
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft);
            }}
          >
            <textarea
              className="input assistant__input"
              rows={3}
              value={draft}
              placeholder="Votre demande… (Entrée pour envoyer, Maj+Entrée pour aller à la ligne)"
              aria-label="Votre demande à l'assistant"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(draft);
                }
              }}
            />
            {busy ? (
              <button type="button" className="btn btn--ghost" onClick={() => abort.current?.abort()}>
                <Square size={14} /> Arrêter
              </button>
            ) : (
              <button type="submit" className="btn btn--primary" disabled={!draft.trim()}>
                <Send size={14} /> Envoyer
              </button>
            )}
          </form>
        </>
      )}
    </aside>
  );
}

const OTHER = "__autre__";

/** IA, clé API et modèle. Les clés restent dans ce navigateur. */
function SetupForm({ value, onSave, onCancel }: { value: AssistantSettings; onSave: (s: AssistantSettings) => void; onCancel?: () => void }) {
  const [provider, setProvider] = useState<ProviderId>(value.provider);
  const [keys, setKeys] = useState(value.keys);
  const [models, setModels] = useState(value.models);
  const p = PROVIDERS[provider];
  const key = keys[provider];
  const model = models[provider];
  const listed = p.models.some((m) => m.id === model);
  const [custom, setCustom] = useState(!listed);
  const keyOk = looksLikeKey(provider, key);
  const modelOk = looksLikeModel(model);
  const next = (): AssistantSettings => ({ provider, keys: { ...keys, [provider]: key.trim() }, models: { ...models, [provider]: model.trim() } });
  const pick = (id: ProviderId) => {
    setProvider(id);
    setCustom(!PROVIDERS[id].models.some((m) => m.id === models[id]));
  };
  return (
    <form
      className="assistant__setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (keyOk && modelOk) onSave(next());
      }}
    >
      <label className="field">
        <span className="field__label">IA</span>
        <Select value={provider} options={PROVIDER_IDS.map((id) => ({ value: id, label: PROVIDERS[id].label }))} onChange={pick} />
      </label>
      <p className="small">
        <KeyRound size={14} /> L'assistant utilise <strong>votre clé API {p.company}</strong>. Créez-la sur{" "}
        <a href={p.keyUrl} target="_blank" rel="noreferrer">
          {p.keySite}
        </a>
        , puis collez-la ici.
      </p>
      <p className="muted small">{p.note}</p>
      <label className="field">
        <span className="field__label">Clé API</span>
        <input className="input" type="password" autoComplete="off" spellCheck={false} placeholder={p.keyPlaceholder} value={key} onChange={(e) => setKeys({ ...keys, [provider]: e.target.value })} />
        {key && !keyOk ? <span className="field__hint warn">{p.keyHint}</span> : null}
      </label>
      <label className="field">
        <span className="field__label">Modèle</span>
        <Select
          value={custom ? OTHER : model}
          options={[...p.models.map((m) => ({ value: m.id, label: m.label })), { value: OTHER, label: "Autre modèle (nom exact)…" }]}
          onChange={(v) => {
            setCustom(v === OTHER);
            if (v !== OTHER) setModels({ ...models, [provider]: v });
          }}
        />
      </label>
      {custom ? (
        <label className="field">
          <span className="field__label">Nom exact du modèle</span>
          <input className="input" autoComplete="off" spellCheck={false} placeholder={p.defaultModel} value={model} onChange={(e) => setModels({ ...models, [provider]: e.target.value })} />
          <span className="field__hint">Tel qu'il est écrit dans la documentation de {p.company}.</span>
        </label>
      ) : null}
      <p className="muted small">La clé reste dans ce navigateur. À chaque demande, le contenu du projet (noms, positions, comportements ; pas vos fichiers) est envoyé à {p.company}.</p>
      <div className="modal__actions">
        {value.keys[provider] ? (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              const forgotten = { ...keys, [provider]: "" };
              setKeys(forgotten);
              onSave({ provider, keys: forgotten, models: { ...models, [provider]: modelOk ? model.trim() : p.defaultModel } });
            }}
          >
            Oublier la clé
          </button>
        ) : null}
        {onCancel ? (
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            Annuler
          </button>
        ) : null}
        <button type="submit" className="btn btn--primary" disabled={!keyOk || !modelOk}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}
