# Changelog

Versions 0.1 à 0.19 : `CHANGELOG-0.1-0.19.md` (la fenêtre Nouveautés affiche les deux fichiers).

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

- **Clé de test retirée** de la fenêtre « Tester » : plus besoin de la saisir. Le serveur se protège par la taille de
  l'envoi (`MAX_UPLOAD`) et le nombre de tests actifs (`MAX_TESTS = 100`).
- **Taille en Ko sous 1 Mo** : les fenêtres « Tester » et « Exporter » affichent par exemple « 342 Ko » au lieu de
  « 0,3 Mo » (`fileSize`, `src/editor/media-import.ts`).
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

## 0.30.0 — 2026-11-24

**Templates selon l'adresse** (demande de Rudy, après la décision avec Oktopod : l'éditeur reste une PWA en ligne, dans
Chrome, aux adresses air.interface-media.com et sonar.nocode-editions.com ; plus d'extraction Mac/PC).

- **air.interface-media.com : AiR seulement.** Dans Réglages › Templates, les autres templates ont un cadenas
  « Non accessible » à la place du bouton « Utiliser » ; message « Cette adresse est réservée au template AiR ».
- **sonar.nocode-editions.com : tous les templates.** L'adresse ouvre sur Sonar, et les autres restent au choix
  (Réglages › Templates ou `?template=<id>`, retenu par le navigateur).
- **Nouveau réglage `hostOnly`** dans `theme.json` (`src/sdk/manifest.ts`, `src/sdk/themes.ts`) : `true` (par défaut)
  réserve l'adresse du thème à ce thème, `false` la laisse ouverte aux autres. AiR : `true` ; Sonar : `false`. Expliqué
  dans `themes/README.md`. 1 nouveau test.
- **Non fait** : relier les deux adresses à l'appli. okto.it ne propose pas encore d'adresse personnalisée pour une appli
  avec serveur, et interface-media.com n'est pas un domaine de l'espace NoCode : à faire par Oktopod.
- **Vérifié** (en local) : lecture des fiches AiR et Sonar, adresse réservée ou non ; en ligne, 0.29.3 : vérifications
  au vert (eslint, tsc, 59 tests), gris de Sonar et AiR à l'écran.

## 0.29.3 — 2026-11-24

- **Sonar et AiR plus nuancés** (demande de Rudy, d'après le template Okto.it) : trois tons au lieu du noir presque
  uniforme. Le fond et la vue 3D restent noirs ; les panneaux passent à un noir moins profond (#121212) ; un gris clair
  (#2a2a2a) pour les tuiles des formes, les boutons, les comportements et les blocs ; traits un peu plus visibles
  (#3d3d3d) ; halo gris discret en haut de l'accueil, comme celui d'Okto.it (`themes/sonar/editor.css`, repris par AiR).
- **Vérifié** (en ligne, couleurs essayées dans la 0.29.2 avant l'envoi) : accueil et éditeur en Sonar ; 0.29.2 :
  vérifications au vert (eslint, tsc, 59 tests), logo SONAR seul à l'écran.

## 0.29.2 — 2026-11-24

- **Logo Sonar de l'éditeur** (demande de Rudy) : le mot « SONAR » seul en haut de l'accueil, sans « no code • just
  flow », comme dans le lecteur depuis la 0.26.1 (`themes/sonar/public/logo.svg`, texte du logo dans `theme.json`).
- **Notes de la 0.28.0** : 3 nouveaux tests (et non 4) ; en ligne, vérifications au vert (eslint, tsc, 50 tests), choix
  de la miniature vérifié à l'écran en AiR à 800 et 390 px.

## 0.29.1 — 2026-11-23

**AiR sur air.interface-media.com** : à cette adresse, l'éditeur est toujours en AiR (comme sonar.* pour Sonar), et le
plugin **okto.it** y est activé d'office : chaque étudiant publie ses projets dans son espace okto.it (offre gratuite),
avec la connexion okto.it. Le plugin reste désactivable dans Réglages › Plugins.

## 0.29.0 — 2026-11-23

Trois changements : le **cœur de l'appli séparé des thèmes et des plugins**, un nouveau template **Okto.it**, et la
**publication dans un espace okto.it** (plugin intégré, avec la connexion okto.it).

**Cœur, thèmes et plugins séparés** : le cœur de l'appli ne nomme plus aucun thème ni aucun plugin. Chaque thème est un
dossier `themes/<id>/`, chaque plugin intégré un dossier `plugins/<id>/` ; ajouter ou retirer un dossier suffit, rien à
changer dans le cœur. Rien ne change à l'écran.

- **Thèmes** (`themes/<id>/`, voir `themes/README.md`) : des données seulement. `theme.json` (nom, accroche, couleurs,
  logo, pied de page, quadrillage de la vue 3D, polices, adresse qui l'impose, plugins activés d'office, thème repris
  avec `extends`), `editor.css` et `viewer.css` (sous `[data-theme~=<id>]`), `viewer.html` (logo et mention de la page
  d'accueil des visiteurs), `public/` (icônes, logos). Polices téléchargées et vérifiées à la construction d'après
  `theme.json` ; icônes PNG dessinées d'après `public/icon.svg` (`build/svg-icon.ts` : rectangles, cercles et tracés) ;
  manifeste d'appli de chaque thème fabriqué. AiR reprend Sonar par `extends` au lieu de répéter ses styles.
- **Plugins intégrés** (`plugins/<id>/`, voir `plugins/README.md`) : `plugin.json` au format des .arplugin, code dans
  `index.tsx` (chargé seulement si le plugin est activé), `public/` servi à la racine (jamais par le cache hors ligne),
  `help.md` ajouté à l'aide « Publier ». Un plugin n'utilise du cœur que `src/sdk/index.ts` ; ses données dans le
  projet vont dans `publish.plugins[<id>]`. Le plugin okto.it y passe tel quel (connexion, publication, aide).
- **Registres** (`src/sdk/themes.ts`, `src/sdk/plugins.ts`) : thèmes et plugins trouvés à la construction ; liste de
  Réglages › Templates et de l'aide d'après les fiches. Le serveur lit `dist/themes.json` (thème imposé par l'adresse,
  page et icônes de l'éditeur, liens de test au thème du projet).
- **Lecteur** : un seul chargeur de thème (`window.arTheme`, `src/viewer/index.html`) d'après
  `runtime/themes/<id>/theme.json` ; un export ne copie que les fichiers du thème de son projet (`files.json`,
  `themes`), la page de scan de la cible les a tous.
- **Frontières vérifiées** : règle ESLint (le cœur n'importe rien de `themes/` ni de `plugins/`, un plugin rien d'autre
  que `src/sdk/index.ts`) et test qui cherche les noms des thèmes et des plugins dans `src/` et `server/`.
- **Cartel** (0.27.0) : la promo est demandée selon le thème (`"card": { "promo": true }` dans `theme.json`, AiR),
  plus d'après le nom du template.
- Projet : `template` accepte tout nom de thème (un projet garde le sien même ouvert dans un éditeur qui ne l'a pas) ;
  les données d'un plugin vont dans `publish.plugins[<id>]`.

**Template Okto.it**, aux couleurs de la charte okto.it.

- **Réglages › Templates › Okto.it** (ou `?template=okto`) : fonds Abysse et Pétrole, texte Brume, titres en
  Comfortaa, texte en Open Sans, actions principales en jaune Soleil, boutons en pilule. Logo « ar.okto.it » (emblème
  O + point) sur l'accueil, icône dans la barre de l'éditeur, pied de page « Un service okto.it, par Oktocloud ».
- **Vue 3D** aux mêmes couleurs (fond et quadrillage bleu pétrole).
- **Pages publiées et page de scan** : même habillage (logo, polices, boutons Soleil) pour les projets créés avec ce
  template.
- **Fichiers fabriqués à la construction** d'après `themes/okto/theme.json`, le dépôt ne garde aucun binaire : polices Comfortaa et
  Open Sans (SIL OFL 1.1, version et empreinte figées, licences jointes), icônes PNG 192 et 512. Sans réseau, polices
  de repli du système.
- **Lien de test** : le serveur sert aussi le template Okto.it directement (`server/main.ts`, comme Sonar et AiR
  depuis la 0.26.2) ; le lecteur charge les polices Comfortaa et Open Sans avant de s'afficher.
- Aide (page Templates) et 1 test mis à jour.

**Publier dans un espace okto.it** : chaque projet devient une appli de l'espace, à son propre lien. Plugin intégré
**okto.it**, avec la **connexion okto.it** (pas de clé à coller).

- **Plugins intégrés** (`src/sdk/plugins.ts`) : fournis avec AR, en tête de Réglages › Plugins (« Fournis avec
  AR »), activés ou désactivés, jamais retirés ; tant qu'on n'y a pas touché, ils suivent le template (okto.it : activé
  avec le template Okto.it seulement). **Cibles de publication** (`src/editor/targetPlugins.tsx`) : une section dans la
  fenêtre Publier et une dans Réglages › Publication, chargées seulement si le plugin est activé (React.lazy) ;
  l'interface que prendront les cibles .arplugin quand l'appli fera tourner leur code.
- **Connexion okto.it** (`plugins/okto/auth.ts`) : client OAuth public `okar_ar` du serveur d'autorisation
  d'ai.okto.it, PKCE S256, `state` et émetteur vérifiés ; fenêtre de connexion à part (le projet ouvert reste en place),
  retour sur `plugins/okto/public/okto-login.html` (BroadcastChannel, et `window.opener` s'il existe encore ; le code est retiré de
  l'adresse), jamais servi par le cache hors ligne. Jeton d'une heure renouvelé sous verrou partagé par les onglets
  (`navigator.locks`) ; connexion expirée ou retirée : oubliée, bouton de connexion de nouveau. Les espaces sont ceux
  cochés au consentement dont la personne est membre ; AR ne peut que publier ses applis.
- **Publier › Dans votre espace okto.it** (`plugins/okto/Publish.tsx`, `plugins/okto/api.ts`) : choix de l'espace à
  la première publication s'il y en a plusieurs, « Publier sur okto.it » puis « Mettre à jour sur okto.it ». Mêmes
  fichiers que le lien de test, en archive .tar.gz faite dans le navigateur, 50 Mo au plus. **Avancement de l'envoi** :
  barre et « Envoi : x Mo sur y Mo… n % », puis « Archive reçue : contrôle et mise en ligne par okto.it… » (l'archive
  part en XMLHttpRequest, seul moyen de suivre un envoi). Avant l'envoi, AR renouvelle le jeton et relit les applis du
  compte : appli supprimée ou espace plus ouvert → nouvelle appli, signalé. L'appli est notée dans le projet
  (`publish.plugins["it.okto.publish"]` : appli, adresse, date, espace) dès sa création : un envoi raté puis relancé reprend la même appli.
  Lien et QR code de l'appli. Envoi coupé en route : message propre à l'envoi, avec sa taille.
- **Réglages › Publication › Espace okto.it** : compte connecté, espaces ouverts à AR, « Se déconnecter ».
- Demande app.okto.it 0.32.0 (connexion okto.it de l'API `/api/v1/upload-apps`).
- **Accueil** : les cartes (Nouveau projet, Ouvrir un dossier, Réglages, Aide) sur une seule rangée sur grand écran,
  2 par rangée sur tablette, une colonne sur téléphone (avant : 3 + 1).
- `LinkTools` et `downloadQrSvg` déplacés dans `src/editor/LinkTools.tsx`. Aide : section « Publier dans votre espace
  okto.it ». Nouveaux tests (archive, données du plugin et ancien jeton ignoré, PKCE selon la RFC 7636, activation par
  défaut du plugin) ; archive vérifiée par le contrôle d'app.okto.it et extraite par apps-host (noms longs et accents
  compris).

## 0.28.0 — 2026-11-23

**Miniature du projet** (demande de Rudy) : une image qui présente chaque projet, pour la reconnaître dans
l'annuaire AiR, la liste « World », le cartel et l'aperçu des liens partagés.

- **Choix dans les infos du projet** (Nouveau projet, Modifier le projet, fenêtre Publier ; `src/editor/cover.ts`) :
  **Vue 3D** (capture de la vue 3D prise à la publication, comme avant), **Image cible** (choisie d'office pour un
  projet en suivi d'image : l'affiche à viser) ou **Image importée** (rangée en `miniature.jpg` à côté du fichier
  `.ar`, copiée avec Exporter). Format **4:3** ou **Carrée** ; recadrée au centre, 800 px de large, JPEG. Aperçu dans
  le formulaire. L'accord de publication couvre aussi la miniature.
- **Publication** : la miniature remplace l'ancienne capture dans `thumb.jpg` (liste « World », annuaire) et part avec
  la scène (`cover` dans `scene.json`) ; liens de test compris (sauf la capture de la vue 3D, faite à la publication).
  La page du projet donne aussi l'aperçu du lien partagé (titre et miniature, balises `og:`).
- **Lecteur** : la miniature en haut du cartel (bouton « i »). Page de scan, mode **Image** : bouton **Images** dans
  la barre du haut, qui montre les images repères à chercher avec le nom de leur projet (projets publiés à partir de
  cette version : `catalog.json` donne l'image).
- **Aide** : page Publier, section « La miniature » et bouton Images. 3 nouveaux tests (lecture du réglage, choix par
  défaut, copie de la miniature avec Exporter).
- **Vérifié** (en local) : tests (36 sur les fichiers testés ici) ; lecteur construit, téléphone simulé à 375 px en
  Sonar : miniature en haut du cartel ; page de scan d'essai : bouton Images, liste des images à chercher, auteurs dans
  la liste « World » ; en ligne, 0.27.1 : vérifications au vert (eslint, tsc, 47 tests). **Non vérifié** : choix de la
  miniature à l'écran (après la mise en ligne) ; vraie publication et aperçu d'un lien partagé.

## 0.27.1 — 2026-11-23

- **Page d'accueil du lecteur** (demande de Rudy, d'après sa maquette) : le titre du projet monte juste sous le logo,
  et le bouton **i** passe juste en dessous du titre ; la phrase, le bouton de départ et l'indication d'autorisation
  restent au centre de la place qui reste.
- **Barre du haut pendant l'expérience** : le bouton **i** passe à droite de « Recommencer ».
- **Vérifié** (lecteur construit en local) : téléphone simulé à 375 px en Sonar, titre et bouton « i » sous le logo ;
  ordinateur, bouton « i » à droite de « Recommencer » ; en ligne, 0.27.0 : vérifications au vert (eslint, tsc,
  47 tests).

## 0.27.0 — 2026-11-23

**Cartel du projet** (demande de Rudy) : les infos du projet, saisies à sa création, deviennent un cartel que le
visiteur lit dans le lecteur, comme pour une œuvre exposée. Elles serviront aussi à l'annuaire des projets AiR.

- **Infos du projet** (fenêtre « Nouveau projet », et bouton crayon « Modifier le projet » de l'accueil ;
  `src/editor/CardForm.tsx`) : titre, **Projet personnel** ou **Projet de groupe** (8 auteurs au plus), le ou les
  auteurs avec leur pseudo Instagram, année (civile, l'année en cours proposée), **promo** MMI1 / MMI2 / MMI3 (template
  AiR seulement), site web (https), description (300 caractères) et crédits (musiques, modèles 3D, images d'autres
  auteurs). Titre, auteur et année sont obligatoires sur les trois templates, la promo aussi en AiR. Pseudo Instagram
  accepté avec « @ » ou en adresse de profil ; site complété en https://. Le dernier auteur saisi est proposé pour le
  projet suivant.
- **Accord de publication** : « J'accepte que ces informations soient publiées avec le projet », obligatoire pour
  publier (les noms et comptes des auteurs deviennent publics). La fenêtre Publier dit ce qui manque et bloque la
  publication ; « Infos du projet (cartel) » s'y ouvre pour compléter. L'interrupteur « Publié » de l'accueil, pour un
  projet jamais publié, ouvre aussi les infos s'il en manque.
- **Lecteur** : bouton **i** en haut à droite de la page d'accueil et dans la barre du haut pendant l'expérience
  (44 px) ; il ouvre le cartel (titre, auteurs et Instagram, année, promo, site, description, crédits). Fermer, Échap
  ou toucher le fond le referment. Aux couleurs de Sonar et AiR (noir, angles droits, titre sur fond blanc). Liste
  « World » : auteurs, année et promo sous le nom de chaque projet.
- **Fichiers** : cartel dans le fichier `.ar` (`card`, `src/core/card.ts`) et dans `scene.json` ; dans `catalog.json`,
  un cartel public, sans description, crédits ni accord, pour l'annuaire. L'auteur affiché sur l'accueil suit la liste
  des auteurs (« Léa, Tom et Inès »). Les anciens projets s'ouvrent comme avant : leur auteur est repris, l'année et
  l'accord sont demandés à la publication. 4 nouveaux tests.
- **Aide** : pages Démarrer (créer un projet) et Publier (nouvelle section « Les infos du projet (cartel) »).
- **Vérifié** (en local) : tests (32 sur les fichiers testés ici) ; lecteur construit, téléphone simulé à 375 px, en
  Sonar et en standard : bouton « i » de 44 px sans toucher le logo, cartel d'un projet de groupe de 3 auteurs ;
  ordinateur : bouton « i » dans la barre pendant l'expérience, Échap referme ; en ligne, 0.26.2 : vérifications au vert
  (eslint, tsc, 43 tests). **Non vérifié** : fenêtres de l'éditeur à l'écran (pas de copie complète de l'éditeur ici) ;
  vraie publication et liste « World » avec cartel.

## 0.26.2 — 2026-11-23

- **Plus de template standard au chargement** (signalé par Rudy) : un lien de test d'un projet Sonar ou AiR s'affichait
  d'abord en standard (fond gris, cube, boutons arrondis) le temps de lire la scène. Le serveur garde maintenant le
  template du projet avec le test et sert la page directement à ses couleurs (`server/main.ts`). Les pages publiées
  l'avaient déjà.
- **Police sans saut** : en Sonar et AiR, la page reste noire jusqu'à l'arrivée de la police Jost (demandée dès le
  début, 1,5 s d'attente au plus), au lieu de s'afficher d'abord dans une autre police.
- **Logo Sonar du lecteur à 40 px de haut** (demande de Rudy) ; AiR et standard restent à 50 px.
- **Vérifié** (en local) : serveur lancé avec une fausse clé, liens de test d'un projet Sonar et d'un projet AiR servis
  directement à leurs couleurs ; lecteur en Sonar sur un téléphone simulé à 375 px, police chargée avant l'affichage,
  logo de 199 × 40 px ; en ligne, 0.26.1 : vérifications au vert (eslint, tsc, 43 tests). **Non vérifié** : sur un
  vrai téléphone.

## 0.26.1 — 2026-11-22

- **Logos du lecteur à 50 px de haut** (demande de Rudy), pour les trois templates : icône cube (standard), logo AiR, et
  pour Sonar le mot « SONAR » seul, sans « no code • just flow » (248 px de large).
- **Vérifié** (lecteur construit en local, téléphone simulé à 375 px) : les trois logos à 50 px, centrés en haut, sans
  chevauchement avec le titre ; en ligne, 0.26.0 : vérifications au vert (eslint, tsc, 43 tests).

## 0.26.0 — 2026-11-22

**Assistant IA : Gemini et Mistral** en plus de Claude (demande de Rudy).

- **Choix de l'IA** dans les réglages de l'assistant : Claude (Anthropic), Gemini (Google) ou Mistral (Mistral AI).
  Chacune avec la clé API de l'utilisateur, appelée directement depuis le navigateur (les deux API l'acceptent,
  vérifié) ; une clé par IA, gardée dans ce navigateur. Lien vers le site où créer la clé, coût et usage des données
  rappelés pour chacune (offres gratuites de Google et Mistral). Changer d'IA ou de modèle commence une nouvelle
  conversation. Les réglages d'avant (clé Claude) sont repris.
- **Modèles** : Gemini Flash (dernière version, par défaut), Gemini 4 Hydrogen, Gemini 3.5 Flash-Lite ; Mistral Large 4
  (par défaut), Mistral Small 4. **Autre modèle (nom exact)…** pour un modèle plus récent, sans attendre une mise à jour.
- **Même assistant** : mêmes outils, même invite, même historique (Annuler). Gemini et Mistral passent par leur API
  « compatible OpenAI » (`src/assistant/compat.ts`) ; les signatures de réflexion de Gemini sont renvoyées telles quelles.
  Erreurs expliquées en français (clé refusée, modèle introuvable, limite de l'offre gratuite). 4 nouveaux tests
  (Gemini, Mistral, clé refusée par Google, reprise des réglages).
- **Aide** : page « Assistant IA » réécrite (choisir son IA, modèles, données).
- **Vérifié** : réponses réelles des deux API à une fausse clé (Google 400, Mistral 401) bien reconnues ; accès depuis
  le navigateur accepté par les deux ; en ligne, 0.25.2 : vérifications au vert (eslint, tsc, 39 tests).
  **Non vérifié** : une vraie conversation avec Gemini et Mistral (il faut des clés) ; noms des modèles à confirmer à
  l'usage (ils changent souvent).

## 0.25.2 — 2026-11-22

- **Ménage des textes** (demande d'Oktopod, pour raison juridique) : plus aucune mention d'un logiciel tiers dans les
  notes de version (CHANGELOG, fenêtre Nouveautés) ni dans les commentaires du code.
- **README** : liens de test valables 10 minutes (et non 24 h), nettoyage toutes les 5 minutes.

## 0.25.1 — 2026-11-22

- **Lien de test valable 10 minutes** (au lieu de 24 h ; demande de Rudy) : le serveur efface les tests expirés toutes
  les 5 minutes, et refuse un lien dès son expiration. Fenêtre Tester (« Valable 10 minutes, jusqu'à 17:42 ») et aide
  mises à jour.
- **Logos complets dans le lecteur** : en haut de la page d'accueil, en petit (30 px de haut), le logo Sonar
  (« no code • just flow ») ou AiR au lieu de leur icône ; le template standard garde son icône.
- **Région S3** : la valeur « garage » écrite d'office par les versions d'avant n'est plus affichée (vide revient au
  même : le serveur prend « garage »). Elle n'est pas obligatoire.
- **Vérifié** (lecteur construit en local) : logos Sonar et AiR en haut de la page d'accueil ; en ligne, 0.25.0 :
  vérifications au vert (eslint, tsc, 39 tests). **Non vérifié** : un vrai lien de test de 10 minutes (il faut la clé).

## 0.25.0 — 2026-11-22

Retours de Rudy (photo, éditeur, publication).

- **Photo à la taille maximale**, comme Punchlines : côté long de 4032 px (16 millions de pixels au plus), quel que
  soit l'appareil. Sur iPhone, où le navigateur ne donne pas le capteur photo, l'image de la caméra est agrandie et
  les objets rendus à cette taille restent nets (avant : la taille de l'écran, 1170 × 2097).
- **QR code en SVG** : bouton de téléchargement à côté de chaque lien de la fenêtre Publier (page de scan, lien direct
  du projet), et nouvelle section **Page de scan** sur l'accueil (lien, QR code, téléchargement) une fois la
  publication réglée. Vectoriel : net à toutes les tailles pour l'impression.
- **Template du lecteur = template de l'éditeur qui a créé le projet** : le projet le garde (`template` dans le
  fichier `.ar` ; un ancien projet prend celui de l'éditeur qui l'ouvre le premier). Sa page publiée et ses liens de
  test sont à ces couleurs, même publiés depuis un autre template ; la page de scan garde celui de l'éditeur qui
  publie. 1 nouveau test.
- **Bouton « i » retiré** à côté d'Importer : les formats sont dans l'aide (bouton ? juste à côté), page Ajouter du
  contenu et Problèmes fréquents mises à jour.
- **Textes** : « Enregistrer dans un dossier… » au lieu de « Copier dans un dossier… » (Exporter) ; « Un projet AR
  existant » sous Ouvrir un dossier.
- **Région S3 vide par défaut** (Réglages › Publication) au lieu de « garage » ; vide, le serveur utilise toujours
  « garage ». Des réglages déjà enregistrés gardent leur valeur.
- **Vérifié** (lecteur construit en local) : photo de 4032 × 3024 en vue 3D ; projet en Sonar → page en Sonar (fond
  noir, polices) ; en ligne, 0.24.0 : vérifications au vert (eslint, tsc, 38 tests). **Non vérifié** : photo sur un
  vrai iPhone ; fenêtres de l'éditeur à l'écran (pas de copie complète de l'éditeur ici).

## 0.24.0 — 2026-11-22

Retours de Rudy après l'essai sur iPhone (photo, vidéo, page d'accueil du lecteur).

- **Vidéo en 1080 × 1920 exactement** (1920 × 1080 en paysage) : avant, la taille suivait l'écran (1072 × 1920 sur
  iPhone) ; l'image est maintenant recadrée comme l'écran sur ce format.
- **Vidéo plus fluide** : la vidéo d'essai tournait à 15 images/s avec des saccades (rendu de 8th Wall grossi pendant
  le tournage). Le rendu garde sa taille, et chaque image dessinée est envoyée telle quelle à l'encodeur
  (`requestFrame`), sans doublon ni image sautée. À revérifier sur le téléphone.
- **Enregistrer dans Photos (iPhone)** : un navigateur ne peut pas ranger un fichier dans Photos lui-même ;
  **Enregistrer** ouvre la fenêtre de partage du téléphone, où « Enregistrer l'image » (ou « la vidéo ») la range dans
  Photos (comme Punchlines). Sur iPhone, le bouton Partager, qui faisait la même chose, n'est plus affiché. Ailleurs,
  Enregistrer télécharge le fichier.
- **↺ Recommencer** : une scène posée au sol, au mur ou sur un lieu est retirée, et le visiteur la repose là où il vise
  (avant, seuls les comportements repartaient : rien ne bougeait pour une scène sans animation). Image repère et vue 3D :
  la scène repart du début, comme avant.
- **Page d'accueil du lecteur** : icône du template en haut, au centre (cube pour le template standard, œil pour
  Sonar, icône d'Interface pour AiR) ; texte « Visez le sol et cliquez pour y poser la scène. » ; l'indication
  d'autorisation reste.
- **Mention 8th Wall réduite** à une ligne : « 8th Wall © 2026 Niantic Spatial, Inc. · Licence XR Engine, sans
  garantie », avec le lien vers la licence (le minimum demandé par la licence : auteur, copyright, licence, absence de
  garantie).
- **Sonar et AiR pendant l'expérience** : sélecteur Photo / Vidéo, fenêtre de la photo et boutons en capitales
  espacées, angles droits, comme l'éditeur ; le déclencheur reste rond.
- **Mur de phrases mis de côté** (demande de Rudy) : la tuile « Phrases » n'est plus dans les formes de départ, et sa
  section est retirée de l'aide. Tout le reste est gardé (`WALL_TILE` dans `ContentPanel.tsx`) ; un projet qui en
  contient un l'affiche toujours.
- **CHANGELOG en deux fichiers** : les versions 0.1 à 0.19 passent dans `CHANGELOG-0.1-0.19.md` ; la fenêtre
  Nouveautés lit les deux (`Changelog.tsx`), rien ne change à l'écran.
- **Vérifié** (lecteur construit en local, téléphone simulé) : page d'accueil dans les trois templates ; vidéo de
  1080 × 1920 en MP4 ; Recommencer retire la scène, toucher la repose ; en ligne, 0.23.1 : vérifications au vert (eslint,
  tsc, 38 tests). **Non vérifié** : fluidité et enregistrement dans Photos sur un vrai iPhone.

## 0.23.1 — 2026-11-22

- **Action « Prendre une photo » retirée** (demande de Rudy) : elle faisait doublon avec le déclencheur Photo / Vidéo
  du lecteur. On revient aux 16 actions (comportements, aide « Les 16 actions », assistant IA). Un projet qui l'utilisait s'ouvre toujours : elle devient une action « Attendre » de durée nulle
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
  image est recopiée dans la vidéo. Pas de son.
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
- **Lecteur** (`src/viewer/main.ts`) : suivi du sol 8th Wall (le canevas du moteur est recopié juste après son dessin,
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
