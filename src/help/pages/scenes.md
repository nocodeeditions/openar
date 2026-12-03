# Scènes et ancrages

Une scène est un ensemble d'objets posé à un endroit du monde réel. L'**ancrage** dit où.

## Choisir l'ancrage

Cliquez dans le vide de la vue 3D, ou appuyez sur Échap : quand rien n'est sélectionné, le panneau **Propriétés** montre la **Scène**. Choisissez son **Ancrage**. Il est rappelé au-dessus de la vue : « Ancrage : … ».

### Surface horizontale (sol, table)

Le visiteur vise le sol et touche l'écran : la scène se pose à cet endroit. Les objets ont leur vraie taille : dans la vue 3D, un carreau du quadrillage mesure 25 cm, et un trait clair revient tous les mètres.

Conseil : un sol bien éclairé et qui a de la texture se détecte mieux qu'un sol brillant ou uni.

### Surface verticale (mur)

La scène se place devant le visiteur, comme accrochée à un mur.

### Image (affiche, carte, flyer)

1. **Image repère** : choisissez une image du projet, ou **Importer une image repère…** (.jpg, .png).
2. **Largeur de l'image imprimée** : mesurez votre tirage, en centimètres. C'est ce qui donne aux objets leur vraie taille sur l'image.
3. **Préparer le suivi**. Sinon, l'appli le fait à la publication, en quelques secondes.

Les objets se posent sur l'image comme sur un sol, à partir de son centre. Une bonne image repère est contrastée, riche en détails, sans motif répété, et imprimée sur papier mat ([Préparer ses fichiers](#fichiers)). Le visiteur doit avoir l'image devant lui.

### Géolocalisation (un lieu précis, en extérieur)

1. **Lieu** : cliquez sur **Utiliser ma position** (sur place avec un téléphone, c'est le plus précis), ou collez les coordonnées d'une carte. **Voir sur la carte** permet de vérifier.
2. **Rayon d'apparition** : la scène apparaît quand le visiteur est à moins de cette distance. 30 m est un bon début, car le GPS d'un téléphone se trompe de quelques mètres.
3. **Orientation** : la flèche au sol de la vue 3D montre le fond de la scène. Placez devant ce que le visiteur doit voir en premier.

Sur place, le visiteur voit la distance et la direction du lieu. Une fois dans le rayon, il touche l'écran : la scène se pose devant lui, orientée avec la boussole du téléphone. Le bouton **Voir ici quand même** permet d'essayer ailleurs, en classe par exemple.

## Visite : se déplacer autour ou point de vue fixe

Pour une scène au sol, au mur ou géolocalisée, **Propriétés › Visite** dit comment le visiteur la regarde :

- **Se déplacer autour** (par défaut) : le téléphone suit le sol. Le visiteur peut tourner autour de la scène, s'en approcher ou s'en éloigner. Elle peut parfois trembler ou glisser un peu.
- **Point de vue fixe** : le téléphone suit seulement son orientation. Le visiteur touche l'écran, la scène se pose devant lui, à 1,5 m, et il la regarde en tournant le téléphone. C'est le plus stable, mais s'il marche, la scène avance avec lui. Conseillé pour une scène qu'on regarde depuis un endroit précis.

Le réglage vaut pour tous les téléphones (iPhone et Android), et les photos et vidéos du visiteur marchent dans les deux cas. La visite garde le réglage de la scène où elle commence (la première au sol, au mur ou géolocalisée), même si elle passe ensuite à une autre scène. La fenêtre **Publier** le rappelle. Un projet déjà publié prend le nouveau réglage après **Mettre à jour**.

## Plusieurs scènes

- **+ Scène**, au-dessus de la vue, ajoute une scène. Elle reprend l'ancrage de la scène en cours, que vous pouvez changer ensuite.
- Pour renommer une scène, utilisez le champ **Nom** dans Propriétés. La corbeille la supprime, et vous pouvez annuler.
- Pour changer l'ordre des scènes, glissez leur onglet à sa nouvelle place (sur tablette ou téléphone : appui long, puis glissez). Au clavier : **Alt + ←** ou **Alt + →** sur l'onglet. Les actions **Changer la scène** suivent leur scène. La première scène est celle où commence la visite. Un projet déjà publié prend le nouvel ordre après **Mettre à jour**.
- Chaque scène a son propre ancrage : par exemple, une scène sur une affiche et une autre au sol.
- Pour passer d'une scène à l'autre pendant l'expérience, utilisez l'action **Changer la scène** ([Les 16 actions](#actions)).
