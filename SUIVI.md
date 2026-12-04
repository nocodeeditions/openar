# Suivi du projet

État du projet, décisions prises avec Rudy et Oktopod, et ce qui reste à faire. À lire avant de reprendre le travail,
à tenir à jour à chaque étape importante. Le détail de chaque version est dans `CHANGELOG.md`.

Dernière mise à jour : 4 décembre 2026, version 0.50.2.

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
  template avec `?template=ar|air|okto` (Sonar n'y est plus accessible depuis la 0.39.0 : réservé à son adresse).

## Fait récemment

- 0.50.2 (4 décembre) : **bouton « Scènes »** dans le lecteur (demande de Rudy) : pendant l'expérience, un seul bouton
  en bas à droite, à hauteur du déclencheur ; un appui déplie la colonne des scènes, qui se replie dès qu'une scène est
  choisie (ou au second appui). La vue 3D sur ordinateur garde sa rangée en bas. **En ligne et validé sur téléphone par
  Rudy le 4 décembre.**
- **Miniature de l'Arbre refaite** à la version 0.50 (arbre n° 20, cadrage d'ouverture, Punchlines 3f350ae), en ligne
  le 4 décembre. Les miniatures de /ar sont servies « immutable » (un an de cache) : les téléphones gardaient les
  anciennes. Elles portent maintenant `?v=20261204` (ar-choix.html et `MINIATURES` d'arChoixMain.js) : **changer ce
  numéro à chaque miniature refaite.**
- 0.50.1 : arbre, phrases couchées au sol (Boucle au sol) en formes au hasard : droite, ondulée, arc, S, boucle.
- La liste « World » de la 0.49.7 (Retour à gauche, titre centré) est en ligne depuis le 4 décembre à 7 h.
- **Mise en ligne bloquée le 3 décembre au soir** : sur okto, les constructions de la 0.49.7 et des quatre envois
  suivants (tapis à 8 m, deux mises à jour du suivi, 0.50.0) ont échoué sans journal d'erreur, alors que le build
  passe sur un clone propre (eslint, tsc, 112 tests). Le site est resté en 0.49.6. Panne d'okto (l'appli
  punchlines échouait en même temps) : un commit vide envoyé le 4 décembre à 7 h a été construit, **0.50.0 en
  ligne** (check.txt : eslint, tsc, tests à 0).
- 0.50.0 : arbre, réglage **« Phrases trop longues »** (Branche maîtresse par défaut, ou Boucle au sol), au choix
  dans l'éditeur. Vue 3D : tapis ouvert à 8 m (au lieu de 7 m).
- 0.49.6 et 0.49.3 (cartel) : **cartel du lecteur** à la largeur de sa miniature, mêmes marges tout autour, longue
  description qui défile. 0.49.4 : vue 3D, **même cadrage à l'ouverture** pour toutes les scènes (Tours un peu plus
  loin), tapis toujours ouvert du côté où il se lit.
- **Arbre terminé et validé par Rudy le 3 décembre** : scène 13 « Arbre » du projet 418zao1qy1 publiée, tuile en
  ligne sur /ar. Les six sculptures Punchlines sont faites : Cube, Tours, Tapis, Tropiques, Orbe, Arbre.
- 0.49.7 : **liste « World » du lecteur Sonar comme la page /ar de Punchlines** (vignettes carrées bordées, titres en
  capitales, grille centrée de 180–220 px, 2 par ligne sur téléphone), prête pour beaucoup de projets.
- 0.49.1 : menu des scènes du lecteur **en colonne à droite** pendant l'expérience (choix de Rudy : à portée du
  pouce ; défile au-delà de l'écran, fondu, curseur d'exposition à gauche) ; la vue 3D garde la rangée en bas.
  Lecture de scene.json réessayée deux fois, puis « Connexion impossible » + Réessayer (au lieu de « n'est plus en
  ligne » sur une coupure passagère). Validé sur téléphone par Rudy (3 décembre).
- 0.49.0 : **Arbre** (demande de Rudy du 3 décembre, d'après un arbre bleuté d'une vidéo YouTube ; essai validé :
  https://claude.ai/artifact/NCa21WK1msie3dXmd3smhm) : disposition « Arbre » du mur de phrases, tuile « Arbre » du
  plugin Punchlines (1.2.0), `src/core/tree.ts`. Choix de Rudy : arbre fantôme translucide bleuté, tronc torsadé et
  biscornu, pied large façon bonsaï, racines simples (les racines « tentacules » ont été refusées), **une forme au
  hasard à chaque ouverture**, pas de décor ni de rubans, posé à plat au sol. Chaque phrase pend en **bande verticale
  entière** (jamais coupée en lignes, longueurs différentes voulues), texte de 5 cm, **animée comme sur Punchlines**
  (texte et rectangles des capitales en sens opposés) ; à l'ouverture, elles se **déroulent** une à une (0,25 s), sans
  rouleau ; une phrase ajoutée se déroule (sans message), une phrase effacée **tombe** tout droit (validé par Rudy).
  Scène « Arbre » (id 13) publiée et validée par Rudy le 3 décembre. Miniature faite le 3 décembre (Punchlines
  f75cf5b : `assets/images/ar/ar-arbre.webp`, arbre n° 20 en plongée sur fond blanc, scène 13 dans `MINIATURES`).
  Texte passé à 10 cm par Rudy : tronc étiré (0.49.2) refusé, branches hautes nues (0.49.3) jugées « antennes » ;
  0.50.0 : réglage « Phrases trop longues » (Branche maîtresse par défaut, ou Boucle au sol), Rudy aime les deux.
- **Orbe terminée et validée par Rudy le 3 décembre** : scène 11 « Orbe » du projet 418zao1qy1 publiée ; miniature
  `assets/images/ar/ar-orbe.webp` de Punchlines (vue 3D en plongée sur fond noir et grille blanche, seule tuile non
  blanche, gardée ainsi), scène 11 dans `MINIATURES` : tuile « Orbe » en ligne sur /ar (Cube, Tropiques, Orbe, Tapis,
  Tours ; 4 par ligne sur ordinateur, gardé ainsi).
- 0.48.2 : présence de l'orbe **réglable dans l'éditeur** (particules, sphère sombre, halo), réglages de Rudy par défaut.
- 0.48.1 : **orbe plus présente** (réglages de Rudy sur la page d'essai https://claude.ai/artifact/NtPAWjYLLpb3L7eUFiYdbc) :
  sphère sombre intérieure, halo, particules plus grosses, lumineuses aussi sur la caméra ; vue 3D sur fond noir avec
  grille blanche pour une scène avec orbe ; pas d'ombre. Validé par Rudy.
- 0.48.0 : **Orbe** (décision de Rudy du 3 décembre : l'orbe chromatique de Sillages seul, sans points ni tracés, dans
  une scène du projet Punchlines, plus de projet « Sillages » séparé) : disposition « Orbe » du mur de phrases, tuile
  « Orbe » du plugin Punchlines. Territoires colorés par écriture, en direct. Couleurs pleines sur la caméra et sur le
  fond blanc de la vue 3D, lumineuses sur fond sombre (remplacé en 0.48.1 : lumineuses aussi sur
  la caméra). Punchlines envoie l'écriture de chaque phrase (`script` dans `/api/ar/punchlines`, en ligne).
- 0.47.1 : éditeur, **cadrage d'ouverture sur toute la scène** (et au changement de scène).
- 0.47.0 : **ordre des scènes par glisser-déposer** des onglets (tous les templates ; appui long au doigt ; Alt + ← / →).
  Lecteur : `&sid=<identifiant de scène>`, stable quand on change l'ordre ou le nom. La page /ar de Punchlines lit
  l'ordre et les titres des scènes du projet 418zao1qy1 au catalogue (choix (a) de Rudy : une scène sans miniature
  sur Punchlines n'y apparaît pas) : **changer l'ordre ou un titre dans Sonar, puis republier, suffit**.
- 0.46.0 : **Cube** (demande de Rudy du 3 décembre, essai validé : passage « Vague », durée réglable) : les 4 tours
  arrêtées à 3 m, une sélection d'environ 115 phrases qui change toutes les 20 s, mise à jour en direct. Tuile « Cube »
  du plugin Punchlines. Tours : ouverture en vague. **À faire par Rudy** : ajouter une scène 4 « Cube » au projet
  418zao1qy1 (tuile Cube) et republier (garder l'ordre Tours, Tapis, Tropiques), l'essayer sur téléphone. **Ensuite** :
  ~~miniature~~ faite le 3 décembre (`assets/images/ar/ar-cube.webp` de Punchlines, scène 9 dans `MINIATURES`) : tuile
  « Cube » en ligne sur /ar ; tuiles sur une ligne sur ordinateur quel que soit leur nombre.
- 0.45.6 : une carte de la liste « World » du lecteur ouvre la page du projet (`?p=`), comme les liens du site
  Punchlines (menu des scènes, retour, photos). Projet « Test » (et « test image ») encore au catalogue Sonar : fichiers
  toujours en ligne ; à masquer par Rudy (bouton Catalogue, compte administrateur WordPress).
- 0.45.0 : **Tropiques** (la sphère, validée par Rudy sur une page d'essai) : phrases en briques sur la bande entre
  les tropiques d'une sphère invisible, hauteur des phrases ajustée pour que toutes tiennent ; diamètre 2,5 m, 50 cm
  du sol, rotation 1,2 tr/min, réglables. Tuile « Tropiques » du plugin Punchlines. Scène 3 « Tropiques » du
  projet 418zao1qy1 publiée par Rudy ; page /ar de Punchlines : Tours, Tapis, Tropiques seulement, miniatures en
  plongée sur fond blanc (Arbre et Orbe retirés jusqu'à ce qu'ils soient faits, 0.45.1).
- 0.44.13 : **aperçu du projet dans les messageries** : un lien `/lecteur/?p=<id>` montre le titre et la miniature
  du projet (demandés au catalogue par le serveur), pour tout template qui a un catalogue (demande de Rudy).
- 0.44.14 : **éditeur Sonar réservé par mot de passe** (décision du 2 décembre ; Oktopod : pas d'authentification
  okto.it pour une appli pour l'instant). Rudy règle le mot de passe avec `node scripts/mot-de-passe.mjs sonar` (seule
  l'empreinte va dans le dépôt). Session de 30 jours, `/deconnexion`. Lecteur et tests publics, AiR et Open AR ouverts.
  Le service « auth » reste activé sur l'appli okto « ar » sans servir : à faire désactiver par Oktopod si besoin.
- 0.44.4 : bouton « Version simple (Quick Look) » masqué partout (décision de Rudy) ; `scene.usdz` toujours
  publié, `SHOW_QUICKLOOK` dans `src/viewer/main.ts` pour le rallumer.
- 0.44.1 : « ‹ Sonar » au lieu de « ‹ Accueil » ; un seul retour dans un projet qui a le sien ; pas de photo/vidéo
  dans la vue 3D sur ordinateur. **Idée de Rudy à garder** : un monde virtuel (décor) derrière la scène dans la vue
  3D ; la photo et la vidéo y seraient alors rouvertes (réglage de projet).
- Page de choix des sculptures en ligne sur punchlines.nocode-editions.com/ar (projet Sonar 418zao1qy1, scène 1
  Tours, scène 2 Tapis : garder cet ordre). Ancienne page AR à /ar-classique, sans lien, à retirer après validation.
- 0.44.0 : `&scene=` dans l'adresse du lecteur, menu des scènes, bouton de retour vers un site (plugin Punchlines :
  « ‹ Punchlines » vers /ar). Pour la page de choix des sculptures sur Punchlines (décidée avec Rudy le 2 décembre).
- 0.43.0 : **tapis de punchlines** (réglages de Rudy : 15 cm, 7,5 m, brique max 10×, bords ± 1 m, toutes les
  phrases au hasard, bord à bord ; nouvelles phrases en direct au bout du tapis). Vidéo avec les tours : 25 images/s
  depuis la 0.42.0 (7 avant), validé par Rudy. À venir : page de choix des modes sur Punchlines (Tours, Sphère,
  Arbre, Tapis, Orbe), sphère, arbre, orbe.
- 0.42.0 : **mur de phrases animé par la carte graphique** (shader) : chaque phrase envoyée une fois, deux
  décalages par image. Vidéo iPhone avec les tours mesurée à 7 images/s avant ; à réessayer (`&debug` montre les
  images/s pendant qu'on filme). Photos validées sur iPhone par Rudy (0.41.2).
- 0.41.2 : viseur carré (premier appui : le carré ; second : la photo) dans tout projet aux photos carrées.
- 0.41.1 : **photo noire puis scène abîmée sur iPhone** avec les tours (photo carrée) : manque de mémoire graphique.
  Rendu des objets de la photo limité à 3 millions de pixels ; rechargement de la scène si le contexte WebGL est
  perdu. À réessayer sur iPhone.
- 0.41.0 : **photos** (demandes de Rudy, 2 décembre) : réglage « Photos carrées » pour tous les projets (Propriétés ›
  Projet, désactivé par défaut) ; publication d'une photo sur un site posée par un plugin (pseudo, position si le
  visiteur l'accepte, file d'attente sans réseau). Le plugin Punchlines l'active vers `/api/ar-photos` (carte,
  Sillages, Escales), d'office à l'ajout des premières tours. Côté Punchlines : envoi accepté depuis le lecteur Sonar
  seulement. Les tours fonctionnent sur téléphone (essai de Rudy du 2 décembre) ; **vidéo saccadée** avec les tours, à
  mesurer ensuite (piste : 290 bandes redessinées à chaque image + copie de l'écran pour la vidéo).
- 0.40.0 : **plugin Punchlines** (décisions de Rudy, 1er décembre) : section « Punchlines » du panneau Contenu, tuile
  « Tours » (4 tours comme la page AR de Punchlines). **Les phrases ne se saisissent pas dans Sonar**, elles sont
  seulement importées en direct de Punchlines (champ `provider` du mur), **avec leur tracé** calculé par Punchlines
  (police No Futura, rectangles inversés de toutes les écritures). Rectangles en mouvement inverse de la phrase, comme
  Punchlines (tous les murs). Nouvelle sorte de plugin « Contenu » dans le SDK. Côté Punchlines : `/api/ar/punchlines`
  (texte et tracé), `/api/ar/events` (nom + id). Vérifié dans Chrome en local. **Pas encore essayé sur téléphone** ;
  Punchlines doit être mis en ligne d'abord.
- 0.39.1 : **protection de Sonar suspendue** : le service « auth » d'okto.it répond 503 (« Service momentanément
  indisponible ») depuis le 1er décembre, 17 h 42 ; Rudy ne pouvait plus entrer. Panne signalée à Oktopod par Rudy.
  **Remplacé par le mot de passe de la 0.44.14** (connexion par code okto.it abandonnée).
- 0.39.0 : **éditeur Sonar réservé à Rudy** (décision du 1er décembre) : connexion par code d'okto.it (service « auth »
  de l'appli, adresse autorisée : celle de Rudy, session de 30 jours ; la liste se change sur okto.it, pas dans le
  code). Lecteur `/lecteur/` et liens `/test/` publics ; AiR (étudiants, collègues) et Open AR restent ouverts. Sonar
  n'est plus accessible par `?template=` ailleurs. Vérifié en local (chaque adresse, jeton valide et falsifié).
- 0.38.1 : mention No code (logo, phrase, lien www.nocode-editions.com) au bas de l'accueil de l'éditeur Open AR et de
  la page de scan des zones de dépôt Open AR (demande de Rudy). Vérifié en local (captures 390 et 1440 px) ; les zones
  la reçoivent à leur prochaine publication.
- 0.38.0 : ménage de fin de développement : tailles en Ko sous 1 Mo, liste des projets de la cible renommée
  `projects.json` (ancien `catalog.json` encore lu), plugin Catalogue 1.3.1 réinstallé par Rudy sur les deux sites (30 novembre).
  Confirmé le 30 novembre : plugin 1.3.0 installé sur les deux sites, CORS du CDN réparé par Oktopod, adresses reliées
  (cadenas sur AiR, Sonar ouvre sur Sonar), openar.nocode-editions.com réservé à Open AR (0.37.1, Oktopod).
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

- **Plugin okto.it** : géré par Oktopod (décision de Rudy, 30 novembre). Ne pas y toucher.

## À faire ensuite (avec Rudy)

1. **Vrais dépôts sur le bucket S3 de Sonar**, pas à pas avec Rudy : il saisit lui-même la clé d'accès, la clé secrète
   et la clé de l'appli dans Réglages › Publication. On ne fait passer que les valeurs non secrètes (adresse S3, bucket,
   adresse publique) ; dossier `sonar/` dans le bucket. Ne jamais lire ni recopier le fichier `.env` de Punchlines.
   À vérifier à cette occasion : CORS du bucket, inscription automatique au catalogue (0.36), `projects.json` écrit.
2. **Essais sur iPhone** : Quick Look, suivi d'image, « Point de vue fixe », rendu d'AiR, QR code SVG imprimé, aperçu
   d'un lien partagé. (Mode Image, World, photo et vidéo essayés par Rudy le 30 novembre : tout marche.)
3. **Nombre d'images repères** : mesurer au-delà de combien d'images du catalogue la reconnaissance ralentit sur
   téléphone (avant une exposition).

## Sculptures Punchlines (décidé avec Rudy le 1er décembre)

- Plugin « Punchlines » (Sonar seulement) : deux contenus. **Phrases** : un seul objet (mur de phrases) en trois
  dispositions, tours, sphère, arbre (Tropiques en 0.45.0, Arbre en 0.49.0). **Orbe chromatique** de
  la page Sillages : **changé le 3 décembre** (Rudy) : l'orbe seul, sans points, tracés ni leurs interactions, couleurs
  en direct, dans une scène du projet Punchlines (disposition « Orbe » du mur de phrases, 0.48.0).
- ~~Deux projets publiés dans le lecteur Sonar : « Punchlines » et « Sillages » (l'orbe)~~ : un seul projet Punchlines
  (décision du 3 décembre), une scène par sculpture, orbe compris.
- **Photos** : doivent alimenter Punchlines exactement comme aujourd'hui (pseudo, géolocalisation, `/api/ar-photos`,
  visibles dans Sillages, Escales et la Carte), que le visiteur vienne de Sonar ou de Punchlines. Fait en 0.41.0
  (réglage `photos` du projet, carrées comme Punchlines).
- Tours essayées sur téléphone par Rudy le 2 décembre : « nickel ». Prochaine étape : fluidité de la vidéo.
- Punchlines (appli okto « punchlines ») : ne la modifier qu'avec l'accord de Rudy.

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
