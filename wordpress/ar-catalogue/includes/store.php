<?php
// Projets du catalogue : un contenu WordPress (type « arcatalogue_projet ») par projet, identifiant dans le slug,
// le reste en métadonnées. Créés seulement par une demande (rest.php), jamais à la main.
//   _arcatalogue_url      adresse du dossier du projet (clé)
//   _arcatalogue_card     cartel public (JSON)
//   _arcatalogue_thumb    miniature (adresse) ou vide
//   _arcatalogue_ar       images repères et scène « World » (JSON, arcatalogue_ar_summary) : lues par le lecteur
//   _arcatalogue_year     année du cartel (filtre du lecteur, ?annee=)
//   _arcatalogue_hash     empreinte (SHA-256) d'une image repère, une ligne par image : deux projets montrés n'ont
//                         jamais la même image (check.php)
//   _arcatalogue_state    « ok » (accessible) ou « unreachable » (plus accessible à la dernière vérification)
//   _arcatalogue_problems ce qui manquait à la dernière vérification (JSON)
//   _arcatalogue_checked  date de la dernière vérification (ISO 8601, UTC)
//   _arcatalogue_updated  date de la dernière demande acceptée
//   _arcatalogue_hidden   « 1 » : masqué par l'administrateur

defined('ABSPATH') || exit;

function arcatalogue_register_post_type(): void
{
    $name = arcatalogue_settings()['name'];
    register_post_type(ARCATALOGUE_POST_TYPE, [
        'labels' => [
            'name' => $name,
            'singular_name' => 'Projet',
            'all_items' => 'Projets',
            'edit_item' => 'Projet',
            'search_items' => 'Chercher un projet',
            'not_found' => 'Aucun projet : les auteurs demandent à apparaître depuis l\'éditeur AR.',
            'not_found_in_trash' => 'Aucun projet dans la corbeille.',
            'menu_name' => $name,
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

const ARCATALOGUE_ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function arcatalogue_new_id(): string
{
    do {
        $id = '';
        for ($i = 0; $i < 10; $i++) {
            $id .= ARCATALOGUE_ID_CHARS[random_int(0, 35)];
        }
    } while (arcatalogue_find_by_id($id));
    return $id;
}

function arcatalogue_find_by_id(string $id): ?WP_Post
{
    if (!preg_match('/^[a-z0-9]{10}$/', $id)) {
        return null;
    }
    $posts = get_posts(['post_type' => ARCATALOGUE_POST_TYPE, 'name' => $id, 'post_status' => 'publish', 'numberposts' => 1]);
    return $posts[0] ?? null;
}

function arcatalogue_find_by_url(string $url): ?WP_Post
{
    $posts = get_posts([
        'post_type' => ARCATALOGUE_POST_TYPE,
        'post_status' => 'publish',
        'numberposts' => 1,
        'meta_key' => '_arcatalogue_url',
        'meta_value' => $url,
    ]);
    return $posts[0] ?? null;
}

function arcatalogue_now(): string
{
    return gmdate('Y-m-d\TH:i:s\Z');
}

/**
 * Enregistre un projet accepté (nouveau ou mis à jour).
 *
 * @return array{post: WP_Post, created: bool}
 */
function arcatalogue_save(string $url, array $checked): array
{
    $post = arcatalogue_find_by_url($url);
    $created = !$post;
    $now = arcatalogue_now();
    $data = ['post_type' => ARCATALOGUE_POST_TYPE, 'post_status' => 'publish', 'post_title' => $checked['name']];
    if ($post) {
        $data['ID'] = $post->ID;
        $id = wp_update_post(wp_slash($data), true);
    } else {
        $data['post_name'] = arcatalogue_new_id();
        $id = wp_insert_post(wp_slash($data), true);
    }
    if (is_wp_error($id)) {
        throw new RuntimeException($id->get_error_message());
    }
    update_post_meta($id, '_arcatalogue_url', $url);
    update_post_meta($id, '_arcatalogue_card', wp_slash(wp_json_encode($checked['card'])));
    arcatalogue_save_details($id, $checked);
    update_post_meta($id, '_arcatalogue_state', 'ok');
    update_post_meta($id, '_arcatalogue_problems', '[]');
    update_post_meta($id, '_arcatalogue_checked', $now);
    update_post_meta($id, '_arcatalogue_updated', $now);
    return ['post' => get_post($id), 'created' => $created];
}

/** Miniature, images repères, scène « World » et année d'un projet vérifié. */
function arcatalogue_save_details(int $id, array $checked): void
{
    update_post_meta($id, '_arcatalogue_thumb', $checked['thumb'] ?? '');
    update_post_meta($id, '_arcatalogue_ar', wp_slash(wp_json_encode($checked['ar'] ?? ['images' => [], 'world' => null])));
    delete_post_meta($id, '_arcatalogue_hash');
    foreach ($checked['hashes'] ?? [] as $h) {
        add_post_meta($id, '_arcatalogue_hash', $h);
    }
    $year = $checked['card']['year'] ?? null;
    if (is_int($year)) {
        update_post_meta($id, '_arcatalogue_year', $year);
    } else {
        delete_post_meta($id, '_arcatalogue_year');
    }
}

function arcatalogue_is_hidden(WP_Post $p): bool
{
    return get_post_meta($p->ID, '_arcatalogue_hidden', true) === '1';
}

function arcatalogue_is_ok(WP_Post $p): bool
{
    return get_post_meta($p->ID, '_arcatalogue_state', true) === 'ok';
}

/** Projet tel que l'API le donne (docs/catalogue.md, « Projet »). */
function arcatalogue_project_json(WP_Post $p): array
{
    $card = json_decode((string) get_post_meta($p->ID, '_arcatalogue_card', true), true);
    $thumb = (string) get_post_meta($p->ID, '_arcatalogue_thumb', true);
    $reader = arcatalogue_settings()['reader'];
    $ar = json_decode((string) get_post_meta($p->ID, '_arcatalogue_ar', true), true);
    $out = [
        'id' => $p->post_name,
        'url' => (string) get_post_meta($p->ID, '_arcatalogue_url', true),
        'reader' => $reader !== '' ? $reader . '?p=' . $p->post_name : null,
        'name' => $p->post_title,
        'card' => is_array($card) ? $card : ['group' => false, 'authors' => []],
        'thumb' => $thumb !== '' ? $thumb : null,
        'images' => is_array($ar['images'] ?? null) ? $ar['images'] : [],
        'world' => is_array($ar['world'] ?? null) ? $ar['world'] : null,
        'createdAt' => mysql2date('Y-m-d\TH:i:s\Z', $p->post_date_gmt, false),
        'updatedAt' => (string) get_post_meta($p->ID, '_arcatalogue_updated', true),
        'checkedAt' => (string) get_post_meta($p->ID, '_arcatalogue_checked', true),
    ];
    if (arcatalogue_is_hidden($p)) {
        $out['hidden'] = true;
    }
    return $out;
}

/** Revérifie un projet ; garde ses infos s'il est toujours accessible, le marque « plus accessible » sinon. */
function arcatalogue_recheck(WP_Post $p): bool
{
    $url = (string) get_post_meta($p->ID, '_arcatalogue_url', true);
    $r = arcatalogue_check($url);
    if ($r['ok']) {
        $title = $r['name'];
        if ($title !== $p->post_title) {
            wp_update_post(wp_slash(['ID' => $p->ID, 'post_title' => $title]));
        }
        update_post_meta($p->ID, '_arcatalogue_card', wp_slash(wp_json_encode($r['card'])));
        arcatalogue_save_details($p->ID, $r);
    }
    update_post_meta($p->ID, '_arcatalogue_state', $r['ok'] ? 'ok' : 'unreachable');
    update_post_meta($p->ID, '_arcatalogue_problems', wp_slash(wp_json_encode($r['problems'])));
    update_post_meta($p->ID, '_arcatalogue_checked', arcatalogue_now());
    return $r['ok'];
}

/**
 * Après une mise à jour du plugin : tous les projets sont revérifiés à la prochaine tâche planifiée, pour qu'ils aient
 * les infos que cette version ajoute (1.2.0 : images repères, scène « World », année ; 1.3.0 : empreintes des images).
 */
function arcatalogue_maybe_upgrade(): void
{
    if (get_option('arcatalogue_version') === ARCATALOGUE_VERSION) {
        return;
    }
    update_option('arcatalogue_version', ARCATALOGUE_VERSION, false);
    $ids = get_posts(['post_type' => ARCATALOGUE_POST_TYPE, 'post_status' => 'publish', 'numberposts' => -1, 'fields' => 'ids']);
    foreach ($ids as $id) {
        update_post_meta((int) $id, '_arcatalogue_checked', '2000-01-01T00:00:00Z');
    }
    if (!wp_next_scheduled(ARCATALOGUE_CRON)) {
        wp_schedule_event(time() + 60, 'hourly', ARCATALOGUE_CRON);
    }
}

/** Tâche planifiée (toutes les heures) : revérifie les projets vus il y a plus de 24 h, 20 à la fois. */
function arcatalogue_recheck_batch(): void
{
    $before = gmdate('Y-m-d\TH:i:s\Z', time() - DAY_IN_SECONDS);
    $posts = get_posts([
        'post_type' => ARCATALOGUE_POST_TYPE,
        'post_status' => 'publish',
        'numberposts' => 20,
        'meta_key' => '_arcatalogue_checked',
        'orderby' => 'meta_value',
        'order' => 'ASC',
        'meta_query' => [['key' => '_arcatalogue_checked', 'value' => $before, 'compare' => '<']],
    ]);
    foreach ($posts as $p) {
        arcatalogue_recheck($p);
    }
}
