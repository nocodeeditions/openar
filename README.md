# AR

Éditeur de scènes de réalité augmentée qui tourne dans le navigateur (PWA installable, utilisable hors ligne),
avec export WebAR à déposer sur son propre hébergement : les visiteurs ouvrent un lien ou un QR code, sans application.

Réécriture en TypeScript de « Studio AR » (prototype Rust/egui, conservé en local dans `ressources/`, hors git).
Les projets Studio AR (`project.json`, format `studio-ar/1`) s'ouvrent tels quels.

## Ce que fait la version 0.11

- **Projets** : dans un dossier de l'ordinateur (Chrome/Edge : `project.json` + `assets/`, médias lus sur le disque,
  sans serveur) ou dans le stockage du navigateur (Safari, Firefox). Enregistrement automatique, annuler/rétablir.
  Nom et auteur, modifiables depuis l'accueil.
- **Scène** : formes de départ, texte, import .glb/.gltf (animations comprises), .png/.jpg, GIF/WebP animés (convertis
  en planche d'images), vidéos .webm/.mp4/.mov (deux versions possibles : WebM transparent + HEVC transparent pour
  iPhone), sons .mp3/.wav/.m4a/.ogg/.aac (bouton ou glisser-déposer), lecture automatique / en boucle / avec le son, poignées déplacer/pivoter/redimensionner, calques (visibilité, verrou), plusieurs scènes,
  4 ancrages (surface horizontale, verticale, image, géolocalisation).
- **Géolocalisation** : lieu (latitude/longitude ou position de l'appareil), rayon d'apparition, orientation vers un
  point cardinal. Sur place, le téléphone guide le visiteur (distance, flèche à la boussole) puis pose la scène
  orientée ; « Voir ici quand même » pour essayer ailleurs. Distances affichées dans la liste World.
- **Comportements** : déclencheur (Début, Appuyer, Entrer/Sortir de la zone de proximité) → actions en séquence ou
  « avec la précédente » (déplacer, rotation, redimensionner, faire tourner, rebond, orbite, afficher, masquer,
  attendre, déplacer vers, suivre, viser, lire le son, lire l'animation, ouvrir l'URL, changer la scène), répétition.
- **Aperçu** dans l'éditeur, avec le même moteur que la page publiée.
- **Tester** : lien et QR code valables 10 minutes, gardés sur le serveur de l'appli (seule exception à l'appli sans état).
- **Publier** sur la cible de diffusion (bucket S3 ou FTP, réglés dans la PWA sur chaque poste) : page de scan
  « Image / World » commune à tous les projets, lien direct en option, interrupteur **Publié** sur l'accueil.
- **Exporter** : dossier (`webar/` du projet ou autre) ou .zip, QR code de l'adresse publique.

Pas encore : comportements dans Quick Look, conversion automatique des vidéos (ProRes → HEVC/WebM), application native.

## Page publiée : quel mode sur quel appareil

| Scène | Appareil | Mode |
|---|---|---|
| Image repère | tous les téléphones | suivi d'image MindAR |
| Sol, mur, géolocalisation | Android avec WebXR | WebXR (ARCore), détection des surfaces |
| Sol, mur, géolocalisation | iPhone, Android sans WebXR | suivi du sol **8th Wall** (le `scene.usdz` Quick Look est toujours publié, mais plus proposé : `SHOW_QUICKLOOK` dans `src/viewer/main.ts`) |
| Sol, mur, géolocalisation | si 8th Wall échoue (réseau, permissions, appareil) | caméra + gyroscope, automatiquement |
| Toutes | ordinateur, ou `?vue3d` | vue 3D interactive |

## 8th Wall (suivi du sol)

Moteur `@8thwall/engine-binary` 1.0.0, distribué par Niantic Spatial sous une licence limitée (« XR Engine License
Agreement », [texte](https://github.com/8thwall/engine/blob/main/LICENSE)), ce n'est pas un logiciel libre :

- **Gratuit**, sauf pour un produit payant dont la valeur repose sur le moteur : l'appli n'est pas vendue et ne doit
  pas le devenir sous cette forme.
- **Ni copié ni modifié** : le lecteur le charge tel quel depuis jsDelivr, version figée (`src/viewer/xr8.ts`,
  `XR8_VERSION`). Il n'est ni dans ce dépôt, ni dans `node_modules`, ni sur la cible de diffusion. Les visiteurs ont
  donc besoin d'accéder à cdn.jsdelivr.net (≈ 1,6 Mo compressés, chargés dès le bouton de départ ou la liste World).
- **Mention obligatoire** : pendant le suivi, la page affiche en bas de l'écran le crédit à Niantic Spatial, le
  copyright, l'absence de garantie et le lien vers la licence (`XR8_CREDIT`). Ne pas la retirer.
- **Révocable** : Niantic Spatial peut mettre fin à la licence avec 5 jours de préavis, et ne maintient pas le moteur.
  Si le chargement ou le démarrage échoue, le lecteur passe tout seul en caméra + gyroscope ; pour retirer 8th Wall,
  il suffit que `startWorld()` (`src/viewer/main.ts`) n'appelle plus `start8w()`.
- **Intégration** : le module three.js du moteur crée sa propre scène avec le three.js de l'appli (prêté via
  `window.THREE`) ; la scène de l'expérience y est déplacée. Échelle « responsive » : sol en Y = 0, téléphone
  supposé à 1,40 m au départ. Le canevas `#xr8` est dimensionné par le lecteur (`fit8w`), le moteur ne le fait pas.
- **Essai sans téléphone** : Chrome simulant un téléphone, avec fausse caméra (`--use-fake-device-for-media-stream`)
  et capteurs de mouvement simulés (protocole DevTools `Emulation.setSensorOverrideReadings`) ; la fausse caméra ne
  se déclarant pas « arrière », retirer `facingMode` dans le script d'essai. Validé ensuite sur iPhone.

## Trois morceaux séparés

| Morceau | Où | Garde quoi |
|---|---|---|
| Éditeur | ce dépôt, servi par `server/main.ts` | les projets et les réglages de diffusion restent sur le poste ; le serveur ne garde que les tests, 10 minutes |
| Contenu publié | la **cible de diffusion** : bucket S3 (Garage de NoCode) ou serveur FTP | `projects.json`, `p/<id>/` |
| Page WebAR mobile | la même cible, à son adresse publique | `index.html` (page de scan), `viewer.js`, `chunks/` |

Les réglages de la cible (adresse, bucket, clés, ou serveur FTP) sont saisis dans la fenêtre **Diffusion** de la PWA et
gardés sur le poste (localStorage), jamais sur le serveur, partagé par tout le monde (demande d'Oktopod).

Routes du serveur :

- `POST /api/target?op=check|read|put|remove` (clé `AR_TEST_KEY`) : relais vers la cible, dont les réglages arrivent
  avec chaque appel (en-tête `x-ar-target`, JSON en base64url). Rien n'est gardé.
- `POST /api/tests` (même clé) et `GET /test/<code>/` : liens de test, 10 minutes, rangés sous `<AR_DATA>/ar-tests/`,
  effacés à l'expiration (nettoyage toutes les 5 minutes). Seuls la scène et les médias sont gardés, jamais de HTML ou
  de script envoyé.

S3 : signature AWS v4 écrite à la main (`server/targets.ts`), adresses path-style comme Garage les attend. FTP : client
minimal en mode passif, FTPS explicite (AUTH TLS) conseillé.

Disposition sur la cible (sous le dossier ou le préfixe choisi) :

```
index.html            page de scan (lecteur, <meta name="ar-page" content="scan">)
viewer.js, chunks/    lecteur, redéposé quand la version de l'appli change (projects.json → runtime)
projects.json         projets publiés : nom, aperçu, scène World, lieu (geo), images repères, published, source
p/<id>/               un projet : index.html (ar-page=project), scene.json, scene.usdz, thumb.jpg, assets/
```

La cible doit servir ces fichiers en **https** à son « adresse publique » : pour Garage, le bucket doit être ouvert en
site web (`garage bucket website --allow <bucket>`, document d'index `index.html`). Pas besoin de CORS : l'éditeur
passe par le serveur de l'appli.

Variables du serveur : `AR_TEST_KEY` (clé des tests et du relais ; sans elle, rien n'est relayé ni testé),
`AR_DATA` (dossier des tests et de la clé des sessions, défaut `/app/prisma`), `PORT` (défaut 3000).

**Mot de passe de l'éditeur d'un template réservé** (`private` dans `theme.json`, Sonar) : dans un Terminal, à la
racine du projet, `node scripts/mot-de-passe.mjs sonar`, taper deux fois le mot de passe (rien ne s'affiche), puis
mettre en ligne (commit et push de `themes/sonar/password.json`). Seule l'empreinte (scrypt) est enregistrée ; sans ce
fichier, l'éditeur reste fermé. Changer le mot de passe ferme toutes les sessions ; `/deconnexion` ferme celle du
navigateur. Essai en local :

```sh
npm run build && AR_TEST_KEY=essai AR_DATA=./data npm start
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
src/core/      modèle de données (format project.json), moteur de comportements, objets three.js, calculs GPS (geo.ts) — partagés
src/viewer/    lecteur WebAR exporté (construit à part par vite.viewer.config.ts → public/runtime/), chargement de 8th Wall (xr8.ts)
src/editor/    interface React de l'éditeur, vue 3D (viewport.ts), état + historique (state.ts)
src/storage/   couche fichiers : ProjectStore (dossier local ou OPFS) ; une version Tauri n'aura qu'à en fournir une autre
src/export/    export WebAR (dossier ou .zip, QR code, Quick Look .usdz), diffusion (target.ts, publish.ts)
src/vendor/    MindAR compilé (suivi d'image, MIT) : pas installable par npm, voir CHANGELOG 0.3.0
src/sdk/       frontière avec les modules : registres des thèmes et des plugins, fiches, API des plugins (index.ts)
themes/<id>/   thèmes (« Templates ») : données seulement, voir themes/README.md
plugins/<id>/  plugins intégrés, voir plugins/README.md
build/         outillage de construction : thèmes et plugins (modules.ts), polices, icônes PNG d'après SVG
server/        serveur : éditeur, relais de diffusion S3/FTP, tests de 10 minutes
```

Le cœur (`src/`, `server/`) ne nomme aucun thème ni aucun plugin : ils sont trouvés à la construction. Ajouter ou
retirer un dossier de `themes/` ou de `plugins/` suffit ; ESLint et `src/sdk/modules.test.ts` vérifient la frontière.

## Vidéos à fond transparent

| Navigateur du visiteur | Fichier lu |
|---|---|
| Chrome, Edge, Firefox, Android | version principale : WebM VP9 avec transparence |
| Safari, et tout navigateur sur iPhone/iPad | version iPhone : HEVC avec transparence (.mov), sinon la principale |

Un .mov ProRes 4444 ne se lit dans aucun navigateur : l'exporter en HEVC avec transparence (Final Cut, After Effects,
Compressor) et en WebM. Conseillé : 10 Mo par vidéo, 1080p au plus, 30 Mo pour toute l'expérience.

## Hébergement de l'export

Le dossier exporté est statique (`index.html`, `viewer.js`, `scene.json`, `assets/`, `qrcode.png`). Il doit être servi
en **HTTPS** (la caméra et WebXR l'exigent). Ouvrir `index.html` directement depuis le disque ne marche pas. Le suivi
du sol 8th Wall y est chargé depuis jsDelivr, comme sur la cible de diffusion.

## Licence

Le code de ce dépôt est publié sous licence **MIT** (fichier [`LICENSE`](LICENSE)) : chacun peut le réutiliser, le
modifier et le redistribuer, à condition de garder la mention du copyright et de la licence.

Restent sous leur propre licence, hors MIT :
- `src/vendor/mindar/` : MindAR, avec sa licence dans le dossier ;
- le moteur 8th Wall, qui n'est pas dans ce dépôt (chargé depuis jsDelivr, voir « 8th Wall » plus haut) ;
- les noms et logos (Open AR, Sonar, AiR, okto.it, Punchlines…), qui ne sont pas couverts par la licence du code.
