<?php
// API du catalogue (docs/catalogue.md, « API ») sous /wp-json/ar-catalogue/v1/. Publique : l'éditeur et le lecteur
// l'appellent depuis le navigateur du visiteur, les en-têtes CORS viennent de WordPress (rest_send_cors_headers).

defined('ABSPATH') || exit;

const ARCATALOGUE_RATE_LIMIT = 20;

/**
 * Jamais de cache pour l'API du catalogue : un cache placé devant WordPress (Souin, Varnish, nginx…) montrerait une
 * liste périmée, un projet masqué encore visible, ou garderait une réponse de l'administration.
 */
add_filter('rest_post_dispatch', function ($res, $server, $req) {
    if ($res instanceof WP_REST_Response && str_starts_with((string) $req->get_route(), '/ar-catalogue/')) {
        $res->header('Cache-Control', 'no-store, private, max-age=0');
        $res->header('X-Accel-Expires', '0');
    }
    return $res;
}, 10, 3);

function arcatalogue_register_routes(): void
{
    $ns = 'ar-catalogue/v1';
    register_rest_route($ns, '/info', [
        'methods' => 'GET',
        'callback' => 'arcatalogue_rest_info',
        'permission_callback' => '__return_true',
    ]);
    register_rest_route($ns, '/requests', [
        'methods' => 'POST',
        'callback' => 'arcatalogue_rest_request',
        'permission_callback' => '__return_true',
    ]);
    register_rest_route($ns, '/projects', [
        'methods' => 'GET',
        'callback' => 'arcatalogue_rest_projects',
        'permission_callback' => '__return_true',
        'args' => [
            'page' => ['type' => 'integer', 'minimum' => 1, 'default' => 1],
            'per_page' => ['type' => 'integer', 'minimum' => 1, 'maximum' => 100, 'default' => 50],
        ],
    ]);
    register_rest_route($ns, '/projects/(?P<id>[a-z0-9]{10})', [
        'methods' => 'GET',
        'callback' => 'arcatalogue_rest_project',
        'permission_callback' => '__return_true',
    ]);
}

function arcatalogue_rest_info(): WP_REST_Response
{
    $s = arcatalogue_settings();
    return new WP_REST_Response([
        'format' => 'ar-catalogue',
        'version' => ARCATALOGUE_API_VERSION,
        'name' => $s['name'],
        'template' => $s['template'],
        'reader' => $s['reader'] !== '' ? $s['reader'] : null,
    ]);
}

/** Trop de demandes depuis cette adresse IP dans l'heure ? Compte la demande. */
function arcatalogue_rate_limited(): bool
{
    $ip = isset($_SERVER['REMOTE_ADDR']) ? (string) $_SERVER['REMOTE_ADDR'] : '';
    $key = 'arcatalogue_rl_' . md5($ip);
    $n = (int) get_transient($key);
    if ($n >= ARCATALOGUE_RATE_LIMIT) {
        return true;
    }
    set_transient($key, $n + 1, HOUR_IN_SECONDS);
    return false;
}

function arcatalogue_rest_request(WP_REST_Request $req): WP_REST_Response
{
    $body = $req->get_json_params();
    $raw = is_array($body) && is_string($body['url'] ?? null) ? $body['url'] : '';
    if ($raw === '') {
        return new WP_REST_Response(['status' => 'refused', 'problems' => ['Il manque l\'adresse du projet.']], 400);
    }
    $url = arcatalogue_normalize_url($raw);
    if ($url === null) {
        return new WP_REST_Response(['status' => 'refused', 'problems' => ['L\'adresse du projet doit commencer par https://.']], 400);
    }
    if (arcatalogue_rate_limited()) {
        return new WP_REST_Response(['status' => 'refused', 'problems' => ['Trop de demandes depuis cette connexion : réessayez dans une heure.']], 429);
    }
    $r = arcatalogue_check($url);
    if (!$r['ok']) {
        // Un projet déjà au catalogue qui ne passe plus : il n'est plus montré.
        $known = arcatalogue_find_by_url($url);
        if ($known) {
            update_post_meta($known->ID, '_arcatalogue_state', 'unreachable');
            update_post_meta($known->ID, '_arcatalogue_problems', wp_slash(wp_json_encode($r['problems'])));
            update_post_meta($known->ID, '_arcatalogue_checked', arcatalogue_now());
        }
        return new WP_REST_Response(['status' => 'refused', 'problems' => $r['problems']], 422);
    }
    try {
        $saved = arcatalogue_save($url, $r);
    } catch (RuntimeException $e) {
        return new WP_REST_Response(['status' => 'refused', 'problems' => ['Le catalogue n\'a pas pu enregistrer le projet : réessayez plus tard.']], 500);
    }
    return new WP_REST_Response(['status' => 'accepted', 'project' => arcatalogue_project_json($saved['post'])], $saved['created'] ? 201 : 200);
}

/** Requête des projets montrés : accessibles et non masqués. */
function arcatalogue_visible_query(array $extra = []): array
{
    return array_merge([
        'post_type' => ARCATALOGUE_POST_TYPE,
        'post_status' => 'publish',
        'meta_query' => [
            'relation' => 'AND',
            ['key' => '_arcatalogue_state', 'value' => 'ok'],
            [
                'relation' => 'OR',
                ['key' => '_arcatalogue_hidden', 'compare' => 'NOT EXISTS'],
                ['key' => '_arcatalogue_hidden', 'value' => '1', 'compare' => '!='],
            ],
        ],
    ], $extra);
}

function arcatalogue_rest_projects(WP_REST_Request $req): WP_REST_Response
{
    $q = new WP_Query(arcatalogue_visible_query([
        'posts_per_page' => (int) $req['per_page'],
        'paged' => (int) $req['page'],
        'orderby' => 'modified',
        'order' => 'DESC',
    ]));
    return new WP_REST_Response([
        'projects' => array_map('arcatalogue_project_json', $q->posts),
        'total' => (int) $q->found_posts,
    ]);
}

function arcatalogue_rest_project(WP_REST_Request $req): WP_REST_Response
{
    $p = arcatalogue_find_by_id((string) $req['id']);
    if (!$p) {
        return new WP_REST_Response(['error' => 'Ce projet n\'est pas dans le catalogue.'], 404);
    }
    if (arcatalogue_is_hidden($p) || !arcatalogue_is_ok($p)) {
        return new WP_REST_Response(['error' => 'Ce projet n\'est plus dans le catalogue.'], 410);
    }
    return new WP_REST_Response(arcatalogue_project_json($p));
}
