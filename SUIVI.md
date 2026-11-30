# Suivi du projet

État du projet, décisions prises avec Rudy et Oktopod, et ce qui reste à faire. À lire avant de reprendre le travail,
à tenir à jour à chaque étape importante. Le détail de chaque version est dans `CHANGELOG.md`.

Dernière mise à jour : 30 novembre 2026, version 0.37.0.

## Ce qu'est l'appli

- **Éditeur de réalité augmentée**, en PWA hybride : utilisé **en ligne, dans Chrome**. Chrome lui permet aussi de
  travailler hors ligne, avec les projets dans des dossiers de l'ordinateur (API File System Access, Chrome et Edge
  seulement). **Il n'y aura pas d'extraction en logiciel Mac/PC** (décision du 24 novembre 2026, qui remplace l'ancien
  projet Electron/Tauri).
- **Deux adresses** :
  - `https://air.interface-media.com` : **AiR seulement** (étudiants et enseignants MMI). Les autres templates ont un
    cadenas dans Réglages › Templates (`"hostOnly": true` dans `themes/air/theme.json`).
  - `https://sonar.nocode-editions.com` : ouvre sur **Sonar**, et **tous les templates** restent accessibles
    (`"hostOnly": false` dans `themes/sonar/theme.json`).
  - Les autres templates : **Open AR** (`themes/ar`, template par défaut, ouvert : chacun publie sur son hébergement, avec
    une page de scan par cible ; nom choisi par Rudy le 29 novembre, ex-« Standard ») et Okto.it (`themes/okto`, fait par
    Oktopod, qui prévoit de lui donner un catalogue).
- Adresse technique actuelle : `https://zsv8zxxe.app.okto.page` (appli okto « ar », espace NoCode). On y choisit le
  template avec `?template=ar|sonar|air|okto`.

## Fait récemment

- 0.37.0 : **poids des projets limité** (`src/export/weight.ts`) : alerte à l'import au-delà de 10 Mo par fichier,
  publication refusée au-delà de 25 Mo par projet (y compris plugin okto.it), alerte dans Tester ; aide mise à jour.
  Seuils choisis avec Rudy le 30 novembre.
- 0.36.9 : version centrée sur l'accueil du lecteur. **Testé par Rudy sur téléphone (lecteur installé) le 30 novembre :
  tout marche**, mode Image, World, photo et vidéo. Le modèle de 48 Mo du projet « Test » donnait un écran noir : Rudy
  l'a retiré. Poids limité en 0.37.0.
- 0.36.8 : « Recommencer » en icône (barre sur une ligne sur téléphone), espaces insécables dans les messages, retour à
  l'accueil du lecteur depuis un projet ouvert par `?p=`. Tout est dans le cœur du lecteur : vérifié en Sonar, AiR, Okto et
  Open AR (captures à 390 px). Reste côté contenu : miniature et modèle de 48 Mo du projet « Test » ; à vérifier sur
  téléphone : œuvre reconnue en mode Image, écran photo/vidéo.
- 0.36.7 : boutons Image / World de l'accueil du lecteur avec une icône (image, globe), sans compteur, et « une œuvre imprimée » dans la consigne (demandes de Rudy).
- 0.36.6 : **revue du lecteur Sonar écran par écran** (captures à 390 px) : boutons en Jost, plus de « SONAR » en double
  sur l'accueil du lecteur, « i » de la barre en minuscule, message d'échec du mode Image selon la vraie cause,
  « touchez » au lieu de « cliquez ». Constaté le 30 novembre au matin : le CDN n'envoie toujours pas CORS.
- 0.36.2 : **lecteur installable comme une appli** (manifeste de `/lecteur/`), nom « Sonar » / « AiR », icônes du
  lecteur (œil blanc sur noir, marge 20 % ; logo AiR ambre sur #120a1a), icône Open AR en formes pleines (la construction échouait). 0.36.4 : icône du
  lecteur AiR = le « i » seul (ambre sur #120a1a), choix de Rudy ; 0.36.5 : même marge que l'œil de Sonar (20 %).

- 0.27 : **cartel** du projet (titre, auteurs et Instagram, année, promo MMI1/2/3 en AiR, site, description, crédits,
  accord de publication), bouton « i » du lecteur.
- 0.28 : **miniature** du projet (vue 3D, image cible ou image importée ; 4:3 ou carrée), bouton « Images » de la page
  de scan.
- 0.29.0 et 0.29.1 (Oktopod) : cœur séparé des thèmes et des plugins (`themes/<id>/`, `plugins/<id>/`), template
  Okto.it, plugin de publication okto.it.
- 0.29.2 : logo Sonar de l'éditeur réduit au mot SONAR. 0.29.3 : gris plus clairs pour Sonar et AiR.
- 0.30.0 : templates selon l'adresse (réglage `hostOnly`).
- 0.30.3 : template affiché sur les cartes du dashboard (`RecentProject.template`) ; scroll iOS corrigé dans l'éditeur
  (`body { position: fixed }` + `interactive-widget=resizes-content`).
- 0.30.14 : **photo du capteur en HD sur iPhone** (lecteur). Il n'y avait pas d'exclusion d'iOS : la photo de
  `takePhoto()` était décodée par `createImageBitmap`, qui ignore l'orientation EXIF sur iPhone ; elle paraissait
  tournée par rapport à la vidéo et le lecteur reprenait l'image de la vidéo agrandie. Décodée maintenant par `<img>`
  (comme Punchlines), cadrage de l'écran gardé (choix de Rudy). Ajouts repris de Punchlines : mise au point au toucher,
  curseur d'exposition, position GPS (seulement si la localisation est déjà autorisée) et date écrites dans l'EXIF du fichier JPEG, rien n'est envoyé (`src/viewer/exif.ts`). Réglages repris de Punchlines, rien de plus : pas de lien avec la carte de Punchlines. Vidéo inchangée
  (choix de Rudy). **À essayer sur iPhone et Android.**
- 0.30.15-16 : version affichée sur l'accueil du lecteur, diagnostic `?debug`. Constaté sur iPhone (Safari) :
  `takePhoto()` rend la taille du flux de 8th Wall (768 × 1024) si on ne demande pas la taille maximale
  (`getPhotoCapabilities`) ; pas de `focusMode` ni d'`exposureCompensation` dans Safari : mise au point et exposition
  impossibles sur iPhone (Android seulement).
- 0.30.17 : **ne pas demander la taille maximale à `takePhoto()` sur la piste de 8th Wall** : sur iPhone, ça coupe
  la caméra (« Track has ended »). Retour à `takePhoto()` sans réglage. Essai sur une copie de la piste avec
  `?debug&photohd` : la copie coupe aussi la caméra (« UnknownError »).
- 0.30.18 : **décision (Rudy) : photo à la taille du flux de 8th Wall sur iPhone** (768 × 1024 agrandie), comme
  Punchlines, dont les photos iPhone sont aussi agrandies. Écarté : arrêter 8th Wall le temps d'une photo HD (le
  suivi du sol repartirait de zéro). Essai `photohd` retiré, diagnostic `?debug` gardé.
- 0.31.0 : **réglage « Visite » des scènes** (décision de Rudy) : « Se déplacer autour » (8th Wall, par défaut) ou
  « Point de vue fixe » (caméra + gyroscope sur tous les téléphones, comme avant la 0.11 : plus stable, mais on ne
  tourne pas autour). Dans Propriétés de la scène, rappelé dans Publier. La scène où commence la visite décide.
  Rappel : depuis la 0.23, 8th Wall passe avant WebXR sur Android aussi (photos et vidéos). **À essayer sur iPhone.**

- 0.32.0 : **lecteur unique par template** (`/lecteur/`, au template de l'adresse) et **en-tête de `scene.json`**
  (format, version, template : `src/core/scene-doc.ts`). Le lecteur ouvre un projet de son template où qu'il soit
  hébergé (CORS obligatoire chez l'hébergeur) ; pour l'instant par `?src=<dossier du projet>`, en attendant l'annuaire.

- 0.33.0 : **catalogue** : spécification (`docs/catalogue.md`), plugin WordPress (`wordpress/ar-catalogue/`, essayé dans
  un WordPress Docker), champ `catalogue` de `theme.json`, lecteur `?p=<id>`, bouton « Demander à apparaître dans le
  catalogue » dans Publier. 0.33.1 : le plugin cohabite avec le « catalogue » déjà présent sur le WordPress de No code
  (identifiants `arcatalogue_`, API `ar-catalogue/v1`) ; dans les menus, il s'appelle Sonar ou AiR (nom réglé).

- 0.34.0 : **accueil › Catalogue** (projets en ligne du template) et **administration du catalogue depuis l'éditeur**,
  réservée au compte choisi dans le plugin (1.1.0), avec un mot de passe d'application WordPress. Plugin 1.1.0
  installé par Rudy sur les deux WordPress ; connexion depuis l'accueil de l'éditeur vérifiée par Rudy (29 novembre).
- 29 novembre : **premier projet au catalogue Sonar**, publié par FTP sur `https://cdn.nocode-editions.com/ar/`
  (serveur openresty) avec un `.htaccess` déposé par Rudy dans `ar/` (`Header set Access-Control-Allow-Origin "*"`) :
  demande acceptée, projet visible dans WordPress et dans le lecteur Sonar (`?p=`). Puis « Test » avec un modèle
  `.glb` et « test image » (suivi d'image) : tout se lit depuis le lecteur avec CORS et les bons types
  (`model/gltf-binary`, `model/vnd.usdz+zip` grâce aux `AddType` du `.htaccess`). Reste à essayer : Quick Look et le
  suivi d'image sur un vrai iPhone. Le `.htaccess` est expliqué dans Aide › Publier (0.34.1).
- 0.34.1 : le WordPress de nocode-editions.com a un **cache (Souin) devant lui** : il gardait les réponses du
  catalogue (liste périmée). Corrigé par un paramètre unique côté éditeur et lecteur, et par le **plugin 1.1.1**
  (`no-store`).
- 0.34.2 : pastille verte ou rouge (avec le mot) pour l'état des projets, dans Accueil › Catalogue et dans le
  **plugin 1.1.2** : **à réinstaller sur les deux sites** (il contient aussi le correctif du cache de la 1.1.1).
- 0.35.0 : **AiR aux couleurs d'interface-media.com** (décision de Rudy, 29 novembre : piste A, « Nuit Interface ») :
  fond violacé, ambre pour l'action, angles arrondis (Sonar garde ses angles droits : sa règle exclut AiR), titres en
  Unbounded (Sequel, la police du site, est payante), vue 3D sur le même fond violet. À regarder sur un téléphone.

- 0.36.0 : **publication de Sonar et AiR à la Artivive** (décisions de Rudy, 29 novembre) : un seul QR code, celui du
  lecteur du template, qui reconnaît les images de tous les projets du catalogue (où qu'ils soient hébergés) et liste
  les projets « World » ; filtre `?annee=` pour une exposition. Publié = listé : l'éditeur inscrit le projet au catalogue
  à chaque publication (infos de référencement seulement), et le signale quand il est masqué ou dépublié. Lien du
  projet dans le lecteur et lien autonome en option, sans QR code. Plus de page de scan pour ces templates (elle reste
  déposée sur la cible : les autres templates s'en servent). `.htaccess` déposé par l'appli sur une cible FTP qui n'en
  a pas. Images repères en double refusées par le catalogue (le premier projet garde l'image). Page de scan réservée au
  template par défaut, renommé **Open AR** (plan B de Rudy). **Plugin 1.3.0 à réinstaller sur les deux sites.**
- 29 novembre, 21 h : **`https://cdn.nocode-editions.com/ar/` n'applique plus son `.htaccess`** (ni CORS ni `AddType` :
  `scene.usdz` en `application/octet-stream`), alors que le fichier est en place et inchangé. Ça marchait encore à
  19 h 57. Message envoyé par Rudy à Oktopod (l'hébergeur). Sans CORS, le catalogue marquera les projets « plus
  accessibles » à sa prochaine vérification.

## En attente

- **Oktopod relie les deux adresses** à l'appli « ar ». okto.it refuse les adresses personnalisées pour une appli avec
  serveur (`app_set_address`), et interface-media.com n'est pas un domaine de l'espace NoCode. Une fois reliées :
  vérifier le cadenas sur air.interface-media.com et l'ouverture sur Sonar à sonar.nocode-editions.com.
- **Plugin okto.it** : il crée aujourd'hui une appli okto **par projet**. Rudy a demandé à Oktopod (24 novembre) une
  seule appli par utilisateur, organisée comme la cible S3 (page de scan `index.html`, `catalog.json`, un projet par
  sous-dossier `p/<id>/`), avec une API okto.it de **mise à jour partielle** (ajouter, remplacer ou supprimer un
  sous-dossier ; 50 Mo par projet). Questions posées : coût d'une appli créée, limites de taille et de nombre de
  fichiers. Choix ouvert : une appli par utilisateur ou par espace (une par classe). **En attendant, ne pas publier avec
  ce plugin** (chaque essai créerait une appli).

## À faire ensuite (avec Rudy)

1. **Catalogue, un par template** : fait en 0.33 (voir `docs/catalogue.md`, `wordpress/README.md`). En service depuis la
   0.33.2 : Sonar `https://www.nocode-editions.com/wp-json/ar-catalogue/v1/`, AiR
   `https://www.interface-media.com/wp-json/ar-catalogue/v1/` (plugins installés par Rudy). Reste, avec Rudy : régler le
   CORS des hébergements (bucket S3 de Sonar) ; au premier vrai dépôt, vérifier l'inscription automatique (0.36) ;
   renommer en interne le `catalog.json` des cibles. Fait en 0.36 : le projet retient son identifiant au catalogue.
   Deux projets du catalogue avec la même image repère : refusé par le catalogue depuis le plugin 1.3.0. À mesurer :
   le nombre d'images au-delà duquel la reconnaissance ralentit sur téléphone.
2. **Admin de chaque catalogue** : dans WordPress (0.33) et depuis l'éditeur, réservée à Rudy (0.34). En attente
   (Rudy et Oktopod) : mettre en avant ? Décidé le 29 novembre : publié = listé, sans validation (l'administrateur
   masque ou retire après coup) ; plus de page de scan pour Sonar et AiR (0.36).
3. **Lecteur, un par template** : fait (0.32, `?p=` en 0.33).
4. **Vrais dépôts sur le bucket S3 de Sonar**, pas à pas avec Rudy : il saisit lui-même la clé d'accès, la clé secrète
   et la clé de l'appli dans Réglages › Publication. On ne fait passer que les valeurs non secrètes (adresse S3, bucket,
   adresse publique) ; dossier `sonar/` dans le bucket. Ne jamais lire ni recopier le fichier `.env` de Punchlines.
5. **Essais sur de vrais téléphones** (iPhone, Android) : suivi du sol, photo et vidéo, cartel et miniature, page de
   scan, QR code SVG imprimé, aperçu d'un lien partagé.
6. **Fin de développement** : retirer la clé de test de la fenêtre « Tester » (garder « Créer un lien de test » ; le
   serveur se protège par taille et nombre de liens) ; afficher la taille envoyée en Ko sous 1 Mo ; retirer les
   réglages du bucket de test.

## Mis de côté

- Punchlines (appli okto « punchlines », en lecture seule : demander à Rudy avant d'y toucher), mur de phrases (globe,
  arbre).

## Manière de travailler

- Répondre à Rudy en français. Ne rien coder quand il dit « ne code rien, dis-moi ».
- **Oktopod modifie aussi cette appli.** Avant chaque envoi : relire en ligne la version (`package.json`) et chaque
  fichier touché, partir de ces versions-là, ajouter l'entrée en tête du `CHANGELOG.md` en ligne. Un envoi remplace le
  fichier entier : partir d'une copie périmée effacerait le travail d'Oktopod.
- Chaque envoi : `package.json` et `CHANGELOG.md` mis à jour (règles d'`AGENTS.md`), avec ce qui a été vérifié et ce
  qui ne l'a pas été.
- Après un envoi : attendre la mise en ligne (environ 8 minutes) puis lire une seule fois `/check.txt` (eslint, tsc,
  tests). Ne pas interroger okto.page en boucle : trop de requêtes déclenchent une vérification humaine qui bloque le
  réseau.
- Ne jamais saisir de clé, de mot de passe ni de jeton à la place de Rudy. Ne rien publier ni relier une adresse sans
  son accord.
- Vérifier l'interface à 390 px et à 1440 px.
