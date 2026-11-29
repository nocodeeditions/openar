<?php
// API du catalogue (docs/catalogue.md, « API ») sous /wp-json/catalogue/v1/. Publique : l'éditeur et le lecteur
// l'appellent depuis le navigateur du visiteur, les en-têtes CORS viennent de WordPress (rest_send_cors_headers).

defined('ABSPATH') || exit;

const CATALOGUE_RATE_LIMIT = 20;

function catalogue_register_routes(): void
{
    $ns = 'catalogue/v1';
    register_rest_route($ns, '/info', [
        'methods' => 'GET',
        'callback' => 'catalogue_rest_info',
        'permission_callback' => '__return_true',
    ]);
    register_rest_route($ns, '/requests', [
        'methods' => 'POST',
        'callback' => 'catalogue_rest_request',
        'permission_callback' => '__return_true',
    ]);
    register_rest_route($ns, '/projects', [
        'methods' => 'GET',
        'callback' => 'catalogue_rest_projects',
        'permission_callback' => '__return_true',
        'args' => [
            'page' => ['type' => 'integer', 'minimum' => 1, 'default' => 1],
            'per_page' => ['type' => 'integer', 'minimum' => 1, 'maximum' => 100, 'default' => 50],
        ],
    ]);
    register_rest_route($ns, '/projects/(?P<id>[a-z0-9]{10})', [
        'methods' => 'GET',
        'callback' => 'catalogue_rest_project',
        'permission_callback' => '__return_true',
    ]);
}

function catalogue_rest_info(): WP_REST_Response
{
    $s = catalogue_settings();
    return new WP_REST_Response([
        'format' => 'ar-catalogue',
        'version' => CATALOGUE_API_VERSION,
        'name' => $s['name'],
        'template' => $s['template'],
        'reader' => $s['reader'] !== '' ? $s['reader'] : null,
    ]);
}

/** Trop de demandes depuis cette adresse IP dans l'heure ? Compte la demande. */
function catalogue_rate_limited(): bool
{
    $ip = isset($_SERVER['REMOTE_ADDR']) ? (string) $_SERVER['REMOTE_ADDR'] : '';
    $key = 'catalogue_rl_' . md5($ip);
    $n = (int) get_transient($key);
    if ($n >= CATALOGUE_RATE_LIMIT) {
        return true;
    }
    set_transient($key, $n + 1, HOUR_IN_SECONDS);
    return false;
}

function catalogue_rest_request(WP_REST_Request $req): WP_REST_Response
{
    $body = $req->get_json_params();
    $raw = is_array($body) && is_string($body['url'] ?? null) ? $body['url'] : '';
    if ($raw === '') {
        return new WP_REST_Response(['status' => 'refused', 'problems' => ['Il manque l\'adresse du projet.']], 400);
    }
    $url = catalogue_normalize_url($raw);
    if ($url === null) {
        return new WP_REST_Response(['status' => 'refused', 'problems' => ['L\'adresse du projet doit commencer par https://.']], 400);
    }
    if (catalogue_rate_limited()) {
        return new WP_REST_Response(['status' => 'refused', 'problems' => ['Trop de demandes depuis cette connexion : réessayez dans une heure.']], 429);
    }
    $r = catalogue_check($url);
    if (!$r['ok']) {
        // Un projet déjà au catalogue qui ne passe plus : il n'est plus montré.
        $known = catalogue_find_by_url($url);
        if ($known) {
            update_post_meta($known->ID, '_catalogue_state', 'unreachable');
            update_post_meta($known->ID, '_catalogue_problems', wp_slash(wp_json_encode($r['problems'])));
            update_post_meta($known->ID, '_catalogue_checked', catalogue_now());
        }
        return new WP_REST_Response(['status' => 'refused', 'problems' => $r['problems']], 422);
    }
    try {
        $saved = catalogue_save($url, $r);
    } catch (RuntimeException $e) {
        return new WP_REST_Response(['status' => 'refused', 'problems' => ['Le catalogue n\'a pas pu enregistrer le projet : réessayez plus tard.']], 500);
    }
    return new WP_REST_Response(['status' => 'accepted', 'project' => catalogue_project_json($saved['post'])], $saved['created'] ? 201 : 200);
}

/** Requête des projets montrés : accessibles et non masqués. */
function catalogue_visible_query(array $extra = []): array
{
    return array_merge([
        'post_type' => CATALOGUE_POST_TYPE,
        'post_status' => 'publish',
        'meta_query' => [
            'relation' => 'AND',
            ['key' => '_catalogue_state', 'value' => 'ok'],
            [
                'relation' => 'OR',
                ['key' => '_catalogue_hidden', 'compare' => 'NOT EXISTS'],
                ['key' => '_catalogue_hidden', 'value' => '1', 'compare' => '!='],
            ],
        ],
    ], $extra);
}

function catalogue_rest_projects(WP_REST_Request $req): WP_REST_Response
{
    $q = new WP_Query(catalogue_visible_query([
        'posts_per_page' => (int) $req['per_page'],
        'paged' => (int) $req['page'],
        'orderby' => 'modified',
        'order' => 'DESC',
    ]));
    return new WP_REST_Response([
        'projects' => array_map('catalogue_project_json', $q->posts),
        'total' => (int) $q->found_posts,
    ]);
}

function catalogue_rest_project(WP_REST_Request $req): WP_REST_Response
{
    $p = catalogue_find_by_id((string) $req['id']);
    if (!$p) {
        return new WP_REST_Response(['error' => 'Ce projet n\'est pas dans le catalogue.'], 404);
    }
    if (catalogue_is_hidden($p) || !catalogue_is_ok($p)) {
        return new WP_REST_Response(['error' => 'Ce projet n\'est plus dans le catalogue.'], 410);
    }
    return new WP_REST_Response(catalogue_project_json($p));
}
