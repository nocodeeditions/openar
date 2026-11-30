# Préparer ses fichiers

Le visiteur charge tout sur son téléphone, souvent en 4G. Des fichiers légers font une expérience qui s'ouvre vite.

## Le poids

Le visiteur télécharge tout le projet avant de voir quoi que ce soit. Trop lourd, la page reste **noire** sur le téléphone, ou met très longtemps à s'ouvrir.

- **10 Mo au plus par fichier** (modèle 3D, vidéo, image, son) : au-delà, l'appli vous prévient dès l'import.
- **25 Mo au plus pour tout le projet** : au-delà, l'appli **refuse de publier** et vous indique les fichiers les plus lourds. **Tester** reste possible, avec la même alerte.
- La version iPhone d'une vidéo (.mov) compte dans le total, comme la version principale.
- Le son est souvent le poids caché : préférez le .mp3 et coupez les silences.
- Faites le ménage avec **Retirer les fichiers inutilisés**, dans **Contenu**.
- Réutilisez un fichier avec **+** dans **Fichiers du projet** plutôt que de l'importer deux fois.

## Modèles 3D

- Préférez le **.glb**, un seul fichier qui contient les textures.
- Gardez des modèles simples : quelques dizaines de milliers de triangles au plus pour toute la scène.
- Des textures de 1024 ou 2048 px de côté suffisent largement sur un écran de téléphone.
- Les animations du modèle (squelette, déplacements) sont reprises si elles sont dans le .glb.
- Depuis Blender : **Fichier › Exporter › glTF 2.0**, format **glTF binaire (.glb)**. Dans les options, cochez **Compression** (Draco) et réglez **Images** sur **JPEG** ou **WebP** : le fichier est souvent divisé par 5 à 10.
- Un modèle téléchargé (Sketchfab, banque de modèles) est souvent bien trop lourd : choisissez une version « low poly », ou réduisez-le dans Blender (modificateur **Decimate**) et ses textures à 1024 px.
- Sans Blender, le site gltf.report ouvre un .glb dans le navigateur, montre ce qui pèse et l'exporte compressé.

## Images

- Le **.png** garde la transparence : idéal pour un personnage détouré ou un logo.
- Le **.jpg** est plus léger pour une photo sans transparence.
- 2048 px de côté suffisent.

## Animations (GIF, WebP)

Elles sont réduites à l'import : 64 images au plus, 512 px de côté au plus. Pour une animation plus longue ou plus nette, faites une vidéo.

## Vidéos

- Exportez en **.mp4** (H.264) pour une vidéo classique, en **.webm** pour une vidéo à fond transparent.
- Une vidéo à fond transparent qui doit aussi marcher sur iPhone demande une seconde version en **.mov HEVC avec transparence** (Final Cut, After Effects, Compressor), sous le même nom que le .webm.
- Le ProRes n'est pas accepté : bien trop lourd pour un téléphone.
- Quelques secondes en boucle font souvent mieux qu'une longue vidéo.
- Pour alléger une vidéo : 720 px de haut suffisent sur un téléphone ; HandBrake (gratuit) la réduit en .mp4 sans perte visible.

## Images repères

Une bonne image repère est :

- **contrastée** et **riche en détails** : des angles, des lignes, du texte ;
- **sans motif répété** : les damiers, les rayures et les grands aplats se reconnaissent mal ;
- **imprimée sur papier mat**, car le brillant renvoie des reflets ;
- **mesurée** : renseignez sa vraie largeur imprimée dans **Largeur de l'image imprimée**.

Le visiteur doit pouvoir la viser en entier, assez près, sous une lumière égale. N'utilisez pas deux fois la même image repère, dans un même projet ou entre deux projets publiés.
