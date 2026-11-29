<?php
// Administration du catalogue depuis l'éditeur AR (docs/catalogue.md, « Administration ») : /wp-json/ar-catalogue/v1/admin/.
// Un seul compte y a droit : celui choisi dans les réglages (« Administration depuis l'éditeur »), administrateur du
// site, authentifié par un mot de passe d'application WordPress (en-tête Authorization, https). Une session WordPress
// ouverte dans le navigateur (cookie) ne suffit pas : pas d'action à l'insu de l'administrateur depuis une autre page.

defined('ABSPATH') || exit;

/** L'appel vient-il du compte autorisé, avec un mot de passe d'application ? */
function arcatalogue_app_admin_ok(): bool|WP_Error
{
    $denied = new WP_Error('arcatalogue_forbidden', 'Accès refusé : seul le compte choisi dans les réglages du catalogue peut l\'administrer depuis l\'éditeur, avec un mot de passe d\'application.', ['status' => 403]);
    $allowed = arcatalogue_settings()['app_admin'];
    if ($allowed <= 0) {
        return new WP_Error('arcatalogue_disabled', 'L\'administration depuis l\'éditeur n\'est pas activée (réglages du catalogue, dans WordPress).', ['status' => 403]);
    }
    if (!is_user_logged_in()) {
        return new WP_Error('arcatalogue_unauthenticated', 'Identifiant ou mot de passe d\'application incorrect.', ['status' => 401]);
    }
    // Mot de passe d'application seulement (pas une session ouverte par cookie).
    if (!function_exists('rest_get_authenticated_app_password') || rest_get_authenticated_app_password() === null) {
        return $denied;
    }
    if (get_current_user_id() !== $allowed || !current_user_can('manage_options')) {
        return $denied;
    }
    return true;
}

function arcatalogue_register_admin_routes(): void
{
    $ns = 'ar-catalogue/v1';
    $ok = 'arcatalogue_app_admin_ok';
    register_rest_route($ns, '/admin/me', ['methods' => 'GET', 'callback' => 'arcatalogue_rest_admin_me', 'permission_callback' => $ok]);
    register_rest_route($ns, '/admin/projects', ['methods' => 'GET', 'callback' => 'arcatalogue_rest_admin_projects', 'permission_callback' => $ok]);
    register_rest_route($ns, '/admin/projects/(?P<id>[a-z0-9]{10})', [
        ['methods' => 'POST', 'callback' => 'arcatalogue_rest_admin_action', 'permission_callback' => $ok],
        ['methods' => 'DELETE', 'callback' => 'arcatalogue_rest_admin_delete', 'permission_callback' => $ok],
    ]);
}

function arcatalogue_rest_admin_me(): WP_REST_Response
{
    $u = wp_get_current_user();
    return new WP_REST_Response(['name' => $u->display_name, 'catalogue' => arcatalogue_settings()['name']]);
}

/** Projet vu par l'administrateur : avec son état et ce qui manquait à la dernière vérification. */
function arcatalogue_admin_json(WP_Post $p): array
{
    $problems = json_decode((string) get_post_meta($p->ID, '_arcatalogue_problems', true), true);
    return arcatalogue_project_json($p) + [
        'hidden' => arcatalogue_is_hidden($p),
        'state' => arcatalogue_is_ok($p) ? 'ok' : 'unreachable',
        'problems' => is_array($problems) ? array_values(array_filter($problems, 'is_string')) : [],
    ];
}

function arcatalogue_rest_admin_projects(): WP_REST_Response
{
    $posts = get_posts(['post_type' => ARCATALOGUE_POST_TYPE, 'post_status' => 'publish', 'numberposts' => 500, 'orderby' => 'modified', 'order' => 'DESC']);
    return new WP_REST_Response(['projects' => array_map('arcatalogue_admin_json', $posts)]);
}

function arcatalogue_rest_admin_action(WP_REST_Request $req): WP_REST_Response
{
    $p = arcatalogue_find_by_id((string) $req['id']);
    if (!$p) {
        return new WP_REST_Response(['error' => 'Ce projet n\'est pas dans le catalogue.'], 404);
    }
    $body = $req->get_json_params();
    $action = is_array($body) && is_string($body['action'] ?? null) ? $body['action'] : '';
    if ($action === 'hide') {
        update_post_meta($p->ID, '_arcatalogue_hidden', '1');
    } elseif ($action === 'show') {
        delete_post_meta($p->ID, '_arcatalogue_hidden');
    } elseif ($action === 'recheck') {
        arcatalogue_recheck($p);
    } else {
        return new WP_REST_Response(['error' => 'Action inconnue (hide, show ou recheck).'], 400);
    }
    return new WP_REST_Response(arcatalogue_admin_json(get_post($p->ID)));
}

/** Supprime le projet du catalogue (corbeille de WordPress). Une nouvelle demande de l'auteur pourra le réinscrire. */
function arcatalogue_rest_admin_delete(WP_REST_Request $req): WP_REST_Response
{
    $p = arcatalogue_find_by_id((string) $req['id']);
    if (!$p) {
        return new WP_REST_Response(['error' => 'Ce projet n\'est pas dans le catalogue.'], 404);
    }
    wp_trash_post($p->ID);
    return new WP_REST_Response(['deleted' => true]);
}
