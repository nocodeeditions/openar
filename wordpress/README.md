# Plugin WordPress « Catalogue »

Catalogue des projets d'**un** template de l'éditeur AR (spécification : `docs/catalogue.md`). AiR : WordPress
d'interface-media.com. Sonar : WordPress de nocode-editions.com.

## Installer

1. Fabriquer le zip : `cd wordpress && zip -r catalogue.zip catalogue -x '*.DS_Store'` (le zip n'est pas dans git).
2. WordPress › Extensions › Ajouter › Téléverser une extension : `catalogue.zip`, puis Activer.
3. Réglages › Catalogue : nom, template (`air` ou `sonar`), adresse du lecteur
   (`https://air.interface-media.com/lecteur/` ou `https://sonar.nocode-editions.com/lecteur/`), profil obligatoire
   (AiR : oui).
4. Recopier l'**adresse du catalogue** affichée en bas de la page des réglages
   (`https://<site>/wp-json/catalogue/v1/`) dans le `theme.json` du template (`"catalogue"`), puis publier l'éditeur.
   Dès lors, le lecteur du template n'ouvre plus que les projets de ce catalogue (`/lecteur/?p=<id>`).

Les **permaliens** de WordPress doivent être activés (Réglages › Permaliens : autre chose que « Simple ») pour que
`/wp-json/` réponde ; sinon l'adresse est `https://<site>/?rest_route=/catalogue/v1/` (à mettre telle quelle, avec
le `/` final, dans `theme.json`).

## Ce qu'il fait

- API publique `/wp-json/catalogue/v1/` : `info`, `requests` (demande, vérifiée aussitôt), `projects`, `projects/<id>`.
- Menu **Catalogue** : la liste des projets (auteurs, année, état, dernière vérification) ; Masquer / Afficher,
  Revérifier, Ouvrir dans le lecteur, Corbeille. Les infos ne se modifient pas ici : elles viennent du cartel du projet.
- Revérification automatique (WP-Cron, toutes les heures, 20 projets vus il y a plus de 24 h).
- 20 demandes par heure et par adresse IP.

## Essais en local

Docker (`wordpress` + `mysql`) et un mu-plugin d'essai qui autorise le http et les hôtes locaux :

```php
add_filter('catalogue_allow_http', '__return_true');
add_filter('http_request_host_is_external', '__return_true');
add_filter('http_allowed_safe_ports', fn ($p) => array_merge($p, [3918]));
```

Jamais en production.
