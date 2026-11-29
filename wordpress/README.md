# Plugin WordPress « Catalogue »

Catalogue des projets d'**un** template de l'éditeur AR (spécification : `docs/catalogue.md`). AiR : WordPress
d'interface-media.com. Sonar : WordPress de nocode-editions.com.

## Installer

1. Fabriquer le zip : `cd wordpress && zip -r ar-catalogue.zip ar-catalogue -x '*.DS_Store'` (le zip n'est pas dans git).
2. WordPress › Extensions › Ajouter › Téléverser une extension : `ar-catalogue.zip`, puis Activer.
3. Réglages › Catalogue : nom (**Sonar** sur nocode-editions.com, **AiR** sur interface-media.com ; il remplace « Catalogue » dans les menus de WordPress), template (`air` ou `sonar`), adresse du lecteur
   (`https://air.interface-media.com/lecteur/` ou `https://sonar.nocode-editions.com/lecteur/`), profil obligatoire
   (AiR : oui).
4. **Administration depuis l'éditeur** (facultatif) : dans les mêmes réglages, choisir le seul compte autorisé (le
   sien), puis, connecté avec ce compte, Comptes › Profil › **Mots de passe d'application** : nom « Éditeur AR »,
   Ajouter. Le mot de passe affiché (une seule fois) se saisit dans l'éditeur : accueil › Catalogue › Administration du
   catalogue. Pour couper l'accès : révoquer ce mot de passe, ou choisir « Personne ». Certaines extensions de sécurité
   désactivent les mots de passe d'application : il faut alors les autoriser.
5. Recopier l'**adresse du catalogue** affichée en bas de la page des réglages
   (`https://<site>/wp-json/ar-catalogue/v1/`) dans le `theme.json` du template (`"catalogue"`), puis publier l'éditeur.
   Dès lors, le lecteur du template n'ouvre plus que les projets de ce catalogue (`/lecteur/?p=<id>`).

Les **permaliens** de WordPress doivent être activés (Réglages › Permaliens : autre chose que « Simple ») pour que
`/wp-json/` réponde ; sinon l'adresse est `https://<site>/?rest_route=/ar-catalogue/v1/` (à mettre telle quelle, avec
le `/` final, dans `theme.json`).

## Cohabitation avec un autre « catalogue »

Le plugin s'appelle « Catalogue », mais tout le reste lui est propre : dossier `ar-catalogue`, fonctions et réglages
préfixés `arcatalogue_`, API `ar-catalogue/v1`, type de contenu `arcatalogue_projet`. Il peut donc être installé sur un
site qui a déjà un autre catalogue. Dans les menus, il porte le nom réglé (Sonar, AiR).

## Ce qu'il fait

- API publique `/wp-json/ar-catalogue/v1/` : `info`, `requests` (envoyée par l'éditeur à chaque publication, vérifiée
  aussitôt), `projects` (filtre `year`), `projects/<id>`. Chaque projet porte ses images repères et sa scène « World » :
  le lecteur reconnaît toutes les images du catalogue (1.2.0).
- API d'administration `/wp-json/ar-catalogue/v1/admin/` : un seul compte, avec un mot de passe d'application (voir
  `docs/catalogue.md`, « Administration »).
- Menu **Catalogue** (au nom réglé) : la liste des projets (auteurs, année, état, dernière vérification) ; Masquer / Afficher,
  Revérifier, Ouvrir dans le lecteur, Corbeille. Les infos ne se modifient pas ici : elles viennent du cartel du projet.
- Revérification automatique (WP-Cron, toutes les heures, 20 projets vus il y a plus de 24 h).
- 10 demandes par heure pour un même projet, 300 par adresse IP (une classe partage souvent la même connexion).
- Projet désactivé par l'auteur (interrupteur « Publié » de l'éditeur, lu dans le `catalog.json` de la cible) : refusé.
- Deux projets montrés n'ont jamais la même image repère (empreinte du fichier, 1.3.0) : le premier entré la garde,
  le second est refusé tant que le premier est montré.
- Après une mise à jour du plugin, tous les projets sont revérifiés (20 par heure).

## Essais en local

Docker (`wordpress` + `mysql`) et un mu-plugin d'essai qui autorise le http et les hôtes locaux :

```php
add_filter('arcatalogue_allow_http', '__return_true');
add_filter('http_request_host_is_external', '__return_true');
add_filter('http_allowed_safe_ports', fn ($p) => array_merge($p, [3918]));
```

Jamais en production.
