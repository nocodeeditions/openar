// Onglets des scènes : un clic choisit la scène, un glisser change l'ordre (souris : dès qu'on bouge ;
// toucher : appui long, pour laisser défiler la barre). Alt + ← / → déplace la scène au clavier.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { moveScene, type Scene } from "../core/model.ts";
import type { Editor } from "./state.ts";

const MOUSE_START = 4; // px avant de commencer à glisser (souris)
const HOLD_MS = 350; // appui long avant de glisser (toucher, stylet)
const HOLD_SLOP = 8; // px de tremblement tolérés pendant l'appui long
const EDGE = 36; // px du bord de la barre où elle défile pendant un glisser

interface Drag {
  id: number;
  pointer: number;
  x: number;
  y: number;
  mouse: boolean;
  active: boolean;
  timer: number;
}

export function SceneTabs({ ed, scenes, current, locked, tabsRef }: { ed: Editor; scenes: Scene[]; current: number; locked: boolean; tabsRef: RefObject<HTMLDivElement | null> }) {
  const drag = useRef<Drag | null>(null);
  const justDragged = useRef(false);
  // Ordre montré pendant un glisser (identifiants) ; null hors glisser.
  const [order, setOrderState] = useState<number[] | null>(null);
  const orderRef = useRef<number[] | null>(null);
  const setOrder = (o: number[] | null) => {
    orderRef.current = o;
    setOrderState(o);
  };
  const stopListening = useRef<() => void>(() => undefined);
  useEffect(() => () => stopListening.current(), []);
  const [dragging, setDragging] = useState<number | null>(null);

  // Pendant un glisser au doigt, la barre ne doit pas défiler (touchmove non passif : seul moyen sur iOS).
  useEffect(() => {
    const bar = tabsRef.current;
    if (!bar) return;
    const stop = (e: TouchEvent) => {
      if (drag.current?.active && e.cancelable) e.preventDefault();
    };
    bar.addEventListener("touchmove", stop, { passive: false });
    return () => bar.removeEventListener("touchmove", stop);
  }, [tabsRef]);

  const shown = order ? order.map((id) => scenes.find((s) => s.id === id)).filter((s): s is Scene => s !== undefined) : scenes;

  const begin = (d: Drag) => {
    d.active = true;
    setOrder(scenes.map((s) => s.id));
    setDragging(d.id);
    if (!d.mouse) navigator.vibrate?.(10);
  };

  const end = (commit: boolean) => {
    const d = drag.current;
    drag.current = null;
    stopListening.current();
    if (!d) return;
    window.clearTimeout(d.timer);
    if (d.active) {
      justDragged.current = true;
      window.setTimeout(() => (justDragged.current = false), 0);
      const to = orderRef.current?.indexOf(d.id) ?? -1;
      if (commit && to >= 0) {
        ed.update((p) => {
          moveScene(p, d.id, to);
        });
      }
    }
    setOrder(null);
    setDragging(null);
  };

  // Le glisser s'écoute sur la fenêtre : l'onglet change de place dans la page pendant qu'on le tient.
  const onDown = (e: ReactPointerEvent<HTMLButtonElement>, id: number) => {
    if (locked || scenes.length < 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
    end(false);
    const mouse = e.pointerType === "mouse";
    const d: Drag = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, mouse, active: false, timer: 0 };
    if (!mouse) d.timer = window.setTimeout(() => drag.current === d && begin(d), HOLD_MS);
    drag.current = d;
    const up = (ev: PointerEvent) => ev.pointerId === d.pointer && end(true);
    const cancel = (ev: PointerEvent) => ev.pointerId === d.pointer && end(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    stopListening.current = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      stopListening.current = () => undefined;
    };
  };

  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (d?.pointer !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (!d.active) {
      if (d.mouse && moved >= MOUSE_START) begin(d);
      else if (!d.mouse && moved > HOLD_SLOP) end(false); // le doigt fait défiler la barre
      return;
    }
    const bar = tabsRef.current;
    if (!bar) return;
    const box = bar.getBoundingClientRect();
    if (e.clientX < box.left + EDGE) bar.scrollLeft -= 8;
    else if (e.clientX > box.right - EDGE) bar.scrollLeft += 8;
    // Nouvelle place : nombre d'autres onglets dont le milieu est à gauche du pointeur.
    const others = [...bar.querySelectorAll<HTMLElement>("[data-scene-id]")].filter((t) => Number(t.dataset.sceneId) !== d.id);
    const to = others.filter((t) => {
      const r = t.getBoundingClientRect();
      return r.left + r.width / 2 < e.clientX;
    }).length;
    const o = orderRef.current;
    if (!o || o.indexOf(d.id) === to) return;
    const next = o.filter((x) => x !== d.id);
    next.splice(to, 0, d.id);
    setOrder(next);
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, id: number) => {
    if (locked || !e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const at = scenes.findIndex((s) => s.id === id);
    ed.update((p) => {
      moveScene(p, id, at + (e.key === "ArrowLeft" ? -1 : 1));
    });
  };

  const hint = locked || scenes.length < 2 ? undefined : "Glisser pour changer l'ordre des scènes (Alt + ← / →)";

  return (
    <>
      {shown.map((s) => (
        <button
          key={s.id}
          type="button"
          data-scene-id={s.id}
          title={hint}
          className={`scene-tab${s.id === current ? " is-on" : ""}${s.id === dragging ? " is-dragging" : ""}`}
          onClick={() => {
            if (!justDragged.current) ed.setScene(s.id);
          }}
          onPointerDown={(e) => onDown(e, s.id)}
          onKeyDown={(e) => onKey(e, s.id)}
          onContextMenu={(e) => {
            if (drag.current && !drag.current.mouse) e.preventDefault();
          }}
        >
          {s.name}
        </button>
      ))}
    </>
  );
}
