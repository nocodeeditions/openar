# Suivi du projet

État du projet, décisions prises avec Rudy et Oktopod, et ce qui reste à faire. À lire avant de reprendre le travail,
à tenir à jour à chaque étape importante. Le détail de chaque version est dans `CHANGELOG.md`.

Dernière mise à jour : 29 novembre 2026, version 0.32.0.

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
  - Les autres templates : standard (`themes/ar`) et Okto.it (`themes/okto`, fait par Oktopod).
- Adresse technique actuelle : `https://zsv8zxxe.app.okto.page` (appli okto « ar », espace NoCode). On y choisit le
  template avec `?template=ar|sonar|air|okto`.

## Fait récemment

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

1. **Annuaire, un par template** (décisions du 29 novembre : il ne référence que les projets **accessibles**, vérifiés
   automatiquement : adresse en ligne, lecture autorisée depuis le lecteur (CORS), `scene.json` au bon template et dans
   un format connu, cartel avec les infos obligatoires et l'accord des auteurs ; le lecteur n'ouvre que ceux-là ;
   l'éditeur déclare le projet à l'annuaire à la publication ; adresse d'un projet : `/lecteur/?p=<id dans
   l'annuaire>`, qui remplacera `?src=`) : une **appli indépendante** qui sert d'intermédiaire entre l'éditeur, le serveur de
   dépôt (S3, FTP, okto, peu importe) et le lecteur. Hébergée sur okto.it : celle d'AiR sur les serveurs
   d'interface-media.com, celle de Sonar sur ceux de nocode-editions.com. Elle remplacera le `catalog.json` posé à côté
   des projets ; le cartel (`publicCard`, `src/core/card.ts`) et la miniature (`thumb.jpg`, image cible) sont déjà prêts
   pour elle.
2. **Page admin de chaque annuaire** sur les sites WordPress d'interface-media.com et de nocode-editions.com : un petit
   plugin WordPress qui appelle l'API de l'annuaire depuis le serveur (PHP), clé rangée dans WordPress, jamais dans le
   navigateur. L'annuaire reste la seule source des données. À décider : ce que fait l'admin (valider avant
   publication, masquer, supprimer, mettre en avant), qui y a accès (enseignants MMI pour AiR ?), qui installe le
   plugin sur les deux sites.
3. **Lecteur, un par template** : fait en 0.32 (`/lecteur/?src=`). Reste : l'adresse par projet via l'annuaire
   (`?p=`), retirer ou réserver `?src=` une fois l'annuaire là, régler le CORS du bucket S3 de Sonar.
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
