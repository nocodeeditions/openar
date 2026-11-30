# Catalogue des projets — spécification commune (version 1)

Un **catalogue** référence les projets publiés avec **un** template de l'éditeur AR. Il peut être stocké n'importe où
(plugin WordPress `catalogue`, data.okto.it…) : tout catalogue respecte cette spécification, et l'éditeur comme le
lecteur ne connaissent de lui que son adresse.

- **Un catalogue par template, canaux séparés.** AiR : WordPress d'interface-media.com. Sonar : WordPress de
  nocode-editions.com. Le lecteur d'un template ne fait confiance qu'au catalogue auquel il est lié (`catalogue` dans le
  `theme.json` du template) et n'ouvre que les projets de ce catalogue.
- **Inscription automatique, publié = listé** (décision de Rudy, 29 novembre 2026). L'éditeur envoie la demande
  lui-même après chaque publication (et après un masquage ou un retrait, pour que le catalogue le constate), sans rien
  demander à l'auteur. Le catalogue l'accepte si le projet est **accessible** (ci-dessous), sans validation humaine.
  L'administrateur peut ensuite masquer ou supprimer un projet.
- **Une seule adresse publique : le lecteur du template.** Son accueil reconnaît les images repères de tous les
  projets du catalogue et liste ceux posés au sol, au mur ou géolocalisés (« World ») : un seul QR code suffit pour
  une exposition. Le catalogue ne garde que les infos de référencement (adresse, cartel, miniature, images repères,
  scène « World ») ; le contenu reste chez l'hébergeur, lu en direct par le lecteur.

## Projet accessible

Le catalogue lit `<adresse du projet>scene.json` lui-même, depuis son serveur. Le projet est accessible si :

1. **Adresse publique** : `https://`, sur un hôte public (pas d'adresse locale ni privée), qui répond (200) en moins de
   10 secondes ; `scene.json` fait moins de 5 Mo et c'est du JSON.
2. **Lisible depuis le lecteur** (CORS) : la réponse, demandée avec l'en-tête `Origin` du lecteur du template, porte
   `Access-Control-Allow-Origin: *` ou cette origine exacte.
3. **Bon template, format connu** : l'en-tête de `scene.json` (`src/core/scene-doc.ts`) dit `format: "ar-scene"`, une
   `version` que le catalogue connaît (1 aujourd'hui) et le `template` du catalogue. Les `scene.json` sans en-tête
   (avant la 0.32) sont refusés : il suffit de republier le projet.
4. **Pas désactivé** : pour un projet publié par l'éditeur sur une cible (`…/p/<id>/`), le `projects.json` de la cible (`catalog.json` avant l’éditeur 0.38)
   (deux dossiers plus haut) ne le dit pas désactivé (`"published": false`, interrupteur « Publié » de l'accueil).
5. **Infos obligatoires** (cartel, `project.card` ; mêmes règles que `cardProblems` de `src/core/card.ts`) : titre
   (`project.name`), au moins un auteur, année (1990 à 2100), profil (`promo`) quand le template le demande, et
   **l'accord des auteurs** (`consent: true`).
6. **Images repères libres** : aucune image repère du projet (même fichier, empreinte SHA-256 de l'image) n'est déjà
   utilisée par un autre projet montré (accessible, non masqué) entré avant lui au catalogue. Le lecteur reconnaît
   toutes les images à la fois : deux projets sur la même image ne se distingueraient pas. Le premier garde l'image ;
   masquer ou retirer un projet libère ses images. Republier un projet ne le compare pas à lui-même.

Le catalogue **revérifie** chaque projet régulièrement (une fois par jour au moins) et à chaque nouvelle demande. Un
projet qui ne l'est plus disparaît de la liste et ne s'ouvre plus dans le lecteur ; il revient tout seul dès qu'il l'est
de nouveau.

## Adresse du projet

Le dossier du projet chez son hébergeur, terminé par `/` : `https://cdn.exemple.fr/sonar/p/ab12cd34ef/`. Une adresse qui
se termine par `index.html` ou `scene.json` est ramenée à son dossier ; `?…` et `#…` sont retirés. C'est la **clé** du
projet dans le catalogue : une nouvelle demande pour la même adresse met à jour le projet (même identifiant).

## API

Adresse de base : celle du `theme.json` (WordPress : `https://<site>/wp-json/ar-catalogue/v1/`). Tout est en JSON (UTF-8).
Les réponses portent les en-têtes CORS : l'éditeur et le lecteur appellent le catalogue depuis le navigateur.

### `GET <base>info` — fiche du catalogue

```json
{ "format": "ar-catalogue", "version": 1, "name": "Catalogue AiR", "template": "air", "reader": "https://air.interface-media.com/lecteur/" }
```

### `POST <base>requests` — inscrire ou mettre à jour un projet

Corps : `{ "url": "<adresse du projet>" }`. Le catalogue vérifie le projet tout de suite.

- `200` (mise à jour) ou `201` (nouveau) : `{ "status": "accepted", "project": <projet> }`.
- `422` : `{ "status": "refused", "problems": ["…", "…"] }` — phrases en français, à montrer telles quelles à l'auteur.
- `400` : corps illisible ou adresse absente. `429` : trop de demandes (10 par heure pour un même projet, 300 par
  adresse IP : une classe partage souvent la même connexion).

Un projet masqué par l'administrateur reste masqué : la réponse est `accepted`, avec `"hidden": true` dans le projet.

### `GET <base>projects` — liste

Projets accessibles et non masqués, les plus récents d'abord : `{ "projects": [<projet>, …], "total": 42 }`.
Paramètres : `page` (1 par défaut), `per_page` (50 par défaut, 100 au plus), `year` (les projets d'une année du
cartel ; lecteur `?annee=`).

### `GET <base>projects/<id>` — un projet

`200` : `<projet>`. `404` : inconnu. `410` : masqué, ou plus accessible.

### Projet

```json
{
  "id": "k3h9x0qa2m",
  "url": "https://cdn.exemple.fr/sonar/p/ab12cd34ef/",
  "reader": "https://air.interface-media.com/lecteur/?p=k3h9x0qa2m",
  "name": "Titre du projet",
  "card": { "group": true, "authors": [{ "name": "Léa", "instagram": "lea" }], "year": 2026, "promo": "MMI2", "website": "https://…" },
  "thumb": "https://cdn.exemple.fr/sonar/p/ab12cd34ef/assets/miniature.jpg",
  "images": [{ "scene": 1, "target": "https://cdn.exemple.fr/sonar/p/ab12cd34ef/assets/affiche.mind", "image": "https://cdn.exemple.fr/sonar/p/ab12cd34ef/assets/affiche.jpg" }],
  "world": { "scene": 2, "fixed": false, "quicklook": true, "geo": null },
  "createdAt": "2026-11-29T10:00:00Z",
  "updatedAt": "2026-11-29T10:00:00Z",
  "checkedAt": "2026-11-29T10:00:00Z"
}
```

`card` : le cartel public (`publicCard`), sans la description, les crédits ni l'accord. `images` : les scènes ancrées
sur une image, avec leur fichier de suivi (`.mind`) et l'image elle-même (`null` si absente). `world` : la première
scène posée au sol, au mur ou géolocalisée (`fixed` : « Point de vue fixe » ; `geo` : `{ lat, lng, radius, heading }`
ou `null` ; `quicklook` : `scene.usdz` présent, jamais pour une scène géolocalisée), ou `null`. Le catalogue les lit
dans `scene.json` à chaque vérification (plugin 1.2.0 ; vides pour un projet pas encore revérifié). `thumb` : la miniature
(`cover` de `scene.json`), ou `null`. `id` : 10 caractères (`a-z`, `0-9`), donné par le catalogue.

## Administration

Réservée à **un seul compte**, choisi dans les réglages du catalogue (WordPress : « Administration depuis
l'éditeur », un administrateur du site ; par défaut personne). Authentification : en-tête `Authorization: Basic`
avec l'identifiant et un **mot de passe d'application** WordPress de ce compte (créé dans son profil, révocable), en
https. Une session WordPress ouverte dans le navigateur (cookie) ne suffit pas. Sinon : `401` (identifiants absents
ou faux) ou `403` (autre compte, ou administration désactivée).

- `GET <base>admin/me` : `{ "name": "<nom du compte>", "catalogue": "<nom du catalogue>" }`.
- `GET <base>admin/projects` : `{ "projects": [<projet>…] }`, tous les projets (masqués et plus accessibles compris),
  chacun avec `hidden`, `state` (`ok` ou `unreachable`) et `problems` (dernière vérification).
- `POST <base>admin/projects/<id>` : `{ "action": "hide" | "show" | "recheck" }` → le projet mis à jour.
- `DELETE <base>admin/projects/<id>` : retire le projet du catalogue (sa prochaine publication l'y remettra ;
  pour l'écarter durablement, le masquer).

L'éditeur AR (accueil, bouton **Catalogue**) montre les projets en ligne à tout le monde et ces actions à
l'administrateur connecté ; le mot de passe d'application est gardé pour la session, ou sur l'appareil s'il le demande.

## Lecteur

`<lecteur>` (sans `?p=`) : accueil du lecteur, comme la page de scan d'une cible, avec tous les projets montrés par
le catalogue (`projects`, toutes les pages) : « Image » reconnaît toutes leurs images repères à la fois, « World »
liste les autres. `<lecteur>?annee=2026` : seulement les projets de cette année (exposition).

`<lecteur>?p=<id>` : le lecteur demande `<catalogue>projects/<id>` à **son** catalogue, puis charge le projet à l'adresse
reçue (`url`), en vérifiant encore son en-tête. Il n'ouvre rien d'autre. Seul le lecteur d'un template **sans**
catalogue accepte encore `?src=<adresse du projet>`.

## Implémentations

- `wordpress/ar-catalogue/` : plugin WordPress (PHP 8.0+, WordPress 6.0+).
