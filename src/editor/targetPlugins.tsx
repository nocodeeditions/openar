// Cibles de publication apportées par des plugins (pour l'instant, le plugin intégré okto.it) : une section dans la
// fenêtre Publier et, au besoin, une section dans Réglages › Publication. Le code d'une cible n'est chargé que si son
// plugin est activé (React.lazy) : désactivé, il n'en reste aucune trace dans l'appli.

import { type ComponentType, lazy, type LazyExoticComponent, Suspense, useEffect, useState } from "react";
import { BUILTIN_PLUGINS, isBuiltinEnabled, OKTO_PLUGIN } from "../plugins/builtin.ts";
import { PLUGINS_EVENT } from "../storage/plugins.ts";
import type { Editor } from "./state.ts";

/** Ce que la fenêtre Publier passe à la section d'une cible. */
export interface TargetSectionProps {
  ed: Editor;
  /** Message d'attente de la fenêtre (null : rien en cours) ; "" bloque les autres boutons sans rien afficher en haut. */
  busy: string | null;
  setBusy: (msg: string | null) => void;
}

interface TargetPlugin {
  id: string;
  Section: LazyExoticComponent<ComponentType<TargetSectionProps>>;
  Settings: LazyExoticComponent<ComponentType> | null;
}

const TARGETS: readonly TargetPlugin[] = [
  {
    id: OKTO_PLUGIN,
    Section: lazy(() => import("./OktoPublish.tsx").then((m) => ({ default: m.OktoPublishSection }))),
    Settings: lazy(() => import("./OktoPublish.tsx").then((m) => ({ default: m.OktoAccountSettings }))),
  },
];

/** Plugins intégrés activés, relus quand on en active ou désactive un. */
export function useEnabledBuiltins(): ReadonlySet<string> {
  const read = () => new Set(BUILTIN_PLUGINS.filter((p) => isBuiltinEnabled(p.id)).map((p) => p.id));
  const [on, setOn] = useState(read);
  useEffect(() => {
    const update = () => setOn(read());
    window.addEventListener(PLUGINS_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(PLUGINS_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return on;
}

export function TargetSections(props: TargetSectionProps) {
  const on = useEnabledBuiltins();
  return (
    <>
      {TARGETS.filter((t) => on.has(t.id)).map((t) => (
        <Suspense key={t.id} fallback={null}>
          <t.Section {...props} />
        </Suspense>
      ))}
    </>
  );
}

export function PluginTargetSettings() {
  const on = useEnabledBuiltins();
  return (
    <>
      {TARGETS.filter((t) => on.has(t.id) && t.Settings).map((t) =>
        t.Settings ? (
          <Suspense key={t.id} fallback={null}>
            <t.Settings />
          </Suspense>
        ) : null,
      )}
    </>
  );
}
