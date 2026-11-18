// Préférences d'interface gardées dans le navigateur : cadenas des proportions, sections pliées, aides affichées.
// Ce ne sont pas des données du projet : elles valent pour tous les projets de ce navigateur.

import { useSyncExternalStore } from "react";

/** Cadenas des proportions (taille L/H/P et poignée Redimensionner). */
export const SCALE_LOCK = "scale-lock";

const listeners = new Set<() => void>();
const cache = new Map<string, boolean>();

export function getPref(key: string, fallback: boolean): boolean {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let v = fallback;
  try {
    const raw = localStorage.getItem(`ar.pref.${key}`);
    if (raw === "1") v = true;
    else if (raw === "0") v = false;
  } catch {
    // Stockage indisponible (navigation privée) : valeur par défaut.
  }
  cache.set(key, v);
  return v;
}

export function setPref(key: string, value: boolean): void {
  cache.set(key, value);
  try {
    localStorage.setItem(`ar.pref.${key}`, value ? "1" : "0");
  } catch {
    // Stockage indisponible : la préférence vaut pour cette session seulement.
  }
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function usePref(key: string, fallback: boolean): [boolean, (v: boolean) => void] {
  const v = useSyncExternalStore(subscribe, () => getPref(key, fallback));
  return [v, (x: boolean) => setPref(key, x)];
}
