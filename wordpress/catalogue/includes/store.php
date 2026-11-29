<?php
// Projets du catalogue : un contenu WordPress (type « catalogue_projet ») par projet, identifiant dans le slug,
// le reste en métadonnées. Créés seulement par une demande (rest.php), jamais à la main.
//   _catalogue_url      adresse du dossier du projet (clé)
//   _catalogue_card     cartel public (JSON)
//   _catalogue_thumb    miniature (adresse) ou vide
//   _catalogue_state    « ok » (accessible) ou « unreachable » (plus accessible à la dernière vérification)
//   _catalogue_problems ce qui manquait à la dernière vérification (JSON)
//   _catalogue_checked  date de la dernière vérification (ISO 8601, UTC)
//   _catalogue_updated  date de la dernière demande acceptée
//   _catalogue_hidden   « 1 » : masqué par l'administrateur

defined('ABSPATH') || exit;

function catalogue_register_post_type(): void
{
    register_post_type(CATALOGUE_POST_TYPE, [
        'labels' => [
            'name' => 'Catalogue',
            'singular_name' => 'Projet',
            'all_items' => 'Projets',
            'edit_item' => 'Projet',
            'search_items' => 'Chercher un projet',
            'not_found' => 'Aucun projet : les auteurs demandent à apparaître depuis l\'éditeur AR.',
            'not_found_in_trash' => 'Aucun projet dans la corbeille.',
            'menu_name' => 'Catalogue',
        ],
        'public' => false,
        'show_ui' => true,
        'show_in_menu' => true,
        'show_in_rest' => false,
        'menu_icon' => 'dashicons-format-gallery',
        'supports' => ['title'],
        'map_meta_cap' => true,
        'capabilities' => ['create_posts' => 'do_not_allow'],
    ]);
}

const CATALOGUE_ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function catalogue_new_id(): string
{
    do {
        $id = '';
        for ($i = 0; $i < 10; $i++) {
            $id .= CATALOGUE_ID_CHARS[random_int(0, 35)];
        }
    } while (catalogue_find_by_id($id));
    return $id;
}

function catalogue_find_by_id(string $id): ?WP_Post
{
    if (!preg_match('/^[a-z0-9]{10}$/', $id)) {
        return null;
    }
    $posts = get_posts(['post_type' => CATALOGUE_POST_TYPE, 'name' => $id, 'post_status' => 'publish', 'numberposts' => 1]);
    return $posts[0] ?? null;
}

function catalogue_find_by_url(string $url): ?WP_Post
{
    $posts = get_posts([
        'post_type' => CATALOGUE_POST_TYPE,
        'post_status' => 'publish',
        'numberposts' => 1,
        'meta_key' => '_catalogue_url',
        'meta_value' => $url,
    ]);
    return $posts[0] ?? null;
}

function catalogue_now(): string
{
    return gmdate('Y-m-d\TH:i:s\Z');
}

/**
 * Enregistre un projet accepté (nouveau ou mis à jour).
 *
 * @return array{post: WP_Post, created: bool}
 */
function catalogue_save(string $url, array $checked): array
{
    $post = catalogue_find_by_url($url);
    $created = !$post;
    $now = catalogue_now();
    $data = ['post_type' => CATALOGUE_POST_TYPE, 'post_status' => 'publish', 'post_title' => $checked['name']];
    if ($post) {
        $data['ID'] = $post->ID;
        $id = wp_update_post(wp_slash($data), true);
    } else {
        $data['post_name'] = catalogue_new_id();
        $id = wp_insert_post(wp_slash($data), true);
    }
    if (is_wp_error($id)) {
        throw new RuntimeException($id->get_error_message());
    }
    update_post_meta($id, '_catalogue_url', $url);
    update_post_meta($id, '_catalogue_card', wp_slash(wp_json_encode($checked['card'])));
    update_post_meta($id, '_catalogue_thumb', $checked['thumb'] ?? '');
    update_post_meta($id, '_catalogue_state', 'ok');
    update_post_meta($id, '_catalogue_problems', '[]');
    update_post_meta($id, '_catalogue_checked', $now);
    update_post_meta($id, '_catalogue_updated', $now);
    return ['post' => get_post($id), 'created' => $created];
}

function catalogue_is_hidden(WP_Post $p): bool
{
    return get_post_meta($p->ID, '_catalogue_hidden', true) === '1';
}

function catalogue_is_ok(WP_Post $p): bool
{
    return get_post_meta($p->ID, '_catalogue_state', true) === 'ok';
}

/** Projet tel que l'API le donne (docs/catalogue.md, « Projet »). */
function catalogue_project_json(WP_Post $p): array
{
    $card = json_decode((string) get_post_meta($p->ID, '_catalogue_card', true), true);
    $thumb = (string) get_post_meta($p->ID, '_catalogue_thumb', true);
    $reader = catalogue_settings()['reader'];
    $out = [
        'id' => $p->post_name,
        'url' => (string) get_post_meta($p->ID, '_catalogue_url', true),
        'reader' => $reader !== '' ? $reader . '?p=' . $p->post_name : null,
        'name' => $p->post_title,
        'card' => is_array($card) ? $card : ['group' => false, 'authors' => []],
        'thumb' => $thumb !== '' ? $thumb : null,
        'createdAt' => mysql2date('Y-m-d\TH:i:s\Z', $p->post_date_gmt, false),
        'updatedAt' => (string) get_post_meta($p->ID, '_catalogue_updated', true),
        'checkedAt' => (string) get_post_meta($p->ID, '_catalogue_checked', true),
    ];
    if (catalogue_is_hidden($p)) {
        $out['hidden'] = true;
    }
    return $out;
}

/** Revérifie un projet ; garde ses infos s'il est toujours accessible, le marque « plus accessible » sinon. */
function catalogue_recheck(WP_Post $p): bool
{
    $url = (string) get_post_meta($p->ID, '_catalogue_url', true);
    $r = catalogue_check($url);
    if ($r['ok']) {
        $title = $r['name'];
        if ($title !== $p->post_title) {
            wp_update_post(wp_slash(['ID' => $p->ID, 'post_title' => $title]));
        }
        update_post_meta($p->ID, '_catalogue_card', wp_slash(wp_json_encode($r['card'])));
        update_post_meta($p->ID, '_catalogue_thumb', $r['thumb'] ?? '');
    }
    update_post_meta($p->ID, '_catalogue_state', $r['ok'] ? 'ok' : 'unreachable');
    update_post_meta($p->ID, '_catalogue_problems', wp_slash(wp_json_encode($r['problems'])));
    update_post_meta($p->ID, '_catalogue_checked', catalogue_now());
    return $r['ok'];
}

/** Tâche planifiée (toutes les heures) : revérifie les projets vus il y a plus de 24 h, 20 à la fois. */
function catalogue_recheck_batch(): void
{
    $before = gmdate('Y-m-d\TH:i:s\Z', time() - DAY_IN_SECONDS);
    $posts = get_posts([
        'post_type' => CATALOGUE_POST_TYPE,
        'post_status' => 'publish',
        'numberposts' => 20,
        'meta_key' => '_catalogue_checked',
        'orderby' => 'meta_value',
        'order' => 'ASC',
        'meta_query' => [['key' => '_catalogue_checked', 'value' => $before, 'compare' => '<']],
    ]);
    foreach ($posts as $p) {
        catalogue_recheck($p);
    }
}
