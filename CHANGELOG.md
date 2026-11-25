# Changelog

Versions 0.1 à 0.19 : `CHANGELOG-0.1-0.19.md` (la fenêtre Nouveautés affiche les deux fichiers).

## 0.30.7 — 2026-11-25

- **Actions groupées** : le menu « + Action » liste les 16 actions en 5 catégories (« Mouvement », « Visibilité »,
  « Son & Animation », « Navigation », « Tempo ») chacune avec un point coloré et un titre. Chaque action a une icône
  de sa couleur de catégorie. Le composant `DropdownMenu` accepte maintenant `icon`, `group` et `groupColor` sur
  chaque option ; rétrocompatible (ces champs sont optionnels).
- **Chips d'action colorés** : chaque pastille d'action affiche un point coloré et une icône discrète (opacité
  réduite au repos, pleine au survol et quand sélectionné). D'un coup d'œil on distingue mouvement (bleu),
  visibilité (jaune), son/animation (vert), navigation (violet), tempo (gris).
- **Page de test externe** : `/test-actions.html` — démo interactive autonome (HTML/JS, sans React) pour valider
  les chips et le dropdown groupé avant et après déploiement.
- **Non vérifié** : en ligne (à déployer).

## 0.30.6 — 2026-11-25

- **Sélecteurs personnalisés** : les `<select>` natifs du système d'exploitation sont remplacés par un composant
  intégré au thème de l'appli (`Select` dans `src/editor/ui.tsx`). Le déroulant s'ouvre en `position: fixed` (évite
  le découpage par les panneaux scrollables), se ferme au clic extérieur et à Échap. Option sélectionnée en accent.
- **Boutons déroulants de commande** (`DropdownMenu`) : « + Déclencheur » et « + Action ». Plus de `<select>` caché.
- **Non vérifié** : en ligne (à déployer).

## 0.30.5 — 2026-11-25

- **AiR – favicon recadré** : `viewBox` corrigé (`236 229 100 100`) — icône visible à 16–32 px.
- **Non vérifié** : cache navigateur à vider si l'ancien favicon persiste (voir SUIVI.md).

## 0.30.4 — 2026-11-25

- **AiR – favicon et icône corrigés** : icône AiR (le « i ») au lieu de Sonar.

## 0.30.3 — 2026-11-25

- **Dashboard** : template d'origine affiché sur les cartes de projets.
- **Éditeur mobile – scroll iOS corrigé** : `body { position: fixed }` + `interactive-widget=resizes-content`.
- **Vérifié** (en local, TypeScript et eslint). **Non vérifié** : scroll iOS sur un vrai iPhone.

## 0.30.2 — 2026-11-24

- **Clé de test retirée** ; **taille en Ko sous 1 Mo** ; **Réglages › Publication** mis à jour.

## 0.30.1 — 2026-11-24

- **`SUIVI.md`** : documentation de reprise pour VSCode/Claude.
