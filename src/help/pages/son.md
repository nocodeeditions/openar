# Ajouter du son

Un son ne se pose pas dans la scène comme un objet. Il est rangé dans les fichiers du projet, et c'est un **comportement** qui le fait jouer : au démarrage, quand on touche un objet, quand on s'en approche…

## 1. Importer le son

- Dans le panneau **Contenu**, cliquez sur **Importer des fichiers…**, ou glissez le fichier dans la fenêtre.
- Formats acceptés : .mp3, .wav, .m4a, .ogg, .aac. Préférez le .mp3, plus léger.
- Le son apparaît dans **Fichiers du projet**, marqué « inutilisé » tant qu'aucun comportement ne le joue. Il n'apparaît pas dans les calques.

## 2. Le faire jouer

1. Sélectionnez l'objet qui lancera le son, par exemple un bouton ou un personnage.
2. Dans le panneau **Comportements**, cliquez sur **+ Déclencheur** et choisissez quand le son part :
   - **Début** : dès que la scène apparaît ;
   - **Appuyer** : quand le visiteur touche l'objet ;
   - **Entrer dans la zone de proximité** : quand le visiteur s'approche. La distance se règle dans **Réglages** du comportement.
3. Cliquez sur **+ Action**, puis **Lire le son**.
4. Dans **Son**, choisissez le fichier. Réglez le **Volume** et, si besoin, un **Délai** avant le départ.

## 3. Vérifier

Passez en **Aperçu** (en haut, ou touche P), puis essayez sur votre téléphone avec **Tester**.

## Bon à savoir

- Sur téléphone, le navigateur n'autorise le son qu'après un geste du visiteur : c'est le bouton « Démarrer l'expérience » qui le débloque.
- Sur iPhone, le mode silencieux coupe le son des pages web.
- Le son d'une vidéo n'a pas besoin de comportement : activez **Avec le son** dans les propriétés de la vidéo.
- **Lire le son** n'attend pas la fin du son : voir [Ajouter des interactions](#interactions).
- Un son lourd ralentit le chargement : coupez les silences et visez quelques centaines de Ko.
- Si vous retirez un son des fichiers du projet, les actions « Lire le son » qui l'utilisaient n'ont plus de son choisi.
