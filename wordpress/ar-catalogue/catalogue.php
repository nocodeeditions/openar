<?php
/**
 * Plugin Name:       Catalogue
 * Description:       Catalogue des projets publiés avec un template de l'éditeur AR : l'éditeur y inscrit chaque projet publié, le catalogue accepte les projets accessibles et les donne au lecteur du template.
 * Version:           1.3.1
 * Requires at least: 6.0
 * Requires PHP:      8.0
 * Text Domain:       ar-catalogue
 * License:           GPL-2.0-or-later
 *
 * Spécification : docs/catalogue.md du dépôt de l'éditeur AR. Un catalogue par template (réglé dans Réglages ›
 * Catalogue) ; le lecteur du template ne fait confiance qu'à lui.
 */

defined('ABSPATH') || exit;

const ARCATALOGUE_VERSION = '1.3.1';
/** Version de la spécification (docs/catalogue.md). */
const ARCATALOGUE_API_VERSION = 1;
/** Dernière version de l'en-tête de scene.json que ce catalogue sait lire (src/core/scene-doc.ts). */
const ARCATALOGUE_SCENE_VERSION = 1;
const ARCATALOGUE_POST_TYPE = 'arcatalogue_projet';
const ARCATALOGUE_CRON = 'arcatalogue_recheck';

require_once __DIR__ . '/includes/settings.php';
require_once __DIR__ . '/includes/check.php';
require_once __DIR__ . '/includes/store.php';
require_once __DIR__ . '/includes/rest.php';
require_once __DIR__ . '/includes/rest-admin.php';
require_once __DIR__ . '/includes/admin.php';

add_action('init', 'arcatalogue_register_post_type');
add_action('init', 'arcatalogue_maybe_upgrade');
add_action('rest_api_init', 'arcatalogue_register_routes');
add_action('rest_api_init', 'arcatalogue_register_admin_routes');
add_action(ARCATALOGUE_CRON, 'arcatalogue_recheck_batch');

register_activation_hook(__FILE__, function (): void {
    arcatalogue_register_post_type();
    if (!wp_next_scheduled(ARCATALOGUE_CRON)) {
        wp_schedule_event(time() + 300, 'hourly', ARCATALOGUE_CRON);
    }
});

register_deactivation_hook(__FILE__, function (): void {
    wp_clear_scheduled_hook(ARCATALOGUE_CRON);
});
