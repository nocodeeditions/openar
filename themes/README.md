# Thèmes

Un thème (« template » dans l'appli) habille l'éditeur et les pages que voient les visiteurs : nom, accroche,
couleurs, polices, logos. Un dossier par thème, `themes/<id>/` (`<id>` : minuscules, chiffres, tirets). **Pas de code**
dans un thème : le cœur le trouve à la construction (`src/sdk/themes.ts`, `build/modules.ts`) et ne le nomme nulle part.
Ajouter un dossier ajoute le thème à Réglages › Templates et à l'aide ; le retirer le fait disparaître.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `theme.json` | La fiche (ci-dessous). Seul fichier obligatoire. |
| `editor.css` | Styles de l'éditeur, tous sous `:root[data-theme~="<id>"]` (variables `--bg`, `--accent`…, voir `src/styles.css`). |
| `viewer.css` | Styles de la page des visiteurs, tous sous `html[data-theme~=<id>]`. |
| `viewer.html` | Logo du haut (`<svg class="logo">` ou `<img class="logo">`) et mention du bas (`<a class="brand">`) de la page des visiteurs ; ils remplacent l'icône de l'appli. |
| `public/` | Fichiers servis sous `/<id>/` dans l'éditeur : `icon.svg` (icône d'appli, d'où les PNG 192 et 512 sont dessinés), `favicon.svg` (onglet), logos de `logo` et `footer`. |

Le thème par défaut (`default: true`, Open AR) n'est pas dans `data-theme` : ses styles sont sous
`:root[data-template="<id>"]` dans l'éditeur et `html[data-template=<id>]` dans le lecteur (voir `themes/ar/`). Ses
`viewer.css` et `viewer.html` ne valent que pour ses propres pages : un thème qui le reprend n'en hérite pas.

`data-theme` liste le thème et ceux qu'il reprend (`extends`) : un thème qui en reprend un autre hérite de tous ses
styles et polices, et n'écrit que ses différences (voir `themes/air/`).

## theme.json

```json
{
  "label": "Mon thème",
  "description": "Une phrase pour Réglages › Templates et l'aide.",
  "order": 40,
  "extends": null,
  "host": "^montheme\\.",
  "hostOnly": true,
  "name": "Nom de l'appli",
  "tagline": "Accroche de l'accueil,\navec un retour à la ligne.",
  "themeColor": "#101820",
  "files": true,
  "logo": { "file": "logo.svg", "alt": "Texte du logo" },
  "footer": { "href": "https://exemple.fr", "logo": "marque.svg", "alt": "Marque", "text": "Mention" },
  "fonts": [
    { "family": "Police", "weights": "300 700", "url": "https://…/police.woff2", "sha256": "…", "license": "https://…/LICENSE", "file": "police.woff2" }
  ],
  "viewport": { "clear": "#101820", "cells": ["#1c2733", "#18222c"], "meters": ["#3a4a5a", "#2c3a48"] },
  "plugins": [],
  "card": { "promo": false },
  "catalogue": "https://exemple.fr/wp-json/ar-catalogue/v1/"
}
```

- `order` : rang dans les listes ; `default: true` sur un seul thème (celui de l'appli sans choix).
- `host` : expression régulière sur le nom d'hôte ; une adresse qui y répond ouvre sur ce thème (éditeur, manifeste,
  icônes, liens de test). `null` : choix par `?template=<id>` ou Réglages › Templates.
- `hostOnly` : `true` (par défaut) : à son adresse, seul ce thème est accessible, les autres ont un cadenas dans
  Réglages › Templates (AiR sur air.interface-media.com, Open AR sur openar.nocode-editions.com) ; `false` : l'adresse ouvre sur ce thème, les autres restent
  au choix (Sonar sur sonar.nocode-editions.com).
- `private` : `false` (par défaut) ; `true` : template réservé (Sonar). Il ne s'ouvre qu'à son adresse (`host` requis),
  où le serveur demande son mot de passe avant de servir l'éditeur (empreinte dans `password.json` du dossier du
  thème, écrite par `node scripts/mot-de-passe.mjs <id>` ; sans elle, l'éditeur reste fermé). Ailleurs, il n'est ni proposé ni accepté par
  `?template=`. Le lecteur (`/lecteur/`) et les liens de test (`/test/`) de son adresse restent publics.
- `files` : le thème a ses icônes dans `public/` (`icon.svg`, `favicon.svg`) ; `false` : celles de l'appli.
- `fonts` : téléchargées et vérifiées (SHA-256) à la construction, avec leur licence ; sans réseau, polices de repli.
- `viewport` : fond et quadrillage de la vue 3D de l'éditeur (carreaux de 25 cm, puis mètres ; trait central, autres).
- `plugins` : identifiants de plugins intégrés activés d'office avec ce thème (chacun reste désactivable).
- `card` : cartel du projet ; `promo: true` demande la promo (obligatoire) aux projets de ce thème. Facultatif.
- `catalogue` : adresse de l'API du catalogue des projets de ce thème (`docs/catalogue.md`), https et terminée par `/`.
  Le lecteur du thème (`/lecteur/`) n'ouvre que les projets de ce catalogue (`?p=<id>`), et l'éditeur propose d'y
  demander une place après la publication. Jamais hérité par `extends`. Facultatif (`null`) : sans catalogue, le lecteur
  ouvre un projet par son adresse (`?src=`).
- `reader` : le lecteur installé comme une appli (écran d'accueil du téléphone) : `{ "name": "Sonar" }` (par défaut
  `name`). Son icône : `public/reader-icon.svg` (même format que `icon.svg`, fond compris, marge d'environ 20 % pour les
  icônes rondes d'Android), à défaut `icon.svg`. Facultatif, jamais hérité.

`icon.svg` : un SVG simple, dessiné en PNG par `build/svg-icon.ts` — `viewBox`, puis des `<rect>` (avec `rx`),
`<circle>` (plein ou en trait) et `<path>` remplis, en couleurs `#rgb` ou `#rrggbb`.

Un projet garde le thème de l'éditeur qui l'a créé : ses pages publiées et ses liens de test sont à ses couleurs.
