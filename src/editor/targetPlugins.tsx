// Ce qu'apportent les plugins intégrés (plugins/<id>/, src/sdk/plugins.ts) : pour une cible de publication, une section
// dans la fenêtre Publier et, au besoin, une section dans Réglages › Publication ; pour un contenu, une section du
// panneau Contenu. Le code d'un plugin n'est chargé que s'il est activé (React.lazy) : désactivé, il n'en reste aucune
// trace dans l'appli.

import { type ComponentType, lazy, type LazyExoticComponent, Suspense, useEffect, useState } from "react";
import { BUILTIN_PLUGINS, isBuiltinEnabled } from "../sdk/plugins.ts";
import type { ContentSectionProps, TargetSectionProps } from "../sdk/types.ts";
import { PLUGINS_EVENT } from "../storage/plugins.ts";

const Nothing = () => null;

interface TargetPlugin {
  id: string;
  Section: LazyExoticComponent<ComponentType<TargetSectionProps>>;
  Settings: LazyExoticComponent<ComponentType>;
}

const TARGETS: readonly TargetPlugin[] = BUILTIN_PLUGINS.filter((p) => p.manifest.kinds.includes("target")).map((p) => ({
  id: p.manifest.id,
  Section: lazy(() => p.load().then((m) => ({ default: m.PublishSection ?? Nothing }))),
  Settings: lazy(() => p.load().then((m) => ({ default: m.Settings ?? Nothing }))),
}));

interface ContentPlugin {
  id: string;
  Section: LazyExoticComponent<ComponentType<ContentSectionProps>>;
}

const CONTENTS: readonly ContentPlugin[] = BUILTIN_PLUGINS.filter((p) => p.manifest.kinds.includes("content")).map((p) => ({
  id: p.manifest.id,
  Section: lazy(() => p.load().then((m) => ({ default: m.ContentSection ?? Nothing }))),
}));

/** Plugins intégrés activés, relus quand on en active ou désactive un. */
export function useEnabledBuiltins(): ReadonlySet<string> {
  const read = () => new Set(BUILTIN_PLUGINS.filter((p) => isBuiltinEnabled(p.manifest.id)).map((p) => p.manifest.id));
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
      {TARGETS.filter((t) => on.has(t.id)).map((t) => (
        <Suspense key={t.id} fallback={null}>
          <t.Settings />
        </Suspense>
      ))}
    </>
  );
}

/** Sections du panneau Contenu apportées par les plugins de contenu activés. */
export function PluginContentSections(props: ContentSectionProps) {
  const on = useEnabledBuiltins();
  return (
    <>
      {CONTENTS.filter((c) => on.has(c.id)).map((c) => (
        <Suspense key={c.id} fallback={null}>
          <c.Section {...props} />
        </Suspense>
      ))}
    </>
  );
}
