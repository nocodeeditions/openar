# Ajouter des interactions

Un **comportement** dit à l'appli : « quand ceci arrive, fais cela ». Il se compose d'un **déclencheur** (quand ?) suivi d'une ou plusieurs **actions** (quoi ?). Tout se règle dans le panneau **Comportements**, en bas.

## Créer un comportement

1. Sélectionnez l'objet qui portera le comportement.
2. Cliquez sur **+ Déclencheur** et choisissez quand il démarre.
3. Cliquez sur **+ Action** et choisissez ce qui se passe. Ajoutez autant d'actions que vous voulez.
4. Cliquez sur une action pour la régler : objet animé, durée, délai… ([Les 16 actions](#actions)).
5. Passez en **Aperçu** (touche P) pour essayer.

## Les déclencheurs

- **Début** : dès que la scène apparaît.
- **Appuyer** : quand le visiteur touche l'objet.
- **Entrer dans la zone de proximité** : quand le visiteur s'approche à moins d'une certaine distance de l'objet.
- **Sortir de la zone de proximité** : quand il s'en éloigne.

Le bouton **Réglages** du comportement permet de choisir :

- **Objet à toucher** ou **Objet surveillé** : par défaut l'objet lui-même. Vous pouvez en choisir un autre, par exemple toucher un bouton pour faire bouger un personnage.
- **Distance de proximité**, en mètres.
- **Reproduire** : combien de fois toute la suite d'actions se joue, ou **Infini**.
- **Autoriser le redéclenchement** : si le visiteur touche à nouveau pendant que la suite se joue, elle repart du début. Décoché, le nouveau toucher est ignoré tant que la suite n'est pas finie.
- **Ignorer si masqué** : rien ne se passe tant que l'objet est caché.

## Enchaîner ou lancer en même temps

- Par défaut, les actions se jouent **l'une après l'autre**, avec une flèche entre elles.
- Cochez **Avec la précédente** sur une action pour qu'elle démarre **en même temps** que celle d'avant. Une chaîne remplace alors la flèche.
- Des actions lancées ensemble forment un groupe : la suite reprend quand **toutes** sont finies.
- **Délai** : attente avant le départ d'une action. **Attendre** : une pause entre deux actions.
- Les flèches ‹ › d'une action changent sa place ; la corbeille la supprime.

## Répéter

- **Lectures**, sur une action de mouvement (Déplacer, Rotation, Redimensionner, Faire tourner, Rebond, Orbite) : combien de fois elle se joue, ou **Infini**.
- **Va-et-vient**, pour Déplacer, Rotation et Redimensionner : l'objet fait l'aller puis revient à sa place.
- Attention : une action réglée sur **Infini** ne se termine jamais. Les actions placées *après* elle ne démarreront donc pas, et l'appli vous prévient. Pour les lancer quand même, cochez **Avec la précédente** sur l'action suivante.

## Plusieurs comportements

Un objet peut en avoir plusieurs : par exemple un au **Début**, qui le fait tourner sans fin, et un sur **Appuyer**, qui le fait rebondir. En haut du panneau, **Tout** montre les comportements de la scène, **Sélectionné** ceux de l'objet sélectionné. L'interrupteur **Actif** coupe un comportement sans le supprimer.

---

## Exemple 1 : un objet qui apparaît quand on s'approche

1. Sélectionnez l'objet et décochez **Visible au départ** dans Propriétés.
2. Ajoutez un déclencheur **Entrer dans la zone de proximité** et, dans **Réglages**, choisissez une distance de 1,5 m. Laissez **Ignorer si masqué** décoché : l'objet est justement caché au départ.
3. Ajoutez l'action **Afficher**, avec l'effet **Fondu**.

## Exemple 2 : un bouton qui lance un son et fait tourner un personnage

1. Sélectionnez le bouton et ajoutez un déclencheur **Appuyer**.
2. Ajoutez l'action **Lire le son** et choisissez le son.
3. Ajoutez l'action **Faire tourner**, puis dans **Objet animé**, choisissez le personnage. Cochez **Avec la précédente** : le son et la rotation partent ensemble.

## Exemple 3 : une suite d'actions en boucle

1. Ajoutez un déclencheur **Début** sur un objet.
2. Ajoutez les actions **Déplacer** (20 cm vers le haut), **Attendre** (1 s), puis **Déplacer** (20 cm vers le bas).
3. Dans **Réglages**, réglez **Reproduire** sur **Infini**.

## Bon à savoir

- **Lire le son** n'attend pas la fin du son : l'action suivante part tout de suite. Pour enchaîner après le son, ajoutez une action **Attendre** de la durée du son.
- Dans une suite répétée sans fin, c'est indispensable : sans **Attendre**, le son serait relancé en boucle sans pause.
- Chaque passage en **Aperçu** repart de l'état de départ de la scène : ce qui bouge pendant l'aperçu ne modifie pas votre projet.
