# Assistant IA

L'assistant est une conversation avec une IA, ouverte à côté de votre projet. Vous écrivez ce que vous voulez faire, et l'IA le fait dans l'éditeur : ajouter des objets, régler une scène, créer des comportements.

## L'ouvrir

Cliquez sur le bouton **✨** (Assistant IA), en haut de l'éditeur. Le panneau s'ouvre à droite des Propriétés. Il n'existe que sur ordinateur.

## Choisir son IA

Trois IA au choix, chacune avec **votre clé API** (pas un abonnement : ces entreprises ne permettent pas à une autre appli de se connecter avec un compte grand public).

| IA | Pour qui | Où créer la clé |
| --- | --- | --- |
| Claude (Anthropic) | La plus fiable pour les demandes compliquées ; payante | platform.claude.com |
| Gemini (Google) | Offre gratuite limitée : pratique pour débuter | aistudio.google.com |
| Mistral (Mistral AI) | Entreprise française, demandes traitées en Europe | console.mistral.ai |

1. Créez un compte sur le site de l'IA choisie, puis créez une clé API (pour Claude, ajoutez d'abord des crédits).
2. Dans le panneau Assistant, choisissez l'**IA**, collez la clé, choisissez un modèle, puis **Enregistrer**.

Chaque IA garde sa propre clé : vous pouvez passer de l'une à l'autre avec le bouton réglages du panneau. Changer d'IA ou de modèle commence une nouvelle conversation. **Oublier la clé** efface la clé de l'IA affichée.

Les offres gratuites ont des limites (nombre de demandes par minute et par jour). Avec elles, Google et Mistral peuvent se servir de vos demandes pour améliorer leurs modèles : lisez leurs conditions avant d'y envoyer un projet confidentiel.

## Les modèles

| Modèle | Pour |
| --- | --- |
| Claude Opus 5.5 | Les demandes compliquées ; le plus capable |
| Claude Sonnet 5.5 | Le bon compromis, plus rapide et moins cher |
| Claude Haiku 5.5 | Les petites demandes ; le plus rapide et le moins cher |
| Gemini Flash (dernière version) | Rapide, offre gratuite ; suit toujours la version la plus récente |
| Gemini 4 Hydrogen | Le plus récent de Google |
| Gemini 3.5 Flash-Lite | Le plus rapide et le moins cher de Google |
| Mistral Large 4 | Le plus capable de Mistral |
| Mistral Small 4 | Plus rapide et moins cher |

Google et Mistral sortent souvent de nouveaux modèles. Pour en utiliser un qui n'est pas dans la liste : **Autre modèle (nom exact)…**, puis écrivez son nom tel qu'il apparaît dans la documentation de l'entreprise.

Toutes les IA n'ont pas le même niveau : pour une demande longue (plusieurs objets et comportements), Claude se trompe le moins. Si une IA rate une demande, **Annuler** défait ce qu'elle a fait ; découpez la demande ou essayez un autre modèle.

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

À chaque demande, le contenu du projet est envoyé à l'entreprise de l'IA choisie (Anthropic, Google ou Mistral AI) : noms, positions, comportements. Vos fichiers (modèles, images, sons) ne sont pas envoyés. Les clés restent dans ce navigateur, jamais sur le serveur de l'appli.
