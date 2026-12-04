# Changelog

Versions 0.1 à 0.19 : `CHANGELOG-0.1-0.19.md` (la fenêtre Nouveautés affiche les deux fichiers).

## 0.50.7 — 2026-12-04

- **Arbre, racines qui faisaient « tentacules »** (vidéo de Rudy sur iPhone) : les 9 racines fines, en étoile régulière et effilées en pointe, sont remplacées par 5 à 7 contreforts de vieil arbre : courts, épais, d'écarts et de longueurs inégaux, en brins torsadés comme le tronc, avec un nœud, qui plongent vite vers le sol et s'y terminent arrondis. Au pied du tronc, les brins descendent presque droit (la torsade démarre doucement) et reposent sur le sol au lieu d'y être écrasés ; leurs bouts sont arrondis : tubes épais laissés ouverts, ils se voyaient en voiles pointus à travers la matière translucide. Hauteur du tronc, branches et accroche des phrases inchangées. Essai validé par Rudy sur la page d'essai de l'Arbre.
- **Vérifié** : eslint, tsc, 112 tests, rendu de trois arbres hors appli. **Non vérifié** : un vrai téléphone.

## 0.50.6 — 2026-12-04

- **Vue 3D sur ordinateur, bouton « Scènes » en trop** (capture de Rudy) : le bouton qui replie le menu des scènes, prévu pour le téléphone seulement, apparaissait aussi en bas à droite sur ordinateur, par-dessus le bouton plein écran, et la rangée des scènes n'était pas affichée. Le menu était réglé avant que la page passe en vue 3D ; il est maintenant réglé de nouveau à ce moment-là : sur ordinateur, la rangée des scènes en bas, sans bouton « Scènes ».
- **Vérifié** : eslint, tsc, tests. **Non vérifié** : dans un navigateur.

## 0.50.5 — 2026-12-04

- **Arbre, sol qui clignotait** (vidéo de Rudy sur iPhone) : les racines posées à plat sur le sol disparaissaient par carrés d'une image à l'autre. Le sol d'ombre, invisible, était à la même hauteur et inscrivait sa profondeur : les deux se battaient. Il ne l'inscrit plus (lecteur et éditeur) ; les ombres portées restent affichées.
- **Vérifié** : eslint, tsc, 112 tests. **Non vérifié** : un vrai téléphone.

## 0.50.4 — 2026-12-04

- **Éditeur, menus déroulants qui s'ouvraient trop haut** (signalé par Rudy sur « Lissage ») : quand la place manquait sous le champ, la liste s'ouvrait au-dessus mais était placée comme si elle mesurait toujours 320 px, d'où un grand vide entre le champ et une liste courte. Elle est maintenant collée au champ, s'ouvre du côté où il y a le plus de place (en dessous s'il y a au moins 240 px) et sa hauteur s'ajuste à la place disponible. Vaut pour tous les déroulants de l'éditeur (listes de choix, ajout de déclencheur ou d'action) et tous les templates.
- **Vérifié** : eslint, tsc, 112 tests. **Non vérifié** : dans un navigateur.

## 0.50.3 — 2026-12-04

- **Lecteur, photo qui plantait après plusieurs changements de scène** (signalé par Rudy sur téléphone) : l'iPhone manquait de mémoire au déclenchement et relançait la page. Trois fuites corrigées : (1) en suivi du sol (8th Wall), la photo passait par notre second rendu, caché, qui gardait ensuite une copie de toute la sculpture dans la carte graphique et un tampon plein écran ; la photo utilise maintenant un rendu jetable dont la mémoire est rendue aussitôt, et notre rendu caché passe à 1 × 1 pixel tant que 8th Wall dessine ; (2) les canevas des textures (une par phrase, des centaines par sculpture) gardaient leur mémoire jusqu'au ramasse-miettes : elle est rendue dès qu'on quitte la scène ; (3) même chose pour les ombres et le halo de l'Orbe.
- `?debug` : ligne « mémoire » (textures et formes gardées par la carte graphique au moment de la photo), pour voir si le compte grimpe d'une scène à l'autre.
- **Vérifié** : eslint, tsc, 112 tests. **Non vérifié** : un vrai téléphone.

## 0.50.2 — 2026-12-04

- **Lecteur, bouton « Scènes »** (demande de Rudy) : pendant l'expérience, les scènes ne sont plus affichées en permanence. Un seul bouton « Scènes », en bas à droite à hauteur du déclencheur, déplie la colonne des scènes (même place qu'avant, défilement et fondu s'il y en a beaucoup) ; elle se replie dès qu'une scène est choisie (ou au second appui), pour libérer la vue. La vue 3D sur ordinateur garde sa rangée de scènes en bas.
- **Vérifié** : eslint, tsc, 112 tests. **Non vérifié** : un vrai téléphone.

## 0.50.1 — 2026-12-04

- **Arbre, Boucle au sol : formes au hasard** (demande de Rudy, validée sur l'essai https://claude.ai/artifact/QSyVgtZNWLXUoDrvwMfCHm) : une phrase couchée au sol ne fait plus toujours une boucle. Chacune tire sa forme : droite, ondulée (quelques vagues plus ou moins larges), arc doux à gauche ou à droite, en S, ou boucle (plus rare). Les bandes couchées sont à des hauteurs très légèrement différentes : celles qui se croisent ne clignotent pas.
- **Vérifié** : eslint, tsc, 112 tests ; rendu de l'option sur quatre arbres à 10 cm dans Chrome sans fenêtre. **Non vérifié** : un vrai téléphone.

## 0.50.0 — 2026-12-03

- **Arbre : réglage « Phrases trop longues »**, au choix dans l'éditeur (retour de Rudy sur la 0.49.3 : les branches hautes faisaient des antennes nues ; essai comparé https://claude.ai/artifact/QSyVgtZNWLXUoDrvwMfCHm, Rudy aime les deux et veut garder le choix). Concerne seulement les phrases qui toucheraient le sol depuis les branches (texte haut : à 10 cm, la phrase de 7,2 m et quelques-unes d'environ 4 m) ; l'arbre, son tronc et son pied bonsaï ne changent pas.
  - **Branche maîtresse** (par défaut) : une seule branche part de la fourche et prolonge l'arbre en pointe, torsadée et coudée comme le tronc, avec des branches tout du long, de plus en plus courtes vers la cime. Elle porte des phrases ordinaires sur toute sa hauteur et les plus longues à sa cime. Remplace les une ou deux branches hautes nues de la 0.49.3.
  - **Boucle au sol** : pas de branche de plus. La phrase trop longue pend jusqu'au sol, s'y courbe et s'y couche face vers le ciel, en s'enroulant sur près d'un tour ; elle ne se balance pas.
- **Vérifié** : eslint, tsc (appli et serveur), 112 tests (dont la lecture du réglage), build ; rendu des deux options avec 289 phrases à 10 cm sur deux arbres dans Chrome sans fenêtre (code de Sonar). **Non vérifié** : le réglage dans l'éditeur dans un navigateur, un vrai téléphone.
- **Aussi dans cette version** (commit 99527ec, d'une session parallèle, sans numéro) : vue 3D, tapis ouvert un peu plus loin (8 m au lieu des 7 m de la 0.49.4, demande de Rudy).
- **Numérotation** : plusieurs sessions ont travaillé en parallèle le 3 décembre. Pas de 0.49.5 (numéro sauté) ; deux versions portent le numéro 0.49.3 (le cartel du lecteur et les branches hautes de l'arbre) ; la 0.50.0 a été commitée sans changer `package.json`, corrigé ensuite.

## 0.49.7 — 2026-12-03

- **Liste « World » du lecteur Sonar refaite comme la page /ar de Punchlines** (demande de Rudy). En-tête comme la page d'un projet : « ‹ Retour » en texte gris en haut à gauche (comme « ‹ Sonar »), titre « World » centré en italique (comme le nom du projet). **Logo du thème en tête de la liste**, comme sur la page d'un projet (pour tout thème qui a un logo : Sonar, AiR, Okto.it ; plus bas sur téléphone, sous le bouton de retour). Vignettes carrées bordées de blanc (miniature carrée, comme la couverture du projet), titre en capitales espacées et ligne « auteurs · année » en dessous, couleurs inversées au survol. Grille centrée prévue pour beaucoup de projets : vignettes de 180 à 220 px (5 par ligne à 1440 px), 2 par ligne sur téléphone ; un projet seul est centré. Le bouton Quick Look et la distance (projets géolocalisés) restent dans la vignette. Seulement le thème Sonar (et AiR qui le reprend).
- **Vérifié** : rendu dans Chrome sans fenêtre (styles du lecteur et du thème Sonar) avec 1 puis 11 projets, à 390 px et 1440 px : pas de débordement, cibles ≥ 44 px. **Non vérifié** : un vrai téléphone.

## 0.49.6 — 2026-12-03

- **Cartel du lecteur à la largeur de sa miniature** (demande de Rudy : sur un écran bas, la miniature réduite laissait de grandes marges de côté). Le cartel prend la largeur de la miniature plus ses marges : même marge (20 px) en haut, à gauche et à droite (280 px de large au moins, 420 px au plus). Le texte passe donc sur plus de lignes.
- **Description longue dans un bloc qui défile** : au-delà de 10 lignes, la description défile dans le cartel.
- **Vérifié** : eslint, tsc, tests ; rendu du cartel (thème Sonar, longue description) dans Chrome sans fenêtre à 390 × 844 et 600 × 640. **Non vérifié** : un vrai téléphone.

## 0.49.4 — 2026-12-03

- **Vue 3D sur ordinateur : même cadrage à l'ouverture de chaque scène** (demande de Rudy : Cube et Arbre s'ouvraient de trop loin, Tropiques et Orbe juste bien). Cube, Arbre et Tapis s'ouvrent maintenant au cadrage des Tropiques et de l'orbe (recul de 1,3 × la taille de la sculpture + 1 m ; le tapis, vu d'un peu plus haut, à 7 m au lieu de 9,5 m). Les Tours gardent leur recul de 7,5 m : elles sont très hautes (choix de Rudy).
- **Tapis toujours lisible à l'ouverture** : le point de vue revient à chaque changement de scène du même côté de la sculpture, celui d'où les phrases du tapis se lisent à l'endroit (rotation de l'objet dans la scène comprise). Avant, la caméra gardait l'angle de la scène précédente (ou de la rotation lente du plein écran) et le tapis pouvait s'ouvrir à l'envers.
- **Vérifié** : eslint, tsc, tests. **Non vérifié** : rendu à l'écran.

## 0.49.3 — 2026-12-03

- **Cartel du lecteur : marges autour de la miniature et du bouton Fermer** (demande de Rudy : la miniature touchait le cadre en haut, Fermer le touchait en bas). Même marge (20 px) en haut, à gauche, à droite et en bas ; la miniature ne dépasse plus 45 % de la hauteur de l'écran (sur un écran bas, elle rapetisse et se centre). Quand le cartel est plus haut que l'écran, c'est le fond qui défile, et non plus le cartel : ses marges du haut et du bas restent en place.
- **Vérifié** : eslint, tsc, tests ; rendu du cartel (thème Sonar) dans Chrome sans fenêtre à 390 × 844, 390 × 560 et 1440 × 900. **Non vérifié** : un vrai téléphone.

## 0.49.3 — 2026-12-03

- **Arbre : branches hautes au lieu du tronc étiré** (retour de Rudy sur la 0.49.2 : le tronc étiré vers le haut faisait perdre le côté bonsaï). L'arbre redevient exactement celui d'avant. Quand une phrase est trop longue pour lui (le dixième le plus haut de ses rameaux ne lui laisse pas 15 cm sous elle), une branche de plus part de la fourche et monte juste assez haut, avec une ramure légère au bout ; deux branches, de part et d'autre, si plus de 6 phrases en ont besoin. Seules ces phrases trop longues pendent sur les branches hautes : les autres restent dans l'arbre. À 10 cm de texte, avec les phrases de Punchlines : une branche jusqu'à 7,6 m environ, pour la phrase de 7,2 m et quelques autres longues.
- **Vérifié** : eslint, tsc, 111 tests (arbre identique avec ou sans branche haute, phrase de 7,2 m au-dessus du sol, phrase courte jamais sur la branche haute) ; rendu de 289 phrases à 10 cm sur trois arbres dans Chrome sans fenêtre : bande la plus basse à 15–20 cm du sol. **Non vérifié** : un vrai téléphone.

## 0.49.2 — 2026-12-03

- **Arbre : tronc qui s'allonge avec la hauteur du texte** (demande de Rudy, texte passé à 10 cm : les phrases les plus longues touchaient le sol). À l'ouverture, l'arbre mesure sa plus longue phrase ; si le dixième le plus haut de ses rameaux ne suffit pas pour qu'elle pende à 15 cm du sol, le tronc s'étire d'autant (au plus 10 m) : le pied évasé et les racines ne bougent pas, la couronne monte sans changer de forme. Avec 5 cm de texte, l'arbre ne change pas ; à 10 cm, la plus longue phrase de Punchlines (7,2 m) allonge le tronc d'environ 3,3 m, pour un arbre de près de 8 m. Une phrase ajoutée plus tard et plus longue que prévu pend au plus haut des rameaux. La vue 3D du lecteur cadre l'arbre selon sa hauteur réelle.
- **Vérifié** : eslint, tsc, 111 tests (dont un pour le tronc allongé et une bande de 7,2 m) ; rendu de 289 phrases à 10 cm sur deux arbres dans Chrome sans fenêtre : le bas de la bande la plus basse est à 18 cm du sol. **Non vérifié** : un vrai téléphone.

## 0.49.1 — 2026-12-03

- **Menu des scènes en colonne à droite** pendant l'expérience (essai de Rudy sur téléphone : le bouton « Tours » était hors de l'écran, la rangée ne défilait pas car elle ne prenait pas les gestes, et « Tapis » touchait le bord). Choix de Rudy : les boutons les uns sous les autres contre le bord droit, à portée du pouce de la main qui tient le téléphone, entre la barre du haut et Photo / Vidéo, partant du bas, tous de la même largeur (44 px de haut). S'ils ne tiennent pas, la colonne défile, avec un fondu du côté où il reste des scènes ; la scène en cours reste visible. Le menu ne prend les gestes que s'il défile (sinon l'espace libre reste à la scène). Le curseur d'exposition (caméras qui le permettent) passe à gauche. Vue 3D (ordinateur) : rangée en bas comme avant, qui défile maintenant elle aussi quand elle déborde.
- **Lecture du projet plus tolérante au réseau** (message « Impossible de lire cette expérience : elle n'est plus en ligne… » vu par Rudy alors que le projet était en ligne : coupure passagère du réseau du téléphone) : deux nouveaux essais (après 0,8 puis 2 s) si le réseau ne répond pas, si le serveur flanche ou si scene.json arrive tronqué. Si ça échoue encore : « Connexion impossible : vérifiez votre réseau, puis réessayez. » avec un bouton **Réessayer** (recharge la page). « N'est plus en ligne » reste pour un projet vraiment absent (404…).
- **Vérifié** : eslint, tsc, 110 tests ; rendu de la colonne à 390 px dans Chrome sans fenêtre (styles du lecteur et du thème Sonar) avec 6 scènes, puis 14 (défilement, fondus). **Non vérifié** : un vrai téléphone (défilement au doigt), le bouton Réessayer en situation.

## 0.49.0 — 2026-12-03

- **Arbre de punchlines** (demande de Rudy du 3 décembre, d'après un arbre bleuté vu dans une vidéo ; essai validé : https://claude.ai/artifact/NCa21WK1msie3dXmd3smhm) : nouvelle disposition « Arbre » du mur de phrases et tuile « Arbre » du plugin Punchlines (1.2.0). Un arbre fantôme, translucide et bleuté, au tronc de brins torsadés et noueux, pied large façon bonsaï, racines étalées, posé à plat au sol avec une ombre bleutée (`src/core/tree.ts`). **Une forme au hasard à chaque ouverture** (Rudy les aime toutes) ; un numéro de forme peut la fixer dans l'éditeur.
- Chaque phrase **pend en bande verticale**, entière et aussi longue qu'elle (texte de 5 cm ; jamais coupée : les longueurs varient), accrochée à un rameau au hasard, face vers l'extérieur ; les longues s'accrochent assez haut pour ne pas toucher le sol. **Animée comme sur Punchlines** : le texte défile dans un sens, les rectangles des capitales dans l'autre. Une bande sur deux à l'inverse (fond bleu nuit, texte de la couleur de l'objet). Les bandes se balancent un peu au vent.
- **Arrivée** : à l'ouverture, les phrases se déroulent une à une vers le bas depuis leur branche, dans un ordre au hasard, une toutes les 0,25 s (réglable). **En direct** : une phrase ajoutée se déroule aussitôt, sans message ; une phrase effacée **tombe tout droit** en tournant sur elle-même, reste au sol puis s'efface ; les autres ne bougent pas.
- Vue 3D du lecteur cadrée sur l'arbre entier. Éditeur : calque « arbre de phrases » avec son icône ; réglages forme, hauteur du texte, rythme.
- **Vérifié** : eslint, tsc, 110 tests (`tree.test.ts` : même numéro, même arbre ; rien sous le sol ; bandes verticales, face vers l'extérieur, au-dessus du sol) ; rendu du mur de Sonar dans Chrome sans fenêtre avec les 289 punchlines du jour : arbre n° 20 entier, déroulé en cours, vue rapprochée (rectangles des capitales), 5 phrases effacées qui tombent puis disparaissent, une phrase ajoutée, forme au hasard sans numéro. **Non vérifié** : l'éditeur dans un navigateur, le lecteur en ligne, un vrai téléphone (fluidité).

## 0.48.2 — 2026-12-03

- **Présence de l'orbe réglable dans l'éditeur** (oubli de la 0.48.1, remarque de Rudy) : nouvelle partie « Présence de l'orbe » des propriétés de l'orbe : taille et opacité des particules, bord renforcé (en multiples de la page Sillages), sphère sombre intérieure (opacité, rayon, bord adouci ; 0 : aucune), halo (0 : aucun). Par défaut, les réglages choisis par Rudy (1,5 ×, 1,5 ×, 1,5 ×, 25 %, 75 %, 75 %, 25 %) : une orbe déjà posée garde le même aspect.
- **Vérifié** : eslint, tsc, tests. **Non vérifié** : l'éditeur dans un navigateur, un vrai téléphone.

## 0.48.1 — 2026-12-03

- **Orbe plus présente** (essai de Rudy sur téléphone : « pas super visible » ; réglages choisis par Rudy sur une page d'essai avec sa photo, https://claude.ai/artifact/NtPAWjYLLpb3L7eUFiYdbc) : **sphère sombre** à l'intérieur (25 % au centre, 75 % du rayon, effacée avant le bord) ; **halo** doux de la couleur dominante (25 %, toujours face à la caméra) ; particules 1,5 × plus grosses et plus opaques, bord renforcé 1,5 ×. **Particules lumineuses sur la caméra** (choix de Rudy), comme sur fond sombre ; couleurs pleines seulement sur un fond clair.
- **Vue 3D du lecteur : fond noir et grille blanche** pour une scène qui contient une orbe (demande de Rudy : sur fond blanc, elle ne se voyait pas). Les autres scènes gardent leur fond (blanc pour un projet venu d'un site, gris sinon), au changement de scène aussi.
- **Plus d'ombre sous l'orbe** (choix de Rudy).
- **Vérifié** : eslint, tsc, 105 tests ; rendu (code de Sonar) dans Chrome sans fenêtre sur la photo de la pièce de Rudy et sur fond noir avec la grille blanche : centre assombri d'environ 13 %, halo orangé autour. **Non vérifié** : un vrai téléphone, le lecteur en ligne (vue 3D).

## 0.48.0 — 2026-12-03

- **Orbe des écritures** (décision de Rudy du 3 décembre : l'orbe chromatique de la page Sillages, seul, sans les points ni les tracés ni leurs interactions, dans une scène du projet Punchlines) : nouvelle disposition « Orbe » du mur de phrases et tuile « Orbe » du plugin Punchlines (1.1.0). Une sphère d'environ 94 000 particules, déformée par des tourbillons qui circulent (même shader et mêmes réglages que la sphère des écritures de Sillages, ramenés à un rayon de 1 : `src/core/orb.ts`). Chaque écriture a son territoire coloré (couleurs et places de Sillages, latin et coréen échangés), qui grandit avec son nombre de punchlines ; **mis à jour en direct** (nouvelle, modifiée ou effacée : seules les couleurs changent, l'orbe continue de tourner). Réglages du plugin : 1,5 m de diamètre, 50 cm au-dessus du sol, 0,7 tr/min autour d'un axe incliné de 23,4° ; réglables dans l'éditeur, avec la densité des particules (plus fluide sur un téléphone modeste). La taille des particules suit l'orbe, quel que soit l'écran.
- **Fond** (souhait de Rudy, à confirmer sur téléphone) : sur l'image de la caméra et sur le fond blanc de la vue 3D, particules en couleurs pleines (mélange normal) ; lumineuses comme dans Sillages (mélange additif) seulement sur un fond sombre opaque (éditeur, vue 3D d'un projet sans site). Sur une image de caméra simulée, le mélange lumineux délavait les couleurs vers le blanc. Le lecteur signale l'image de la caméra derrière la scène (`CAMERA_FEED`, tous les modes : 8th Wall, WebXR, caméra + gyroscope, image repère).
- Mur de phrases générique : champ de la catégorie (`group`, ex. « script ») et palette (`palette` : catégories et couleurs, sinon couleurs réparties par l'angle d'or). **Punchlines** doit envoyer l'écriture de chaque phrase (`script` dans `/api/ar/punchlines`, fait dans son dépôt, à mettre en ligne) : sans elle, l'orbe reste grise.
- **Ombre ronde au sol** sous l'orbe (celle des Tropiques), gardée au sol de la scène même si l'objet est monté par sa position ou mis à l'échelle (vérifié : 1 mm du sol, posée ou montée d'1 m).
- Éditeur : calque « orbe » avec son icône, pas de champ Couleur pour l'orbe. Vue 3D du lecteur cadrée sur l'orbe comme sur les Tropiques.
- **Vérifié** : eslint, tsc, 105 tests (`orb.test.ts`, couleurs identiques à three.js, comptage par écriture, palette du plugin) ; rendu de l'orbe (code de Sonar) dans Chrome sans fenêtre avec 279 phrases d'essai, sur fond sombre, fond blanc et image de caméra simulée. **Non vérifié** : un vrai téléphone (fluidité, rendu sur la caméra), l'éditeur et le lecteur en ligne.

## 0.47.1 — 2026-12-03

- **Éditeur : cadrage d'ouverture sur toute la scène** (demande de Rudy : le projet Punchlines s'ouvrait très près des tours). À l'ouverture d'un projet et au changement de scène, la vue 3D attend que chaque objet soit construit puis cadre l'ensemble (comme ⇧F), au lieu de la position fixe à 1,5 m environ. Une scène vide garde la vue par défaut. Si l'on bouge la vue avant la fin du chargement, rien ne change.
- **Vérifié** : eslint, tsc, 95 tests. **Non vérifié** : l'éditeur dans un navigateur (en local ou en ligne).

## 0.47.0 — 2026-12-03

- **Ordre des scènes par glisser-déposer** (demande de Rudy, tous les templates) : on glisse l'onglet d'une scène à sa nouvelle place, au-dessus de la vue 3D. À la souris, dès qu'on bouge ; sur tablette et téléphone, appui long puis glisser (un glisser rapide fait toujours défiler la barre). La barre défile seule près de ses bords. Au clavier : Alt + ← / → sur l'onglet. Le changement s'annule comme les autres. Les actions « Changer la scène » suivent leur scène (elles la visent par son identifiant). La première scène reste celle où commence la visite. Un projet publié prend le nouvel ordre à sa prochaine publication. Aide (Scènes, Raccourcis) mise à jour.
- **Lecteur : `&sid=<identifiant>`** ouvre une scène par son identifiant, qui ne change ni quand on change l'ordre des scènes ni quand on les renomme (pour la page /ar de Punchlines, qui lit maintenant l'ordre et les titres des scènes du projet). `&scene=` (place ou nom) marche toujours.
- **Vérifié** : eslint, tsc, 95 tests (`moveScene`, nouveau `scene-order.test.ts`) ; éditeur en local dans Chrome à 1440 px (glisser à la souris, clic simple, Alt + ←, annuler) et à 390 px en tactile (appui long puis glisser, glisser rapide sans déplacement, pas de débordement). **Non vérifié** : un vrai téléphone, l'éditeur en ligne, `&sid=` dans le lecteur en ligne.

## 0.46.0 — 2026-12-03

- **Cube de punchlines** (demande de Rudy, essai validé sur la page https://claude.ai/artifact/9nJ96CZF9Zd8o1AEaVHGDS) : nouvelle disposition « Cube » du mur de phrases et tuile « Cube » du plugin Punchlines. Les 4 tours d'1 m, coins à ± 1 m (un carré de 3 m au sol), arrêtées à 3 m de haut : un cube. Environ 115 phrases y tiennent (`fillTowers` dans `wall-layout.ts`) : chacune va sur la tour la moins haute si elle y tient, les petites comblent le haut, et chaque tour est ajustée à 3 m pile. **Nouvelle sélection toutes les 20 s**, les phrases pas encore montrées d'abord (les 289 phrases passent en 3 sélections environ). Une phrase ajoutée sur Punchlines entre aussitôt dans le cube ; une phrase effacée fait refaire la sélection. Réglables dans l'éditeur : hauteur des tours et durée d'une sélection (choix de Rudy), plus les réglages des tours.
- **Passage en vague** (choix de Rudy entre « Vague » et « Chute ») : les bandes se replient du bas vers le haut, puis les nouvelles se déplient. Les tracés des phrases sont gardés d'une sélection à l'autre.
- **Tours : ouverture en vague** (demande de Rudy) au lieu de la montée depuis le sol : chaque bande se déplie sur place, du bas vers le haut (2,4 s au plus pour tout le mur).
- Lecteur : vue 3D du cube reculée sur un écran étroit pour le voir entier ; sur téléphone, le menu des scènes laisse la place au bouton plein écran (il le chevauchait avec 4 scènes). Le menu des pages déjà publiées change à leur prochaine publication.
- **Vérifié** : eslint, tsc, 92 tests ; lecteur reconstruit en local avec une copie du projet Punchlines publié et une scène « Cube » (Chrome, 1440 et 390 px) : ouverture en vague des tours et du cube, changement de sélection. **Non vérifié** : un vrai téléphone, l'éditeur en ligne.

## 0.45.7 — 2026-12-03

- **Le bouton de retour mène là d'où l'on vient** (projet à double entrée, remarque de Rudy : venu du lecteur Sonar, on ne pouvait plus y revenir). Un projet ouvert depuis la liste « World » du lecteur (sa carte ajoute `&via=lecteur` à l'adresse) montre « ‹ Sonar » en haut à gauche, sur l'écran d'ouverture comme pendant l'expérience, au lieu du retour vers le site du projet ; la phrase « Sculptures réalisées avec SONAR, découvre toutes les expériences » n'y est plus (le visiteur vient du catalogue). Venu du site (liens de punchlines.nocode-editions.com/ar, QR codes), rien ne change : « ‹ Punchlines ». Un seul retour dans les deux cas. Le tutoiement de l'écran d'ouverture est gardé dans les deux cas.
- **Vérifié** : eslint, tsc, 90 tests. **Non vérifié** : le lecteur en ligne, un vrai téléphone.

## 0.45.6 — 2026-12-03

- **Lecteur : un projet choisi dans la liste « World » s'ouvre sur sa propre page** (vu par Rudy : Punchlines ouvert depuis le lecteur Sonar n'était pas celui qu'on a en venant du site Punchlines). Toucher sa carte ouvre maintenant `/lecteur/?p=<id>` (l'année demandée est gardée), la même page que les liens du site : écran d'ouverture, menu des scènes, « ‹ Punchlines », photos. Avant, le projet était chargé dans l'accueil du lecteur sans tout cela. Les pages de scan des cibles Open AR ne changent pas.
- **Vérifié** : eslint, tsc, 90 tests. **Non vérifié** : le lecteur en ligne, un vrai téléphone.

## 0.45.5 — 2026-12-02

- **Accueil du lecteur : plus de titre en italique sous le logo pendant le chargement** (vu par Rudy sur Sonar : « SONAR » en italique sous le logo). Le titre, qui double le logo du thème, n'était caché qu'une fois le script du lecteur lancé ; il l'est maintenant dès l'affichage de la page.
- **Vérifié** : eslint, tsc, tests. **Non vérifié** : le lecteur en ligne, un vrai téléphone.

## 0.45.4 — 2026-12-02

- **« ‹ Punchlines » sur l'écran d'ouverture** (demande de Rudy) : un projet venu d'un site (bouton de retour) montre ce retour en haut à gauche de l'écran d'ouverture, à la place du bouton de la barre pendant l'expérience. Il est discret : texte seul, gris, en capitales espacées dans le thème Sonar, et passe en blanc au survol. Sur téléphone (600 px de large au plus), le logo descend un peu pour lui laisser la place. Les autres projets ne changent pas.
- **Vérifié** : eslint, tsc, 90 tests ; lecteur en ligne avec ce code injecté (projet Punchlines), en 1440 × 800 et 390 × 844 : lien vers punchlines.nocode-editions.com/ar, rien ne se chevauche. **Non vérifié** : un vrai téléphone.

## 0.45.3 — 2026-12-02

- **Cartel : la miniature ne reste plus en cache** (vu par Rudy : le cartel du projet Punchlines montrait l'ancienne capture du tapis au lieu de l'image choisie dans les infos). L'hébergeur fait garder les fichiers 7 jours aux navigateurs ; la miniature publiée gardait le même nom (`miniature.jpg`). Elle prend maintenant un nom tiré de son contenu (`miniature-<empreinte>.jpg`) : une nouvelle image, un nouveau nom. La liste « World », le catalogue et l'aperçu des liens partagés utilisent ce même fichier (plus de `thumb.jpg` à part). À republier pour en profiter.
- **Accueil de l'éditeur** : la miniature de chaque projet est celle qui sera publiée (image importée dans les infos, image cible, ou aperçu de la vue 3D), et non plus toujours l'aperçu de la vue 3D.
- **Vérifié** : eslint, tsc, 90 tests. **Non vérifié** : une publication réelle, l'accueil avec un vrai dossier de projet.

## 0.45.2 — 2026-12-02

- **Ombre au sol** (Tropiques et tours) : elle restait sous l'objet quand on le montait par sa position (Tropiques à 1,5 m dans le projet Punchlines : l'ombre flottait). Elle est maintenant ramenée au sol de la scène juste avant chaque dessin, dans le lecteur comme dans l'éditeur (rotations de l'objet non compensées).
- Vue 3D des Tropiques : le cadrage tient compte de la position et de l'échelle de l'objet (la sphère montée à 1,5 m était coupée en haut).
- **Vérifié** : eslint, tsc, 90 tests ; lecteur en local, Tropiques montés à 1,5 m, en vue 3D : ombre au sol, sphère entière. **Non vérifié** : l'éditeur, le téléphone.

## 0.45.1 — 2026-12-02

- Éditeur, Propriétés d'un mur de phrases : plus d'annonce de l'arbre sous « Disposition » (demande de Rudy : l'arbre et l'orbe n'apparaîtront qu'une fois faits). Sur Punchlines, la page AR ne montre plus que Tours, Tapis et Tropiques, avec de nouvelles miniatures (vues 3D en plongée du lecteur Sonar).
- **Vérifié** : eslint, tsc, tests.

## 0.45.0 — 2026-12-02

- **Tropiques** (nouvelle disposition du mur de phrases, choix de Rudy) : toutes les phrases en briques bord à bord, en quinconce, sur la bande entre les tropiques (± 23,44°) d'une sphère invisible qui flotte au-dessus du sol. Chaque brique épouse la courbure de la sphère. Le nombre de rangées est calculé pour que toutes les phrases tiennent : leur hauteur s'ajuste (environ 5,5 cm pour 289 phrases sur 2,5 m) ; chaque rangée est ajustée pour faire le tour exactement (la phrase défile dans sa brique, qui en montre un peu plus ou un peu moins). Texte visible à l'envers à l'intérieur, comme les tours.
- Nouvel ordre au hasard à chaque ouverture et à chaque phrase ajoutée ou retirée ; à l'ouverture, les briques arrivent de l'extérieur, rangée après rangée depuis l'équateur ; ensuite, seule la nouvelle phrase arrive.
- Réglages (Propriétés) : diamètre de la sphère (2,5 m), hauteur au-dessus du sol (50 cm), rotation en tours par minute (1,2 : un tour en 50 s ; 0 : fixe), brique la plus longue ; le défilement des phrases reste celui de tous les murs.
- **Plugin Punchlines** : tuile « Tropiques » dans la section Punchlines du panneau Contenu.
- Vue 3D du lecteur : la sphère entière à l'ouverture, avec la grille et une ombre ronde au sol.
- **Vérifié** : eslint, tsc, 90 tests (dont la disposition des Tropiques, réglages du plugin) ; lecteur en local, vue 3D à 1440 px (arrivée, vue de départ, vue de dessus à travers la bande), phrase ajoutée en direct. **Non vérifié** : la tuile dans l'éditeur Sonar (thème Sonar réservé à son adresse), le téléphone.

## 0.44.14 — 2026-12-02

- **Éditeur Sonar réservé par mot de passe** : la connexion par code d'okto.it n'est pas utilisable pour le moment (Oktopod : le service d'authentification n'accepte pas encore d'adresse de retour pour une appli). sonar.nocode-editions.com demande maintenant un mot de passe, puis s'en souvient 30 jours (`/deconnexion` pour sortir).
- Le mot de passe se règle sur le poste avec `node scripts/mot-de-passe.mjs sonar` : seule son empreinte (scrypt, sel aléatoire) est écrite, dans `themes/sonar/password.json`, jamais copiée dans `dist/`. Sans ce fichier, l'éditeur reste fermé. Changer le mot de passe ferme toutes les sessions.
- Sessions signées par une clé tirée au hasard et gardée dans `AR_DATA` ; 10 essais par quart d'heure et par adresse IP.
- Toujours publics : `/lecteur/`, `/test/`, icônes et polices. AiR et Open AR inchangés. Sonar reste fermé ailleurs qu'à son adresse.
- Retirés : la connexion par code, le diagnostic de `/api/health`, la compilation du SDK okto.it dans le serveur (de nouveau dans `dist-server/main.js`). Le service « auth » reste activé sur okto.it sans servir.
- Mot de passe réglé par Rudy (`themes/sonar/password.json`). Publié d'abord sous le numéro 0.40.0, déjà pris par le plugin Punchlines.

## 0.44.13 — 2026-12-02

- **Aperçu du projet quand on partage un lien du lecteur** (WhatsApp, iMessage, réseaux) : `/lecteur/?p=<id>` montre le titre, les auteurs, l'année et la miniature du projet, et plus l'icône du lecteur. Le serveur demande le projet au catalogue du template (réponse gardée 10 minutes ; catalogue injoignable : aperçu du lecteur). Vaut pour tout template qui a un catalogue (Sonar, AiR). Le lecteur sans `?p=` a aussi son aperçu (nom, accroche, icône).
- **Plein écran : la caméra tourne vers la gauche pour toutes les scènes** (tours comprises), comme pour le tapis (demande de Rudy).
- **Vérifié** : eslint, tsc, 88 tests.

## 0.44.12 — 2026-12-02

Corrections vues par Rudy :

- **« Sculptures réalisées avec SONAR… » centrée** sur toute la largeur (elle se calait à gauche sur ordinateur), toujours au milieu de l'espace entre le dernier texte et la mention du bas.
- **Plus de chevauchement pendant le chargement** (téléphone) : cette phrase n'apparaît qu'avec le bouton, une fois tout chargé ; seul « Chargement… » reste avant.
- **Plein écran : plus de bande noire en bas** ; la vue est recalculée pendant que la fenêtre finit de s'agrandir (animation de macOS).
- **Tapis en plein écran : la caméra tourne vers la gauche** (vers la droite pour les autres scènes).
- **Vérifié** : eslint, tsc, 88 tests ; écran d'ouverture (chargement puis final, téléphone et ordinateur) en local avec le thème Sonar. **Non vérifié** : plein écran (à essayer sur Mac).

## 0.44.11 — 2026-12-02

Demandes de Rudy :

- **Phrases dans un ordre au hasard, nouveau à chaque ouverture** des tours et du tapis (ordinateur et téléphone), **et à chaque phrase ajoutée ou retirée** : tout est remélangé (le tapis change un peu de forme) ; seule la nouvelle phrase tombe en place, les autres sont aussitôt à leur nouvelle place.
- **Vue 3D** : point de vue reculé à l'ouverture des tours (on voit leur pied et leur hauteur) et du tapis (vu d'un peu plus haut) ; **pas de grille sous le tapis**.
- **Cartel (bouton « i »), tous les templates** : titre sans cadre, en italique (droit pour AiR) ; « Fermer » aux couleurs inversées au survol.
- **« Sculptures réalisées avec SONAR, découvre toutes les expériences. »** centrée dans l'espace libre entre le dernier texte de l'écran d'ouverture et la mention du bas (téléphone et ordinateur).
- **Vérifié** : eslint, tsc, 88 tests (le test de l'ordre gardé du tapis est retiré) ; écran d'ouverture (téléphone, ordinateur), tours et tapis en vue 3D, en local avec le thème Sonar. **Non vérifié** : le cartel (projet d'essai sans cartel), le téléphone.

## 0.44.10 — 2026-12-02

Projet venu d'un site (Punchlines), comme l'ancienne page AR (demandes de Rudy) :

- **Vue 3D sur ordinateur sur fond blanc**, grille au sol en noir à carreaux de 50 cm (8 m, comme l'ancienne prévisualisation) ; bandeau d'aide translucide (flou derrière) ; dans le menu, la scène choisie en noir.
- **Bouton « Prévisualisation 3D (desktop) »** à 11 px, capitales espacées, couleurs inversées au survol.
- **Bouton de départ sur téléphone : « Active l'expérience AR »**.
- **Menu des scènes en haut pendant l'expérience** (téléphone), en bas seulement dans la vue 3D sur ordinateur.
- **Vérifié** : eslint, tsc, 89 tests ; vue 3D et écran d'ouverture en local avec le thème Sonar. **Non vérifié** : téléphone.

## 0.44.9 — 2026-12-02

Vue 3D sur ordinateur, comme la prévisualisation de l'ancienne page AR de Punchlines (demandes de Rudy) :

- **Menu des scènes en bas** de l'écran (au-dessus du déclencheur photo sur téléphone).
- **Aide en bandeau en haut**, qui reste jusqu'à ce qu'on la ferme (✕) : « Cliquer-glisser : orbiter — Molette : zoom » pour un projet venu d'un site, sinon « Faites glisser pour tourner, molette pour approcher, cliquez sur les objets ». Thème Sonar : bandeau blanc bordé de noir, capitales espacées, croix sur fond noir. Sur téléphone, l'aide reste brève, au centre.
- **Plein écran** : bouton carré en bas à droite (mêmes icônes que l'ancienne page). En plein écran, la scène seule ; la barre, le menu et le bouton reviennent quand la souris bouge ; après 10 s sans geste, la caméra tourne lentement autour de la scène, jusqu'au prochain geste. Pour toutes les scènes (tours, tapis…), tous les projets.
- **Vérifié** : eslint, tsc, 89 tests ; vue 3D en local avec le thème Sonar (bandeau, menu en bas, bouton). **Non vérifié** : le plein écran lui-même (navigateur sans écran dans mes essais).

## 0.44.8 — 2026-12-02

- **Plus d'anciens boutons ni d'anciens textes pendant le chargement d'un projet** (vu par Rudy en venant de Punchlines) : l'écran d'ouverture ne montre que « Chargement… » ; le titre, le bouton de départ, la phrase sur la caméra et le lien vers le catalogue apparaissent une fois le projet lu, avec leurs textes définitifs. Le lien vers le catalogue reste proposé si le projet ne s'ouvre pas.
- **« Sculptures réalisées avec SONAR, »** : le nom du lecteur en capitales dans cette phrase, comme le logo.
- **Vérifié** : eslint, tsc, 89 tests ; lecteur simulé en local avec un catalogue lent : seul « Chargement… » pendant 3 s, puis l'écran définitif.

## 0.44.7 — 2026-12-02

- **Textes de l'ancienne page AR de Punchlines** dans le lecteur, pour un projet venu d'un site (bouton de retour), validés par Rudy en local : bouton « Activer l'expérience AR » ; pendant la réalité augmentée « Pointe vers le sol, clique pour activer » ; « Réinitialiser » au lieu de « Recommencer » ; aide de la vue 3D « Cliquer-glisser : orbiter — Molette : zoom » ; photo : « Géolocaliser ma photo » puis « Publier », « Photo partagée sur la carte ! », « Pas de réseau : photo gardée sur le téléphone, elle sera envoyée automatiquement. ». Les autres projets gardent leurs textes.
- **Ordinateur, projet venu d'un site** : l'écran d'ouverture ne garde que le bouton « Prévisualisation 3D (desktop) » et « Sculptures réalisées avec Sonar, découvre toutes les expériences. » (la page AR du site explique déjà l'aperçu 3D).
- **AiR : titre du projet droit** (Unbounded n'a pas d'italique), toujours sans cadre.
- **Vérifié** : eslint, tsc, 89 tests ; écran d'ouverture (téléphone et ordinateur) dans le lecteur simulé en local avec le thème Sonar. **Non vérifié** : textes pendant la réalité augmentée et la photo (téléphone).

## 0.44.6 — 2026-12-02

- **Titre du projet sur l'écran d'ouverture du lecteur, pour tous les templates** (demande de Rudy) : sans cadre, en italique. Sonar : blanc, sans fond ; AiR : sans le bandeau ambre, texte clair ; Open AR et Okto.it : en italique.
- **Vérifié** : eslint, tsc, 89 tests. **Non vérifié** : rendu des thèmes en ligne.

## 0.44.5 — 2026-12-02

Retouches de l'écran d'ouverture et de la barre (demandes de Rudy, captures sur iPhone) :

- **Thème Sonar : titre du projet en blanc sur fond noir, en italique** (tous les projets du thème), au lieu du noir sur blanc.
- **Coupures de ligne** : « Visez le sol et touchez l'écran / pour y poser la scène. » ; « Autorisez l'accès à la caméra / et aux mouvements du téléphone / si on vous le demande. » ; « Sculptures réalisées avec Sonar, / découvre toutes les expériences. » (point final ajouté).
- **Tutoiement** dans un projet venu d'un site (Punchlines) : « Vise le sol et touche l'écran / pour y poser la scène. » (et « Touche l'écran pour poser la scène devant toi… » en point de vue fixe).
- **Thème Sonar : bouton « ‹ Punchlines » à angles droits**, en capitales comme les autres boutons de la barre.
- **Vérifié** : eslint, tsc, 89 tests ; textes et coupures dans le lecteur simulé en local. **Non vérifié** : le thème Sonar (titre, bouton) ne se charge qu'en ligne.

## 0.44.4 — 2026-12-02

- **Plus de bouton « Version simple (Quick Look) »** (décision de Rudy) : ni sur l'écran d'ouverture d'un projet, ni sur les cartes du catalogue, dans aucun template. Sur iPhone, le suivi du sol 8th Wall joue déjà la version complète (comportements, sons) ; la version simple ajoutait un choix peu utile. Retirée de l'Aide (Tester, Publier).
- **Gardée en réserve** : `scene.usdz` est toujours fabriqué et publié ; `SHOW_QUICKLOOK` (`src/viewer/main.ts`) suffit à rallumer le bouton.
- **Vérifié** : eslint, tsc, 89 tests.

## 0.44.3 — 2026-12-02

- **Tutoiement sur l'écran d'ouverture d'un projet venu d'un site** (Punchlines, demande de Rudy) : « Autorise l'accès à la caméra et aux mouvements du téléphone si on te le demande. », comme la phrase « découvre toutes les expériences » et le site Punchlines. Les autres projets gardent le vouvoiement.
- **Vérifié** : eslint, tsc, 89 tests.

## 0.44.2 — 2026-12-02

- **Écran d'ouverture d'un projet venu d'un site** (Punchlines, formulation de Rudy) : sous le bouton Quick Look, « Autorisez l'accès à la caméra… », puis « Sculptures réalisées avec Sonar, découvre **toutes les expériences** » (lien vers le catalogue du lecteur), à la place de « ‹ Toutes les expériences ». Les autres projets gardent ce lien, maintenant sous la phrase sur la caméra.
- Le nom du lecteur s'écrit « Sonar » (et non « SONAR », le titre de la page) dans le bouton de retour et dans cette phrase.
- **Vérifié** : eslint, tsc, 89 tests ; lecteur simulé en local (catalogue, projet avec bouton de retour) : phrase, lien, ordre. **Non vérifié** : thème Sonar en ligne.

## 0.44.1 — 2026-12-02

- **« ‹ Accueil » devient « ‹ Sonar »** (le nom du lecteur, demande de Rudy) dans un projet ouvert depuis le lecteur : le visiteur sait qu'il quitte l'expérience pour le catalogue.
- **Un seul bouton de retour** dans un projet qui a le sien (Punchlines : « ‹ Punchlines ») : le bouton du catalogue n'est plus dans la barre, pour ne pas sortir par erreur. Le catalogue reste proposé sur l'écran d'ouverture (« ‹ Toutes les expériences »).
- **Pas de photo ni de vidéo dans la vue 3D sur ordinateur** (demande de Rudy) : sans caméra derrière, ce n'était qu'une capture d'écran sur fond gris. Gardées sur téléphone. À rouvrir avec un décor virtuel derrière la scène (idée de Rudy, à venir).
- **Vérifié** : eslint, tsc, 89 tests ; vue 3D en local : déclencheur absent sur ordinateur, présent sur téléphone. **Non vérifié** : nom « Sonar » du bouton (seulement dans le lecteur en ligne).

## 0.44.0 — 2026-12-02

- **Ouvrir le lecteur sur une scène** : `&scene=2` (ou le nom de la scène, `&scene=Tapis`) à la fin de l'adresse d'un projet du lecteur ou d'un lien de test ouvre directement cette scène ; « Recommencer » y ramène. Pour la page de choix des sculptures de Punchlines (un bouton par sculpture).
- **Menu des scènes dans le lecteur** (Propriétés › Projet › Lecteur, désactivé par défaut) : une rangée de boutons au nom des scènes, sous la barre du haut ; le visiteur passe d'une scène à l'autre **sans quitter la réalité augmentée**, la scène reste posée et la caméra tourne toujours.
- **Bouton de retour vers un site** (Propriétés › Projet › Bouton de retour) : « ‹ nom » en haut à gauche du lecteur, ouvert dans le même onglet.
- **Plugin Punchlines** : interrupteur « Retour à Punchlines et menu des sculptures » (bouton « ‹ Punchlines » vers https://punchlines.nocode-editions.com/ar, menu des scènes).
- **Vérifié** : eslint, tsc, 89 tests ; lecteur en local dans Chrome : ouverture sur la 2e scène, menu Tours / Tapis, bouton de retour. **Non vérifié** : iPhone.

## 0.43.0 — 2026-12-02

- **Tapis de punchlines** (idée et réglages de Rudy, croquis du 2 décembre) : nouvelle disposition « Tapis » du mur de phrases, et tuile **« Tapis »** dans la section Punchlines du panneau Contenu. Les phrases sont des briques posées à plat, **bord à bord**, en rangées : même hauteur pour toutes (**15 cm**), longueur qui suit la phrase entre 2,5 et **10 fois** la hauteur (une phrase plus longue défile dans sa brique), rangées de **7,5 m** dont le début et la fin sont décalés au hasard (**± 1 m**, bords irréguliers). **Toutes les phrases**, dans un ordre **au hasard** (fixe d'une ouverture à l'autre) : avec les 290 punchlines, environ 7,5 × 7,5 m.
- **Une punchline ajoutée arrive en direct** : elle tombe en place au bout du tapis, sans déplacer les autres briques. À l'ouverture, les briques tombent en place rangée après rangée.
- Noir et blanc en alternance d'une brique à l'autre, une rangée sur deux défile dans l'autre sens, rectangles inversés comme dans les tours (même rendu par la carte graphique). Les phrases se lisent depuis le bord où l'on se tient en posant le tapis.
- Réglages du tapis dans les propriétés : largeur, hauteur des phrases, brique la plus longue, bords irréguliers (`rugWidth`, `rugRow`, `rugMax`, `rugEdge`).
- **Vérifié** : eslint, tsc, 87 tests (placement des briques, ordre gardé, nouvelles phrases au bout) ; lecteur et éditeur en local dans Chrome avec les 290 vraies phrases. **Non vérifié** : iPhone (mémoire : environ 60 Mo de textures pour le tapis, netteté au sol) ; arrivée en direct vue seulement par les tests.

## 0.42.0 — 2026-12-02

- **Mur de phrases bien plus léger : animation faite par la carte graphique** (vidéo saccadée avec les tours de punchlines, demande de Rudy). Avant, chaque bande était redessinée puis renvoyée à la carte graphique à chaque image : 290 bandes, près de 9 000 envois par seconde ; la vidéo iPhone de Rudy tournait à **7 images/s** (mesuré sur son fichier). Maintenant chaque phrase est envoyée **une seule fois** (en blanc sur transparent, plus une ligne de pixels pour ses rectangles inversés) et un petit shader place, à chaque image, la phrase et les rectangles (deux décalages par bande). Même rendu : phrase dans un sens, rectangles dans l'autre, phrase en couleur de fond dans les rectangles, alternance des couleurs. Mémoire aussi divisée par cinq environ (une toile par bande au lieu de trois).
- `?debug` affiche le nombre d'images par seconde de la vidéo pendant qu'on filme.
- **Vérifié** : eslint, tsc, 83 tests ; dans Chrome en local avec les 290 vraies phrases : gros plan identique à l'ancien rendu (arabe, rectangles, capitales), défilement et rectangles en sens inverse. **Non vérifié** : iPhone (fluidité de la vidéo, c'est l'essai à faire).

## 0.41.2 — 2026-12-02

- **Viseur carré** (demande de Rudy) : dans un projet aux photos carrées, un premier appui sur le déclencheur montre le carré gardé sur la photo (le reste de l'écran assombri, « Cadrez, puis appuyez à nouveau »), un second prend la photo. Pour tous les projets où « Photos carrées » est activé ; la publication sur un site reste réservée aux projets qui la proposent (plugin Punchlines). Passer en Vidéo retire le viseur.
- **Vérifié** : eslint, tsc, 83 tests ; viseur puis photo 3024 × 3024 en local dans Chrome. **Non vérifié** : iPhone.

## 0.41.1 — 2026-12-02

- **Photo noire et scène abîmée sur iPhone** (essai de Rudy avec les tours de punchlines, photo carrée) : les objets étaient rendus à 3024 × 3024 pour la photo, deux fois plus de pixels qu'une photo au format de l'écran. Avec les 290 bandes déjà en mémoire, l'iPhone manquait de mémoire graphique : photo entièrement noire (publiée telle quelle sur Punchlines), puis textures de la scène perdues. Les objets sont maintenant rendus en 3 millions de pixels au plus (1732 × 1732 pour une photo carrée), puis agrandis à la taille de la photo. La caméra garde sa pleine taille. La mémoire de la photo est rendue tout de suite après.
- **Si la mémoire graphique est quand même perdue**, le lecteur recharge la scène au lieu de la laisser abîmée, après la fermeture de la photo affichée (une photo en attente d'envoi reste sur le téléphone).
- `?debug` montre la taille du rendu des objets.
- **Vérifié** : eslint, tsc, 83 tests ; photo carrée et publication en local dans Chrome. **Non vérifié** : iPhone avec les tours (c'est l'essai à refaire).

## 0.41.0 — 2026-12-02

- **Photos carrées** (tous les projets, demande de Rudy) : Propriétés › Projet › « Photos du visiteur » › **Photos carrées**. La photo garde le centre de l'écran, en 3024 × 3024 pixels comme les photos AR de Punchlines : caméra et objets sont recadrés ensemble, sans perte de netteté. Les vidéos gardent le format de l'écran. Désactivé par défaut.
- **Publier une photo sur un site** (réglage `photos.post` du projet, posé par un plugin) : après une photo, un bouton « Publier sur … » propose un **pseudo** (précédé de @, retenu par le téléphone) et **« Géolocaliser ma photo »** (déjà cochée si la photo du capteur avait une position). Seule la position acceptée est envoyée : la photo envoyée n'a pas de position dans ses métadonnées. Propriétés › Projet le montre, avec « Ne plus proposer de publier ».
- **Sans réseau, la photo attend sur le téléphone** (comme sur Punchlines) : elle repart seule au retour du réseau, au retour sur la page, à l'ouverture d'un projet du lecteur, et toutes les 30 s ; un renvoi ne crée pas de doublon (`clientUploadId`) et garde l'heure de prise de vue (`capturedAt`).
- **Plugin Punchlines : « Photos sur la carte de Punchlines »** : les photos du projet vont sur punchlines.nocode-editions.com (`/api/ar-photos`), exactement comme celles de la page AR : carte, Sillages, Escales, notification. Activé d'office (avec les photos carrées) quand on ajoute les premières tours à un projet ; réglable dans la section Punchlines du panneau Contenu.
- Les messages du lecteur passent au-dessus de la photo affichée.
- **SDK** : `Toggle` et le type `PhotoPost`.
- Côté Punchlines (dépôt punchlines) : `POST /api/ar-photos` accepte les envois du lecteur Sonar (sonar.nocode-editions.com et son adresse okto.page seulement).
- **Vérifié** : eslint, tsc, 83 tests ; lecteur en local dans Chrome, Punchlines simulé : photo 3024 × 3024 centrée, pseudo, position, envoi ; sans réseau, photo gardée puis envoyée au retour du réseau. **Non vérifié** : téléphone (photo du capteur recadrée, 8th Wall).

## 0.40.0 — 2026-12-01

- **Plugin Punchlines** (demande de Rudy, premier essai des sculptures Punchlines dans Sonar) : section **« Punchlines »** dans le panneau Contenu, avec la tuile **« Tours »**. Elle ajoute les tours de punchlines comme sur la page AR de Punchlines : 4 tours d'1 m, coins à ± 1 m, bandes blanches et noires en alternance, **toutes les phrases, sans limite** (290 aujourd'hui : environ 8 m de haut par tour, et ça grandit avec Punchlines). Activé d'office avec le template Sonar (Réglages › Plugins pour l'ôter).
- **Les phrases ne se saisissent pas** : elles sont seulement importées en direct depuis punchlines.nocode-editions.com (`/api/ar/punchlines` : texte et tracé, sans pseudo ni position ; `/api/ar/events` pour les phrases ajoutées, modifiées ou retirées, sans republier). Dans les propriétés, ni phrases saisies ni source : « Phrases importées en direct depuis Punchlines ». Disposition, défilement, tours, écart, largeur et nombre de phrases restent réglables.
- **Rendu identique à Punchlines** : chaque phrase arrive avec son tracé, celui de la page AR de Punchlines (police No Futura pour le latin, tracés calculés par Punchlines pour l'arabe, le japonais et les autres écritures) : **toutes les écritures ont leurs rectangles inversés**.
- **Mur de phrases : rectangles en mouvement inverse** (tous les murs) : la phrase défile dans un sens, les rectangles des passages en capitales dans l'autre, et la phrase apparaît en couleur de fond à l'intérieur, comme sur Punchlines. Chaque bande est redessinée à chaque image (texture de 400 px de large par face, comme Punchlines). Une source peut fournir le tracé de chaque phrase (objet `line` : `pathParts`, `rects`, `pw`, `canvasH`, `rectTopY`, `rectH`), dessiné tel quel ; sinon la phrase est écrite avec la police du mur.
- **Vitesse du mur comme Punchlines** (demande de Rudy) : « Défilement » se mesure maintenant par rapport à la taille des lettres (centièmes de la taille de la police par seconde ; **50 par défaut**, la vitesse de Punchlines), et non plus en cm/s : une phrase courte, sur une bande plus haute, défile plus vite, comme sur Punchlines. Un mur réglé avant cette version garde son nombre (15 = lent) : le remettre à 50.
- **Mur de phrases : plus de limite de 300 phrases** (demande de Rudy) : « Phrases au plus » à **0 = toutes**. Les phrases saisies à la main restent limitées à 300.
- **SDK** : nouvelle sorte de plugin **« Contenu »** (`content`) : `ContentSection` ajoute une section au panneau Contenu. `src/sdk/index.ts` offre en plus `makeNode`, `defaultWall`, `freeSpot`, `Collapsible` et les types `SceneNode`, `WallSettings`.
- **Mur de phrases** : nouveau champ `provider` (nom de la source qui fournit les phrases, "" : mur ordinaire) ; renseigné, le mur n'affiche jamais de phrase saisie. La tuile « Phrases » du cœur reste masquée.
- Côté Punchlines (dépôt punchlines) : `/api/ar/punchlines` et `/api/ar/events`, lisibles depuis un autre site (CORS). À mettre en ligne avant d'essayer.
- **Vérifié** : eslint, tsc, 78 tests (dont la lecture des tracés) ; éditeur en local dans Chrome, Punchlines simulé avec ses 290 vraies phrases et les tracés calculés par son propre code : arabe avec rectangles, aperçu animé, 1440 et 390 px. **Non vérifié** : téléphone (fluidité avec 290 bandes redessinées à chaque image).

## 0.39.1 — 2026-12-01

- **Éditeur Sonar rouvert en attendant** : le service de connexion par code d'okto.it répond « 503 : Service momentanément indisponible » à chaque demande de code (variables présentes, porte-monnaie approvisionné), ce qui fermait l'éditeur à Rudy aussi. `private` repassé à `false` dans `themes/sonar/theme.json` ; à remettre à `true` quand le service répond. Signalé à Oktopod.
- `/api/health` donne l'état du service de connexion (variables présentes oui/non, dernière erreur, sans secret).

## 0.39.0 — 2026-12-01

- **Éditeur Sonar réservé** (demande de Rudy) : sonar.nocode-editions.com demande une connexion par code (adresse e-mail autorisée, code reçu par e-mail, session de 30 jours) avant d'ouvrir l'éditeur. Service « Connexion par code » de la plateforme d'hébergement : la liste des adresses autorisées et la durée de session se règlent sur okto.it, pas dans le code.
- **Le lecteur reste public** : `/lecteur/` (QR codes, `?annee=`, `?p=`), son manifeste et ses icônes, ainsi que les liens de test `/test/`. AiR et Open AR ne changent pas.
- **Sonar ne s'ouvre plus ailleurs qu'à son adresse** : ni proposé dans Réglages › Templates, ni accepté par `?template=sonar` sur une autre adresse (adresse technique comprise). Nouveau réglage `private` de `theme.json`.
- Un appareil qui avait gardé l'éditeur Sonar hors ligne sans être connecté reçoit un service worker qui vide le cache de l'appli et se désinstalle ; les projets (IndexedDB) ne sont pas touchés.
- Serveur : compilé maintenant dans `dist-server/server/` (il inclut le SDK généré `src/lib/okto.ts`) ; commande de démarrage mise à jour dans `railpack.json`.

## 0.38.1 — 2026-11-30

- **Open AR : mention No code** (logo et « Studio d'édition et de création numérique », lien vers www.nocode-editions.com) au bas de l'accueil de l'éditeur et de la page de scan d'une zone de dépôt, comme Sonar.
- Le thème par défaut peut maintenant avoir ses fichiers de lecteur (`viewer.css`, `viewer.html`) : les pages des visiteurs portent son `data-template` comme les autres thèmes. Une zone de dépôt Open AR reçoit la mention à sa prochaine publication.

## 0.38.0 — 2026-11-30

Ménage de fin de développement :

- **Tailles en Ko sous 1 Mo** partout (envoi d'une publication, Tester, partage, alertes de poids, plugin okto.it) : une seule fonction (`megabytes`, `src/export/archive.ts`) au lieu de trois.
- **La liste des projets d'une cible s'appelle `projects.json`** (au lieu de `catalog.json`), pour ne plus la confondre avec le catalogue d'un template. L'éditeur et le lecteur lisent encore `catalog.json` sur une cible qui n'a pas été republiée ; la prochaine publication écrit `projects.json` (l'ancien fichier reste sur la cible, il n'est plus lu et peut être effacé). Noms internes alignés (`TargetList`, `readTargetList`).
- **Plugin Catalogue 1.3.1** : lit `projects.json`, puis `catalog.json`, pour savoir si un projet est désactivé. **À réinstaller sur les deux sites** (`wordpress/ar-catalogue.zip`) ; en attendant, la 1.3.0 ne voit pas l'interrupteur « Publié » des projets republiés (masquer un projet prévient de toute façon le catalogue).
- Vérifié : la fenêtre Tester n'a plus de clé (le serveur se protège par la taille et le nombre de tests) et le code n'a pas de réglages de bucket de test. eslint, tsc et vitest passent en local. Pas essayé : une vraie publication sur une cible.

## 0.37.1 — 2026-11-30

- **openar.nocode-editions.com** : l'adresse ouvre l'éditeur sur le template Open AR, les autres templates y sont fermés (cadenas dans Réglages › Templates), comme AiR sur air.interface-media.com.

## 0.37.0 — 2026-11-30

**Poids des projets limité** (un modèle de 48 Mo donnait un écran noir sur téléphone) :

- **Alerte à l'import** de tout fichier de plus de 10 Mo (modèle 3D, vidéo, image, son), et quand le projet entier dépasse 25 Mo.
- **Publication refusée au-delà de 25 Mo** (scène et médias, sans le lecteur ni la version Quick Look), avant tout envoi, avec les 3 fichiers les plus lourds. Vaut aussi pour la publication depuis l'accueil et pour le plugin okto.it.
- **Tester** reste possible avec un projet trop lourd, avec la même alerte sous le QR code.
- **Aide** : « Préparer ses fichiers » (seuils, compresser un .glb depuis Blender ou gltf.report, alléger une vidéo), « Problèmes fréquents » (écran noir, messages de poids), « Publier » et « Ajouter du contenu ».

## 0.36.9 — 2026-11-30

- **Lecteur** : numéro de version centré en bas de la page d'accueil (tous les templates).

## 0.36.8 — 2026-11-30

Lecteur, pour tous les templates :

- **« Recommencer » en icône** (flèche dessinée, même taille dans tous les thèmes) ; le mot reste affiché au-delà de 480 px de large. La barre du haut tient sur une ligne sur téléphone.
- **Typographie française** dans les messages du lecteur (consignes, bandeaux, messages d'erreur, position) : espace insécable avant « : ; ! ? » et dans les guillemets, plus de signe seul en début de ligne.
- **Retour à l'accueil du lecteur** depuis un projet ouvert par son lien (`/lecteur/?p=…`) : lien « ‹ Toutes les expériences » sous « Démarrer l'expérience », et bouton « ‹ Accueil » dans la barre pendant l'expérience (Sonar et AiR, les templates qui ont un catalogue).

## 0.36.7 — 2026-11-30

- **Accueil du lecteur** : les boutons Image et World ont une icône (image, globe) à la place du nombre d'images repères et de projets World, peu clair pour un visiteur.
- **Consigne de l'accueil du lecteur** : « Visez une œuvre imprimée avec « Image », ou posez une expérience autour de vous avec « World ». »

## 0.36.6 — 2026-11-30

Lecteur (revue écran par écran du lecteur Sonar) :

- **Boutons dans la police du thème** (Jost pour Sonar) : ils prenaient celle du navigateur (Arial, ou la police système sur iPhone).
- **Accueil du lecteur sans doublon** : le nom du lecteur (« SONAR ») n'est plus affiché sous le logo du thème ; il reste lu par les lecteurs d'écran.
- **Bouton « i » de la barre** : il s'affichait « I », les boutons de la barre passant en majuscules dans Sonar et AiR.
- **Message juste quand la visée Image échoue** : « Caméra indisponible » seulement si la caméra est en cause ; sinon « Les images à reconnaître ne se chargent pas : réessayez plus tard » (hébergeur hors ligne ou sans CORS) ou « La reconnaissance d'image ne démarre pas : rechargez la page ».
- **« Touchez l'écran »** au lieu de « cliquez » dans la consigne World sur téléphone.

## 0.36.5 — 2026-11-30

- **Icône du lecteur AiR** : le « i » avec la même marge que l'œil de Sonar, 20 % en haut et en bas (centré).
- **Correction** : l'icône du lecteur Sonar a en réalité 20 % de marge sur les 4 côtés, et non 10 % comme annoncé en 0.36.2 (le favicon a déjà du vide autour de l'œil). Le dessin ne change pas.

## 0.36.4 — 2026-11-30

- **Icône du lecteur AiR** (appli installée) : le « i » du logo seul, en ambre sur le violet foncé du template (#120a1a), marge de 10 % en haut et en bas (`themes/air/public/reader-icon.svg`).

## 0.36.3 — 2026-11-29

- **Open AR : une pointe de bleu pétrole** (variante « Touche » choisie par Rudy) : les gris et les boutons blancs ne changent pas ; le pétrole marque ce qui est choisi ou actif (carte « Nouveau projet », champ actif, interrupteurs, focus au clavier, icônes des cartes de l'accueil, sélections, liens de test, barre de progression). L'interrupteur « Publié » garde son vert d'état.
- **Logo cube** : arêtes intérieures en blanc plein (au lieu de grisées), point central plus gros (rayon 55 sur 512) et en bleu pétrole. Icône d'appli, onglet et barre du haut redessinés en formes pleines d'après le même dessin (`themes/ar/public/`), icône de l'appli (`public/icon.svg`) alignée.
- **Accueil d'Open AR** : nom collé au logo, accroche sur deux lignes comme Sonar (« Créez des expériences de réalité augmentée, / publiez-les sur votre propre hébergement. »).

## 0.36.2 — 2026-11-29

- **Lecteur installable comme une appli** (Sonar, AiR, et tout template) : `/lecteur/` a maintenant son propre manifeste (`/lecteur/manifest.webmanifest`, limité à `/lecteur/`), distinct de celui de l'éditeur. « Ajouter à l'écran d'accueil » (iPhone) ou « Installer l'appli » (Android) l'ouvre en plein écran, sans barre du navigateur. Hors de l'adresse du template, l'appli installée garde `?template=`.
- **Nom et icône du lecteur** : champ `reader.name` de `theme.json` (par défaut le nom du template) et `public/reader-icon.svg` (à défaut l'icône de l'éditeur), dessinée en PNG 192 et 512 à la construction. **Sonar** : l'œil en blanc sur fond noir, marge de 20 % sur les 4 côtés (annoncée à 10 % à tort). **AiR** : le logo AiR en ambre (#ffba3b) sur le violet foncé du template (#120a1a), avec une marge. Onglet du lecteur : le favicon du template.
- **Icône d'Open AR redessinée en formes pleines** (`themes/ar/public/icon.svg`) : le cube de 0.36.1 était tracé en traits, que le dessin des icônes PNG ne prend pas, et la construction échouait. Même dessin.

## 0.36.1 — 2026-11-29

- **Logo cube d'Open AR rétabli** (demande de Rudy) : sur l'adresse de Sonar, l'accueil d'Open AR montrait l'œil de Sonar, car le serveur y remplace l'icône de l'appli par celle de Sonar. Open AR a maintenant ses propres fichiers (`themes/ar/public/` : `icon.svg`, `favicon.svg` pour l'onglet, `brand.svg` pour la barre du haut), le cube partout, quelle que soit l'adresse.
- **Barre du haut de l'éditeur** : le cube à la place du texte « AR ».
- **Accueil d'Open AR** à la façon de Sonar et AiR : icône, nom et accroche centrés les uns sous les autres (`themes/ar/editor.css`).
- **Page de scan** : « … pour tous les projets publiés sur une même cible de diffusion. »

## 0.36.0 — 2026-11-29

Publication de Sonar et AiR : **un seul QR code, celui du lecteur**, qui reconnaît toutes les images du catalogue (décisions de Rudy, 29 novembre : publié = listé, une seule adresse publique, filtre par année). Le template par défaut devient **Open AR**, le template ouvert, avec sa page de scan.

- **Inscription automatique au catalogue** : chaque publication (fenêtre Publier, interrupteur « Publié » de l'accueil) inscrit le projet au catalogue du template ou met à jour ses infos de référencement, sans rien demander. Le bouton « Demander à apparaître dans le catalogue » disparaît. Masquer (interrupteur) ou dépublier prévient aussi le catalogue, qui ne montre plus le projet. Le projet retient son identifiant dans le catalogue (`publish.catalogue_id`).
- **Fenêtre Publier (templates avec catalogue)** : « Ce projet est accessible dans le catalogue du lecteur … » (ou ce qui manque, à corriger avant « Mettre à jour »), le lien et le **QR code du lecteur** (le même pour tous les projets), et, repliés, les **liens directs** du projet sans QR code (dans le lecteur `?p=`, et lien autonome sur l'hébergement). Plus de page de scan dans cette fenêtre. Le rappel « Visite (scène …) » est retiré pour tous les templates.
- **Accueil (templates avec catalogue)** : section **Lecteur** (lien et QR code SVG) à la place de la page de scan, avec **Pour une exposition** : le lien et le QR code du lecteur limité aux projets d'une année (`?annee=2026`).
- **Lecteur** : sans `?p=`, son accueil devient la page de scan de tout le catalogue : **Image** reconnaît en même temps les images repères de tous les projets, où qu'ils soient hébergés, et **World** liste les autres ; `?annee=` limite à une année.
- **Plugin WordPress 1.3.0** (1.2.0 + images en double) : chaque projet porte ses images repères (fichier de suivi, image) et sa scène « World » (point de vue fixe, géolocalisation, Quick Look), lues dans `scene.json` à chaque vérification ; filtre `year` de la liste ; projet désactivé par l'interrupteur « Publié » (lu dans le `catalog.json` de la cible) refusé ; limite de 10 demandes par heure **par projet** (300 par adresse IP, pour une classe derrière une même connexion) au lieu de 20 par IP ; après la mise à jour du plugin, tous les projets sont revérifiés (20 par heure). **À réinstaller sur les deux sites.**
- **Images repères en double interdites dans le catalogue** (plugin 1.3.0, décision de Rudy) : le catalogue calcule l'empreinte de chaque image repère et refuse un projet dont une image est déjà utilisée par un autre projet montré, entré avant lui (« L'image repère de la scène « … » est déjà utilisée par le projet « … » du catalogue… »). Le premier garde l'image ; masquer ou retirer un projet la libère ; republier un projet ne le compare pas à lui-même. Le projet refusé reste publié sur l'hébergement (lien autonome).
- **Page de scan réservée au template par défaut** (plan B de Rudy) : elle est à ses couleurs et ne montre que les projets de ce template publiés sur la cible (un QR code par cible de diffusion). Les projets des templates avec catalogue sont dans leur lecteur. Chaque projet publié note son template dans le `catalog.json` de la cible ; ceux publiés avant la 0.36 restent montrés jusqu'à leur prochaine publication. Les alertes « même image repère » de la publication ne comparent plus que les projets du même template.
- **Template « Standard » renommé « Open AR »** (nom de l'appli dans l'onglet et sur l'accueil, Réglages › Templates, Aide) ; logo et icônes inchangés. Description : le template ouvert, publié sur son propre hébergement avec une page de scan.
- **.htaccess déposé par l'appli** sur une cible FTP qui n'en a pas (CORS pour le lecteur et le catalogue, types des modèles 3D). Un .htaccess existant n'est jamais remplacé ; s'il n'autorise pas la lecture, Publier le signale. Le relais du serveur accepte ce seul fichier caché, à la racine de la cible.
- **Aide › Publier** réécrite : « Le catalogue et le lecteur du template » (inscription automatique, QR code du lecteur, exposition, filtre par année, liens directs), .htaccess déposé tout seul, page de scan réservée aux templates sans catalogue. Spécification `docs/catalogue.md` mise à jour.
- **Vérifié** : eslint, tsc (appli et serveur), 69 tests, construction. Plugin 1.3.0 dans un WordPress 7.1 local (Docker), avec des copies des projets « Test » et « test image » du CDN : images repères et scène « World » extraites (identiques au `catalog.json` de la cible), filtre par année (2026 : 2, 2025 : 0), projet désactivé refusé puis retiré de la liste, 11e demande de l'heure pour un même projet refusée (429) sans gêner l'autre projet ; copie d'un projet sur la même image refusée (message avec le nom du projet), republication de l'original acceptée, copie acceptée quand l'original est masqué puis « plus accessible » à sa revérification quand l'original revient (l'original garde l'image). Lecteur dans Chrome à 390 px branché sur ce catalogue : « Image · 1 », « World · 1 », carte du projet dans World, fichier `.mind` chargé depuis un autre hôte et suivi démarré (caméra simulée). Éditeur dans Chrome (hébergement et catalogue simulés) : fenêtre Publier avant publication, après publication acceptée et refusée, à 1440 et 390 px sans débordement ; envoi du .htaccess quand il manque ; section Lecteur de l'accueil avec l'année, à 1440 et 390 px. **Non vérifié** : la page de scan d'une vraie cible (template par défaut, filtre par template), le plugin sur les vrais sites (à réinstaller), une vraie publication FTP ou S3, le suivi d'image sur un vrai téléphone avec beaucoup d'images.

## 0.35.1 — 2026-11-29

- **Icône de la barre du haut de l'éditeur sans fond** (AiR et Sonar, demande de Rudy) : le « i » d'AiR et l'œil de Sonar se posent directement sur la couleur de la barre, sans carré plus sombre autour. Nouveau fichier `brand.svg` dans chaque thème (le dessin de `icon.svg`, en blanc, sans fond) ; `icon.svg` garde son fond pour l'appli installée.
- **Vérifié** : construction, eslint, tsc, tests ; barre du haut d'AiR et de Sonar dans Chrome.

## 0.35.0 — 2026-11-29

- **Template AiR aux couleurs d'interface-media.com** (demande de Rudy, piste A de la proposition) : nuit violacée (#120a1a), panneaux aubergine, texte lait et lilas, **ambre** (#ffba3b, texte aubergine dessus) pour l'action principale, la sélection et les onglets choisis, liens couleur miel. Orange des avertissements changé en saumon (#ff9a62) pour ne pas se confondre avec l'ambre. Contrastes vérifiés (texte 16,7:1, secondaire 7:1, ambre sur fond 11,4:1, aubergine sur ambre 10,4:1).
- **Ambre réservé à la publication et à la sélection** (demande de Rudy) : boutons « Publier » (barre du haut, fenêtre Publier, plugin okto.it : ceux à l'icône nuage), objet choisi dans les listes, puces, interrupteurs, boutons radio. Onglets, outil actif et autres boutons principaux (Importer, Enregistrer…) : violet plus clair (#3d2a55) avec un contour ambre.
- **Icône de l'appli AiR sur fond violet** (#120a1a) au lieu du noir.
- **Angles arrondis** dans AiR, comme sur le site (boutons en pilule, cartes, fenêtres) : la règle des angles droits de Sonar ne s'applique plus à AiR. Sonar ne change pas.
- **Titres en Unbounded** (OFL) dans AiR : fenêtres, blocs de l'accueil, titre et cartel du lecteur. Sequel, la police d'interface-media.com, est une police payante (OGJ Type Design) : pas embarquée. Texte courant toujours en Jost.
- **Vue 3D** de l'éditeur sur le même fond violet, quadrillage dans les mêmes tons ; couleur du navigateur (`themeColor`) à #120a1a.
- **Lecteur AiR** : fond nuit avec un halo ambre, titre sur bandeau ambre, bouton « Démarrer » ambre en pilule, logo MMI en ambre, cartel aubergine.
- **Vérifié** : construction (Unbounded téléchargée, empreinte vérifiée), eslint, tsc, tests ; dans Chrome, accueil, Réglages, Nouveau projet et éditeur (vue 3D, panneaux) à 1440 et 390 px sans débordement ; accueil du lecteur AiR et Sonar à 390 px ; accueil de Sonar inchangé. **Non vérifié** : sur un vrai téléphone, et le lecteur pendant une visite (caméra, photo, cartel).

## 0.34.2 — 2026-11-29

- **Pastille d'état dans le catalogue** (demande de Rudy) : verte pour un projet accessible, rouge pour un projet qui ne l'est plus, toujours avec le mot (« Accessible », « Plus accessible ») et, pour l'administrateur, « Masqué » et la raison d'un projet plus accessible. Dans Accueil › Catalogue (vue publique et administration ; les lignes ne sont plus grisées, pour que la pastille reste nette) et dans la liste du **plugin WordPress 1.1.2** (colonne État ; « Masqué » s'ajoute maintenant à l'état au lieu de le remplacer). Les pastilles restent rondes avec le thème Sonar (et AiR), qui met des angles droits partout.
- **Vérifié** : WordPress 7.1 dans Docker et éditeur dans Chrome, avec un projet accessible, un projet masqué et un projet retiré : bonnes pastilles et bons mots, 1440 et 390 px sans débordement. Eslint, tsc, 69 tests.

## 0.34.1 — 2026-11-29

- **Catalogue : plus de liste périmée.** Le WordPress de nocode-editions.com a un cache devant lui (Souin, serveur openresty) qui gardait les réponses du catalogue plusieurs minutes : « test image », accepté, n'apparaissait pas dans Accueil › Catalogue, et un projet masqué serait resté visible. L'éditeur et le lecteur ajoutent maintenant un paramètre unique à chaque appel au catalogue ; le **plugin 1.1.1** interdit en plus tout cache sur son API (`Cache-Control: no-store, private`, `X-Accel-Expires: 0`). Les réponses de l'administration n'étaient pas gardées (le cache refuse les 401 et les requêtes identifiées).
- **Aide › Publier : « Hébergement FTP : le fichier .htaccess »** : son contenu (autorisation CORS pour le lecteur et le catalogue, types des modèles 3D pour Quick Look), comment l'écrire, le nommer et le déposer ; rien à déposer avec un bucket S3.
- **Vérifié** : en ligne, liste du catalogue Sonar avec et sans cache (1 projet contre 2) ; plugin 1.1.1 dans un WordPress Docker (en-têtes sur toutes les routes du catalogue, et sur elles seules) ; lecteur Sonar en ligne dans Chrome : « Test » (modèle `.glb` 48 Mo en `model/gltf-binary`, `scene.usdz` en `model/vnd.usdz+zip`, miniature) et « test image » (image repère, `.mind`, miniature, « Visez l'image ») lus depuis `https://cdn.nocode-editions.com/ar/` avec CORS. Eslint, tsc, 69 tests.

## 0.34.0 — 2026-11-29

Catalogue dans l'accueil de l'éditeur, et son administration réservée à Rudy (demande de Rudy).

- **Accueil › Catalogue** (à droite d'Aide ; templates qui ont un catalogue : Sonar, AiR) : le nombre de projets en ligne, et une fenêtre avec les projets référencés et accessibles du catalogue du template (miniature, titre, auteurs, année, profil, date), chacun avec son lien dans le lecteur.
- **Administration du catalogue**, dans cette fenêtre : tous les projets, masqués et plus accessibles compris (avec ce qui manquait à la dernière vérification), et les actions Masquer / Afficher, Revérifier, Supprimer (avec confirmation). **Un seul compte y a droit** : celui choisi dans les réglages du plugin (« Administration depuis l'éditeur », personne par défaut), avec un **mot de passe d'application** WordPress (révocable, créé dans son profil). C'est le catalogue qui vérifie chaque appel ; une session WordPress ouverte dans le navigateur ne suffit pas. Le mot de passe est gardé pour la session, ou sur l'appareil si on le demande (« Rester connecté sur cet appareil ») ; « Se déconnecter » l'efface.
- **Plugin WordPress 1.1.0** (`wordpress/ar-catalogue/`) : réglage « Administration depuis l'éditeur », API `admin/` (`me`, `projects`, action sur un projet, suppression). À réinstaller sur les deux sites (le zip remplace l'ancienne version), puis choisir son compte et créer le mot de passe d'application (`wordpress/README.md`).
- **Vérifié** : eslint, tsc, 69 tests ; WordPress 7.1 dans Docker avec deux administrateurs : sans identifiants, mauvais mot de passe, mot de passe de connexion (pas d'application) → 401 ; autre administrateur avec son propre mot de passe d'application, session WordPress ouverte (cookie et nonce) → 403 ; compte choisi → accès ; masquer (projet absent de la liste publique), afficher, action inconnue (400), préflight CORS depuis l'éditeur. Éditeur dans Chrome (appels au catalogue Sonar détournés vers ce WordPress) : tuile Catalogue (« 2 projets Sonar en ligne »), liste publique, mauvais mot de passe refusé avec son message, connexion, masquer et afficher, revérifier (projet retiré → « Plus accessible » et sa raison), supprimer avec confirmation, déconnexion (rien gardé sur l'appareil) ; 1440 et 390 px sans débordement (sur téléphone, le texte passe à la ligne et les boutons en dessous). **Non vérifié** : les vrais sites (plugin 1.1.0 à installer).

## 0.33.2 — 2026-11-29

- **AiR a son catalogue** : plugin installé par Rudy sur le WordPress d'interface-media.com, adresse `https://www.interface-media.com/wp-json/ar-catalogue/v1/` dans `themes/air/theme.json`. Vérifié en ligne : fiche du catalogue (nom « AiR », template `air`, lecteur `https://air.interface-media.com/lecteur/`), CORS pour le lecteur, liste vide.
- **Sonar a son catalogue** : plugin installé par Rudy sur le WordPress de nocode-editions.com, adresse `https://www.nocode-editions.com/wp-json/ar-catalogue/v1/` dans `themes/sonar/theme.json`. Vérifié en ligne : fiche du catalogue (template `sonar`, lecteur `https://sonar.nocode-editions.com/lecteur/`), CORS pour le lecteur, liste vide. Dès lors, le lecteur Sonar n'ouvre que les projets de ce catalogue (`?p=`) et Publier propose « Demander à apparaître dans le catalogue » aux projets Sonar. AiR (qui reprend Sonar) n'hérite pas de ce catalogue.

## 0.33.1 — 2026-11-29

- **Plugin WordPress « Catalogue » : cohabite avec un autre catalogue** (le WordPress de nocode-editions.com en a déjà un). Le nom du plugin ne change pas ; dans les menus de WordPress, il porte le nom réglé dans le catalogue (« Sonar » sur nocode-editions.com, « AiR » sur interface-media.com). Tout le reste lui est propre : dossier `wordpress/ar-catalogue/`, fonctions et réglages `arcatalogue_`, page de réglages `arcatalogue`, type de contenu `arcatalogue_projet`, API **`/wp-json/ar-catalogue/v1/`** (spécification et aide mises à jour).

## 0.33.0 — 2026-11-29

**Catalogue des projets**, un par template (décision de Rudy et Oktopod) : AiR sur le WordPress d'interface-media.com, Sonar sur celui de nocode-editions.com. L'auteur demande à y apparaître ; le catalogue accepte automatiquement les projets **accessibles** ; le lecteur du template n'ouvre que les projets de son catalogue.

- **Spécification commune** (`docs/catalogue.md`) : tout catalogue (WordPress, data.okto.it…) a la même API (`info`, `requests`, `projects`, `projects/<id>`) et les mêmes règles de vérification (adresse publique, CORS pour le lecteur, en-tête de `scene.json` au bon template, infos obligatoires et accord des auteurs).
- **Plugin WordPress « Catalogue »** (`wordpress/catalogue/`, PHP 8.0+, WordPress 6.0+) : API publique, liste des projets dans l'admin (Masquer / Afficher, Revérifier, Ouvrir, Corbeille), Réglages › Catalogue, revérification automatique chaque jour, 20 demandes par heure et par IP. Installation : `wordpress/README.md`.
- **Templates** : champ `catalogue` de `theme.json` (adresse de l'API ; jamais hérité). Pas encore renseigné pour AiR ni Sonar : à faire une fois le plugin installé.
- **Lecteur** (`/lecteur/`) : avec un catalogue, `?p=<id>` (adresse demandée à ce catalogue seulement ; `?src=` refusé) ; sans catalogue, `?src=` comme en 0.32.
- **Publier** : section « Catalogue » (templates qui en ont un) : **Demander à apparaître dans le catalogue**, avec ce qui manque ou, une fois accepté, le lien et le QR code du projet dans le lecteur. Aide : « Apparaître dans le catalogue ».
- **Vérifié** : eslint, tsc (appli et serveur), 69 tests ; plugin dans un WordPress 7.1 (Docker, MySQL 8.4, PHP 8.3) : projet accepté, nouvelle demande = même identifiant, refus expliqués (sans accord ni année, autre template, ancien projet sans en-tête, hébergeur sans CORS, introuvable, adresse vide ou pas en http(s)), projet masqué (410, absent de la liste, reste masqué après une nouvelle demande), revérification (projet retiré → plus accessible → revenu), limite de 20 demandes par heure, actions de l'admin, admin sans débordement à 1440 et 390 px ; lecteur dans Chrome : `?p=` ouvre le projet du catalogue, `?p=` inconnu ou masqué et `?src=` refusés ; demande depuis le code de l'éditeur (acceptée, refusée avec ses raisons, catalogue injoignable). **Non vérifié** : la section Catalogue de Publier à l'écran (aucun template n'a encore de catalogue), vrais sites WordPress, https.

## 0.32.0 — 2026-11-29

Premier pas vers l'annuaire (décision de Rudy) : **un lecteur unique par template**, qui reconnaît n'importe quel projet fait avec ce template, où qu'il soit hébergé. L'annuaire ne référencera que les projets **accessibles** (vérification automatique : en ligne, lisibles depuis le lecteur, bon template, infos obligatoires et accord des auteurs).

- **Format de `scene.json` : un en-tête** (`src/core/scene-doc.ts`) : `format: "ar-scene"`, `version: 1`, `template` (celui du projet). Écrit à chaque publication, lien de test et export WebAR. Les `scene.json` d'avant n'en ont pas : version 0, template du projet (à défaut, le template par défaut), toujours lus.
- **Lecteur unique : `/lecteur/`** sur le serveur de l'appli, au template de l'adresse (sinon `?template=`, sinon le template par défaut). Pour l'instant, `?src=<adresse du dossier du projet>` (ou de son `scene.json`), en https ; plus tard, l'annuaire donnera l'adresse des projets accessibles. Le serveur ne lit pas le projet : le navigateur du visiteur le charge chez son hébergeur, qui doit l'autoriser (CORS).
- **Refus expliqués** : projet d'un autre template, format plus récent que le lecteur, lien incomplet, projet introuvable ou hébergeur qui n'autorise pas la lecture.
- **Service worker** : `/lecteur/` n'est plus remplacé par l'éditeur.
- **Vérifié** : eslint, tsc (appli et serveur), 69 tests au vert (dont 4 nouveaux sur l'en-tête) ; serveur en local, Chrome sans écran avec deux hébergeurs (l'un avec CORS, l'autre sans) : projet Sonar ouvert dans le lecteur Sonar (titre, thème), ancien projet sans en-tête ouvert, projet standard refusé par le lecteur Sonar et projet Sonar par le lecteur standard, hébergeur sans CORS, adresse introuvable et lien sans projet refusés avec leur message ; template choisi par l'adresse (air.interface-media.com → AiR). **Non vérifié** : projet avec médias (modèles, images, sons, polices, suivi d'image) chez un autre hébergeur, vrais téléphones, bucket S3 réel.

## 0.31.0 — 2026-11-28

Réglage « Visite » des scènes (demande de Rudy) : sur iPhone, l'ancien mode caméra + gyroscope tenait mieux la scène que 8th Wall, mais on ne pouvait pas tourner autour. On choisit maintenant, scène par scène.

- **Éditeur – Propriétés de la scène › Visite** (scènes au sol, au mur ou géolocalisées) : **Se déplacer autour** (par défaut, inchangé : suivi du sol 8th Wall, puis WebXR ou gyroscope s'il échoue) ou **Point de vue fixe** (caméra + gyroscope d'emblée, sur tous les téléphones, iPhone et Android : le plus stable, mais la scène avance avec le visiteur s'il marche ; photos et vidéos possibles). Champ `fixed_view` de la scène dans `project.json` (absent : se déplacer autour).
- **La visite garde le réglage de la scène où elle commence** (la première au sol, au mur ou géolocalisée), même si elle change ensuite de scène : le panneau le signale sur les autres scènes.
- **Publier** : rappel « Visite (scène « … ») : point de vue fixe / se déplacer autour ». Le catalogue (`catalog.json`) indique `fixed` par projet : la liste « World » ouvre chaque projet dans son mode, et passe de l'un à l'autre (la caméra du lecteur est rendue avant de relancer 8th Wall, et inversement). En point de vue fixe, 8th Wall n'est ni préchargé ni chargé.
- **Aide** : « Scènes et ancrages », section « Visite : se déplacer autour ou point de vue fixe ».
- **Projets déjà publiés** : inchangés (se déplacer autour) tant qu'on ne les met pas à jour.
- **Vérifié** : eslint, tsc (appli et serveur), 65 tests au vert (dont un nouveau sur `fixed_view`) ; éditeur en local à 1440 et 390 px (choix Visite, rappel dans Publier, pas de débordement) ; lecteur en local, Chrome simulant un Pixel 7 (fausse caméra) : point de vue fixe → aucune requête vers 8th Wall, caméra du lecteur, toucher → cube posé devant avec son ombre (téléphone penché simulé), déclencheur photo/vidéo affiché ; se déplacer autour → 8th Wall chargé comme avant. **Non vérifié** : vrais iPhone et Android, passage d'un projet à l'autre dans la liste « World » entre les deux modes.

## 0.30.18 — 2026-11-28

- **Lecteur – photo sur iPhone : décision** (option 1, avec Rudy) : photo du capteur sans réglage, comme Punchlines. Sur iPhone, Safari la rend à la taille du flux de 8th Wall (768 × 1024), agrandie à 4032 px ; demander la taille maximale, sur la piste (0.30.16) ou sur une copie (0.30.17, « UnknownError »), coupe la caméra de 8th Wall. Les photos de Punchlines sur iPhone sont dans le même cas (3024 × 3024 agrandies). Chrome sur Android rend la photo du capteur, la mise au point et l'exposition.
- **Retiré** : l'essai `?debug&photohd`. Le diagnostic `?debug` reste.

## 0.30.17 — 2026-11-28

- **Lecteur – retour en arrière sur la photo à pleine taille (régression de 0.30.16)** : sur iPhone, demander au capteur sa taille maximale (4032 × 3024) reconfigure la caméra et coupe le flux de 8th Wall (« InvalidStateError : Track has ended ») : photo noire avec les objets seuls, caméra de l'expérience arrêtée. La photo du capteur est de nouveau prise sans réglage, comme dans Punchlines (taille du flux de 8th Wall, 768 × 1024 sur iPhone).
- **Essai réservé au diagnostic (`?debug&photohd`)** : la même demande de taille maximale, faite sur une copie de la piste vidéo (`track.clone()`), arrêtée juste après. Le panneau affiche l'état de la piste de 8th Wall après la photo. Les visiteurs ne sont pas concernés.
- **Non vérifié** : sur iPhone (à déployer).

## 0.30.16 — 2026-11-28

- **Lecteur – photo du capteur à pleine taille (iPhone)** : le diagnostic (`?debug`) a montré que Safari prenait bien la photo du capteur, mais à la taille du flux de 8th Wall (768 × 1024). La photo est maintenant demandée à la plus grande taille que le capteur permet (`getPhotoCapabilities()`, puis `takePhoto({ imageWidth, imageHeight })`) ; refusée : photo sans réglage, comme avant.
- **Mise au point et exposition sur iPhone : impossibles dans Safari.** La caméra n'y propose ni `focusMode`, ni `exposureCompensation`, ni point de mise au point (seulement `focusDistance`, `zoom`, `torch`, `whiteBalanceMode`…) : rien ne s'affiche, comme prévu. Elles restent actives là où le navigateur les propose (Chrome sur Android).
- **Diagnostic** : panneau plus compact et plus coupé en haut ; taille maximale du capteur et taille demandée affichées.
- **Non vérifié** : sur iPhone (à déployer).

## 0.30.15 — 2026-11-28

- **Lecteur – numéro de version** : discret, en bas à droite de l'accueil (`v0.30.15`), et dans la balise `<meta name="ar-version">` de la page : on sait quel lecteur a été publié.
- **Lecteur – diagnostic de la caméra (`?debug`)** : ajouter `?debug` à l'adresse affiche en haut de l'écran les vidéos trouvées, la caméra utilisée, ce qu'elle permet de régler (mise au point, exposition), la présence d'ImageCapture, l'autorisation de localisation et le résultat de la dernière photo (photo du capteur et sa taille, ou pourquoi l'image de la vidéo a été agrandie). Pour comprendre sur iPhone pourquoi les photos restent à 2250 × 4032 et sans mise au point ni exposition.
- **Non vérifié** : sur iPhone (à déployer).

## 0.30.14 — 2026-11-28

- **Lecteur – photos en haute définition depuis le capteur (iPhone)** : la photo du capteur (`ImageCapture.takePhoto()`, comme dans Punchlines) est maintenant décodée par une balise `<img>`, qui suit l'orientation EXIF. `createImageBitmap` l'ignorait sur iPhone : la photo paraissait tournée par rapport à la vidéo, et le lecteur reprenait l'image de la vidéo (1080p), agrandie et floue. Cadrage inchangé (celui de l'écran).
- **Mise au point et exposition (comme Punchlines)** : toucher l'image fait la mise au point à cet endroit (anneau), puis l'autofocus continu reprend après 3 s ; un curseur vertical à droite règle l'exposition (double toucher : exposition normale). Les deux n'apparaissent que si la caméra le permet ; toucher l'image garde son effet habituel.
- **Position GPS et date dans les photos** : la position lue dans la photo du capteur, sinon celle du téléphone **seulement si la localisation est déjà autorisée** (aucune demande d'autorisation), est écrite avec la date de prise de vue dans les métadonnées EXIF du fichier JPEG (`src/viewer/exif.ts`). Rien n'est envoyé ni enregistré ailleurs.
- **Vidéo** : inchangée.
- **Non vérifié** : sur iPhone et Android (à déployer).

## 0.30.13 — 2026-11-28

- **Aide « Publier »** : champ **Clé de l'appli** des réglages et passage des identifiants par le serveur de l'appli ; l'interrupteur « Publié » de l'accueil publie aussi un projet jamais publié ; alerte « scène ancrée sur une image sans suivi préparé » au libellé exact.
- **Descriptions des templates** : Sonar « No code éditions » (minuscule à « code » partout : logo, liens, docs), AiR « Pour la communauté MMI. ».
- **Non vérifié** : en ligne (à déployer).

## 0.30.12 — 2026-11-28

- **Réglages > Publication** : l'onglet FTP passe avant Bucket S3 (et dans l'aide « Publier »).
- **FTP par défaut** : sélectionné à la première visite. Ensuite, le type choisi s'affiche s'il a des réglages remplis ; sinon celui qui en a.
- **Non vérifié** : en ligne (à déployer).

## 0.30.11 — 2026-11-28

- **Template du projet dès sa création** : enregistré dans le fichier `.ar` et dans la liste de l'accueil au moment où le projet est créé (« Template : … » visible tout de suite). Avant, il n'était attribué qu'après l'enregistrement dans la liste, et n'apparaissait qu'après une sauvegarde et une réouverture. Un ancien projet sans template prend celui de l'éditeur dès son ouverture.
- **Non vérifié** : en ligne (à déployer).

## 0.30.10 — 2026-11-28

- **AiR – icône de la barre de l'éditeur** : l'icône AiR remplace celle de Sonar à côté du nom du projet. La règle `.brand` de Sonar, chargée après celle d'AiR (ordre alphabétique des `editor.css`), l'écrasait ; sélecteur d'AiR renforcé et taille ajustée à son icône recadrée.
- **Non vérifié** : en ligne (à déployer).

## 0.30.9 — 2026-11-26

- **Réglages S3** : libellés et infobulles génériques (MinIO, AWS) ; suppression des références à « Garage » ; hint « Dossier » précise que l'adresse publique doit inclure ce dossier.
- **Non vérifié** : en ligne (à déployer).

## 0.30.8 — 2026-11-26

- **Catégorie « Lecture »** : renommage de « Son & Animation » en « Lecture » dans le dropdown « + Action ».
- **Non vérifié** : en ligne (à déployer).

## 0.30.7 — 2026-11-25

- **Actions groupées** : le menu « + Action » liste les 16 actions en 5 catégories avec point coloré et titre.
  `DropdownMenu` accepte `icon`, `group`, `groupColor` sur chaque option (rétrocompatible).
- **Chips d'action colorés** : point + icône par catégorie ; discrets au repos, pleins au survol/sélection.
- **Page de test** : `/test-actions.html` — démo interactive autonome.
- **Non vérifié** : en ligne (à déployer).

## 0.30.6 — 2026-11-25

- **Sélecteurs personnalisés** (`Select`, `DropdownMenu`) : remplacent les `<select>` natifs.
- **Non vérifié** : en ligne (à déployer).

## 0.30.5 — 2026-11-25

- **AiR – favicon recadré** : `viewBox` corrigé (`236 229 100 100`).

## 0.30.4 — 2026-11-25

- **AiR – favicon et icône corrigés** : icône AiR (le « i ») au lieu de Sonar.

## 0.30.3 — 2026-11-25

- **Dashboard** : template d'origine affiché. **Mobile** : scroll iOS corrigé.

## 0.30.2 — 2026-11-24

- Clé de test retirée ; taille en Ko ; Réglages mis à jour.

## 0.30.1 — 2026-11-24

- `SUIVI.md` : documentation de reprise.
