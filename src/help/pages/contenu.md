# Ajouter du contenu

Tout se fait dans le panneau **Contenu**, à gauche.

## Les formes de départ

Cliquez sur une forme : **Cube**, **Sphère**, **Cylindre**, **Cône**, **Anneau**, **Pyramide** ou **Disque**. Elle apparaît dans la scène, déjà sélectionnée. Changez sa **Couleur** dans les **Propriétés**.

## Le texte

Cliquez sur **Texte**, puis écrivez dans le champ **Texte** des Propriétés (120 caractères au plus). Sa couleur se règle dans **Couleur**.

## Importer vos fichiers

Cliquez sur **Importer des fichiers…**, ou glissez les fichiers dans la fenêtre. Vous pouvez en importer plusieurs à la fois. Les formats acceptés :

| Type | Formats |
| --- | --- |
| Modèle 3D | .glb, .gltf |
| Image | .png, .jpg |
| Animation | GIF et WebP animés |
| Vidéo | .webm, .mp4, .mov |
| Son | .mp3, .wav, .m4a, .ogg, .aac |

Les fichiers sont copiés dans le dossier du projet. Une image, une animation, une vidéo ou un modèle apparaît aussitôt dans la scène. Les sons sont expliqués dans [Ajouter du son](#son).

## Modèles 3D

- Préférez le **.glb** : un seul fichier, avec ses textures.
- Un **.gltf** accompagné d'un .bin et de textures : sélectionnez-les tous ensemble au moment de l'import.
- À l'import, le modèle est mis à une taille de 30 cm environ. Réglez ensuite sa taille dans les Propriétés.
- Un modèle animé joue sa première animation. Dans Propriétés, **Animation du modèle** propose **Lecture automatique** et **En boucle**. S'il contient plusieurs animations, l'action **Lire l'animation** choisit laquelle jouer.

## Images et animations

- Une image s'affiche comme un panneau plat. Un PNG garde sa transparence.
- Un GIF ou un WebP animé est converti à l'import, avec 64 images au plus et 512 px de côté au plus. Il se joue comme une vidéo : **Lecture automatique**, **En boucle**.

## Vidéos

- Dans Propriétés, **Lecture** propose **Lecture automatique**, **En boucle** et **Avec le son**.
- **Vidéo à fond transparent** : il faut deux versions du même nom. La version WebM sert sur Android et sur ordinateur, la version .mov HEVC sur iPhone. Importez-les ensemble, ou ajoutez la seconde plus tard dans **Version iPhone (Safari)**. Sans elle, l'iPhone lit la version principale.
- Une vidéo ProRes n'est pas acceptée : exportez-la en .mp4 ou en .webm.
- Au-delà de 10 Mo par fichier (vidéo, modèle 3D, image ou son), l'appli vous prévient : la page chargera lentement sur téléphone, ou restera noire. Le projet entier ne peut pas dépasser 25 Mo pour être publié ([Préparer ses fichiers](#fichiers)).

## Les fichiers du projet

La liste **Fichiers du projet** montre tout ce que vous avez importé, avec ce qui l'utilise : « 2 objets », « joué 1 fois », « image repère » ou « inutilisé ».

- **+** ajoute le fichier à la scène en cours, sans le réimporter. C'est pratique pour le réutiliser dans une autre scène.
- Vous pouvez aussi glisser le fichier dans la vue 3D : l'objet se pose à l'endroit visé.
- Le crayon renomme le fichier, la corbeille le retire du projet. Les objets qui l'affichent sont alors supprimés avec leurs comportements.
- **Retirer les fichiers inutilisés** fait le ménage en une fois.

Tant que le projet est ouvert, un retrait s'annule avec ⌘Z. Le fichier n'est effacé du dossier qu'à la fermeture du projet.

## Si un objet ne s'affiche pas

Il apparaît comme un cube rouge en fil de fer, avec une alerte dans les Calques et la raison dans les Propriétés. En général, le fichier est abîmé ou dans un format non pris en charge.
