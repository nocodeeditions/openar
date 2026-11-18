# AR

Éditeur de scènes de réalité augmentée qui tourne dans le navigateur (PWA installable, utilisable hors ligne),
avec export WebAR à déposer sur son propre hébergement : les visiteurs ouvrent un lien ou un QR code, sans application.

Réécriture en TypeScript de « Studio AR » (prototype Rust/egui, conservé en local dans `ressources/`, hors git).
Les projets Studio AR (`project.json`, format `studio-ar/1`) s'ouvrent tels quels.

## Ce que fait la version 0.9

- **Projets** : dans un dossier de l'ordinateur (Chrome/Edge : `project.json` + `assets/`, médias lus sur le disque,
  sans serveur) ou dans le stockage du navigateur (Safari, Firefox). Enregistrement automatique, annuler/rétablir.
- **Scène** : formes de départ, texte, import .glb/.gltf (animations comprises), .png/.jpg, GIF/WebP animés (convertis
  en planche d'images), vidéos .webm/.mp4/.mov (deux versions possibles : WebM transparent + HEVC transparent pour
  iPhone), sons .mp3/.wav/.m4a/.ogg/.aac (bouton ou glisser-déposer), lecture automatique / en boucle / avec le son, poignées déplacer/pivoter/redimensionner, calques (visibilité, verrou), plusieurs scènes,
  4 ancrages (surface horizontale, verticale, image, géolocalisation).
- **Comportements** : déclencheur (Début, Appuyer, Entrer/Sortir de la zone de proximité) → actions en séquence ou
  « avec la précédente » (déplacer, rotation, redimensionner, faire tourner, rebond, orbite, afficher, masquer,
  attendre, déplacer vers, suivre, viser, lire le son, lire l'animation, ouvrir l'URL, changer la scène), répétition.
- **Aperçu** dans l'éditeur, avec le même moteur que la page publiée.
- **Diffusion** (bucket S3 comme Garage, ou FTP) : **Tester** (lien et QR code qui expirent), **Publier** (page de
  scan « Image / World » commune à tous les projets, lien direct en option), interrupteur **Publié** sur l'accueil.
- **Exporter** : dossier (`webar/` du projet ou autre) ou .zip, QR code de l'adresse publique.
  Page publiée : suivi d'image (scène ancrée sur une image, tous les téléphones), WebXR avec détection des surfaces
  (Android Chrome), Quick Look en AR native ou caméra + gyroscope (iPhone), vue 3D (ordinateur, ou `?vue3d`).

Pas encore : géolocalisation dans la page publiée (placée comme une surface), comportements dans Quick Look,
conversion automatique des vidéos (ProRes → HEVC/WebM), application native.

## Trois morceaux séparés

| Morceau | Où | Garde quoi |
|---|---|---|
| Éditeur | ce dépôt, servi par `server/main.ts` | rien côté serveur : les projets restent sur l'ordinateur, les réglages de diffusion dans le navigateur |
| Contenu publié | la **cible de diffusion** (bucket S3 ou serveur FTP) | `catalog.json`, `p/<id>/`, `t/<code>/`, `tests.json` |
| Page WebAR mobile | la même cible, à son adresse publique | `index.html` (page de scan), `viewer.js`, `chunks/` |

Le serveur de l'appli est **sans état** : `POST /api/target?op=check|read|put|remove` reçoit les réglages de la
cible (en-tête `x-ar-target`, JSON en base64url) et, pour un envoi, une archive .zip ; il dépose les fichiers puis
oublie tout. Il ne sert plus aucune page publiée. S3 : signature AWS v4 écrite à la main (`server/targets.ts`),
adresses path-style comme Garage les attend, région `garage` par défaut. FTP : client minimal en mode passif, FTPS
explicite (AUTH TLS) conseillé.

Disposition sur la cible (sous le dossier ou le préfixe choisi) :

```
index.html            page de scan (lecteur, <meta name="ar-page" content="scan">)
viewer.js, chunks/    lecteur, redéposé quand la version de l'appli change (catalog.json → runtime)
catalog.json          projets publiés : nom, aperçu, scène World, images repères, published, source
p/<id>/               un projet : index.html (ar-page=project), scene.json, scene.usdz, thumb.jpg, assets/
t/<code>/             un test : index.html (ar-page=test, ar-expires), scene.json, assets/
tests.json            tests en cours ; les expirés sont effacés à l'envoi d'un test suivant
```

**Garage** : le bucket doit être servi en site web (`garage bucket website --allow <bucket>`, document d'index
`index.html`) derrière une adresse **https** : c'est l'« adresse publique » à renseigner dans Diffusion. Pas besoin
de CORS : l'éditeur passe par le serveur de l'appli.

Variables du serveur : `AR_TEST_KEY` (clé du relais, demandée dans Diffusion ; sans elle rien n'est relayé),
`PORT` (défaut 3000). Plus de volume persistant. Essai en local :

```sh
npm run build && AR_TEST_KEY=essai npm start
```

## Développement

```sh
npm install
npm run dev        # construit le lecteur (public/runtime/) puis lance Vite
npm run check      # eslint + tsc + vitest
npm run build      # dist/ : appli + service worker + lecteur WebAR
```

Node 22+. Pas de Prettier : écrire dans le style des lignes voisines.

## Organisation

```
src/core/      modèle de données (format project.json), moteur de comportements, objets three.js — partagés
src/viewer/    lecteur WebAR exporté (construit à part par vite.viewer.config.ts → public/runtime/)
src/editor/    interface React de l'éditeur, vue 3D (viewport.ts), état + historique (state.ts)
src/storage/   couche fichiers : ProjectStore (dossier local ou OPFS) ; une version Tauri n'aura qu'à en fournir une autre
src/export/    export WebAR (dossier ou .zip, QR code, Quick Look .usdz), diffusion (target.ts, publish.ts)
src/vendor/    MindAR compilé (suivi d'image, MIT) : pas installable par npm, voir CHANGELOG 0.3.0
server/        serveur sans état : éditeur + relais de diffusion S3/FTP
```

## Vidéos à fond transparent

| Navigateur du visiteur | Fichier lu |
|---|---|
| Chrome, Edge, Firefox, Android | version principale : WebM VP9 avec transparence |
| Safari, et tout navigateur sur iPhone/iPad | version iPhone : HEVC avec transparence (.mov), sinon la principale |

Un .mov ProRes 4444 ne se lit dans aucun navigateur : l'exporter en HEVC avec transparence (Final Cut, After Effects,
Compressor) et en WebM. Conseillé : 10 Mo par vidéo, 1080p au plus, 30 Mo pour toute l'expérience.

## Hébergement de l'export

Le dossier exporté est statique (`index.html`, `viewer.js`, `scene.json`, `assets/`, `qrcode.png`). Il doit être servi
en **HTTPS** (la caméra et WebXR l'exigent). Ouvrir `index.html` directement depuis le disque ne marche pas.
