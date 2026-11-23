// Ce qu'un plugin intégré (plugins/<id>/index.tsx) fournit au cœur, et ce que le cœur lui passe. Même découpage que les
// sortes des plugins .arplugin (arplugin.ts) : une cible de publication (« target ») ajoute une section à la fenêtre
// Publier et, au besoin, à Réglages › Publication.

import type { ComponentType } from "react";
import type { Editor } from "../editor/state.ts";

/** Ce que la fenêtre Publier passe à la section d'une cible. */
export interface TargetSectionProps {
  ed: Editor;
  /** Message d'attente de la fenêtre (null : rien en cours) ; "" bloque les autres boutons sans rien afficher en haut. */
  busy: string | null;
  setBusy: (msg: string | null) => void;
}

/** Export par défaut de plugins/<id>/index.tsx (chargé seulement si le plugin est activé). */
export interface PluginModule {
  /** Section de la fenêtre Publier (cible de publication). */
  PublishSection?: ComponentType<TargetSectionProps>;
  /** Section de Réglages › Publication (compte, connexion). */
  Settings?: ComponentType;
}

export const definePlugin = (m: PluginModule): PluginModule => m;
