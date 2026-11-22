// Pages de l'aide intégrée, dans l'ordre du sommaire. Le texte est dans src/help/pages/<id>.md (intégré à la
// construction) ; le titre affiché est le premier titre « # » de chaque fichier.
// Pour ajouter une page : créer le fichier .md, puis l'ajouter ici.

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
import { pageTitle } from "./markdown.ts";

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
  ["publier", publier],
  ["fichiers", fichiers],
  ["templates", templates],
  ["assistant", assistant],
  ["raccourcis", raccourcis],
  ["problemes", problemes],
];

export const HELP_PAGES: readonly HelpPage[] = SOURCES.map(([id, md]) => ({ id, md, title: pageTitle(md) }));

export const findHelpPage = (id: string): HelpPage | undefined => HELP_PAGES.find((p) => p.id === id);
