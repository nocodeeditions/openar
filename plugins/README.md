# Plugins intégrés

Un plugin intégré est fourni avec AR, listé en tête de Réglages › Plugins (« Fournis avec AR »), activé ou désactivé
sur chaque poste, jamais retiré. Un dossier par plugin, `plugins/<dossier>/` ; le cœur le trouve à la construction
(`src/sdk/plugins.ts`, `build/modules.ts`) et ne le nomme nulle part. Son code n'est chargé que s'il est activé.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `plugin.json` | La fiche, au format des .arplugin (`src/sdk/arplugin.ts`) : `id`, `name`, `version`, `author`, `description`, `kinds`, `minApp`. |
| `index.tsx` | Le code : `export default definePlugin({ PublishSection, Settings })`. |
| `help.md` | Aide, ajoutée à la page « Publier » pour une cible de publication (`kinds` : `target`). |
| `public/` | Fichiers servis à la racine de l'éditeur (une page de retour de connexion, par exemple) ; les `.html` ne sont jamais remplacés par la page de l'éditeur mise en cache. |
| `*.test.ts` | Tests, lancés avec ceux du cœur. |

## Ce que le cœur offre

Un plugin n'importe du cœur que `src/sdk/index.ts` (règle ESLint) :

- `definePlugin`, `TargetSectionProps` (l'éditeur, et l'attente partagée de la fenêtre Publier) ;
- `useEditor`, `prepareTargets`, `buildExport` (fichiers du site), `tarGz`, `megabytes`, `LinkTools` (lien et QR code) ;
- `pluginData(project, id)` et `savePluginData(ed, id, value)` : ses données dans le projet
  (`publish.plugins[id]`, JSON), qui suivent le projet d'un poste à l'autre. Le plugin vérifie lui-même ce qu'il relit.
- Classes de styles communes : `choice-chips` (choix en pastilles), `progress-bar` (barre d'avancement), `status`,
  `btn`, `stack`, `row`.

Besoin d'autre chose : l'ajouter à `src/sdk/index.ts`, de façon générique (utile à tout plugin).

Un thème peut activer d'office un plugin (`plugins` de son `theme.json`) ; tant que la personne n'y a pas touché sur
son poste, le plugin suit le thème.
