// Panneau « Assistant » de l'éditeur, à droite des Propriétés : une conversation avec Claude qui agit sur le projet
// ouvert (tools.ts) avec la clé API de l'utilisateur (claude.ts). Chaque modification de l'IA passe par l'historique
// de l'éditeur : Annuler la défait. Ordinateur seulement (masqué sous 860 px, assistant.css).

import { KeyRound, RotateCcw, Send, Settings2, Sparkles, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Editor } from "../editor/state.ts";
import { Select } from "../editor/ui.tsx";
import { HelpLink } from "../help/HelpDialog.tsx";
import "./assistant.css";
import { AssistantError, type ChatMessage, MODELS, runTurn, type ToolRun } from "./claude.ts";
import { loadSettings, looksLikeKey, saveSettings, type AssistantSettings } from "./settings.ts";
import { READ_ONLY_TOOLS, runTool, ToolInputError, type ToolOutcome } from "./tools.ts";

type Entry = { kind: "user" | "assistant" | "action" | "error"; text: string };

const EXAMPLES = ["Ajoute un cube rouge qui tourne sans fin quand on le touche.", "Crée une scène au mur avec un texte « Bienvenue ».", "Que contient ce projet ?"];

export function AssistantPanel({ ed, onClose }: { ed: Editor; onClose: () => void }) {
  const [settings, setSettings] = useState<AssistantSettings>(loadSettings);
  const [setup, setSetup] = useState(() => !loadSettings().apiKey);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const history = useRef<ChatMessage[]>([]);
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

  /** Exécute un outil demandé par Claude dans l'éditeur (historique compris). */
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
      await runTurn(settings.apiKey, settings.model, history.current, t, { onText: (x) => push({ kind: "assistant", text: x }), runTool: applyTool, signal: ctrl.signal });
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
        <button type="button" className="icon-btn" aria-label="Réglages de l'assistant" title="Clé API et modèle" aria-pressed={setup} onClick={() => setSetup((s) => !s)}>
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
            saveSettings(s);
            setSettings(s);
            setSetup(!s.apiKey);
          }}
          onCancel={settings.apiKey ? () => setSetup(false) : undefined}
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
            {busy ? <p className="assistant__msg assistant__msg--wait">Claude réfléchit…</p> : null}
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

/** Clé API et modèle. La clé reste dans ce navigateur. */
function SetupForm({ value, onSave, onCancel }: { value: AssistantSettings; onSave: (s: AssistantSettings) => void; onCancel?: () => void }) {
  const [key, setKey] = useState(value.apiKey);
  const [model, setModel] = useState(value.model);
  const ok = looksLikeKey(key);
  return (
    <form
      className="assistant__setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSave({ apiKey: key.trim(), model });
      }}
    >
      <p className="small">
        <KeyRound size={14} /> L'assistant utilise <strong>votre clé API Anthropic</strong>. Créez-la sur la console d'Anthropic (
        <a href="https://platform.claude.com/" target="_blank" rel="noreferrer">
          platform.claude.com
        </a>
        ), puis collez-la ici. Les demandes sont facturées par Anthropic sur ce compte, à part d'un abonnement Claude.
      </p>
      <label className="field">
        <span className="field__label">Clé API</span>
        <input className="input" type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={key} onChange={(e) => setKey(e.target.value)} />
        {key && !ok ? <span className="field__hint warn">Une clé commence par « sk-ant- ».</span> : null}
      </label>
      <label className="field">
        <span className="field__label">Modèle</span>
        <Select value={model} options={MODELS.map((m) => ({ value: m.id, label: m.label }))} onChange={setModel} />
      </label>
      <p className="muted small">La clé reste dans ce navigateur. À chaque demande, le contenu du projet (noms, positions, comportements ; pas vos fichiers) est envoyé à Anthropic.</p>
      <div className="modal__actions">
        {value.apiKey ? (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setKey("");
              onSave({ apiKey: "", model });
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
        <button type="submit" className="btn btn--primary" disabled={!ok}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}
