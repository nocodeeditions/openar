// Ce que le cœur offre aux plugins intégrés (plugins/<id>/) : le seul module de src/ qu'ils importent (règle ESLint
// dans eslint.config.js). Le cœur, lui, n'importe rien de plugins/ ni de themes/ : il les trouve à la construction
// (src/sdk/plugins.ts, src/sdk/themes.ts).

import type { JsonValue, Project } from "../core/model.ts";
import type { Editor } from "../editor/state.ts";

export { definePlugin, type ContentSectionProps, type PluginModule, type TargetSectionProps } from "./types.ts";
export type { JsonValue, OrbColor, PhotoPost, Project, SceneNode, WallSettings } from "../core/model.ts";
export { goldenColor } from "../core/wall-layout.ts";
export { defaultWall, makeNode } from "../core/model.ts";
export { freeSpot } from "../editor/state.ts";
export { Collapsible } from "../editor/Collapsible.tsx";
export { Toggle } from "../editor/ui.tsx";
export type { AssetUrl } from "../core/views.ts";
export type { ProjectStore } from "../storage/store.ts";
export { type Editor, useEditor } from "../editor/state.ts";
export { prepareTargets } from "../editor/prepare.ts";
export { LinkTools } from "../editor/LinkTools.tsx";
export { buildExport, type ExportFile } from "../export/webar.ts";
export { megabytes, tarGz } from "../export/archive.ts";
export { projectWeightError, WEIGHT } from "../export/weight.ts";

/** Données que le plugin `id` garde dans le projet (publish.plugins[id]) ; undefined : rien encore. */
export const pluginData = (p: Project, id: string): JsonValue | undefined => p.publish.plugins?.[id];

/** Enregistre les données du plugin `id` dans le projet, tout de suite (elles suivent le projet d'un poste à l'autre). */
export async function savePluginData(ed: Editor, id: string, value: JsonValue): Promise<void> {
  ed.update((p) => {
    p.publish.plugins = { ...p.publish.plugins, [id]: value };
  });
  await ed.saveNow();
}
