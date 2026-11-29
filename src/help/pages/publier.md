# Publier

Publier met votre projet en ligne pour de bon, sans date de fin, sur **votre propre hébergement**. Les visiteurs le trouvent ensuite par la **page de scan**.

## La première fois : régler la publication

1. Sur l'accueil, ouvrez **Réglages**, onglet **Publication**. Vous y accédez aussi par le bouton **Réglages** de la fenêtre Publier.
2. Choisissez le type d'hébergement, **FTP** ou **Bucket S3**, et remplissez les champs avec les informations de votre hébergeur ou de votre enseignant.
3. **Adresse publique** : l'adresse web où vos projets seront visibles. Elle doit commencer par https://, sinon la caméra des téléphones ne s'ouvre pas.
4. **Clé de l'appli** : donnée par l'administrateur de l'appli (votre enseignant, par exemple). Sans elle, le serveur de l'appli refuse de relayer vos envois vers votre hébergement.
5. Cliquez sur **Tester la connexion**, puis **Enregistrer**.

Ces réglages restent sur votre ordinateur. Les identifiants passent par le serveur de l'appli à chaque envoi, sans y être gardés. Vous ne les faites qu'une fois : ils servent pour tous vos projets.

## Hébergement FTP : le fichier .htaccess

Avec un hébergement **FTP** (serveur Apache : o2switch, OVH, la plupart des hébergements mutualisés), déposez une fois un fichier nommé **.htaccess** dans le dossier de publication, à côté de la page de scan (`index.html`). Il contient :

```
<IfModule mod_headers.c>
  Header set Access-Control-Allow-Origin "*"
</IfModule>
AddType model/vnd.usdz+zip .usdz
AddType model/gltf-binary .glb
```

- La première partie autorise le **lecteur du template** et le **catalogue** à lire vos projets. Sans elle, le catalogue refuse la demande (« L'hébergeur du projet n'autorise pas sa lecture depuis le lecteur ») et le lien du lecteur ne s'ouvre pas.
- Les deux lignes `AddType` donnent le bon type aux modèles 3D, pour que l'iPhone ouvre la version simple (Quick Look).

Écrivez-le dans un éditeur de texte brut (TextEdit en « Format › Convertir au format texte », ou VS Code) et enregistrez-le sous le nom exact `.htaccess` : un point au début, sans extension (pas `.htaccess.txt` ni `.htaccess.html`). Si votre ordinateur refuse ce nom, déposez-le sous `htaccess.txt` puis renommez-le sur le serveur. Les fichiers qui commencent par un point sont souvent masqués : affichez les fichiers cachés pour le voir. Un seul fichier suffit pour tous les projets publiés dans ce dossier.

Avec un **bucket S3**, rien à déposer : l'autorisation (CORS) se règle dans la configuration du bucket, par son administrateur.

## Publier un projet

1. Dans l'éditeur, cliquez sur **Publier**, en haut.
2. Cliquez sur **Publier** dans la fenêtre. L'appli prépare le suivi des images repères, puis envoie le projet.
3. Le résultat s'affiche : combien d'images repères la page de scan reconnaîtra, et si le projet apparaît dans la liste « World ».

Le bouton du haut devient **Publié**. Après une modification, rouvrez la fenêtre et cliquez sur **Mettre à jour** : vos changements ne sont en ligne qu'à ce moment-là. Le lien ne change pas.

## Les infos du projet (cartel)

Chaque projet publié a un cartel, comme une œuvre dans une exposition. Dans le lecteur, le visiteur touche le bouton **i** (en haut de la page d'accueil, puis dans la barre du haut pendant l'expérience) et lit :

- le titre du projet, le ou les auteurs, avec leur pseudo Instagram s'il est donné ;
- l'année et, quand le template le demande, le profil (MMI1, MMI2, MMI3, Enseignant ou Ancien étudiant) ;
- le site web, la description et les crédits, s'ils sont remplis.

Dans la liste « World » de la page de scan, chaque projet affiche aussi ses auteurs, son année et sa promo.

### La miniature

La miniature présente le projet : en haut du cartel, dans la liste « World », dans le catalogue, et dans l'aperçu du lien quand on le partage (messageries, réseaux sociaux). Dans les infos du projet, choisissez :

- **Vue 3D** : une capture de la vue 3D de l'éditeur, prise au moment de publier ;
- **Image cible** (projets en suivi d'image, choisie d'office) : l'affiche que le visiteur doit viser ;
- **Image importée** : un visuel de votre choix, par exemple une photo prise avec le bouton Photo du lecteur.

Et son format : **4:3** ou **Carrée**. L'image est recadrée au centre et allégée. Elle doit être la vôtre ou libre de droits. Dans un lien de test, la capture de la vue 3D n'apparaît pas (elle n'est faite qu'à la publication) ; l'image cible et l'image importée, si.

Pour publier, le titre, au moins un auteur et l'année sont obligatoires (et le profil quand le template le demande). Il faut aussi cocher **J'accepte que ces informations et la miniature soient publiées avec le projet** : les noms et les comptes des auteurs deviennent visibles par tous. Si quelque chose manque, la fenêtre Publier le dit ; ouvrez **Infos du projet (cartel)** dans cette fenêtre pour le compléter. Sur l'accueil, le bouton crayon de chaque projet ouvre les mêmes infos.

Dans les crédits, citez les musiques, modèles 3D et images faits par d'autres, avec leur licence.

## La page de scan

C'est l'adresse publique : un seul lien et un seul QR code pour **tous** vos projets publiés. Copiez-le ou affichez son QR code depuis la fenêtre Publier, ou depuis l'accueil (section **Page de scan**, une fois la publication réglée). Le bouton de téléchargement donne le QR code en **SVG** : net à toutes les tailles, pour l'imprimer sur vos affiches. Le visiteur y trouve deux boutons :

- **Image** : il vise n'importe laquelle de vos images repères, et la bonne scène apparaît. Le bouton **Images**, en haut, montre les images à chercher.
- **World** : la liste de vos projets posés au sol, au mur ou géolocalisés. Il en touche un pour l'ouvrir.

Pour partager un seul projet sans passer par la page de scan, ouvrez **Lien direct vers ce projet (option)**.

## Apparaître dans le catalogue

Certains templates ont un **catalogue** : une vitrine de leurs projets, sur le site du template. Un projet publié n'y apparaît pas tout seul : dans la fenêtre Publier, touchez **Demander à apparaître dans le catalogue**. Le catalogue vérifie aussitôt le projet en ligne et l'accepte s'il est **accessible** :

- il est publié et son adresse répond ;
- son hébergement autorise sa lecture depuis le lecteur du template ;
- il a été fait avec ce template ;
- ses infos sont complètes (titre, auteurs, année, et profil si le template le demande) et les auteurs ont donné leur accord.

Sinon, la fenêtre dit ce qui manque. Sur l'accueil, le bouton **Catalogue** montre les projets du template en ligne, chacun avec son lien dans le lecteur. Une fois accepté, le projet a son lien dans le lecteur du template. Après une mise à jour, refaites la demande pour actualiser ses infos. Le catalogue revérifie chaque jour ses projets : un projet qui n'est plus accessible disparaît, et revient dès qu'il l'est de nouveau.

<!-- plugins -->

## Masquer ou retirer un projet

- **Masquer** : sur l'accueil, l'interrupteur **Publié** de chaque projet le retire de la page de scan, sans effacer ses fichiers. Rallumez l'interrupteur pour le remettre aussitôt. Sur un projet jamais publié, ce même interrupteur le publie en entier, sans ouvrir l'éditeur. Si les infos du projet sont incomplètes, elles s'ouvrent pour que vous les complétiez.
- **Dépublier**, dans la fenêtre Publier : les fichiers sont effacés de l'hébergement. Le projet reste dans l'éditeur ; vous pouvez le republier, mais son lien direct changera.

## Les alertes à la publication

- **Même image repère dans deux scènes** (du même projet ou de deux projets) : une seule des deux serait reconnue. Changez l'une des images.
- **Scène ancrée sur une image sans suivi préparé** : aucune image n'est choisie pour cette scène, ou son suivi n'a pas pu être préparé. Elle ne sera pas reconnue : choisissez une image repère (ou remplacez-la), puis publiez à nouveau.

## Exporter : envoyer ou garder une copie

**Exporter**, en haut de l'éditeur, fait une copie du projet : le fichier `.ar` et ses médias, dans un dossier au nom du projet. Choisissez **Télécharger en .zip** (pratique à envoyer par mail ou à déposer sur un Drive) ou **Enregistrer dans un dossier…**.

Pour rouvrir la copie : décompressez le .zip, puis **Ouvrir un dossier** sur l'accueil et choisissez son dossier. La copie n'est pas publiée : si vous la publiez, elle devient un nouveau projet en ligne, sans toucher à l'original.
