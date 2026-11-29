# Templates et plugins

## Les templates

Un template change l'habillage de l'appli : couleurs, polices, logo de l'accueil, et l'apparence des pages que voient vos visiteurs. Il ne change rien à vos projets.

<!-- themes -->

Pour changer : **Réglages › Templates** sur l'accueil, puis **Utiliser**. L'appli se recharge ; faites-le depuis l'accueil, projet fermé. Chaque projet garde le template de l'éditeur qui l'a créé : sa page publiée et ses liens de test sont à ces couleurs, même publiés depuis un autre template. La page de scan d'une cible de diffusion appartient au template par défaut, le template ouvert sans catalogue : à ses couleurs, elle ne montre que les projets de ce template publiés sur cette cible. Les templates qui ont un catalogue ont leur propre lecteur (voir Publier). Si l'onglet indique que le template est imposé, il ne peut pas être changé.

## Les plugins

Un plugin ajoute une fonction à l'appli : un nouveau comportement, un format d'import, une cible de publication…

1. Ouvrez **Réglages › Plugins**.
2. Cliquez sur **Ajouter un plugin…**, ou déposez le fichier sur l'onglet.
3. Lisez sa fiche, puis cliquez sur **Installer**.

Certains plugins sont **fournis avec AR** (en tête de l'onglet) : on les active ou on les désactive, sans les retirer ; un template peut en activer d'office.

Un plugin est un fichier **.arplugin**. L'interrupteur **Activé** le coupe sans le retirer ; la corbeille le retire. Une nouvelle version du même plugin remplace l'ancienne.

Un plugin est du code : il tourne dans l'appli, avec accès à vos projets et à vos réglages de publication. N'installez que des plugins dont vous connaissez l'auteur.

## Créer un plugin

Un .arplugin est une archive .zip qui contient :

- `plugin.json`, la fiche : `id`, `name`, `version`, `kinds`, et en option `author`, `description`, `minApp` ;
- `main.js`, le code.
