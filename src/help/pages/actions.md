# Les 16 actions

## Réglages communs

- **Objet animé** : l'objet qui bouge. Par défaut **Cet objet** (celui qui porte le comportement), mais vous pouvez en choisir un autre.
- **Durée** : le temps d'une lecture, en secondes.
- **Délai** : l'attente avant le départ.
- **Lissage** : **Linéaire** (vitesse constante), **Progressif** (démarre doucement), **Dégressif** (finit doucement) ou **Lissage entrée-sortie** (les deux).
- **Lectures** et **Va-et-vient** : voir [Ajouter des interactions](#interactions).
- **Avec la précédente** : démarre en même temps que l'action d'avant.

## Mouvement

- **Déplacer** : décale l'objet de X, Y et Z centimètres par rapport à sa place. Avec 3 lectures, il avance trois fois.
- **Rotation** : tourne l'objet d'un angle donné. **Tangage** fait basculer d'avant en arrière, **Lacet** tourne sur lui-même à plat, **Roulis** penche sur le côté.
- **Redimensionner** : multiplie la taille, par exemple ×1,5 pour agrandir ou ×0,5 pour réduire de moitié. Avec 2 lectures à ×1,5, l'objet finit à ×2,25.
- **Faire tourner** : un tour complet par lecture, autour de l'**Axe** X, Y ou Z. **Sens inverse** change le sens. Mettez **Infini** pour une rotation sans fin.
- **Rebond** : l'objet saute sur place, à une **Hauteur** en cm et avec un nombre de **Rebonds** pendant la durée, puis retombe à sa place.
- **Orbite** : l'objet fait un tour complet **Autour de** l'ancrage ou d'un autre objet. **Sens inverse** change le sens.
- **Déplacer vers** : l'objet va vers une **Cible** (un autre objet, ou **La caméra (le visiteur)**) et s'arrête à l'**Éloignement** choisi. Vers le visiteur, il reste à sa hauteur.
- **Suivre** : pendant toute la durée, l'objet suit la cible en gardant l'éloignement choisi.
- **Viser** : l'objet se tourne vers la cible. Avec **Préserver l'axe vertical**, il pivote seulement à plat, ce qui convient à un personnage ou à un panneau ; décoché, il s'incline aussi vers le haut ou vers le bas.

## Apparition

- **Afficher** : fait apparaître l'objet, avec l'**Effet** **Sans**, **Fondu**, **Mise à l'échelle** ou **Fondu et mise à l'échelle**.
- **Masquer** : fait disparaître l'objet, avec les mêmes effets.

## Temps

- **Attendre** : une pause de la durée choisie avant l'action suivante.

## Médias

- **Lire le son** : joue un **Son** des fichiers du projet, au **Volume** choisi. L'action suivante n'attend pas la fin du son.
- **Lire l'animation** : relance depuis le début une vidéo, une animation (GIF) ou l'animation d'un modèle 3D. Pour un modèle qui en contient plusieurs, **Animation n°** choisit laquelle.

## Navigation

- **Ouvrir l'URL** : ouvre une page web. L'**Adresse** doit commencer par https://. Utile pour un bouton « En savoir plus ».
- **Changer la scène** : passe à une autre **Scène** du projet.

## Photo et vidéo

Ce n'est pas une action : sur son téléphone, le visiteur a toujours un déclencheur en bas de l'écran, une fois la scène posée, comme dans l'appareil photo : **Photo** ou **Vidéo**, puis le bouton rond. Il photographie ou filme ce qu'il voit, l'image de la caméra et les objets de la scène, en haute définition (la photo à la meilleure résolution que le navigateur donne, la vidéo en 1080 × 1920, une minute au plus). Il peut ensuite l'**Enregistrer** ou la **Partager**. Sur iPhone, **Enregistrer** ouvre la fenêtre de partage du téléphone : « Enregistrer l'image » (ou « la vidéo ») la range dans Photos. Rien n'est envoyé ailleurs, et il n'y a rien à régler dans l'éditeur.
