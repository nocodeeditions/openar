// Poignées pour redimensionner les panneaux de l'espace de travail (ordinateur seulement).
// Les tailles sont gardées dans le navigateur ; double-clic sur une poignée = taille d'origine.

import { useEffect, useState, type KeyboardEvent, type PointerEvent } from "react";

export interface PanelSizes {
  left: number;
  right: number;
  bottom: number;
}
type Edge = keyof PanelSizes;

const KEY = "ar.panel-sizes";
export const DEFAULT_SIZES: PanelSizes = { left: 272, right: 312, bottom: 240 };
const LIMITS: Record<Edge, readonly [number, number]> = { left: [180, 520], right: [220, 600], bottom: [100, 900] };
const EDGES: readonly Edge[] = ["left", "right", "bottom"];

function clamp(edge: Edge, v: number): number {
  const [min, max] = LIMITS[edge];
  // Garder de la place pour la vue 3D, même sur un petit écran.
  const room = edge === "bottom" ? window.innerHeight - 220 : window.innerWidth - 600;
  return Math.round(Math.max(min, Math.min(max, room, v)));
}

function load(): PanelSizes {
  const out = { ...DEFAULT_SIZES };
  try {
    const raw = localStorage.getItem(KEY);
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (typeof v !== "object" || v === null) return out;
    for (const e of EDGES) {
      const x: unknown = Reflect.get(v, e);
      if (typeof x === "number" && Number.isFinite(x)) out[e] = x;
    }
  } catch {
    // Stockage indisponible (navigation privée) : tailles par défaut.
  }
  return out;
}

export function usePanelSizes(): [PanelSizes, (s: PanelSizes) => void] {
  const [sizes, setSizes] = useState<PanelSizes>(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(sizes));
    } catch {
      // Stockage indisponible : les tailles valent pour cette session seulement.
    }
  }, [sizes]);
  return [sizes, setSizes];
}

const LABEL: Record<Edge, string> = {
  left: "Largeur du panneau Contenu",
  right: "Largeur du panneau Propriétés",
  bottom: "Hauteur du panneau Comportements",
};

export function Splitter({ edge, sizes, onChange }: { edge: Edge; sizes: PanelSizes; onChange: (s: PanelSizes) => void }) {
  const [active, setActive] = useState(false);
  const vertical = edge !== "bottom";
  // Vers la droite / le bas, le panneau gauche grandit ; les panneaux droit et bas rapetissent.
  const sign = edge === "left" ? 1 : -1;

  const set = (v: number) => onChange({ ...sizes, [edge]: clamp(edge, v) });

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const start = vertical ? e.clientX : e.clientY;
    const base = sizes[edge];
    setActive(true);
    document.body.classList.add(vertical ? "is-resizing-x" : "is-resizing-y");
    const move = (ev: globalThis.PointerEvent) => {
      const d = (vertical ? ev.clientX : ev.clientY) - start;
      onChange({ ...sizes, [edge]: clamp(edge, base + sign * d) });
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      document.body.classList.remove("is-resizing-x", "is-resizing-y");
      setActive(false);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 64 : 16;
    const more = vertical ? (edge === "left" ? "ArrowRight" : "ArrowLeft") : "ArrowUp";
    const less = vertical ? (edge === "left" ? "ArrowLeft" : "ArrowRight") : "ArrowDown";
    if (e.key === more) set(sizes[edge] + step);
    else if (e.key === less) set(sizes[edge] - step);
    else if (e.key === "Home") set(DEFAULT_SIZES[edge]);
    else return;
    e.preventDefault();
  };

  return (
    <div
      className={`split split--${edge}${active ? " is-active" : ""}`}
      role="separator"
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-label={LABEL[edge]}
      aria-valuenow={sizes[edge]}
      aria-valuemin={LIMITS[edge][0]}
      aria-valuemax={LIMITS[edge][1]}
      tabIndex={0}
      title="Glisser pour redimensionner · double-clic : taille d'origine"
      onPointerDown={onPointerDown}
      onDoubleClick={() => set(DEFAULT_SIZES[edge])}
      onKeyDown={onKeyDown}
    />
  );
}
