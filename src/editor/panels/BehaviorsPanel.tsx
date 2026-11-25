// Panneau « Comportements » : un déclencheur suivi d'une suite d'actions, par objet.

import {
  ArrowRight, ChevronLeft, ChevronRight, CircleDot, Clock, Crosshair,
  ExternalLink, Eye, EyeOff, Layers, Link2, Maximize2,
  Navigation, Navigation2, Play, Plus, RefreshCw, RotateCw,
  Trash, TrendingUp, Volume2, Zap,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useState } from "react";
import { assetLabel } from "../../core/asset-label.ts";
import {
  ACTION_LABEL, ACTIONS, type Action, type ActionKind, AXES, type Behavior,
  COUNTED_ACTIONS, EASING_LABEL, EASINGS, EFFECT_LABEL, EFFECTS,
  INSTANT_ACTIONS, newAction, newId, newTrigger, TRIGGER_LABEL, TRIGGERS, type TriggerKind,
} from "../../core/model.ts";
import { HelpLink } from "../../help/HelpDialog.tsx";
import { type Editor, useEditor } from "../state.ts";
import { DropdownMenu, Field, NumberInput, Segmented, Select, TextInput, Toggle, Vec3Input } from "../ui.tsx";

type Filter = "all" | "selected";
const BACK_AND_FORTH: ReadonlySet<ActionKind> = new Set(["Move", "Rotate", "Scale"]);

// ---------- catégories d'actions ----------
type ActionCat = "move" | "vis" | "media" | "nav" | "wait";

const ACTION_CAT: Record<ActionKind, ActionCat> = {
  Move: "move", Rotate: "move", Scale: "move", Spin: "move",
  Bounce: "move", Orbit: "move", MoveTo: "move", Follow: "move", Aim: "move",
  Show: "vis", Hide: "vis",
  PlayAudio: "media", PlayAnimation: "media",
  OpenUrl: "nav", ChangeScene: "nav",
  Wait: "wait",
};

const CAT_COLOR: Record<ActionCat, string> = {
  move: "#6ba6ff", vis: "#ffd166", media: "#4cc38a", nav: "#d08fff", wait: "#9a9ea8",
};

const CAT_LABEL: Record<ActionCat, string> = {
  move: "Mouvement", vis: "Visibilité", media: "Son & Animation", nav: "Navigation", wait: "Tempo",
};

const CAT_ORDER: readonly ActionCat[] = ["move", "vis", "media", "nav", "wait"];

const ACTION_ICON: Record<ActionKind, ReactNode> = {
  Move: <ArrowRight size={12} />,
  Rotate: <RotateCw size={12} />,
  Scale: <Maximize2 size={12} />,
  Spin: <RefreshCw size={12} />,
  Bounce: <TrendingUp size={12} />,
  Orbit: <CircleDot size={12} />,
  MoveTo: <Navigation size={12} />,
  Follow: <Navigation2 size={12} />,
  Aim: <Crosshair size={12} />,
  Show: <Eye size={12} />,
  Hide: <EyeOff size={12} />,
  PlayAudio: <Volume2 size={12} />,
  PlayAnimation: <Play size={12} />,
  OpenUrl: <ExternalLink size={12} />,
  ChangeScene: <Layers size={12} />,
  Wait: <Clock size={12} />,
};

// Options groupées pour le dropdown « + Action »
const ACTION_OPTIONS = CAT_ORDER.flatMap((cat) =>
  ACTIONS
    .filter((k) => ACTION_CAT[k] === cat)
    .map((k) => ({
      value: k,
      label: ACTION_LABEL[k],
      icon: ACTION_ICON[k],
      group: CAT_LABEL[cat],
      groupColor: CAT_COLOR[cat],
    }))
);

// ----------

function actionMeta(a: Action): string {
  const d = `${a.duration.toFixed(1)} s`;
  if (!COUNTED_ACTIONS.has(a.kind)) return d;
  if (a.count === 0) return `${d} · ∞`;
  return a.count > 1 ? `${d} × ${a.count}` : d;
}

export function BehaviorsPanel({ ed }: { ed: Editor }) {
  const st = useEditor(ed);
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<{ beh: number; index: number } | null>(null);
  const scene = ed.scene;
  const sel = ed.selected;
  const list = scene.behaviors.filter((b) => filter === "all" || b.owner === st.selection);

  const addBehavior = (kind: TriggerKind) => {
    if (!sel) return;
    let id = 0;
    ed.update((p, s) => {
      id = newId(p);
      const count = s.behaviors.filter((b) => b.owner === sel.id).length;
      s.behaviors.push({ id, name: `Comportement ${count + 1}`, owner: sel.id, enabled: true, trigger: newTrigger(kind), actions: [], repeat: 1 });
    });
    setOpen({ beh: id, index: -1 });
  };

  return (
    <div className="behaviors">
      <div className="behaviors__head">
        <h3 className="behaviors__title"><Zap size={16} /> Comportements</h3>
        <HelpLink page="interactions" />
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Tout" },
            { value: "selected", label: "Sélectionné" },
          ]}
        />
        <span className="spacer" />
        {sel ? (
          <DropdownMenu
            className="add-trigger"
            label={<><Plus size={16} /><span>Déclencheur</span></>}
            options={TRIGGERS.map((t) => ({ value: t, label: TRIGGER_LABEL[t] }))}
            onSelect={(k) => addBehavior(k)}
          />
        ) : null}
      </div>
      <div className="behaviors__list">
        {list.length === 0 ? (
          <div className="empty">
            <p>Ajoutez des déclencheurs et des actions pour rendre votre scène interactive.</p>
            <p className="muted small">{sel ? "Utilisez « + Déclencheur »." : "Sélectionnez un objet, puis ajoutez un déclencheur."}</p>
          </div>
        ) : null}
        {list.map((b) => (
          <BehaviorCard
            key={b.id} ed={ed} b={b}
            open={open?.beh === b.id ? open.index : null}
            setOpen={(index) => setOpen(index === null ? null : { beh: b.id, index })}
          />
        ))}
      </div>
    </div>
  );
}

function BehaviorCard({ ed, b, open, setOpen }: { ed: Editor; b: Behavior; open: number | null; setOpen: (i: number | null) => void }) {
  const scene = ed.scene;
  const owner = scene.nodes.find((n) => n.id === b.owner);
  const edit = (fn: (x: Behavior) => void, merge?: string) =>
    ed.update((_p, s) => {
      const x = s.behaviors.find((y) => y.id === b.id);
      if (x) fn(x);
    }, merge && `${merge}:${b.id}`);
  const nodeOptions = (zero: string) => [
    { value: 0, label: zero },
    ...scene.nodes.filter((n) => n.id !== b.owner).map((n) => ({ value: n.id, label: n.name })),
  ];
  const proximity = b.trigger.kind === "ProximityEnter" || b.trigger.kind === "ProximityExit";
  const action = open !== null && open >= 0 ? b.actions[open] : undefined;

  return (
    <article className={`beh${b.enabled ? "" : " is-muted"}`}>
      <header className="beh__head">
        <button type="button" className="chip chip--owner" onClick={() => ed.select(b.owner)} title="Sélectionner l'objet">
          {owner?.name ?? "?"}
        </button>
        <Select
          value={b.trigger.kind}
          options={TRIGGERS.map((t) => ({ value: t, label: TRIGGER_LABEL[t] }))}
          onChange={(k) => edit((x) => (x.trigger = { ...x.trigger, kind: k }))}
        />
        <button type="button" className={`chip${open === -1 ? " is-on" : ""}`} onClick={() => setOpen(open === -1 ? null : -1)}>
          Réglages
        </button>
        <span className="spacer" />
        <Toggle label="Actif" checked={b.enabled} onChange={(v) => edit((x) => (x.enabled = v))} />
        <button
          type="button" className="icon-btn"
          aria-label="Supprimer le comportement" title="Supprimer le comportement"
          onClick={() => ed.update((_p, s) => void (s.behaviors = s.behaviors.filter((x) => x.id !== b.id)))}
        >
          <Trash size={16} />
        </button>
      </header>

      <div className="beh__actions">
        {b.actions.map((a, i) => (
          <span key={i} className="beh__step">
            {i > 0 ? (
              <span
                className={`beh__link${a.with_previous ? " is-parallel" : ""}`}
                title={a.with_previous ? "Avec la précédente" : "Après la précédente"}
              >
                {a.with_previous ? <Link2 size={14} /> : <ChevronRight size={14} />}
              </span>
            ) : null}
            <button
              type="button"
              className={`chip chip--action${open === i ? " is-on" : ""}`}
              style={{ "--act-color": CAT_COLOR[ACTION_CAT[a.kind]] } as CSSProperties}
              onClick={() => setOpen(open === i ? null : i)}
            >
              <span className="chip__dot" />
              {ACTION_ICON[a.kind]}
              {ACTION_LABEL[a.kind]}
              {INSTANT_ACTIONS.has(a.kind) ? null : <span className="chip__meta">{actionMeta(a)}</span>}
            </button>
          </span>
        ))}
        <DropdownMenu
          className="chip chip--add"
          label={<><Plus size={14} /> Action</>}
          options={ACTION_OPTIONS}
          onSelect={(k) => {
            edit((x) => x.actions.push(newAction(k)));
            setOpen(b.actions.length);
          }}
        />
      </div>

      {open === -1 ? (
        <div className="beh__form">
          <Field label="Nom">
            <TextInput value={b.name} maxLength={40} onChange={(v) => edit((x) => (x.name = v || x.name))} />
          </Field>
          {b.trigger.kind !== "Start" ? (
            <Field label={b.trigger.kind === "Tap" ? "Objet à toucher" : "Objet surveillé"}>
              <Select value={b.trigger.target} options={nodeOptions("Cet objet")} onChange={(v) => edit((x) => (x.trigger.target = v))} />
            </Field>
          ) : null}
          {proximity ? (
            <Field label="Distance de proximité">
              <NumberInput value={b.trigger.distance} step={0.1} min={0.1} max={50} unit="m" onChange={(v) => edit((x) => (x.trigger.distance = v), "dist")} />
            </Field>
          ) : null}
          <Field label="Reproduire">
            <div className="row">
              <Toggle label="Infini" checked={b.repeat === 0} onChange={(v) => edit((x) => (x.repeat = v ? 0 : 1))} />
              {b.repeat !== 0 ? <NumberInput value={b.repeat} step={1} min={1} max={999} digits={0} unit="fois" onChange={(v) => edit((x) => (x.repeat = Math.round(v)), "rep")} /> : null}
            </div>
          </Field>
          <div className="stack">
            {b.trigger.kind !== "Start" ? <Toggle label="Autoriser le redéclenchement" checked={b.trigger.restart} onChange={(v) => edit((x) => (x.trigger.restart = v))} /> : null}
            {b.trigger.kind !== "Start" ? <Toggle label="Ignorer si masqué" checked={b.trigger.bypass_if_hidden} onChange={(v) => edit((x) => (x.trigger.bypass_if_hidden = v))} /> : null}
          </div>
        </div>
      ) : null}

      {action && open !== null ? (
        <ActionForm
          ed={ed} b={b} a={action} index={open}
          edit={(fn, merge) => edit((x) => { const y = x.actions[open]; if (y) fn(y); }, merge && `${merge}:${open}`)}
          onMove={(dir) => {
            const j = open + dir;
            if (j < 0 || j >= b.actions.length) return;
            edit((x) => {
              const [m] = x.actions.splice(open, 1);
              if (m) x.actions.splice(j, 0, m);
              if (x.actions[0]) x.actions[0].with_previous = false;
            });
            setOpen(j);
          }}
          onDelete={() => {
            edit((x) => {
              x.actions.splice(open, 1);
              if (x.actions[0]) x.actions[0].with_previous = false;
            });
            setOpen(null);
          }}
        />
      ) : null}
    </article>
  );
}

function ActionForm({ ed, b, a, index, edit, onMove, onDelete }: {
  ed: Editor; b: Behavior; a: Action; index: number;
  edit: (fn: (x: Action) => void, merge?: string) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const st = useEditor(ed);
  const scene = ed.scene;
  const others = scene.nodes.filter((n) => n.id !== b.owner).map((n) => ({ value: n.id, label: n.name }));
  const instant = INSTANT_ACTIONS.has(a.kind);
  const k = a.kind;
  const blocksNext = COUNTED_ACTIONS.has(k) && a.count === 0 && b.actions.slice(index + 1).some((x) => !x.with_previous);
  return (
    <div className="beh__form">
      <div className="beh__form-head">
        <strong>{ACTION_LABEL[k]}</strong>
        <span className="spacer" />
        <button type="button" className="icon-btn" aria-label="Plus tôt" title="Plus tôt" disabled={index === 0} onClick={() => onMove(-1)}><ChevronLeft size={16} /></button>
        <button type="button" className="icon-btn" aria-label="Plus tard" title="Plus tard" disabled={index === b.actions.length - 1} onClick={() => onMove(1)}><ChevronRight size={16} /></button>
        <button type="button" className="icon-btn" aria-label="Supprimer l'action" title="Supprimer l'action" onClick={onDelete}><Trash size={16} /></button>
      </div>
      <div className="form-grid">
        {k !== "Wait" && k !== "PlayAudio" && k !== "OpenUrl" && k !== "ChangeScene" ? (
          <Field label="Objet animé">
            <Select value={a.subject} options={[{ value: 0, label: "Cet objet" }, ...others]} onChange={(v) => edit((x) => (x.subject = v))} />
          </Field>
        ) : null}
        {k === "Move" ? (
          <Field label="Décalage (cm)"><Vec3Input value={a.vec} digits={1} onChange={(v) => edit((x) => (x.vec = v), "vec")} /></Field>
        ) : null}
        {k === "Rotate" ? (
          <Field label="Rotation (°)"><Vec3Input value={a.vec} step={15} digits={1} labels={["Tangage", "Lacet", "Roulis"]} onChange={(v) => edit((x) => (x.vec = v), "vec")} /></Field>
        ) : null}
        {k === "Scale" ? (
          <Field label="Multiplier la taille par"><NumberInput value={a.amount} step={0.1} min={0.01} max={100} unit="×" onChange={(v) => edit((x) => (x.amount = v), "amount")} /></Field>
        ) : null}
        {k === "Spin" ? (
          <><Field label="Axe"><Select value={a.axis} options={AXES.map((x) => ({ value: x, label: x }))} onChange={(v) => edit((x) => (x.axis = v))} /></Field>
          <Toggle label="Sens inverse" checked={a.reverse} onChange={(v) => edit((x) => (x.reverse = v))} /></>
        ) : null}
        {k === "Bounce" ? (
          <><Field label="Hauteur"><NumberInput value={a.amount} step={1} min={1} max={500} unit="cm" digits={0} onChange={(v) => edit((x) => (x.amount = v), "amount")} /></Field>
          <Field label="Rebonds"><NumberInput value={a.rebounds} step={1} min={1} max={50} digits={0} onChange={(v) => edit((x) => (x.rebounds = Math.round(v)), "reb")} /></Field></>
        ) : null}
        {k === "Orbit" ? (
          <><Field label="Autour de"><Select value={a.target} options={[{ value: 0, label: "L'ancrage" }, ...others]} onChange={(v) => edit((x) => (x.target = v))} /></Field>
          <Toggle label="Sens inverse" checked={a.reverse} onChange={(v) => edit((x) => (x.reverse = v))} /></>
        ) : null}
        {k === "Show" || k === "Hide" ? (
          <Field label="Effet"><Select value={a.effect} options={EFFECTS.map((x) => ({ value: x, label: EFFECT_LABEL[x] }))} onChange={(v) => edit((x) => (x.effect = v))} /></Field>
        ) : null}
        {k === "MoveTo" || k === "Follow" || k === "Aim" ? (
          <Field label="Cible"><Select value={a.target} options={[{ value: 0, label: "La caméra (le visiteur)" }, ...others]} onChange={(v) => edit((x) => (x.target = v))} /></Field>
        ) : null}
        {k === "MoveTo" || k === "Follow" ? (
          <Field label="Éloignement"><NumberInput value={a.amount} step={5} min={0} max={1000} unit="cm" digits={0} onChange={(v) => edit((x) => (x.amount = v), "amount")} /></Field>
        ) : null}
        {k === "Aim" ? <Toggle label="Préserver l'axe vertical" checked={a.billboard} onChange={(v) => edit((x) => (x.billboard = v))} /> : null}
        {k === "PlayAudio" ? (
          <><Field label="Son"><Select value={a.asset} options={[{ value: 0, label: "Choisir un son…" }, ...st.project.assets.filter((x) => x.kind === "Audio").map((x) => ({ value: x.id, label: assetLabel(x) }))]} onChange={(v) => edit((x) => (x.asset = v))} /></Field>
          <Field label="Volume"><NumberInput value={Math.round(a.amount * 100)} step={5} min={0} max={100} unit="%" digits={0} onChange={(v) => edit((x) => (x.amount = v / 100), "vol")} /></Field></>
        ) : null}
        {k === "PlayAnimation" ? (
          <Field label="Animation n°" hint="Pour un modèle qui en contient plusieurs ; une vidéo ou une suite d'images repart du début.">
            <NumberInput value={a.clip + 1} step={1} min={1} max={50} digits={0} onChange={(v) => edit((x) => (x.clip = Math.max(0, Math.round(v) - 1)), "clip")} />
          </Field>
        ) : null}
        {k === "OpenUrl" ? (
          <Field label="Adresse"><TextInput value={a.url} placeholder="https://" onChange={(v) => edit((x) => (x.url = v.trim()))} /></Field>
        ) : null}
        {k === "ChangeScene" ? (
          <Field label="Scène"><Select value={a.scene} options={[{ value: 0, label: "Choisir une scène…" }, ...st.project.scenes.filter((s) => s.id !== scene.id).map((s) => ({ value: s.id, label: s.name }))]} onChange={(v) => edit((x) => (x.scene = v))} /></Field>
        ) : null}
        {!instant ? (
          <>
            <Field label="Durée"><NumberInput value={a.duration} step={0.1} min={0.05} max={600} unit="s" onChange={(v) => edit((x) => (x.duration = v), "dur")} /></Field>
            {k !== "Wait" ? (
              <Field label="Lissage"><Select value={a.easing} options={EASINGS.map((x) => ({ value: x, label: EASING_LABEL[x] }))} onChange={(v) => edit((x) => (x.easing = v))} /></Field>
            ) : null}
          </>
        ) : null}
        <Field label="Délai"><NumberInput value={a.delay} step={0.1} min={0} max={600} unit="s" onChange={(v) => edit((x) => (x.delay = v), "delay")} /></Field>
        {COUNTED_ACTIONS.has(k) ? (
          <Field label="Lectures" hint={blocksNext ? "Sans fin : les actions placées après celle-ci ne démarreront jamais. Cochez « Avec la précédente » sur l'action suivante pour les lancer en même temps." : undefined}>
            <div className="row">
              <Toggle label="Infini" checked={a.count === 0} onChange={(v) => edit((x) => (x.count = v ? 0 : 1))} />
              {a.count !== 0 ? <NumberInput value={a.count} step={1} min={1} max={999} digits={0} unit="fois" onChange={(v) => edit((x) => (x.count = Math.round(v)), "count")} /> : null}
            </div>
          </Field>
        ) : null}
      </div>
      <div className="stack">
        {BACK_AND_FORTH.has(k) ? <Toggle label="Va-et-vient" checked={a.back_and_forth} onChange={(v) => edit((x) => (x.back_and_forth = v))} /> : null}
        {index > 0 ? <Toggle label="Avec la précédente" checked={a.with_previous} onChange={(v) => edit((x) => (x.with_previous = v))} /> : null}
      </div>
    </div>
  );
}
