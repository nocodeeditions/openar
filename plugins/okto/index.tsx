// Plugin intégré okto.it : publier chaque projet dans un espace okto.it (cible de publication), avec la connexion
// okto.it (OAuth, client « okar_ar » d'ai.okto.it). Chargé par le cœur seulement s'il est activé (src/sdk/plugins.ts).

import { definePlugin } from "../../src/sdk/index.ts";
import { OktoAccountSettings, OktoPublishSection } from "./Publish.tsx";

export default definePlugin({ PublishSection: OktoPublishSection, Settings: OktoAccountSettings });
