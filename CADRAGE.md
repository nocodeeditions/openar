# Cadrage — AR

## À quoi sert l'appli
Créer des expériences de réalité augmentée sans coder, puis les publier sur le web (WebAR) : les visiteurs ouvrent un
lien ou un QR code sur leur téléphone, sans application à installer.

## Pour qui
Rudy (No Code éditions) en premier, puis les créateurs de l'espace NoCode. L'éditeur s'utilise sur ordinateur
(Chrome ou Edge conseillés), la page publiée sur téléphone.

## Ce que fait l'appli
- Éditeur 3D : formes, textes, modèles glTF (animations comprises), images, GIF/WebP animés, vidéos à fond
  transparent (WebM + version iPhone HEVC), sons.
- Comportements : déclencheur (début, appui, proximité) → suite d'actions.
- Ancrages : surface horizontale/verticale, image repère (suivi d'image), géolocalisation (placée comme une surface).
- Export WebAR en dossier ou .zip (page autonome à héberger en HTTPS), version Quick Look pour iPhone.

## Données
Côté serveur : seulement les liens de test (« Tester sur mon téléphone »), effacés à leur expiration (1 h à 7 jours). Les projets restent sur l'ordinateur de la personne : dans un dossier local
(Chrome/Edge) ou dans le stockage du navigateur. L'appli fonctionne hors ligne (PWA).

## Services okto.it
Aucun pour l'instant. Prévu : « Publier avec Okto » (une expérience publiée = une appli de l'espace).

## Cibles
Web (ordinateur pour l'éditeur, téléphone pour les expériences publiées).

## Temps 2 (décidé le 17/11)
Renommer en ar.okto.it, réécrire les libellés, éditeur open source.
