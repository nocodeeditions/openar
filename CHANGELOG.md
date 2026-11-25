# Changelog

Versions 0.1 à 0.19 : `CHANGELOG-0.1-0.19.md` (la fenêtre Nouveautés affiche les deux fichiers).

## 0.30.6 — 2026-11-25

- **Sélecteurs personnalisés** : les `<select>` natifs du système d'exploitation sont remplacés par un composant
  intégré au thème de l'appli (`Select` dans `src/editor/ui.tsx`). Le déroulant s'ouvre en `position: fixed` (évite
  le découpage par les panneaux scrollables), se ferme au clic extérieur et à Échap. Option sélectionnée en accent.
  Tous les champs de formulaire (Comportements, Propriétés) et les listes déroulantes de l'éditeur en bénéficient
  automatiquement.
- **Boutons déroulants de commande** (`DropdownMenu`) : « + Déclencheur » et « + Action » dans le panneau
  Comportements utilisent le même composant (sans valeur courante). Plus de `<select>` caché derrière un faux bouton.
- **Non vérifié** : en ligne (à déployer).

## 0.30.5 — 2026-11-25

- **AiR – favicon recadré** : le `viewBox` de `favicon.svg` et `icon.svg` était calé sur le canevas entier
  (`0 0 566.93 566.93`) alors que le dessin du « i » n'occupe qu'une petite zone. À 16–32 px (taille favicon), l'icône
  était minuscule, presque invisible. Le `viewBox` est maintenant recadré serré autour du dessin (`236 229 100 100`).
- **Non vérifié** : en ligne (à déployer) ; cache navigateur à vider si l'ancien favicon persiste (voir SUIVI.md).

## 0.30.4 — 2026-11-25

- **AiR – favicon et icône corrigés** : le favicon et l'icône de l'appli affichaient l'icône Sonar (la vague) au lieu
  de l'icône AiR (le « i » du logo, fourni par Rudy). Corrigé dans `themes/air/public/favicon.svg` et `icon.svg`.
- **Non vérifié** : en ligne (à déployer).

## 0.30.3 — 2026-11-25

- **Dashboard** : les cartes de projets affichent maintenant le template d'origine (Sonar, AiR, Okto.it…), stocké
  dans la liste des projets récents à chaque ouverture (`RecentProject.template`, `src/storage/store.ts`). Pour les
  projets déjà enregistrés, il apparaît dès la prochaine ouverture.
- **Éditeur mobile – scroll iOS corrigé** : déplier les comportements et ouvrir une action ne fait plus remonter
  la barre de menus hors de l'écran. Double protection : `body { position: fixed }` empêche le navigateur de faire
  défiler la page quand un champ reçoit le focus ; `interactive-widget=resizes-content` dans la balise viewport
  réduit la zone de mise en page plutôt que de la faire défiler (Chrome et Safari 17.4+).
- **Vérifié** (en local, TypeScript et eslint) : aucun nouveau test. **Non vérifié** : scroll iOS sur un vrai iPhone.

## 0.30.2 — 2026-11-24

**Finitions.**

- **Clé de test retirée** de la fenêtre « Tester » : plus besoin de la saisir. Le serveur se protège par la taille de
  l'envoi (`MAX_UPLOAD`) et le nombre de tests actifs (`MAX_TESTS = 100`).
- **Taille en Ko sous 1 Mo** : les fenêtres « Tester » et « Exporter » affichent par exemple « 342 Ko » au lieu de
  « 0,3 Mo » (`fileSize`, `src/editor/media-import.ts`).
- **Réglages › Publication** : la description de la clé de l'appli ne mentionne plus les tests (elle sert uniquement
  au relais de diffusion S3/FTP).
- **Vérifié** (relecture du code) : aucun nouveau test ; les 60 tests existants ne couvrent pas ces chemins.
  **Non vérifié** : en ligne (à déployer).

## 0.30.1 — 2026-11-24

- **`SUIVI.md`** (demande de Rudy, pour reprendre le travail avec un autre compte Claude) : ce qu'est l'appli (PWA en
  ligne dans Chrome, deux adresses, plus d'extraction Mac/PC), ce qui est fait, ce qui attend Oktopod (adresses, plugin
  okto.it à une appli par utilisateur), la suite (annuaire et page admin WordPress par template, lecteur par template,
  dépôts S3 pas à pas, essais sur téléphone) et la manière de travailler. `AGENTS.md` demande de le lire d'abord.
- **Vérifié** (en ligne, 0.30.0) : vérifications au vert (eslint, tsc, 60 tests) ; Réglages › Templates à l'adresse
  okto.page : les quatre templates au choix.
