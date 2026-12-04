# Suivi du projet

État du projet, décisions prises avec Rudy et Oktopod, et ce qui reste à faire. À lire avant de reprendre le travail,
à tenir à jour à chaque étape importante. Le détail de chaque version est dans `CHANGELOG.md`.

Dernière mise à jour : 4 décembre 2026, version 0.50.7 (suivi resserré : l'historique est dans `CHANGELOG.md`).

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

## Où on en est (4 décembre 2026)

- **En ligne : 0.50.7** (Arbre : racines de vieil arbre au lieu des « tentacules », essai validé par Rudy sur la page
  d'essai ; pas encore vu sur téléphone). Dépôts propres, rien en attente d'envoi.
- Sol de l'Arbre qui clignotait par carrés sur iPhone : corrigé en 0.50.5 (le sol d'ombre n'inscrit plus sa
  profondeur), validé par Rudy sur téléphone.
- **Les six sculptures Punchlines sont faites et validées** : Cube, Tours, Tapis, Tropiques, Orbe, Arbre (détail
  plus bas). Lecteur : un seul bouton « Scènes » en bas à droite pendant l'expérience (0.50.2), rangée de scènes en
  bas dans la vue 3D sur ordinateur, sans bouton « Scènes » (0.50.6, validé par Rudy), liste « World » comme la page /ar de Punchlines (0.49.7).
- Photos du lecteur publiées sur Punchlines (pseudo, position, file d'attente hors ligne), validées sur iPhone ;
  vidéo avec les tours à 25 images/s depuis la 0.42.0.
- Le détail de chaque version est dans `CHANGELOG.md` (et `CHANGELOG-0.1-0.19.md` pour les premières).

## Décisions qui tiennent

- **Publication Sonar et AiR à la Artivive** (29 novembre) : un seul QR code, celui du lecteur du template, qui
  reconnaît les images de tous les projets du catalogue et liste les projets « World » ; filtre `?annee=` pour une
  exposition. Publié = listé (inscription automatique au catalogue). Pas de page de scan pour ces templates (Open AR
  la garde). Plugin WordPress « catalogue » 1.3.1 installé sur les deux sites. `.htaccess` (CORS, types 3D) déposé par
  l'appli sur une cible FTP qui n'en a pas ; CORS du CDN `cdn.nocode-editions.com/ar/` réparé par Oktopod (30 novembre).
- **Éditeur Sonar réservé par mot de passe** (0.44.14) : `node scripts/mot-de-passe.mjs sonar` (seule l'empreinte va
  dans le dépôt), session de 30 jours, `/deconnexion`. Lecteur, AiR et Open AR restent ouverts.
- **Quick Look en veille** (0.44.4, décision de Rudy) : bouton « Version simple » masqué partout ; `scene.usdz` est
  toujours fabriqué et publié, `SHOW_QUICKLOOK` dans `src/viewer/main.ts` pour le rallumer. Ne pas le proposer aux
  essais tant qu'il est en veille.
- **Photo sur iPhone à la taille du flux de 8th Wall** (0.30.18), comme Punchlines : demander la taille maximale à
  `takePhoto()` coupe la caméra. Pas de mise au point ni d'exposition dans Safari (Android seulement).
- **Réglage « Visite »** des scènes (0.31.0) : « Se déplacer autour » (8th Wall, par défaut) ou « Point de vue fixe ».
- **Poids des projets** (0.37.0) : alerte au-delà de 10 Mo par fichier, publication refusée au-delà de 25 Mo.
- **Pas de photo ni de vidéo dans la vue 3D sur ordinateur** (0.44.1). Idée de Rudy à garder : un décor derrière la
  scène dans la vue 3D ; photo et vidéo y seraient alors rouvertes.
- Le WordPress de nocode-editions.com a un cache (Souin) : le catalogue est lu sans cache (paramètre unique, plugin en
  `no-store`).

## En attente

- **Plugin okto.it** : géré par Oktopod (décision de Rudy, 30 novembre). Ne pas y toucher.
- **Quick Look** : en veille (voir plus haut), à rallumer seulement si Rudy le demande.
- Service « auth » toujours activé sur l'appli okto « ar » sans servir (remplacé par le mot de passe) : à faire
  désactiver par Oktopod si besoin.

## À faire ensuite (avec Rudy)

1. **Vrais dépôts sur le bucket S3 de Sonar**, pas à pas avec Rudy : il saisit lui-même la clé d'accès, la clé secrète
   et la clé de l'appli dans Réglages › Publication. On ne fait passer que les valeurs non secrètes (adresse S3, bucket,
   adresse publique) ; dossier `sonar/` dans le bucket. Ne jamais lire ni recopier le fichier `.env` de Punchlines.
   À vérifier à cette occasion : CORS du bucket, inscription automatique au catalogue (0.36), `projects.json` écrit.
2. **Essais sur iPhone** : suivi d'image, « Point de vue fixe », rendu d'AiR, QR code SVG imprimé, aperçu d'un lien
   partagé. (Mode Image, World, photo et vidéo essayés par Rudy le 30 novembre : tout marche.)
3. **Nombre d'images repères** : mesurer au-delà de combien d'images du catalogue la reconnaissance ralentit sur
   téléphone (avant une exposition).

(Projets « Test » et « test image » masqués du catalogue Sonar par Rudy, 4 décembre.)

## Sculptures Punchlines

- **Plugin « Punchlines »** (Sonar seulement, section du panneau Contenu) : un mur de phrases, **jamais saisies dans
  Sonar**, importées en direct de Punchlines (`/api/ar/punchlines`, avec leur tracé et leur écriture), en six
  dispositions : Cube (0.46), Tours (0.40), Tapis (0.43), Tropiques (0.45), Orbe (0.48), Arbre (0.49–0.50).
- **Un seul projet Sonar, 418zao1qy1**, une scène par sculpture : Tours 1, Tapis 5, Tropiques 7, Cube 9, Orbe 11,
  Arbre 13. Plus de projet « Sillages » séparé.
- **Page /ar de Punchlines** : lit l'ordre et les titres des scènes au catalogue (changer dans Sonar puis republier
  suffit) ; liens par `&sid=<id>` ; une scène n'apparaît que si son id est dans `MINIATURES` (arChoixMain.js).
  Les miniatures sont servies « immutable » : **changer leur `?v=`** (ar-choix.html et `MINIATURES`) à chaque
  miniature refaite (actuellement `?v=20261204e` pour l'Arbre, refaite avec les racines de la 0.50.7). Ancienne page 8th Wall archivée (repère Git
  `archive-ar-classique` de Punchlines).
- Arbre : forme au hasard à chaque ouverture, **ne jamais étirer le tronc**, racines courtes et torsadées de vieil
  arbre (jamais de fines racines en étoile : « tentacules ») ; « Phrases trop longues » en Branche
  maîtresse (par défaut) ou Boucle au sol.
- **Photos** : alimentent Punchlines comme aujourd'hui (`/api/ar-photos` : Sillages, Escales, Carte), réglage
  « Photos carrées » du projet.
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
