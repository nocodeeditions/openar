# Changelog

## 0.23.1 — 2026-11-22

- **Action « Prendre une photo » retirée** (demande de Rudy) : elle faisait doublon avec le déclencheur Photo / Vidéo
  du lecteur, et Aero n'en a pas. On revient aux 16 actions d'Aero (comportements, aide « Les 16 actions », assistant
  IA). Un projet qui l'utilisait s'ouvre toujours : elle devient une action « Attendre » de durée nulle
  (`parseAction`, 1 test remplacé). Le déclencheur Photo / Vidéo du lecteur ne change pas ;
  les commentaires du lecteur (ordre des modes : 8th Wall d'abord) sont remis à jour.
- **Vérifié** (en ligne, 0.23.0) : vérifications au vert (eslint, tsc, 38 tests), lecteur en ligne avec le déclencheur.

## 0.23.0 — 2026-11-22

**Photo et vidéo dans le lecteur WebAR** (demande de Rudy) : le visiteur photographie ou filme ce qu'il voit, la scène
3D dans l'espace réel, comme avec l'appareil photo du téléphone. Toujours là, sans rien à régler dans l'éditeur.

- **Déclencheur** (`src/viewer/index.html`, `main.ts`) : en bas de l'écran une fois la scène posée, **Photo** ou
  **Vidéo** et un bouton rond de 72 px. En vidéo, le bouton devient rouge, puis un carré pendant le tournage avec la
  durée ; nouvel appui pour arrêter (une minute au plus ; tourner le téléphone arrête aussi). La photo ou la vidéo
  s'affiche ensuite avec **Partager** (si le téléphone le permet), **Enregistrer** et **Fermer**. Rien n'est envoyé.
- **Photo en haute définition** : comme en 0.22.1, capteur du téléphone en pleine résolution (jusqu'à 4032 px), objets
  rendus à la taille de la photo.
- **Vidéo en 1080p** : côté long de 1920 px, 30 images/s, 10 Mbit/s ; MP4 (H.264) sur iPhone et Chrome récent, sinon
  WebM. Pendant le tournage, l'image de 8th Wall (caméra et objets) ou notre rendu passe à cette définition, et chaque
  image est recopiée dans la vidéo. Pas de son.
- **8th Wall d'abord** sur tous les téléphones (comme Punchlines) : WebXR ne laisse pas filmer la caméra. WebXR ne sert
  plus que si 8th Wall échoue (sans photo ni vidéo), puis caméra + gyroscope. L'action « Prendre une photo » reste : la
  même photo, déclenchée par un comportement.
- **Aide** : page « Les 17 actions », section Photo réécrite.
- **Vérifié** (lecteur construit en local, scène d'essai) : téléphone simulé (375 × 812, fausse caméra animée) →
  déclencheur sous la scène posée, Photo / Vidéo, vidéo de 3,6 s en MP4 886 × 1920 avec la caméra, durée affichée,
  rendu de l'écran rétabli après ; vue 3D → photo 3072 × 2304, vidéo 1920 × 1440 où l'on voit le cube ; en ligne,
  0.22.1 : vérifications au vert (eslint, tsc, 38 tests). **Non vérifié** : vrai téléphone (8th Wall, photo du capteur,
  vidéo sur iPhone).

## 0.22.1 — 2026-11-22

- **Photos en haute définition** (demande de Rudy, comme dans Punchlines) : l'action « Prendre une photo » prend
  l'image du capteur en pleine résolution (ImageCapture, Chrome sur Android et téléphones qui le permettent), la recadre
  comme à l'écran, puis rend les objets à nouveau à la taille de la photo (jusqu'à 3072 px, couleurs identiques à
  l'écran). Photo jusqu'à 4032 px de côté (16 millions de pixels au plus, limite des iPhone), JPEG qualité 95. Sans
  photo du capteur : l'image de la vidéo, et jamais moins que l'écran en pixels réels, objets nets. En mode caméra +
  gyroscope, la vidéo est demandée en 1920 × 1080. Photo du capteur tournée autrement que la vidéo : image de la vidéo.
  L'éclair part tout de suite (la photo du capteur peut prendre une seconde).
- **Vérifié** (lecteur construit en local, scène d'essai) : vue 3D → photo de 3072 × 2304 (3 fois l'écran), mêmes
  couleurs et même cadrage qu'à l'écran, rendu de l'écran rétabli ; téléphone simulé (Pixel 8, fausse caméra
  1280 × 720) → repli caméra + gyroscope, vidéo demandée en 1920 × 1080, photo recadrée comme l'écran avec le cube
  par-dessus, 750 × 1624 (taille de l'écran) ; en ligne, 0.22.0 : vérifications au vert (eslint, tsc, 38 tests).
  **Non vérifié** : vrai téléphone (photo du capteur, 8th Wall).

## 0.22.0 — 2026-11-22

**Action « Prendre une photo »** (demande de Rudy, deuxième étape pour l'AR de Punchlines) : une photo de ce que voit
le visiteur, à garder ou à partager.

- **Nouvelle action** (`TakePhoto`, comportements ; 17 actions en tout) : la photo assemble l'image de la caméra et les
  objets de la scène, sans les boutons. Un éclair blanc, puis la photo s'affiche avec **Partager** (partage du
  téléphone, quand il le permet), **Enregistrer** et **Fermer**. Rien n'est envoyé ailleurs. Dans l'Aperçu de
  l'éditeur, un message remplace la photo.
- **Lecteur** (`src/viewer/main.ts`) : suivi du sol 8th Wall (le canevas du moteur est recopié juste après son dessin,
  rappel `onRender`), caméra + gyroscope, image repère et vue 3D. WebXR ne donne pas l'image de la caméra : la page
  d'un projet qui contient une photo passe par 8th Wall, même sur un Android compatible WebXR ; sur la page de scan
  (World), une scène ouverte en WebXR affiche « Photo impossible dans ce mode : faites une capture d'écran ».
- **Aide** : page « Les 17 actions », section Photo. L'assistant IA connaît l'action. 1 nouveau test (une photo par
  appui, la suite continue).
- **Vérifié** (en ligne, 0.21.0) : vérifications au vert (eslint, tsc, 37 tests) ; tuile « Phrases », mur de 4 tours,
  montée et défilement en Aperçu, Propriétés du mur à 440 et 1440 px sans débordement.

## 0.21.0 — 2026-11-22

**Mur de phrases** (demande de Rudy, première étape pour faire entrer l'AR de Punchlines dans l'éditeur) : un nouvel
objet qui affiche des phrases en bandes de texte qui défilent, disposées automatiquement en tours, et qui peut les lire
en direct dans une source de données.

- **Objet « Phrases »** (panneau Contenu, formes de départ ; `{ Wall: … }` dans le fichier `.ar`, `src/core/model.ts`) :
  chaque phrase est une bande collée sur les quatre faces d'un prisme ; les bandes s'empilent depuis le sol, réparties
  une à une sur les tours (quatre tours en carré par défaut, comme Punchlines). Couleurs alternées : la couleur de
  l'objet avec le texte en noir, puis l'inverse ; sens du défilement alterné aussi. Ombre douce au pied de chaque tour.
  En Aperçu et chez le visiteur, les bandes montent du sol à l'ouverture de la scène, puis défilent
  (`src/core/wall.ts`, partagé par l'éditeur et le lecteur).
- **Capitales en couleurs inversées** : les mots en CAPITALES du texte d'origine s'affichent dans un rectangle plein,
  couleurs inversées, comme dans Punchlines.
- **Source de données** : adresse d'une liste JSON (textes, ou objets dont on prend un champ, par exemple
  `inputText`), relue en direct à chaque événement d'un flux SSE (noms d'événements au choix, par exemple
  `new-punchline`) ou à intervalle régulier. Sans source, ou tant qu'elle ne répond pas : les phrases saisies dans les
  Propriétés (une par ligne). Une adresse en `/chemin` vise le site qui publie l'expérience.
- **Polices** : import de fichiers .otf, .ttf, .woff et .woff2 (nouveau type de fichier « police », jamais ajouté à la
  scène) ; choisie dans les réglages du mur, publiée avec l'expérience. Retirer la police rend au mur celle de l'appli.
- **Propriétés du mur** : disposition (Tours ; le globe et l'arbre viendront ici), phrases, source et mises à jour en
  direct, police, capitales inversées, défilement (cm/s), nombre de tours, écart, largeur, nombre maximal de phrases.
  Calques : « mur de phrases ». L'assistant IA voit les murs dans le projet.
- **Aide** : page « Ajouter du contenu », nouvelle section « Le mur de phrases » et ligne Police dans le tableau des
  formats. 4 nouveaux tests (lecture de la source, capitales, disposition des tours, relecture du fichier).
- **Non fait** : globe, arbre et choix de la scène par le visiteur (plus tard) ; action « Prendre une photo » et
  publication dans Punchlines (étapes suivantes).
- **Vérifié** (en ligne, 0.20.0) : vérifications au vert (eslint, tsc, 33 tests) ; panneau Assistant avec un faux
  serveur (cube et comportement créés, Annuler les défait) ; bouton masqué sur téléphone.

## 0.20.0 — 2026-11-22

**Assistant IA** dans l'éditeur (demande de Rudy) : une conversation avec Claude, l'IA d'Anthropic, qui agit sur le
projet ouvert.

- **Panneau Assistant** (`src/assistant/AssistantPanel.tsx`) : bouton ✨ dans la barre du haut, panneau à droite des
  Propriétés (ordinateur seulement, masqué sous 860 px). Exemples de demandes, Envoyer (Entrée), Arrêter, Nouvelle
  conversation, lien vers l'aide. Chaque modification faite par l'IA s'affiche avec un ✓.
- **Clé API de l'utilisateur** (`src/assistant/settings.ts`) : Anthropic ne permet pas à une appli tierce de se
  connecter avec un abonnement Claude ; l'utilisateur colle sa clé API (console d'Anthropic) et choisit le modèle :
  Claude Opus 5.5 (par défaut), Sonnet 5.5 ou Haiku 5.5. La clé reste dans ce navigateur ; « Oublier la clé » l'efface.
- **Appel de l'API** (`src/assistant/claude.ts`) : directement depuis le navigateur, sans passer par le serveur de
  l'appli, sans nouvelle dépendance (le SDK d'Anthropic aurait demandé de refaire `package-lock.json`). Invite et
  outils mis en cache par l'API, effort « medium », repli automatique sur un autre modèle en cas de refus (Opus et
  Sonnet). Erreurs expliquées en français (clé refusée, trop de demandes, service surchargé) ; un tour qui échoue ne
  laisse rien de cassé dans la conversation.
- **Outils de l'IA** (`src/assistant/tools.ts`) : lire le projet ; ajouter, modifier, supprimer des objets (formes,
  textes, fichiers importés), des scènes (ancrage, image repère, lieu GPS) et des comportements (déclencheur et
  16 actions) ; afficher une scène. Tout passe par l'historique : **Annuler** défait ce que l'IA a fait. Chaque entrée
  est vérifiée ; une entrée invalide est refusée avec une explication, sans rien modifier. L'IA ne crée pas de
  fichiers et ne publie pas. 6 nouveaux tests (outils, conversation avec un faux serveur).
- **Aide** : nouvelle page « Assistant IA » (clé, modèles, ce qu'il sait faire, données envoyées) ; la page Démarrer le
  mentionne. Info-bulle du bouton Exporter mise à jour (copie du projet, plus de « dossier WebAR »).
- **Vérifié** (en ligne, 0.19.1) : vérifications au vert (eslint, tsc, 27 tests), accueil sans débordement.
  **Non vérifié** : une vraie demande à Claude (il faut la clé de Rudy).

## 0.19.1 — 2026-11-21

- **Ménage** (demande de Rudy), rien ne change à l'écran : styles de l'ancien QR code de la fenêtre Exporter retirés
  (`.share`, `.share__qr` dans `src/styles.css`) ; commentaires du code qui parlaient encore de `project.json` comme
  fichier du projet, ou de l'ancien export WebAR (`src/core/model.ts`, `src/export/webar.ts`), remis à jour. Le champ
  `base_url` reste dans le fichier de projet, inutilisé, pour que le format ne change pas.
- **Vérifié** (en ligne, 0.19.0) : vérifications au vert (eslint, tsc, 27 tests) ; Exporter → « Essai fichier .ar.zip »
  téléchargé, avec un dossier « Essai fichier .ar » qui contient le fichier `.ar` et les 8 fichiers de `assets/` ;
  Rudy a vérifié « Copier dans un dossier… » et la réouverture de la copie.

## 0.19.0 — 2026-11-21

**Exporter** devient une copie du projet à envoyer ou à garder (demande de Rudy), au lieu d'un mini-site WebAR qui
faisait doublon avec Publier.

- **Contenu** (`src/export/project-copy.ts`) : un dossier au nom du projet, avec « Nom du projet.ar » et `assets/`
  (tous les fichiers du projet, versions iPhone des vidéos et suivis d'image compris). Il se rouvre tel quel avec
  **Ouvrir un dossier**. Le projet est enregistré juste avant la copie. La copie n'est pas publiée : la publier crée un
  nouveau projet en ligne, sans toucher à l'original (comme Dupliquer). 1 nouveau test.
- **Fenêtre Exporter** (`src/editor/ShareDialog.tsx`) : **Télécharger en .zip** (« Nom du projet.zip ») et **Copier
  dans un dossier…** (crée le dossier du projet dans le dossier choisi ; refusé si un dossier du même nom y est déjà).
  Retirés : « Exporter dans le dossier du projet (webar/) », l'option Quick Look et le mot « WebAR ». Fichier
  introuvable sur le disque : signalé, la copie continue.
- **Aide** : section « Exporter » de la page Publier réécrite ; page Préparer ses fichiers, la limite de 30 Mo n'est
  plus annoncée « à l'export ».
- **Vérifié** (en ligne, 0.18.1) : vérifications au vert (eslint, tsc, 26 tests) ; fenêtre Exporter à 1440 et 375 px,
  boutons de 44 px.

## 0.18.1 — 2026-11-21

- **Fenêtre Exporter** (demande de Rudy) : plus de champ « Adresse publique de l'expérience » ni de QR code, qui ne
  servent à rien ici (pour mettre en ligne, il y a Publier). Il reste les téléchargements : **Exporter dans le dossier du
  projet (webar/)**, **Exporter dans un dossier…** et **Télécharger en .zip**, avec l'option Quick Look. La fenêtre
  s'appelle « Exporter », comme son bouton. L'export ne contient plus `qrcode.png`. L'aide décrivait déjà ce
  fonctionnement.
- **Vérifié** (en ligne, 0.18.0) : vérifications au vert (eslint, tsc, 26 tests) ; dans le navigateur, une copie de
  projet crée « Projet test bibliothèque (copie).ar » sans `project.json` (original intact), renommer renomme le fichier,
  le projet s'ouvre depuis son `.ar` ; Rudy a vérifié qu'un vrai dossier de l'ordinateur reçoit bien un fichier `.ar`.

## 0.18.0 — 2026-11-21

Fichier de projet `.ar` (demande de Rudy) : le projet s'enregistre en « Nom du projet.ar » au lieu de `project.json`.

- **Nom du fichier** : celui du projet, sans les caractères refusés par Windows ou macOS (`: / \ ? * " < > |`), 60
  caractères au plus, « Projet.ar » si le nom n'en laisse rien (`src/storage/project-file.ts`, 2 nouveaux tests). Le
  contenu ne change pas (même format JSON, `ar/1`). Renommer le projet depuis l'accueil renomme aussi le fichier ; le
  dossier garde son nom.
- **Anciens projets** : un dossier qui n'a qu'un `project.json` (projets d'avant, Studio AR) s'ouvre comme avant. Au
  premier enregistrement, le fichier `.ar` est écrit, puis `project.json` retiré : rien n'est perdu, le fichier change
  seulement de nom. Les projets gardés dans le navigateur passent au `.ar` de la même façon.
- **Plusieurs fichiers .ar dans un dossier** : le plus récent est ouvert.
- Tout passe par `ProjectStore` (`src/storage/store.ts`) ; le logiciel Mac/PC reprendra le même fichier. Textes de
  l'accueil mis à jour (Nouveau projet : nom du fichier qui sera créé ; Modifier le projet).
- **Vérifié** (en ligne, 0.17.1) : vérifications au vert (eslint, tsc, 24 tests) ; aide fermée puis rouverte aussitôt
  10 fois sur 10 ; Échap ferme toujours la fenêtre.

## 0.17.1 — 2026-11-21

- **Aide qui se refermait toute seule** : rouverte juste après l'avoir fermée (touche **?** par exemple), la fenêtre
  d'aide se refermait une fois sur deux. L'événement de fermeture arrive un peu après la fermeture ; s'il tombe quand la
  fenêtre est déjà rouverte, il est maintenant ignoré (`Modal`, `src/editor/ui.tsx`). Vaut pour toutes les fenêtres.
- **Vérifié** (en ligne, 0.17.0) : vérifications au vert (eslint, tsc, 24 tests) ; carte **Aide** de l'accueil, 13 pages
  au sommaire, liens entre pages, tableau des formats ; bouton **?** de l'éditeur, **?** des Comportements et des
  Propriétés ; 1440 px et 375 px (menu déroulant) sans débordement.

## 0.17.0 — 2026-11-21

Aide intégrée à l'appli (demande de Rudy), relue et validée page par page.

- **13 pages** (`src/help/pages/*.md`) : Démarrer, Scènes et ancrages, Ajouter du contenu, Ajouter du son, Placer les
  objets, Ajouter des interactions, Les 16 actions, Tester sur son téléphone, Publier, Préparer ses fichiers,
  Templates et plugins, Raccourcis clavier, Problèmes fréquents. Les noms de boutons sont ceux de l'appli ; l'ordre des
  sujets s'inspire du dossier sur Adobe Aero fourni par Rudy, le texte est original. L'aide décrit déjà le logiciel
  Mac/PC à venir (fichier `.ar`, Exporter sans adresse web).
- **Fenêtre d'aide** (`src/help/HelpDialog.tsx`) : sommaire à gauche (menu déroulant sur téléphone), page à droite,
  Précédent / Suivant, liens d'une page à l'autre. Elle rouvre la dernière page lue. Hors ligne comme le reste de
  l'appli.
- **Pour l'ouvrir** : carte **Aide** sur l'accueil ; bouton **?** dans la barre du haut de l'éditeur (il remplace le
  bouton des raccourcis clavier) ; touche **?**, qui ouvre la page des raccourcis ; petits **?** qui ouvrent la bonne
  page dans les panneaux Contenu, Propriétés (scène, objet) et Comportements ; bouton **Aide** dans les fenêtres
  Tester et Publier.
- **Lecture du Markdown** (`src/help/markdown.ts`) : titres, paragraphes, listes sur deux niveaux, tableaux, gras,
  code et liens entre pages ; affiché en texte seul, jamais en HTML. 3 nouveaux tests, dont un qui vérifie que chaque
  lien mène à une page existante.

## 0.16.1 — 2026-11-21

- **Fenêtre ouverte par-dessus une autre** : « Installer » (ou « Annuler ») dans la fenêtre d'installation d'un plugin
  fermait aussi la fenêtre Réglages. React fait remonter l'événement de fermeture d'une fenêtre à celle qui la contient ;
  chaque fenêtre ne réagit plus qu'à sa propre fermeture (`Modal`, `src/editor/ui.tsx`). Vaut aussi pour la
  confirmation « Retirer le plugin ».
- **Vérifié** (en ligne, 0.16.0) : vérifications au vert (eslint, tsc, 21 tests) ; onglet Plugins, plugin d'exemple
  déposé sur l'onglet → fiche et avertissement affichés, plugin enregistré sur le poste.

## 0.16.0 — 2026-11-21

Ajout de plugins (demande de Rudy) dans l'onglet **Plugins** des Réglages.

- **Format `.arplugin`** (`src/plugins/plugin.ts`) : une archive .zip qui contient `plugin.json`, la fiche du plugin,
  et son code `main.js` ; 5 Mo au plus. La fiche donne `id` (« fr.mmi.rebond »), `name`, `version` (« 1.0.0 »),
  `kinds` (ce qu'il ajoute : `behavior`, `import`, `target`), et en option `author`, `description`, `minApp` (version
  minimale de l'appli), `main` et `format` (« arplugin/1 »). Une archive faite en compressant un dossier est acceptée.
  Refusés avec un message clair : fichier qui n'est pas un zip, fiche absente ou mal écrite, code absent, appli trop
  ancienne, chemins dangereux, archive trop lourde une fois décompressée. 5 nouveaux tests.
- **Ajouter un plugin…** : bouton qui ouvre la fenêtre de choix de fichier, ou fichier déposé sur l'onglet. Avant
  l'installation, une fenêtre montre la fiche et prévient qu'un plugin est du code, avec accès aux projets et aux
  réglages de publication. Un plugin de même `id` est mis à jour.
- **Liste des plugins** : nom, version, auteur, ce qu'il ajoute ; interrupteur « Activé » et bouton pour le retirer
  (avec confirmation). Les plugins restent sur ce poste (`src/storage/plugins.ts`), jamais sur le serveur.
- **Pas encore fait** : l'appli garde les plugins mais ne fait pas encore tourner leur code ; ce sera branché avec le
  logiciel Mac/PC, dans un espace isolé.

## 0.15.6 — 2026-11-21

- **Pied de page AiR** (demande de Rudy) : « MADE BY » en capitales espacées, comme la mention du pied de page Sonar
  (éditeur et pages publiées).

## 0.15.5 — 2026-11-21

- **Logo AiR de l'accueil** (demande de Rudy) : 200 px de large au lieu de 250 (96 px de haut).

## 0.15.4 — 2026-11-21

- **Pied de page AiR** (demande de Rudy) : « Made by » à gauche du logo MMI, l'ensemble centré sur une ligne, sur
  l'accueil de l'éditeur et sur les pages publiées en AiR. Le lien vers https://www.interface-media.com couvre les deux.

## 0.15.3 — 2026-11-21

- **Onglet Plugins des Réglages** (demande de Rudy) : texte au présent, « Le logiciel est open source : des extensions
  peuvent s'ajouter ici (nouveaux comportements, formats d'import, cibles de publication…). »

## 0.15.2 — 2026-11-21

- **Description d'AiR** (demande de Rudy) : point final ajouté à « Pour tous les étudiants MMI ».

## 0.15.1 — 2026-11-21

- **Logo AiR de l'accueil** (demande de Rudy) : 250 px de large au lieu de 300 (120 px de haut) ; celui de Sonar ne
  change pas.
- **Description d'AiR** dans l'onglet Templates des Réglages : « Pour tous les étudiants MMI », sans autre détail.

## 0.15.0 — 2026-11-21

Template **AiR** (demande de Rudy), pour les étudiants MMI : l'habillage de Sonar (noir et blanc, angles droits, Jost),
avec ses propres logos, en blanc sur fond noir.

- **Accueil** : logo AiR à la place du logo Sonar (`public/air/logo.svg`, fichier de Rudy recadré sur le dessin) ; en
  pied de page, le logo MMI (`public/air/mmi.svg`) avec le lien vers https://www.interface-media.com.
- **Éditeur** : l'icône d'Interface dans la barre du haut, à la hauteur du bouton « Modifier » (`public/air/icon.svg`,
  tirée du fichier Illustrator `interface-icon.ai`) ; même dessin dans l'onglet du navigateur (noir, blanc en thème
  sombre) et en icônes PNG 192 et 512 (`dist/air/`).
- **Pages publiées en AiR** : comme Sonar, avec le logo MMI et le lien vers Interface en bas de la page d'accueil.
- **Choix** : onglet Templates des Réglages (« Utiliser »), ou `?template=air` dans l'adresse. Les styles de Sonar
  valent pour les deux templates (`src/themes/sonar/editor.css`, polices de `sonar/fonts.css`).
- **Non fait** : pas encore d'adresse propre à AiR (comme sonar.…) ; sans elle, l'appli installée et les liens de test
  gardent le nom et l'icône de l'appli standard.

## 0.14.3 — 2026-11-21

- **Petits textes gris de Sonar** (demande de Rudy), dans l'éditeur et les fenêtres (Réglages, Publier…) : gris plus
  clair (#b5b5b5 au lieu de #8c8c8c) pour le contraste ; étiquettes et textes « petits » à 12,5 px (au lieu de 11 à
  11,5), aides, infos des calques et des fichiers, unités et légende de la grille à 12 px (au lieu de 11) ; barre des
  scènes, aide de la vue 3D et état d'enregistrement à 12,5 px.
- **Boutons secondaires des panneaux** (Sonar) : « Retirer le fichier inutilisé » et « Importer une image repère… »
  étaient coupés dans un panneau étroit ; ils passent sur deux lignes.

## 0.14.2 — 2026-11-20

- **Barre du haut de l'éditeur Sonar** (demande de Rudy) : l'œil de l'icône fait maintenant 32 px de haut, comme le
  bouton « Modifier » (l'image est agrandie, sa marge rognée) ; nom du projet à 15 px au lieu de 13.

## 0.14.1 — 2026-11-20

- **Éditeur Sonar** (signalé par Rudy) : les onglets « Contenu / Calques » débordaient du panneau de gauche quand il est
  étroit et passaient sur la barre des scènes. Ils se partagent maintenant la largeur du panneau (vérifié à 180 px, la
  largeur minimale). Le template Standard n'était pas touché.
- **Fenêtre Réglages (Sonar)** : « Publication » n'est plus coupé sur téléphone (390 px).

## 0.14.0 — 2026-11-20

Le bloc « Diffusion » de l'accueil devient **Réglages** (demande de Rudy), une fenêtre à trois onglets
(`src/editor/TargetDialog.tsx`). Le bouton « Réglages » des fenêtres Tester et Publier ouvre la même fenêtre, sur
l'onglet Publication.

- **Publication** : les réglages d'avant (bucket S3 ou FTP, adresse publique, clé de l'appli, essai de connexion),
  inchangés.
- **Templates** : Standard, Sonar et AiR (en préparation), avec le template utilisé. « Utiliser » change de template
  (retenu par ce navigateur, l'appli se recharge) ; impossible sur une adresse qui impose son template (sonar.…).
  L'accès à chaque template sera décidé plus tard.
- **Plugins** : la place des extensions pour le futur logiciel open source ; aucun plugin pour l'instant.
- Accueil : bloc « Réglages » (icône réglages), qui rappelle la cible de publication une fois réglée.

## 0.13.5 — 2026-11-20

- **Logo de l'accueil Sonar** (demande de Rudy) : 300 px de large (80 % de l'écran au plus sur téléphone), proportions
  gardées.

## 0.13.4 — 2026-11-20

- **Logo de l'accueil Sonar** (demande de Rudy) : 325 px de large (80 % de l'écran au plus sur téléphone), proportions
  gardées. Désormais, chaque envoi change le numéro de version, pour voir tout de suite si l'on a la dernière.

## 0.13.3 — 2026-11-20

- **Icône de l'onglet (Sonar)** (demande de Rudy) : l'œil passe en blanc quand le navigateur est en thème sombre, et
  reste noir en thème clair (`public/sonar/favicon.svg`, règle `prefers-color-scheme` dans le fichier).
- **Logo de l'accueil Sonar** : 350 px de large (80 % de l'écran au plus sur téléphone), proportions gardées.

## 0.13.2 — 2026-11-20

- **Accueil Sonar** (demande de Rudy) : accroche à 15 px (12 px sur téléphone et tablette, 860 px et moins) ; dans les
  projets récents, auteur, dossier, date et « Non publié » passent à 14 px.
- **Onglet du navigateur (Sonar)** : titre « SONAR » en capitales ; icône de l'onglet en noir sur fond transparent
  (`public/sonar/favicon.svg`, l'œil seul) ; l'icône de l'appli installée reste blanche sur carré noir.

## 0.13.1 — 2026-11-20

Retouches de Sonar demandées par Rudy.

- **Polices** : Nofutura n'est plus que dans le logo (dessiné en tracés dans `public/sonar/logo.svg`) ; les titres
  de l'éditeur (fenêtres, « Projets récents ») et du lecteur (titre du projet, liste World) passent en Jost. La police
  Nofutura n'est plus livrée (`src/themes/sonar/nofutura.woff2.b64` retiré, `vite.sonar.ts` ne la décode plus).
- **Accueil Sonar** : logo plus petit (200 px au lieu de 300, proportions gardées) ; accroche en blanc, plus grande,
  sur deux lignes centrées (« Créez des expériences de réalité augmentée, / publiez-les sur votre propre
  hébergement. ») ; page plus large (1240 px au plus, marges gardées sur les côtés) ; textes gris des blocs et des
  projets récents plus grands.
- `public/sonar/wordmark.svg` (ancien logo texte, inutilisé) retiré.

## 0.13.0 — 2026-11-20

L'appli deviendra un logiciel à installer sur Mac et PC (demande de Rudy) : un projet vit dans un dossier de
l'ordinateur, comme en 0.11.

- **Nouveau projet** : seulement « Choisir le dossier du projet… » ; « Créer dans ce navigateur » est retiré.
  Le projet (project.json) et ses médias (assets/) sont enregistrés dans le dossier choisi.
- **Projets déjà gardés dans un navigateur** : toujours dans les projets récents, ils s'ouvrent, se dupliquent et se
  suppriment comme avant.
- **Navigateurs sans accès aux dossiers** (Safari, Firefox) : l'accueil le dit et « Nouveau projet » est désactivé ;
  utiliser Chrome ou Edge sur ordinateur en attendant le logiciel.

## 0.12.0 — 2026-11-20

Templates (demande de Rudy) : un seul éditeur et un seul lecteur, plusieurs habillages. Le standard reste « AR » ;
premier template : **Sonar**, aux couleurs de No Code éditions (sonar.nocode-editions.com).

- **Choix du template** (`src/theme.ts`) : une adresse qui commence par `sonar.` donne Sonar. Sur une autre adresse,
  `?template=sonar` (ou `?template=ar`) le choisit et ce navigateur s'en souvient : de quoi essayer Sonar avant que son
  adresse existe. Le serveur fait le même choix pour le manifeste, les icônes et la page (`server/main.ts`).
- **Sonar, éditeur** (`src/themes/sonar/editor.css`) : noir et blanc de Punchlines inversé (fond noir, vue 3D noire
  avec un quadrillage gris), angles droits, boutons en capitales espacées, Jost pour le texte, Nofutura pour les
  titres. Accueil centré : logo « Sonar — no code • just flow » (l'œil de l'icône dans le O, fichier de Rudy)
  et même accroche que le template AR (« Créez des expériences de réalité augmentée et publiez-les sur votre propre
  hébergement. ») ; pied de page NO CODE avec lien vers nocode-editions.com. Éditeur : l'icône dans la barre du haut
  (ordinateur). Appli installée : nom « Sonar », icône de Rudy en blanc sur noir, avec sa marge.
- **Pages publiées et exports** : ils gardent le template de l'éditeur qui les a créés. En Sonar : fond noir, titre
  du projet en Nofutura noir sur blanc, bouton blanc à angles droits, pied de page NO CODE. Polices dans `sonar.css`
  à côté du lecteur, chargées seulement par une page en Sonar (`<meta name="ar-root">` donne le chemin).
- **Fichiers fabriqués à la construction** (`vite.sonar.ts`, le dépôt ne garde aucun fichier binaire) : Jost
  (SIL Open Font License, licence jointe) téléchargée depuis jsDelivr, version et empreinte figées, polices de repli
  si le téléchargement échoue ; Nofutura (sous-ensemble latin, © No Code éditions) décodée de
  `src/themes/sonar/nofutura.woff2.b64`, construction arrêtée si elle est altérée ; icônes PNG 192 et 512 dessinées
  d'après `public/sonar/icon.svg`.
- **Attention** : pour le navigateur, sonar.nocode-editions.com est un autre site que l'adresse actuelle. Les projets
  gardés dans le navigateur et les réglages de Diffusion n'y sont pas : rouvrir les projets en dossier, ressaisir la
  Diffusion. Une même cible de diffusion partagée par un éditeur AR et un éditeur Sonar prend la page de scan du
  dernier qui publie.
- **Vérifié** : en ligne, eslint, tsc (appli et serveur), 16 tests au vert ; Jost et Nofutura, icônes et `sonar.css`
  servis ; éditeur en ligne avec `?template=sonar` à 1440 px (accueil, logo, pied de page, éditeur, vue 3D noire) et
  à 390 px, template AR inchangé à 390 px. Trois défauts trouvés ainsi et corrigés : à 390 px, le mot SONAR faisait
  déborder la barre du haut et l'onglet « Comportements » la page ; à 1440 px, « Importer des fichiers… » était coupé.
  Lecteur Sonar servi en local avec le lecteur en ligne, à 390 et 1440 px (page du projet, page de scan, liste World).
  Icône rastérisée identique au rendu de Chrome. **Non vérifié** : l'adresse sonar.nocode-editions.com (pas encore
  branchée) et donc le choix fait par le serveur ; une page publiée en Sonar sur une vraie cible ; l'appli installée
  sur un vrai téléphone.

## 0.11.0 — 2026-11-19

Vrai suivi du sol avec le moteur 8th Wall (demande de Rudy) : sur iPhone et sur les Android sans WebXR, la scène tient
au sol quand on se déplace autour, avec ses comportements (avant : caméra + gyroscope, la scène suivait seulement la
rotation du téléphone).

- **Moteur** : `@8thwall/engine-binary` 1.0.0 (binaire distribué par Niantic Spatial, licence limitée, gratuite tant
  que l'appli n'est pas un service payant fondé sur le moteur). Chargé tel quel depuis jsDelivr, version figée, jamais
  copié ni modifié (`src/viewer/xr8.ts`) : 280 Ko + 1,3 Mo compressés, demandés dès l'affichage du bouton de départ
  ou de la liste World pour être prêts au toucher. Rien n'est ajouté sur la cible de diffusion.
- **Choix du mode** (scènes au sol, au mur ou géolocalisées) : Android avec WebXR → WebXR (ARCore, le plus précis,
  inchangé) ; iPhone et Android sans WebXR → 8th Wall ; si 8th Wall échoue (réseau, caméra ou capteurs refusés,
  appareil non pris en charge, moteur retiré par Niantic Spatial) → caméra + gyroscope comme avant, avec un message.
  Ordinateur : vue 3D. Images repères : MindAR, inchangé.
- **Pose** : « Visez le sol puis touchez l'écran » ; la scène se pose là où l'on touche le sol (échelle
  « responsive » : téléphone supposé à 1,40 m du sol, objets à peu près à leur taille réelle), tournée vers le
  visiteur ou, pour une scène géolocalisée, vers la direction choisie (boussole). Scène au mur : 1,5 m devant, à
  0,90 m du sol. Les comportements, le son et les appuis sur les objets marchent comme dans les autres modes.
- **iPhone** : le bouton principal lance la version interactive (8th Wall) ; Quick Look (AR d'Apple, sans
  comportements) reste proposé en second : « Version simple (Quick Look) », sur la page du projet et dans la liste
  World.
- **Mention de licence** (exigée par la licence) : en bas de l'écran pendant le suivi, « Suivi du sol : 8th Wall
  Engine © 2026 Niantic Spatial, Inc. … fourni « en l'état », sans garantie », avec le lien vers la licence.
- **Vérifié** : en ligne, eslint, tsc (appli et serveur), 16 tests au vert ; lecteur en ligne servi en local, Chrome
  simulant un Pixel 7 (fausse caméra, capteurs de mouvement simulés) : moteur chargé depuis jsDelivr, suivi démarré,
  image de la caméra dessinée par 8th Wall, toucher → cube posé au sol avec son ombre, mention affichée ; scène
  géolocalisée : guidage « à 1,3 km, vers le sud », « Rapprochez-vous », sur place « Vous y êtes » puis pose ;
  caméra bloquée (navigateur de l'appli) → repli sur le gyroscope. Deux défauts trouvés ainsi et corrigés : le
  canevas du moteur restait à 300 × 150 (le toucher ne posait rien), et ses erreurs s'affichaient « [object Object] ».
  **Non vérifié** : vrai iPhone et vrai Android (qualité du suivi, permissions d'iOS, échelle réelle des objets).

## 0.10.0 — 2026-11-19

Ancrage « Géolocalisation » complet (demande de Rudy) : la scène apparaît à un lieu précis, orientée vers un point
cardinal.

- **Éditeur** (Propriétés de la scène, ancrage Géolocalisation) : lieu en latitude/longitude, bouton **Utiliser ma
  position** (GPS de l'appareil, 6 décimales) et lien **Voir sur la carte** (OpenStreetMap) ; **rayon d'apparition**
  (5 à 1000 m, 30 m par défaut) ; **orientation** (« Vers le nord », « Vers le nord-est »…). Dans la vue 3D, une flèche
  orange au sol montre le fond de la scène (-Z) et la direction choisie.
- **Modèle** : champs facultatifs `geo_radius` et `geo_heading` (degrés depuis le nord) de la scène, lus avec les
  valeurs par défaut pour les anciens projets. Calculs dans `src/core/geo.ts` (distance haversine, direction, nom de la
  direction, précision du GPS : distance mesurée moins la précision annoncée, plafonnée à 50 m), 4 nouveaux tests.
- **Lecteur** (`src/viewer/main.ts`) : loin du lieu, un panneau dit « « Nom » apparaît à 350 m, vers le nord-est. »
  avec une flèche qui pointe vers le lieu (boussole : `webkitCompassHeading` sur iPhone, orientation absolue sur
  Android). Toucher l'écran rappelle « Rapprochez-vous ». Dans le rayon : « Vous y êtes : touchez l'écran ». La scène
  posée est tournée d'après la boussole pour que son fond regarde vers la direction choisie ; sans boussole, tournée
  vers le visiteur (message). Bouton **Voir ici quand même** pour essayer ailleurs (bureau, classe). Le suivi GPS
  s'arrête une fois la scène posée.
- **Page de scan, liste World** : chaque projet géolocalisé affiche sa distance (« Sur place · à 1,2 km, vers le
  sud ») ou « vous y êtes » ; la liste est triée du plus proche au plus loin à la première position. Le catalogue
  publié contient `geo` (lieu, rayon, orientation). Pas de Quick Look pour une scène géolocalisée (il ne sait pas
  attendre d'être sur place).
- **À faire** : republier les projets géolocalisés pour que la liste World ait leur lieu.
- **Vérifié** : en ligne, eslint, tsc (appli et serveur), 16 tests au vert ; lecteur en ligne servi en local avec une
  scène géolocalisée (tour Eiffel, orientation est), téléphone simulé à 375 px, faux GPS et fausse boussole : à
  1,3 km au nord, panneau « à 1,3 km, vers le sud », téléphone tourné vers l'est → flèche vers la droite ; toucher
  l'écran → « Rapprochez-vous » ; position à 20 m → « Vous y êtes », scène posée, suivi GPS arrêté ; liste World →
  distance puis « vous y êtes » ; « Voir ici quand même » → scène posée loin du lieu. Éditeur en ligne : panneau
  Géolocalisation, flèche au sol, orientation changée. **Non vérifié** : vrai téléphone dehors (précision du GPS,
  boussole réelle, WebXR) ; inscription agrandie de la vue 3D.

## 0.9.3 — 2026-11-19

- **Réglages du bucket uniquement sur le poste** (réponse d'Oktopod : les réglages ne doivent pas être sur le serveur,
  partagé par tout le monde). Le bucket NoCode réglé sur le serveur (variables `MINIO_*`, version 0.9.1) est retiré, avec
  la lecture des pages sous `/v/`. Dans **Diffusion**, il reste « Bucket S3 » (par défaut) et « FTP » : adresse,
  bucket, clés et adresse publique sont saisis dans la PWA et gardés sur ce poste ; ils passent par le serveur à
  chaque envoi sans y être gardés. Un ancien réglage « NoCode » revient à « Bucket S3 ».
- **À faire une fois** : dans Diffusion, saisir les réglages du Garage de NoCode ; l'adresse publique doit servir le
  bucket en https (Garage : bucket ouvert en site web).
- **Vérifié** : relais local avec un S3 réglé dans l'éditeur → connexion réussie, ancien réglage « serveur » refusé,
  `/v/` → 404 ; en ligne : eslint, tsc (appli et serveur), 12 tests au vert, `/api/health` sans bucket, fenêtre
  Diffusion avec « Bucket S3 » et « FTP » seulement. **Non vérifié** : le vrai Garage de NoCode.

## 0.9.2 — 2026-11-19

- **Auteur du projet** (demande de Rudy) : champ « Auteur » dans la fenêtre « Nouveau projet » (facultatif ; le dernier
  auteur saisi est proposé pour le projet suivant). Sur l'accueil, l'auteur s'affiche sous le nom (« Par … »), et le
  bouton crayon ouvre « Modifier le projet » : nom et auteur (vide = sans auteur).
- **Modèle** : champ facultatif `author` dans project.json (`src/core/model.ts`, 80 caractères au plus, espaces
  nettoyés), absent des projets Studio AR et des projets sans auteur ; gardé par « Dupliquer ». Copie dans la liste des
  projets récents pour l'accueil (`RecentProject.author`, mise à jour à l'ouverture d'un projet).
- **Vérifié** : en ligne, eslint, tsc et 12 tests au vert (nouveau test : lecture et nettoyage de l'auteur) ; dans
  l'éditeur en ligne, création d'un projet avec l'auteur « Léa Martin » → « Par Léa Martin » sur l'accueil ;
  modification en « Rudy » → affiché, gardé après réouverture du projet ; projet d'essai supprimé. **Non vérifié** :
  mode dossier ; affichage à 375 px.

## 0.9.1 — 2026-11-18

Retouches demandées par Rudy : « Tester » redevient comme avant, la diffusion se fait par défaut dans le bucket NoCode.

- **Tester sur mon téléphone** revient sur le serveur de l'appli, comme en 0.8 : la scène est gardée **24 h** (durée
  fixe, plus de choix) sous `/test/<code>/`, puis effacée (nettoyage toutes les heures). C'est la seule exception à
  l'appli sans état. Seuls la scène et les médias sont gardés, jamais de HTML ou de script envoyé. La clé de test est
  la même que celle de la diffusion. Les tests ne passent plus par la cible (plus de `t/` ni de `tests.json`).
- **Bucket NoCode réglé sur le serveur** : le serveur lit les mêmes variables que l'appli punchlines
  (`MINIO_ENDPOINT`, `MINIO_USE_SSL`, `MINIO_REGION`, `MINIO_BUCKET_NAME`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`) ;
  les fichiers vont dans le dossier `ar/` du bucket (`AR_S3_PREFIX`), à côté des photos de punchlines sans les toucher.
  Les clés restent sur le serveur, jamais dans le navigateur. Dans **Diffusion**, « NoCode » est le choix par défaut ;
  « Autre S3 » et « FTP » restent possibles. La fenêtre dit si les variables sont réglées (`/api/health`).
- **Pages publiées sous `/v/`** : le bucket NoCode est privé (punchlines y lit ses photos par des liens signés), il ne
  peut pas servir de site web. Le serveur de l'appli le lit donc en lecture seule, à chaque demande, sans rien garder :
  `/v/` est la page de scan, `/v/p/<id>/` un projet ; requêtes partielles transmises (vidéos sur Safari). Le mode
  hors ligne de l'éditeur ne répond jamais à la place de `/test/` et `/v/`.
- **À faire une fois** (dans okto, appli ar) : recopier les six variables `MINIO_*` de l'appli punchlines. Les valeurs
  ne sont lisibles que dans les réglages d'okto, pas depuis l'appli.
- **Vérifié** (serveur lancé en local, faux S3 vérifiant les signatures avec botocore, variables `MINIO_*` comme
  punchlines) : `/api/health` donne le bucket et le dossier ; dépôt dans `ar/` du bucket ; `/v/` → page de scan,
  `/v/p/<id>` → redirection avec `/`, page du projet, `catalog.json` et vidéo servis avec le bon type et le bon cache,
  projet absent → 404 « Expérience introuvable », chemin `..` refusé ; test demandé à 7 jours → 24 h, page, scène et
  lecteur servis, HTML envoyé refusé, mauvaise clé 401. En ligne : tests actifs, bucket NoCode « non réglé » (variables
  pas encore recopiées). eslint et tsc au vert en local. **Non vérifié** : le vrai bucket NoCode (Garage) ; requête
  partielle réelle (le faux S3 renvoie le fichier entier).

## 0.9.0 — 2026-11-18

Appli sans état (demande de Rudy) : l'éditeur, le contenu publié et la page WebAR mobile sont séparés. Le serveur de
l'appli ne garde plus rien ; tout part sur une **cible de diffusion** réglée dans l'éditeur : un bucket S3 (le Garage
de Punchlines) ou un serveur FTP.

- **Fenêtre Diffusion** (accueil, et bouton « Réglages » dans Tester et Publier, `src/editor/TargetDialog.tsx`) :
  - S3 : adresse de l'API, région (`garage` par défaut), bucket, dossier dans le bucket, identifiant et clé secrète ;
  - FTP : serveur, port, identifiant, mot de passe, dossier, FTPS (connexion chiffrée, cochée par défaut) ;
  - adresse publique (https) où la cible sert les pages, et clé de l'appli (`AR_TEST_KEY`, reprise de l'ancienne
    « clé de test ») ; bouton **Tester la connexion**. Réglages gardés dans ce navigateur (`src/export/target.ts`).
- **Serveur sans état** (`server/main.ts`, `server/targets.ts`) : plus de volume, plus de `/api/tests`,
  `/api/projects`, `/api/catalog`, `/test/`, `/p/`, `/scan/`. Un seul relais, `POST /api/target` (clé exigée) :
  vérifier, lire, déposer (archive .zip, avec nettoyage des anciens médias d'un projet), retirer un dossier. Rien n'est
  gardé après la réponse. S3 : signature AWS v4 sans dépendance, path-style ; FTP : client minimal, mode passif,
  FTPS explicite avec reprise de session TLS. En-têtes de cache déposés avec les fichiers (`chunks/` un an,
  `assets/` 10 min, le reste revérifié à chaque visite).
- **Contenu sur la cible** (`src/export/publish.ts`) : page de scan et lecteur à la racine (redéposés seulement quand
  la version de l'appli change), `catalog.json`, projets sous `p/<id>/`, tests sous `t/<code>/` + `tests.json`. Les
  alertes « même image repère » sont calculées dans l'éditeur (empreinte SHA-256). Les tests expirés sont effacés à
  l'envoi du test suivant.
- **Lecteur** (`src/viewer/main.ts`) : la page dit ce qu'elle est (`<meta name="ar-page">` : scan, project, test).
  Page de scan : lit `catalog.json` à côté d'elle, chemins relatifs. Projet désactivé : absent de la page de scan, et
  son lien direct affiche « Cette expérience n'est pas (ou plus) publiée. » Test expiré : « Ce lien de test a
  expiré. » L'export en dossier/.zip ne change pas.
- **Tableau de bord : interrupteur « Publié »** sur chaque projet (`Home.tsx`). Activé → visible sur la page de scan ;
  désactivé → masqué (fichiers gardés sur la cible, réactivation immédiate). Un projet jamais publié est publié en
  entier depuis l'accueil (ouverture, préparation du suivi d'image, envoi). L'état vient de `catalog.json` (champ
  `source` = projet de l'éditeur). « Dépublier » dans la fenêtre Publier efface les fichiers de la cible.
- **Pourcentage qui ne bougeait pas** (Tester, Exporter, Publier) : la préparation du suivi d'image (MindAR) bloquait
  la page 10 à 25 s par étape, l'écran ne se redessinait pas. Elle tourne maintenant dans un worker
  (`src/editor/target-worker.ts`, `OffscreenCanvas`) : la page reste fluide et le pourcentage avance ; c'est aussi
  plus rapide (17 s au lieu de 66 s pour la même image). Si le navigateur ne le permet pas, calcul dans la page comme
  avant. Messages d'avancement communs (`src/editor/prepare.ts`), annoncés aux lecteurs d'écran.
- **À faire une fois** : régler Diffusion (Garage : bucket servi en site web, en https), puis republier les projets ;
  les projets publiés sur l'ancien serveur ne sont plus servis, et l'ancien lien `/scan/` ne marche plus.
- **Vérifié** : signatures S3 identiques à celles de botocore (bibliothèque AWS de référence) sur un faux S3, noms
  accentués et à parenthèses compris, fausse clé refusée ; FTP et FTPS sur un serveur FTP local (dossier relatif,
  dossiers créés et retirés) ; relais complet (vérifier, déposer, nettoyer les anciens médias, lire, retirer, dossier
  `..` refusé, mauvaise clé 401, mauvais mot de passe FTP) ; éditeur en ligne recopié et branché sur le relais local :
  Diffusion → « Connexion réussie », Tester → 0 %, 6 %, 11 %… 100 % affichés pendant le calcul (35 images/s), lien
  déposé sur le faux S3 ; Publier sur FTP → page de scan servie depuis le dossier (Image · 1, World · 1), projet ouvert
  depuis World ; interrupteur désactivé → page de scan vide, lien direct refusé ; réactivé ; projet jamais publié
  publié depuis l'accueil ; 375 px sans débordement, interrupteur de 44 px. En ligne : eslint, tsc (appli et
  serveur), 11 tests au vert ; relais 401 sans la bonne clé. **Non vérifié** : vrai Garage de Punchlines (site web du
  bucket) ; vrai serveur FTP hébergé ; page d'un test expiré ; worker sur Safari (repli dans la page prévu).

## 0.8.3 — 2026-11-18

- **Vue 3D : plus d'anneau d'origine sur une image repère** (demande de Rudy). Quand la scène est ancrée sur une image
  et qu'une image repère est choisie, l'anneau blanc ne recouvre plus l'image : c'est elle qui montre l'ancrage. Il
  revient si on retire l'image, et reste pour le sol, le mur et la géolocalisation (`syncAnchor` dans
  `src/editor/viewport.ts`).
- **Vérifié** (en ligne, Chrome) : anneau affiché pour le sol et pour une scène Image sans image ; vérification
  complète au vert (eslint, tsc, 11 tests). **Non vérifié** : la vue avec une image choisie (l'origine du projet
  d'essai était cachée sous un cube).

## 0.8.2 — 2026-11-18

Finitions du web : Quick Look dans la page de scan, version affichée, première vérification complète du code.

- **Pied de page de l'accueil** (demande d'Oktopod) : numéro de version et lien **Nouveautés**, qui ouvre ce
  CHANGELOG dans une fenêtre (`src/editor/Changelog.tsx`, `changelog.css`). Le fichier est intégré à la construction
  (`CHANGELOG.md?raw`) et lu par `parseChangelog()` : titres de version, paragraphes, puces sur deux niveaux, gras et
  code ; affiché en texte seul, jamais en HTML. Le numéro affiché est celui de la première entrée.
- **Quick Look dans « World » (iPhone, iPad)** : comme sur la page d'un projet, toucher un projet ouvre la vraie AR
  d'Apple (la scène tient au sol, sans comportements), et un bouton « Version interactive » ouvre la version avec
  comportements (caméra + gyroscope). Le catalogue indique `quicklook` par projet (`server/main.ts`).
- **Version Quick Look = la scène « World »** (`src/export/webar.ts`) : `scene.usdz` est fait à partir de la première
  scène qui n'est pas ancrée sur une image (avant : la première scène, et rien si c'était une image). Les projets
  déjà publiés doivent être republiés pour avoir Quick Look dans la liste.
- **Vérification complète à chaque construction** : `npm run check:report` (eslint, tsc de l'appli et du serveur,
  vitest) écrit son résultat dans `dist/check.txt`, lisible à `/check.txt`, sans bloquer la mise en ligne. Premier
  passage : tsc et les 11 tests OK, 2 remarques eslint dans le serveur (chaînage optionnel, `??=`), corrigées ; tout
  est au vert.
- **Vérifié** : `/check.txt` en ligne (eslint 0, tsc 0, tsc serveur 0, vitest 11/11) ; pied de page et fenêtre
  Nouveautés en ligne à 375 px (15 versions, puces imbriquées, sans débordement) ; liste World sur une copie locale du
  serveur avec le lecteur en ligne, en simulant un iPhone : carte → Quick Look sur `/p/<id>/scene.usdz`, « Version
  interactive » → projet ouvert ; export de Rudy (`Téléchargements/test-webar`) servi en local avec fausse caméra →
  image reconnue. **Non vérifié** : Quick Look sur un vrai iPhone ; `scene.usdz` d'un projet dont la scène World n'est
  pas la première (export depuis l'éditeur).

## 0.8.1 — 2026-11-18

- **Le lecteur n'est plus gardé une heure** par les téléphones et par le cache de l'hébergeur : après une mise à jour,
  un téléphone qui avait déjà ouvert la page de scan (ou la page d'un projet) pouvait garder l'ancienne version
  jusqu'à 1 h. `viewer.js` (sans empreinte dans son nom) est maintenant servi en `no-cache` : redemandé à chaque visite,
  réponse 304 sans contenu s'il n'a pas changé. Les `chunks/` (MindAR, nom à empreinte) sont gardés un an
  (`immutable`).
- `serveFile()` (`server/main.ts`) envoie `ETag` (taille + date) et `Last-Modified`, et répond 304 à
  `If-None-Match` : vaut aussi pour l'éditeur, scene.json, l'aperçu et les médias des projets.
- **Vérifié** (en ligne, curl) : `viewer.js` en `no-cache` avec ETag, 304 sur requête conditionnelle (3 fois sur 3) ;
  chunk MindAR en `immutable` ; requête partielle d'un média toujours 206 ; éditeur, `/scan/` et page de projet 200.
  Pendant la mise en ligne, l'ancienne et la nouvelle version répondaient en alternance, puis le cache de l'hébergeur
  servait encore l'ancienne réponse (1 h) sur l'adresse exacte : ce sera le cas une dernière fois. **Non vérifié** :
  `npm run check`.

## 0.8.0 — 2026-11-18

Export, étape 2 : la page de scan `/scan/` (un seul lien, un seul QR code pour tous les projets publiés).

- **Page de scan** : le lecteur WebAR sans projet (`server/main.ts` : `GET /scan` → `/scan/`, page du lecteur titrée
  « Scanner » et ses fichiers ; rien d'autre n'y est servi). Elle lit `/api/catalog` et propose deux boutons :
  - **Image** (avec le nombre d'images) : toutes les images repères de tous les projets publiés sont reconnues en
    même temps. L'image visée ouvre sa scène dans son projet ; viser une autre affiche change de projet sans
    recharger. Image perdue : cadre et consigne « Visez une image » ; retrouvée : ils disparaissent.
  - **World** (avec le nombre de projets) : liste de tous les projets publiés qui ont une scène posée au sol, au mur
    ou géolocalisée (aperçu + nom). Toucher un projet l'ouvre sur cette scène (WebXR sur Android, caméra + gyroscope
    ailleurs, vue 3D sur ordinateur). Bouton « ☰ Projets » pour en choisir un autre sans recharger la page (la session
    WebXR est fermée puis relancée) ; « ‹ Accueil » pour revenir au choix Image / World.
- **Plusieurs images suivies à la fois** : MindAR remplace ses images à chaque `addImageTargetsFromBuffer`, donc les
  fichiers `.mind` sont **fusionnés** dans le téléphone (`src/viewer/mind-merge.ts` : lecture MessagePack minimale, les
  images sont recopiées octet pour octet dans une seule liste). Le numéro de l'image reconnue donne le projet et la
  scène. Un fichier illisible (projet dépublié entre-temps) est ignoré, les autres restent reconnus.
- **Page d'un projet** (`/p/<id>/`, tests, export) : toutes les scènes ancrées sur une image sont aussi reconnues
  ensemble (avant : seule la scène en cours). La page du projet garde son fonctionnement (bouton « Démarrer », Quick
  Look sur iPhone).
- **Lecteur** (`src/viewer/main.ts`) : projet chargé depuis n'importe quel dossier (`/p/<id>/` depuis la page de
  scan), changement de projet sans recharger (chargements concurrents ignorés), bouton de départ blanc comme
  l'éditeur, barre du haut qui passe à la ligne sur petit écran.
- **Éditeur, fenêtre Publier** : lien et QR code de la page de scan (toujours affichés) ; le lien direct vers le
  projet reste en option.
- **Vérifié** : fusion de 3 fichiers relue par un décodeur MessagePack (Node) ; dans le navigateur, MindAR accepte le
  fichier fusionné (3 images) et reconnaît une 2e image avec le bon numéro, dans les deux ordres (image d'essai
  compilée sur place) ; en ligne, `/scan/` à 375 px avec fausse caméra filmant l'affiche publiée → projet « test »
  ouvert ; copie locale du serveur avec 3 projets (2 World dont un nom long, 1 image) → liste World, ouverture de la
  scène « Sol » (pas la scène image qui la précède), cube posé et animé (gyroscope simulé), passage à l'autre projet
  sans rechargement, Accueil, Image → anneau posé sur l'affiche, perte et reprise de l'image. Lecteur vérifié seul
  avec tsc strict et eslint (types des modules `core` recopiés). **Non vérifié** : vrai téléphone (WebXR, iPhone,
  suivi de plusieurs affiches réelles) ; `npm run check`.

## 0.7.0 — 2026-11-18

Export, étape 1 : publication des projets sur le serveur de l'appli (base de la page de scan « Image / World »).

- **Serveur** (`server/main.ts`) : `POST /api/projects` (publier, archive .zip comme pour les tests, clé `AR_TEST_KEY`),
  `POST /api/projects/<id>` (mettre à jour : même identifiant, même adresse ; la nouvelle version est écrite à côté
  puis échangée), `DELETE /api/projects/<id>` (dépublier). Rangés sans expiration sous `<AR_DATA>/ar-published/<id>/`
  avec `meta.json` : première scène posée sur une surface (sol, mur, géolocalisation → liste « World »), scènes
  ancrées sur une image (fichier de suivi .mind + empreinte SHA-256 de l'image repère), aperçu.
- **Alertes à la publication** : même image repère dans deux scènes (du projet ou d'un autre projet publié :
  seule l'une serait reconnue) ; scène ancrée sur une image sans suivi préparé.
- `GET /api/catalog` : liste publique des projets publiés (nom, aperçu, scène « World », fichiers de suivi). La page
  de scan (étape 2) s'en servira.
- `GET /p/<id>/` : le projet seul, avec le lecteur de l'appli (lien direct, en option). Comme pour les tests : seuls
  scene.json, scene.usdz, thumb.jpg et les médias sont gardés et servis, jamais un HTML/JS envoyé. Le mode hors ligne de
  l'éditeur ne répond jamais à la place de `/p/` et `/scan` (`navigateFallbackDenylist`).
- **Éditeur** : bouton **Publier** dans la barre du haut (devient « Publié »), fenêtre `PublishDialog.tsx` : publier /
  mettre à jour / dépublier (confirmation), suivi d'image préparé avant l'envoi, aperçu de la vue 3D joint, résultat
  (images reconnues, présence dans « World ») et alertes ; « Lien direct vers ce projet (option) » avec copie et QR
  code. « Partager en WebAR » devient « Exporter » (dossier à héberger soi-même, inchangé).
- **Modèle** : `publish.server_id` et `publish.published_at` (facultatifs) dans project.json. Un projet dupliqué depuis
  l'accueil perd ces champs : le publier crée un nouveau projet en ligne. Mis à jour alors que dépublié ailleurs →
  republié comme nouveau.
- Téléphone (≤ 480 px) : « Rétablir » masqué dans la barre du haut pour laisser la place à « Publier ».
- **Vérifié** : serveur lancé en local (copie de `server/main.ts`, clé d'essai) → mauvaise clé 401 ; projet à 2 scènes
  image + 1 scène sol publié (2 images, World oui) ; 2e projet réutilisant une image → alerte, scène sans suivi →
  alerte ; mise à jour (même id, nouveau nom servi) ; catalogue ; page, scene.json et .mind servis, HTML envoyé et chemin
  `../` refusés ; id inconnu 404 ; dépublier → retiré du catalogue. En ligne : `/api/catalog` répond, mauvaise clé
  refusée (401), fenêtre Publier jusqu'à l'envoi (préparation, archive, refus de la clé affiché, clé refusée non
  gardée), barre du haut sans débordement à 375 px, exclusions du mode hors ligne en place. **Non vérifié** : publication
  réelle sur le serveur en ligne (clé de Rudy) ; `npm run check`.

## 0.6.4 — 2026-11-18

- **La scène active reste visible** dans la barre des onglets : après un ajout ou un changement de scène, son onglet
  défile en vue (`scrollIntoView` dans `Workspace.tsx`), sans passer sous « + Scène » et la corbeille
  (`scroll-padding-inline` dans `panels.css`).
- **Vérifié** (en ligne, Chrome, 1280 px) : à 12 scènes, ajout des scènes 13 et 14 → onglet visible à gauche de
  « + Scène » ; clic sur Scène 1 → retour au début de la barre. **Non vérifié** : `npm run check`.

## 0.6.3 — 2026-11-18

Barre des scènes (demande de Rudy : à partir d'une douzaine de scènes, les onglets chevauchaient « Ancrage »).

- **Trait séparateur** entre les onglets de scènes et « Ancrage : … », qui ne rétrécit plus.
- **« + Scène » et la corbeille restent visibles**, collés à droite de la zone des onglets (`position: sticky`), les
  onglets défilent dessous ; fine barre de défilement pour les atteindre à la souris. CSS seul (`src/editor/panels.css`).
- **Vérifié** (en ligne, Chrome, 1280 px, 12 scènes) : onglets qui débordent et défilent, « + Scène » et corbeille
  visibles, aucun chevauchement avec « Ancrage », trait de 1 px. **Non vérifié** : `npm run check`.

## 0.6.2 — 2026-11-18

Panneaux étroits et quadrillage du sol (demandes de Rudy).

- **Panneaux étroits** : les panneaux latéraux sont des conteneurs CSS (`container-type: inline-size`, dans
  `src/editor/panels.css`). Sous 250 px : le bouton d'import n'affiche que son icône (texte en info-bulle), le cadenas de
  la taille passe sous les champs, et à la souris les boutons et vignettes des listes (calques, bibliothèque) se
  resserrent pour laisser la place aux noms. Champs X/Y/Z et L/H/P : plus de largeur minimale (52 px) ni de marges
  internes larges, ils rétrécissent au lieu de recouvrir la lettre suivante.
- **Quadrillage du sol** : un carreau = 25 cm (`GRID_CELL` dans `src/editor/viewport.ts`, sol de 10 m × 10 m), un
  trait plus clair tous les mètres. **Légende** en bas à droite de la vue (en haut sur téléphone, pour ne pas
  gêner les outils) : « 1 carreau = 25 cm · trait clair = 1 m » (`src/editor/ScaleLegend.tsx`).
- **Vérifié** (en ligne, Chrome) : panneaux à 190 et 225 px puis Propriétés à 241, 257 et 273 px → aucun champ ne
  recouvre sa lettre ni n'est tronqué, cadenas à côté ou dessous sans chevauchement ; texte du bouton d'import masqué à
  190 px ; place pour les noms des calques doublée à 190 px ; quadrillage et légende visibles ; 375 px : pas de
  débordement, légende en haut à droite sans toucher les outils, boutons au doigt à 44 px. **Non vérifié** :
  `npm run check`.

## 0.6.1 — 2026-11-18

Retouches demandées par Rudy : proportions, sections pliables, bouton d'import.

- **Taille en largeur / hauteur / profondeur avec cadenas** (Propriétés, remplace « Taille (%) » et « Taille
  uniforme ») : champs L, H, P et bouton cadenas. Fermé (par défaut), la valeur modifiée donne le rapport appliqué aux
  trois dimensions. L'état du cadenas est une préférence du navigateur (`src/editor/prefs.ts`, `SCALE_LOCK`), pas une
  donnée du projet.
- **Poignée Redimensionner** : proportions gardées (homothétie) si le cadenas est fermé ou si Maj est enfoncée ;
  l'axe tiré donne le rapport (`Viewport.keepProportions`, sur `objectChange` de TransformControls). Raccourci ajouté à
  l'aide (« ⇧ + poignée »).
- **Sections pliables** « Formes de départ » et « Fichiers du projet » (`src/editor/Collapsible.tsx`), état gardé
  dans le navigateur.
- **Bouton d'import** : 16 px sous le bouton ; les formats acceptés sont masqués derrière un bouton « i » à côté
  (état gardé). Styles dans `src/editor/panels.css`.
- **Vérifié** (en ligne, Chrome) : infos masquées puis affichées ; sections pliées et dépliées ; L/H/P : cadenas
  fermé L 200 → 200/200/200, ouvert H 50 → 200/50/200, fermé H 100 → 400/100/400 ; poignée X tirée à la souris :
  cadenas fermé → 299/299/299, ouvert sans Maj → 224/100/100, ouvert avec Maj → 224/224/224 ; 375 px sans débordement.
  **Non vérifié** : `npm run check`.

## 0.6.0 — 2026-11-18

Interface : vignettes, glisser-déposer, calques, accueil, icônes.

- **Vignettes** dans la bibliothèque et les calques (`src/editor/thumbs.tsx`) : l'image, la première image d'une
  vidéo ou d'une animation, un rendu 3D des modèles (un seul rendu WebGL partagé, une vignette à la fois). Calculées
  une fois par fichier, gardées en mémoire en adresses `data:`. Les sons gardent leur icône.
- **Glisser un fichier de la bibliothèque dans la vue 3D** : l'objet se pose au sol, à l'endroit visé
  (`Viewport.groundPoint()`, `Editor.addAssetToScene(id, pos)`). Ailleurs que sur la vue, le dépôt est refusé.
- **Calques** : glisser une ligne pour changer l'ordre (`scene.nodes`), double-clic sur le nom pour renommer.
- **Accueil** : aperçu de chaque projet (image de la vue 3D enregistrée à la fermeture, `thumb.jpg` à côté de
  `project.json`, `Viewport.snapshot()`) ; **renommer** et **dupliquer** un projet (`renameProject()`,
  `duplicateRecent()` : dans le navigateur, une copie à côté ; en dossier, une copie dans un autre dossier choisi,
  refusé s'il est dans le projet ou en contient déjà un ; `webar/` n'est pas copié). Un projet en dossier dont l'accès
  n'est pas encore accordé n'affiche pas d'aperçu.
- **Icônes PNG** (192 et 512) dessinées à la construction d'après le logo (extension `ar-icon-png` dans
  `vite.config.ts`, PNG codé sans dépendance) : blanches comme `icon.svg`. Plus de PNG dans `public/`.
- **Vérifié** (en ligne, Chrome) : icône 512 servie et conforme ; vignettes de 2 modèles, 2 images, 1 GIF et 1 vidéo ;
  dépôt de la photo dans la vue → objet à 57 cm à droite, dépôt sur le panneau refusé ; calque déplacé du bas vers le
  haut puis renommé ; fermeture → aperçu sur l'accueil ; renommer et dupliquer (copie avec son aperçu) ; 375 px sans
  débordement. **Non vérifié** : `npm run check` ; mode dossier (aperçu, dupliquer dans un dossier) ; glisser à la
  souris (testé par événements simulés).

## 0.5.0 — 2026-11-18

Bibliothèque des fichiers du projet (points 8 et 9 de l'audit).

- **Fichiers du projet** (panneau Contenu, sous les formes de départ, `src/editor/panels/MediaLibrary.tsx`) : chaque
  fichier avec son type, son format et ses utilisations (« 2 objets », « joué 1 fois », « image repère »,
  « inutilisé », `assetUses()` dans `src/core/asset-label.ts`). Boutons : **ajouter à la scène** (réutiliser un fichier
  dans une autre scène sans le réimporter), **renommer**, **retirer** ; et « Retirer les fichiers inutilisés ».
- **Retirer un fichier** (`Editor.removeAssets()`) : les objets qui l'affichent partent avec leurs comportements, les
  actions « Lire le son » et les images repères qui l'utilisaient reviennent à « aucun ». Annulable tant que le projet
  est ouvert : le fichier n'est effacé du disque qu'à la fermeture du projet (`Editor.purgeFiles()`, après
  l'enregistrement). Dossier de l'ordinateur : seuls les fichiers retirés pendant la session sont effacés. Stockage du
  navigateur : aussi les restes de `assets/` que le projet n'utilise pas. Un fichier vidéo remplacé dans les propriétés
  est traité de même.
- `ProjectStore` : `deleteAsset()` et `listAssets()`.
- **Image repère importable directement** depuis l'ancrage « Image » (bouton « Importer une image repère… ») : elle
  va dans la bibliothèque sans devenir un objet de la scène (`importFiles(files, { addToScene: false })`, le rapport
  d'import donne les `ids` créés).
- Calques : les sons n'y sont plus listés (ils sont dans la bibliothèque) ; supprimer un objet rappelle que son fichier
  reste dans la bibliothèque.
- **Vérifié** (en ligne, Chrome, projet dans le navigateur) : import, ajout d'un 2e objet depuis la bibliothèque,
  renommage, retrait d'une image utilisée (objet supprimé), Annuler / Rétablir, image repère importée sans objet et
  choisie, retrait des 2 sons inutilisés, fermeture → `photo.jpg`, `son.mp3`, `son.wav` effacés, `cube.glb` et
  l'image repère gardés ; 375 px sans débordement, boutons de 44 px. **Non vérifié** : `npm run check` ; mode dossier.

## 0.4.2 — 2026-11-17

Corrections issues de l'audit de l'interface et des formats (import réel de chaque format dans l'éditeur en ligne).

- **Import qui écrasait un fichier** : le contrôle des noms ne regardait que le fichier principal de chaque média.
  Importer `clip.mov` seul remplaçait la version iPhone d'une vidéo `clip`. Il compte maintenant aussi les versions
  iPhone (`alt`) et les suivis d'image (`target`) : le nouveau fichier devient `clip-2.mov` (`Editor.takenFiles()`).
- **glTF en plusieurs fichiers** (export Blender : `.gltf` + `.bin` + textures) : s'ils sont importés ensemble, le
  `.bin` et les textures sont intégrés au `.gltf` (adresses `data:`, `embedGltf()` dans `media-import.ts`) et ne
  deviennent pas des objets à part. Un fichier manquant : le `.gltf` n'est pas importé et le message dit lequel.
  `.bin` accepté par le sélecteur de fichiers.
- **Vidéo illisible** (ProRes) : plus importée (elle restait un cube en fil de fer), message avec la marche à suivre.
- **Paire .mp4 + .mov** du même nom : le .mp4 est la version principale, le .mov la version iPhone (c'était l'inverse).
- **Vidéos invisibles en mode Modifier** tant que l'aperçu n'avait pas été lancé : la texture reçoit la première
  image dès le chargement (`VideoTexture.needsUpdate`) et après chaque retour au début.
- **Objet qui ne s'affiche pas** : cube rouge en fil de fer, message une fois, icône d'alerte dans les calques et
  raison dans les propriétés (`NodeView.error` → `Editor.setNodeInfo()` / `nodeInfo()`, nouveau `infoVersion`).
- **Noms identiques** : calques avec type et format sous le nom (« vidéo webm + mov », « animation gif »), sons et
  images dans les menus avec leur format (« son · mp3 »), fichier rappelé sous le nom de l'objet
  (`src/core/asset-label.ts`). Les GIF/WebP convertis gardent leur format dans le nom de planche (`anim.gif.sheet.png`).
- **Section « Animation du modèle »** masquée pour un modèle sans animation ; nombre d'animations affiché s'il y en a
  plusieurs.
- **Actions sans fin** : la pastille affiche « ∞ » (ou « × 3 ») ; avertissement quand des actions placées après une
  action sans fin ne démarreront jamais.
- **Raccourcis clavier** : bouton clavier dans la barre du haut (ordinateur) et touche `?` ; fenêtre listant tous les
  raccourcis (⌘ sur Mac, Ctrl ailleurs).
- **Bandeau « Nouvelle version disponible »** : bouton « Plus tard » (il cachait le bas du panneau Comportements).
- **Vérifié** (en ligne, Chrome, 1440 px et 375 px) : import `clip.webm`+`clip.mov` puis `clip.mov` seul → `clip-2.mov`,
  rien d'écrasé ; `.gltf`+`.bin` → modèle affiché, `.gltf` seul → refusé avec message ; ProRes refusé ; paire mp4/mov
  dans le bon ordre ; vidéo MP4 visible en mode Modifier sans aperçu ; .glb abîmé → message, alerte dans les calques et
  les propriétés ; section animation selon le modèle ; « ∞ » et avertissement ; aide `?` ; sans débordement à 375 px.
  **Non vérifié** : `npm run check` (pas de copie locale du dépôt) ; bouton « Plus tard » (bandeau non provoqué).
- Retiré de l'audit : « une action après Faire tourner ne démarre pas » était une erreur de test (Faire tourner joue
  une fois par défaut ; le son suivant part bien après 2 s).

## 0.4.1 — 2026-11-17

Retouches de l'interface demandées par Rudy.

- **Couleur d'accent blanche** au lieu du bleu (`--accent` dans `src/styles.css`) ; texte sombre sur les éléments
  blancs (`--on-accent` : bouton principal, onglet actif, outil actif, interrupteur). Icône `public/icon.svg` et
  épingle de géolocalisation de la vue 3D en blanc. Les icônes PNG (192/512) restent à refaire.
- **Panneaux redimensionnables** (ordinateur) : poignées sur les bords des panneaux Contenu/Calques, Propriétés et
  Comportements (`src/editor/Splitter.tsx`). Taille gardée dans le navigateur (`ar.panel-sizes`), double-clic = taille
  d'origine, flèches du clavier quand la poignée a le focus. La grille garde au moins 240 px pour la vue 3D.
  Pas de poignées sur téléphone (panneaux en onglets).
- **Textes plus petits** : taille de base 13 px au lieu de 14 ; petits textes, étiquettes et titres réduits d'autant.
  Cibles au toucher inchangées. Formes de départ en grille qui suit la largeur du panneau.
- **Vérifié** (en ligne, Chrome) : 1440 px (glisser les trois poignées, vue 3D redimensionnée, tailles gardées), 375 px
  sans débordement. **Non vérifié** : `npm run check` (pas de copie locale du dépôt ; `Splitter.tsx` vérifié seul
  avec tsc strict).

## 0.4.0 — 2026-11-17

Phase de test sur téléphone : « Tester sur mon téléphone » donne un QR code valable 1 h, 24 h ou 7 jours.

- **Appli avec serveur** (app.okto.it : conteneur nixpacks, port 3000, volume `/app/prisma` via la case « base de
  données ») : `server/main.ts` (Node, sans dépendance de serveur, compilé dans `dist-server/` par `npm run build`,
  lancé par `npm start`). Sert l'éditeur (`dist/`) et les tests.
- `POST /api/tests?ttl=1h|24h|7d` (en-tête `Authorization: Bearer <AR_TEST_KEY>`, archive .zip ≤ 60 Mo) :
  seuls `scene.json`, `scene.usdz` et `assets/<fichier>` aux extensions de médias autorisées sont gardés, rangés sous
  `<AR_DATA>/ar-tests/<code>/` avec `meta.json` (expiration). Code de 8 caractères.
- `GET /test/<code>/` : le lecteur WebAR de l'appli (`dist/runtime`) + les fichiers envoyés ; un HTML/JS envoyé
  n'est jamais servi ; nom du projet échappé ; requêtes partielles (Range) pour les vidéos sur Safari ; lien expiré →
  410 « Aperçu expiré » et suppression ; nettoyage toutes les heures. `noindex`.
- Éditeur : bouton **Tester** (barre du haut) → durée, clé de test (gardée dans le navigateur), suivi d'image préparé
  si besoin, envoi, QR code + date d'expiration. Le service worker ne sert jamais la page de l'éditeur pour `/test/` et
  `/api/` (`navigateFallbackDenylist`).
- **Variables** : `AR_TEST_KEY` ou `AR_TEST_KEY` (sans elle, les tests sont désactivés : 503), `AR_DATA` (défaut
  `/app/prisma`), `PORT` (défaut 3000).
- **Vérifié** (local, Chrome/Playwright) : lien créé depuis l'éditeur puis ouvert sur un « téléphone » à fausse
  caméra → image reconnue ; archive piégée filtrée ; expiration (410 + suppression) ; Range 206 ; clé refusée (401) ;
  envoi trop lourd (413) ; chemins `..` refusés.

## 0.3.0 — 2026-11-17

Suivi d'image et vraie AR sur iPhone.

- **Suivi d'image (MindAR 1.2.5)** : une scène ancrée sur une image se pose sur l'affiche/la carte visée, sur tous les
  téléphones (Android et iPhone). L'image est compilée en `.mind` dans l'éditeur (bouton « Préparer le suivi », ou
  automatiquement à l'export ; ~10 s), rangée dans `assets/` (`Asset.target`). Nouvelle propriété de scène
  `anchor_size` (largeur imprimée, m) : donne leur vraie taille aux objets. Repère : origine au centre de l'image,
  scène posée à plat dessus (Y du projet = sortant de l'image), comme l'intégration three.js de MindAR (matrice `post`,
  champ de vision corrigé du rognage `object-fit: cover`).
- MindAR n'est **pas installé par npm** (sa dépendance native `canvas` casse l'installation, projet non maintenu depuis
  01/2024) : fichiers compilés de `mind-ar/dist` dans `src/vendor/mindar/` (MIT) + `mindar-image.prod.d.ts`.
  `node-fetch` (branche Node de tfjs) remplacé par `src/vendor/node-stub.ts`. Chargé à la demande : 1 Mo (276 Ko
  compressé) dans `chunks/`, copié dans l'export seulement si une scène est ancrée sur une image
  (`public/runtime/files.json`, écrit par `vite.viewer.config.ts`).
- Piège corrigé : MindAR lit la taille de l'image dans les **attributs** `width`/`height` de la vidéo (pas
  `videoWidth`) ; sans eux, 0 point détecté.
- **Quick Look (iPhone/iPad)** : l'export ajoute `scene.usdz` (première scène, `USDZExporter`, ancrage sol ou mur).
  Sur iPhone, la page propose « Voir dans ma pièce » (AR native, vraie détection du sol, sans comportements) et
  « Version interactive » (caméra + gyroscope). Vidéos, suites d'images et textes figés en panneaux (première image),
  normales calculées si absentes, faces simples. Option dans « Partager » (cochée par défaut).
- **Vérifié** (Chrome, Playwright) : compilation d'une affiche (10 s), export (chunk MindAR + `.mind`), page publiée
  avec une **fausse caméra** filmant l'affiche → image reconnue, cube posé au centre à l'échelle ; export Quick Look
  (USDZ : 5 objets, 3 textures, ancrage sol) ; parcours iPhone simulé (lien `rel="ar"` ouvert, version interactive) ;
  parcours 0.1 et 0.2 sans régression. **Non vérifié** : vrai téléphone (suivi en conditions réelles, ouverture de
  Quick Look).

## 0.2.0 — 2026-11-17

Médias animés (demande de Rudy : vidéo à fond transparent, GIF, WebP) et animations des modèles.

- **Vidéo** : import .webm/.mp4/.mov (`AssetKind` `Video`, nœud `{ Video: { asset } }`). Deux fichiers de même nom
  (`x.webm` + `x.mov`) = une vidéo avec `alt` (version iPhone). La page publiée choisit `alt` sur WebKit (Safari, tous
  les navigateurs iPhone/iPad : pas de transparence WebM) — `prefersHevcAlpha()` dans `src/core/views.ts`. Version
  iPhone ajoutable/remplaçable dans les propriétés. Lecture sur un panneau non éclairé (`VideoTexture`).
- **GIF / WebP animés** : décodés à l'import (`ImageDecoder`, Chrome/Edge) en planche PNG (`AssetKind` `Sequence`,
  `sheet` : grille, durées par image), 64 images de 512 px au plus. WebP fixe → image. Sans `ImageDecoder` (Safari) :
  GIF refusé avec message, WebP importé fixe.
- **Modèles glTF animés** : `AnimationMixer`, première animation jouée selon les réglages.
- **Réglages de lecture par objet** (`SceneNode.media` : lecture automatique, en boucle, avec le son) et nouvelle action
  **Lire l'animation** (`PlayAnimation`, champ `clip`). Dans la page publiée, les médias démarrent au placement de la
  scène (geste du visiteur, qui autorise le son) ; son refusé → lecture muette.
- **Poids** : alerte au-delà de 10 Mo par vidéo, poids total de l'export affiché, alerte au-delà de 30 Mo. Le .mov
  illisible dans le navigateur (ProRes) est signalé à l'import.
- Export : les versions iPhone des vidéos sont copiées aussi. Format `project.json` : champs ajoutés (`media`, `clip`,
  `alt`, `sheet`), anciens projets lus avec les valeurs par défaut.
- **Vérifié** (Chrome, Playwright) : import GLB animé + GIF + WebP + paire WebM/MOV, conversion en planches, aperçu animé,
  lecture sur appui, export (8 fichiers), page exportée animée ; parcours 0.1 sans régression ; 11 tests.
  **Non vérifié** : lecture HEVC avec transparence sur un vrai iPhone (pas de fichier HEVC alpha de test).

## 0.1.0 — 2026-11-17

Première version : réécriture complète en TypeScript du prototype Rust/egui « Studio AR ».

- **Pourquoi** : un seul moteur pour l'éditeur et la page publiée (le prototype avait les comportements en double,
  `runtime.rs` + `runtime.js`), rendu GPU (le prototype dessinait la 3D au processeur), appli utilisable dans le
  navigateur et hors ligne.
- **Pile** : Vite 8, React 19, three.js 0.187, TypeScript 5.9 strict (`noUncheckedIndexedAccess`), eslint
  `recommendedTypeChecked`, vitest, vite-plugin-pwa (service worker généré, lecteur WebAR mis en cache).
- **Format** : `project.json` identique à Studio AR (champs snake_case, énumérations serde), format `ar/1` ;
  `studio-ar/1` est lu tel quel. Les réglages FTP de Studio AR sont ignorés (plus d'envoi FTP : export dossier/.zip).
- **Fichiers** : `ProjectStore` avec deux modes, dossier local (File System Access, poignées gardées dans IndexedDB,
  permission redemandée au clic) et stockage du navigateur (OPFS, `navigator.storage.persist()` demandé).
- **Moteur** : `src/core/engine.ts`, porté de `runtime.js`, mêmes règles ; tests repris de `runtime.rs` (3 scénarios)
  + lecture d'un projet Studio AR.
- **Vérifié** (Chrome, Playwright) : création, formes, import GLB/PNG/WAV, comportements, annuler/rétablir,
  enregistrement auto, réouverture, aperçu, export .zip, page exportée servie en HTTP (vue 3D), rechargement hors
  ligne, 390 px et 1440 px sans débordement. Non vérifié : mode dossier (sélecteur de dossier non automatisable),
  WebXR et caméra sur téléphone réel.
