// Pages de l'aide intégrée, dans l'ordre du sommaire. Le texte est dans src/help/pages/<id>.md (intégré à la
// construction) ; le titre affiché est le premier titre « # » de chaque fichier.
// Pour ajouter une page : créer le fichier .md, puis l'ajouter ici.
// Ce que les thèmes et les plugins intégrés apportent : la liste des templates (« <!-- themes --> » de templates.md,
// d'après theme.json) et l'aide des plugins de publication (plugins/<id>/help.md, à la place de « <!-- plugins --> »
// dans publier.md).

import actions from "./pages/actions.md?raw";
import assistant from "./pages/assistant.md?raw";
import contenu from "./pages/contenu.md?raw";
import demarrer from "./pages/demarrer.md?raw";
import fichiers from "./pages/fichiers.md?raw";
import interactions from "./pages/interactions.md?raw";
import placer from "./pages/placer.md?raw";
import problemes from "./pages/problemes.md?raw";
import publier from "./pages/publier.md?raw";
import raccourcis from "./pages/raccourcis.md?raw";
import scenes from "./pages/scenes.md?raw";
import son from "./pages/son.md?raw";
import templates from "./pages/templates.md?raw";
import tester from "./pages/tester.md?raw";
import { BUILTIN_PLUGINS } from "../sdk/plugins.ts";
import { THEMES } from "../sdk/themes.ts";
import { pageTitle } from "./markdown.ts";

const pluginHelp = import.meta.glob<string>("../../plugins/*/help.md", { eager: true, query: "?raw", import: "default" });
const helpOf = (dir: string): string => Object.entries(pluginHelp).find(([f]) => f.includes(`/plugins/${dir}/`))?.[1]?.trim() ?? "";

const themeList = THEMES.map((t) => `- **${t.label}** : ${t.description}`).join("\n");
const targetHelp = BUILTIN_PLUGINS.filter((p) => p.manifest.kinds.includes("target"))
  .map((p) => helpOf(p.dir))
  .filter(Boolean)
  .join("\n\n");

export type HelpPageId =
  | "demarrer"
  | "scenes"
  | "contenu"
  | "son"
  | "placer"
  | "interactions"
  | "actions"
  | "tester"
  | "publier"
  | "fichiers"
  | "templates"
  | "assistant"
  | "raccourcis"
  | "problemes";

export interface HelpPage {
  id: HelpPageId;
  title: string;
  md: string;
}

const SOURCES: readonly [HelpPageId, string][] = [
  ["demarrer", demarrer],
  ["scenes", scenes],
  ["contenu", contenu],
  ["son", son],
  ["placer", placer],
  ["interactions", interactions],
  ["actions", actions],
  ["tester", tester],
  ["publier", publier.replace("<!-- plugins -->", targetHelp)],
  ["fichiers", fichiers],
  ["templates", templates.replace("<!-- themes -->", themeList)],
  ["assistant", assistant],
  ["raccourcis", raccourcis],
  ["problemes", problemes],
];

export const HELP_PAGES: readonly HelpPage[] = SOURCES.map(([id, md]) => ({ id, md, title: pageTitle(md) }));

export const findHelpPage = (id: string): HelpPage | undefined => HELP_PAGES.find((p) => p.id === id);
