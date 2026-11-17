# AR

Éditeur de scènes de réalité augmentée qui tourne dans le navigateur (PWA installable, utilisable hors ligne),
avec export WebAR à déposer sur son propre hébergement : les visiteurs ouvrent un lien ou un QR code, sans application.

Réécriture en TypeScript de « Studio AR » (prototype Rust/egui, conservé en local dans `ressources/`, hors git).
Les projets Studio AR (`project.json`, format `studio-ar/1`) s'ouvrent tels quels.

## Ce que fait la version 0.4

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
- **Partager en WebAR** : export en dossier (`webar/` du projet ou autre) ou en .zip, QR code de l'adresse publique.
  Page publiée : suivi d'image (scène ancrée sur une image, tous les téléphones), WebXR avec détection des surfaces
  (Android Chrome), Quick Look en AR native ou caméra + gyroscope (iPhone), vue 3D (ordinateur, ou `?vue3d`).

Pas encore : géolocalisation dans la page publiée (placée comme une surface), comportements dans Quick Look,
conversion automatique des vidéos (ProRes → HEVC/WebM), publication directe chez Okto, version Tauri.

## Serveur et liens de test

`npm run build` construit aussi le serveur (`dist-server/main.js`), lancé par `npm start` (port 3000) : il sert
l'éditeur et les liens de test `/test/<code>/` (bouton « Tester » de l'éditeur, QR code valable 1 h à 7 jours).
Variables : `AR_TEST_KEY` (ou `AR_TEST_KEY` ; clé demandée dans l'éditeur, sans elle les tests sont coupés),
`AR_DATA` (dossier persistant, défaut `/app/prisma`). Essai en local :

```sh
npm run build && AR_DATA=./data AR_TEST_KEY=essai npm start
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
src/export/    export WebAR (dossier ou .zip, QR code, version Quick Look .usdz)
src/vendor/    MindAR compilé (suivi d'image, MIT) : pas installable par npm, voir CHANGELOG 0.3.0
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
