# Publier

Publier met votre projet en ligne pour de bon, sans date de fin, sur **votre propre hébergement**. Les visiteurs le trouvent ensuite par la **page de scan**.

## La première fois : régler la publication

1. Sur l'accueil, ouvrez **Réglages**, onglet **Publication**. Vous y accédez aussi par le bouton **Réglages** de la fenêtre Publier.
2. Choisissez le type d'hébergement, **Bucket S3** ou **FTP**, et remplissez les champs avec les informations de votre hébergeur ou de votre enseignant.
3. **Adresse publique** : l'adresse web où vos projets seront visibles. Elle doit commencer par https://, sinon la caméra des téléphones ne s'ouvre pas.
4. Cliquez sur **Tester la connexion**, puis **Enregistrer**.

Ces réglages restent sur votre ordinateur. Vous ne les faites qu'une fois : ils servent pour tous vos projets.

## Publier un projet

1. Dans l'éditeur, cliquez sur **Publier**, en haut.
2. Cliquez sur **Publier** dans la fenêtre. L'appli prépare le suivi des images repères, puis envoie le projet.
3. Le résultat s'affiche : combien d'images repères la page de scan reconnaîtra, et si le projet apparaît dans la liste « World ».

Le bouton du haut devient **Publié**. Après une modification, rouvrez la fenêtre et cliquez sur **Mettre à jour** : vos changements ne sont en ligne qu'à ce moment-là. Le lien ne change pas.

## La page de scan

C'est l'adresse publique : un seul lien et un seul QR code pour **tous** vos projets publiés. Copiez-le ou affichez son QR code depuis la fenêtre Publier, ou depuis l'accueil (section **Page de scan**, une fois la publication réglée). Le bouton de téléchargement donne le QR code en **SVG** : net à toutes les tailles, pour l'imprimer sur vos affiches. Le visiteur y trouve deux boutons :

- **Image** : il vise n'importe laquelle de vos images repères, et la bonne scène apparaît.
- **World** : la liste de vos projets posés au sol, au mur ou géolocalisés. Il en touche un pour l'ouvrir.

Pour partager un seul projet sans passer par la page de scan, ouvrez **Lien direct vers ce projet (option)**.

## Publier dans votre espace okto.it

Chaque projet peut aussi devenir une appli de votre espace okto.it, à son propre lien (par exemple
`https://abcd1234.app.okto.page`), sans régler de bucket ni de serveur.

1. Sur okto.it, ouvrez **Mon espace › Clés d'API** et créez une clé avec le service **app** coché.
2. Dans AR, ouvrez **Réglages › Publication**, collez la clé sous **Espace okto.it**, puis **Vérifier et enregistrer**.
3. Dans **Publier**, cliquez sur **Publier sur okto.it**. Le lien et son QR code s'affichent.

Republier envoie une nouvelle version de la même appli. Les versions précédentes restent sur app.okto.it, où vous
pouvez revenir à l'une d'elles (les 10 dernières). L'appli se met à jour depuis son projet : le projet garde un jeton
de publication, donc une autre personne de l'espace, avec une autre copie du projet ou un autre projet, ne peut pas la
remplacer. Si le jeton est refusé ou si l'appli a été supprimée, AR crée une nouvelle appli et vous le signale. Un projet publié pèse **50 Mo au plus** : allégez les vidéos ou les modèles 3D s'il
dépasse. La clé reste sur ce poste ; l'appli du projet est notée dans le projet lui-même.

## Masquer ou retirer un projet

- **Masquer** : sur l'accueil, l'interrupteur **Publié** de chaque projet le retire de la page de scan, sans effacer ses fichiers. Rallumez l'interrupteur pour le remettre aussitôt.
- **Dépublier**, dans la fenêtre Publier : les fichiers sont effacés de l'hébergement. Le projet reste dans l'éditeur ; vous pouvez le republier, mais son lien direct changera.

## Les alertes à la publication

- **Même image repère dans deux scènes** (du même projet ou de deux projets) : une seule des deux serait reconnue. Changez l'une des images.
- **Scène ancrée sur une image sans image choisie** : cette scène ne pourra pas apparaître.

## Exporter : envoyer ou garder une copie

**Exporter**, en haut de l'éditeur, fait une copie du projet : le fichier `.ar` et ses médias, dans un dossier au nom du projet. Choisissez **Télécharger en .zip** (pratique à envoyer par mail ou à déposer sur un Drive) ou **Enregistrer dans un dossier…**.

Pour rouvrir la copie : décompressez le .zip, puis **Ouvrir un dossier** sur l'accueil et choisissez son dossier. La copie n'est pas publiée : si vous la publiez, elle devient un nouveau projet en ligne, sans toucher à l'original.
