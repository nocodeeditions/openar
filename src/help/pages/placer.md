# Placer les objets

## Se déplacer dans la vue 3D

- Faites glisser dans le vide pour tourner autour de la scène ; molette ou pincement du pavé tactile pour zoomer.
- **Cadrer** (touche F) centre la vue sur l'objet sélectionné ; ⇧F montre toute la scène.
- Le quadrillage donne l'échelle : un carreau mesure 25 cm, un trait clair revient tous les mètres. La légende est en bas à droite.

## Sélectionner

Cliquez sur un objet dans la vue, ou sur son nom dans **Calques**. Échap désélectionne.

## Les outils

En haut à gauche de la vue :

- **Sélectionner** (V) : choisir un objet, sans poignées.
- **Déplacer** (E) : tirez les flèches pour bouger l'objet sur un axe.
- **Faire pivoter** (R) : tirez les cercles pour le tourner.
- **Redimensionner** (S) : tirez les poignées pour changer sa taille.

## Régler au chiffre près

Dans **Propriétés**, avec l'objet sélectionné :

- **Position (cm)** : X (gauche-droite), Y (hauteur), Z (avant-arrière). L'ancrage est le point 0 ; sur une image repère, c'est le centre de l'image.
- **Rotation (°)**.
- **Taille (%)** : L (largeur), H (hauteur), P (profondeur).

Les flèches du clavier changent une valeur par petits pas, ⇧ + flèche par grands pas.

## Le cadenas de la taille

- **Fermé** (par défaut) : les proportions sont gardées. Changer L, H ou P agrandit tout l'objet d'autant ; la poignée Redimensionner fait de même.
- **Ouvert** : chaque dimension change seule, pour aplatir ou étirer un objet. Maintenez ⇧ en tirant la poignée pour garder les proportions le temps d'un geste.

## Raccourcis utiles

- **Poser au sol** (⌘. sur Mac, Ctrl+. sur PC) : remet l'objet à hauteur 0, posé sur le sol ou sur l'image.
- **Dupliquer** (⌘D) : la copie garde ses comportements.
- **Supprimer** (touche Suppr) : ses comportements partent avec lui, son fichier reste dans les fichiers du projet. ⌘Z annule.

## Les calques

L'onglet **Calques** liste les objets de la scène en cours, avec leur type (forme, texte, image png…).

- Double-cliquez sur un nom pour le renommer. Des noms clairs aident beaucoup pour les comportements : « Bouton play » plutôt que « Cube 3 ».
- Glissez un calque pour changer l'ordre de la liste.
- L'œil masque l'objet au départ : le visiteur ne le voit pas, jusqu'à ce qu'une action **Afficher** le fasse apparaître.
- Le cadenas verrouille l'objet : on ne peut plus le bouger avec les poignées, ce qui évite les déplacements par erreur. Ses Propriétés restent modifiables.
- Les sons n'apparaissent pas dans les calques : ils sont dans **Contenu › Fichiers du projet**.

## Autres réglages de l'objet

- **Visible au départ** : le même réglage que l'œil des calques.
- **Projette une ombre** : décochez-le pour un objet qui flotte, ou pour un texte.
- **Couleur** (forme, texte) ou **Teinte** (image, modèle).
