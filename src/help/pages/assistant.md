# Assistant IA

L'assistant est une conversation avec Claude, l'IA d'Anthropic, ouverte à côté de votre projet. Vous écrivez ce que vous voulez faire, et l'IA le fait dans l'éditeur : ajouter des objets, régler une scène, créer des comportements.

## L'ouvrir

Cliquez sur le bouton **✨** (Assistant IA), en haut de l'éditeur. Le panneau s'ouvre à droite des Propriétés. Il n'existe que sur ordinateur.

## La première fois : votre clé API

L'assistant utilise **votre clé API Anthropic**, pas un abonnement Claude : Anthropic ne permet pas à une autre appli de se connecter avec un compte Claude.

1. Créez un compte sur la console d'Anthropic (platform.claude.com), ajoutez des crédits, puis créez une clé API.
2. Dans le panneau Assistant, collez la clé, choisissez un modèle, puis **Enregistrer**.

La clé reste dans ce navigateur. Les demandes sont facturées par Anthropic sur votre compte, quelques centimes chacune en général. Pour changer de clé ou de modèle : le bouton réglages du panneau. **Oublier la clé** l'efface de ce navigateur.

| Modèle | Pour |
| --- | --- |
| Claude Opus 5.5 | Les demandes compliquées ; le plus capable |
| Claude Sonnet 5.5 | Le bon compromis, plus rapide et moins cher |
| Claude Haiku 5.5 | Les petites demandes ; le plus rapide et le moins cher |

## Ce qu'il sait faire

- Ajouter des formes, des textes, et les fichiers déjà importés dans le projet (modèles, images, vidéos, animations).
- Déplacer, tourner, agrandir, colorer, masquer ou supprimer des objets.
- Ajouter, régler ou supprimer des scènes : ancrage, image repère, lieu GPS.
- Créer des comportements : par exemple « quand on touche le cube, il tourne puis le son joue ». Voir [Ajouter des interactions](#interactions).
- Répondre à vos questions sur le projet.

Il ne crée pas de fichiers : importez d'abord vos modèles, images et sons, puis demandez-lui de les utiliser. Il ne publie pas, ne teste pas sur téléphone et n'exporte pas : ces boutons restent les vôtres.

## Bien l'utiliser

- Une demande à la fois, en phrases simples : « Ajoute un texte Bienvenue au-dessus de la porte ».
- Chaque modification apparaît dans le panneau avec un ✓. Le bouton **Annuler** de l'éditeur la défait.
- **Arrêter** interrompt une demande en cours ; ce qui est déjà fait reste.
- **Nouvelle conversation** repart de zéro, sans toucher au projet.

## Vos données

À chaque demande, le contenu du projet est envoyé à Anthropic : noms, positions, comportements. Vos fichiers (modèles, images, sons) ne sont pas envoyés.
