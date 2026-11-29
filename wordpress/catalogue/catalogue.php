<?php
/**
 * Plugin Name:       Catalogue
 * Description:       Catalogue des projets publiés avec un template de l'éditeur AR : l'auteur demande à y apparaître, le catalogue accepte les projets accessibles et les donne au lecteur du template.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      8.0
 * Text Domain:       catalogue
 * License:           GPL-2.0-or-later
 *
 * Spécification : docs/catalogue.md du dépôt de l'éditeur AR. Un catalogue par template (réglé dans Réglages ›
 * Catalogue) ; le lecteur du template ne fait confiance qu'à lui.
 */

defined('ABSPATH') || exit;

const CATALOGUE_VERSION = '1.0.0';
/** Version de la spécification (docs/catalogue.md). */
const CATALOGUE_API_VERSION = 1;
/** Dernière version de l'en-tête de scene.json que ce catalogue sait lire (src/core/scene-doc.ts). */
const CATALOGUE_SCENE_VERSION = 1;
const CATALOGUE_POST_TYPE = 'catalogue_projet';
const CATALOGUE_CRON = 'catalogue_recheck';

require_once __DIR__ . '/includes/settings.php';
require_once __DIR__ . '/includes/check.php';
require_once __DIR__ . '/includes/store.php';
require_once __DIR__ . '/includes/rest.php';
require_once __DIR__ . '/includes/admin.php';

add_action('init', 'catalogue_register_post_type');
add_action('rest_api_init', 'catalogue_register_routes');
add_action(CATALOGUE_CRON, 'catalogue_recheck_batch');

register_activation_hook(__FILE__, function (): void {
    catalogue_register_post_type();
    if (!wp_next_scheduled(CATALOGUE_CRON)) {
        wp_schedule_event(time() + 300, 'hourly', CATALOGUE_CRON);
    }
});

register_deactivation_hook(__FILE__, function (): void {
    wp_clear_scheduled_hook(CATALOGUE_CRON);
});
