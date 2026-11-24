# Règles pour les agents

- Avant de reprendre le travail : lire `SUIVI.md` (état du projet, décisions, suite) et le tenir à jour.
- Réponses, textes de l'interface, commentaires et docs : en français. Code, identifiants, chemins : en anglais.
  Exception : les champs de `project.json` gardent les noms de Studio AR (snake_case) pour rester compatibles.
- TypeScript strict + `noUncheckedIndexedAccess` : pas de `any`, pas de `@ts-ignore`, pas de cast ni de `!` pour
  faire taire le compilateur, pas d'exception de lint ajoutée. `npm run check` doit passer.
- Pas de Prettier.
- Mobile ET bureau dès le départ : vérifier à 390 px et 1440 px (pas de débordement horizontal, cibles ≥ 44 px au
  toucher) avant de livrer.
- Un seul moteur : toute règle de comportement va dans `src/core/engine.ts` (jamais dans le lecteur ni l'éditeur).
- Tout accès disque passe par `ProjectStore` (`src/storage/store.ts`).
- Pas de `window.confirm/alert/prompt` : composant `Confirm` (`src/editor/ui.tsx`).
- Cœur, thèmes et plugins séparés : rien de propre à un thème ou à un plugin dans `src/` ni `server/` (pas même un
  nom) ; un thème n'a pas de code (`themes/README.md`) ; un plugin n'importe du cœur que `src/sdk/index.ts`
  (`plugins/README.md`). Ce qu'un plugin demande au cœur s'ajoute à `src/sdk/index.ts`, de façon générique.
- À chaque version : `package.json`, `CHANGELOG.md`.
