<?php
// Administration : Réglages › Catalogue (template, lecteur, profil obligatoire) et la liste des projets (menu
// Catalogue) avec leurs actions : masquer ou afficher, revérifier, ouvrir dans le lecteur, mettre à la corbeille.
// Les infos d'un projet viennent de son cartel : elles ne se modifient pas ici, mais dans l'éditeur AR.

defined('ABSPATH') || exit;

add_action('admin_menu', function (): void {
    // Nom réglé dans le catalogue (« Sonar », « AiR ») : il se distingue d'un autre catalogue du même site.
    $name = arcatalogue_settings()['name'];
    add_options_page($name, $name, 'manage_options', 'arcatalogue', 'arcatalogue_settings_page');
});

add_action('admin_init', function (): void {
    register_setting('arcatalogue', 'arcatalogue_settings', ['sanitize_callback' => 'arcatalogue_sanitize_settings']);
});

function arcatalogue_settings_page(): void
{
    if (!current_user_can('manage_options')) {
        return;
    }
    $s = arcatalogue_settings();
    $base = rest_url('ar-catalogue/v1/');
    ?>
    <div class="wrap">
        <h1><?php echo esc_html($s['name']); ?></h1>
        <p>Ce catalogue référence les projets d'<strong>un</strong> template de l'éditeur AR. Les auteurs demandent à y
            apparaître depuis l'éditeur ; la demande est acceptée si le projet est accessible (en ligne, lisible depuis le
            lecteur, au bon template, avec les infos obligatoires et l'accord des auteurs).</p>
        <form method="post" action="options.php">
            <?php settings_fields('arcatalogue'); ?>
            <table class="form-table" role="presentation">
                <tr>
                    <th scope="row"><label for="arcatalogue-name">Nom</label></th>
                    <td><input id="arcatalogue-name" class="regular-text" name="arcatalogue_settings[name]" value="<?php echo esc_attr($s['name']); ?>">
                        <p class="description">Affiché dans le menu de WordPress et dans l'éditeur (ex. « Sonar », « AiR »).</p></td>
                </tr>
                <tr>
                    <th scope="row"><label for="arcatalogue-template">Template</label></th>
                    <td><input id="arcatalogue-template" class="regular-text code" name="arcatalogue_settings[template]" value="<?php echo esc_attr($s['template']); ?>" placeholder="air">
                        <p class="description">Identifiant du template dans l'éditeur (minuscules, chiffres, tirets).</p></td>
                </tr>
                <tr>
                    <th scope="row"><label for="arcatalogue-reader">Lecteur</label></th>
                    <td><input id="arcatalogue-reader" class="regular-text code" type="url" name="arcatalogue_settings[reader]" value="<?php echo esc_attr($s['reader']); ?>" placeholder="https://air.interface-media.com/lecteur/">
                        <p class="description">Adresse du lecteur du template (https). Les projets doivent pouvoir être lus depuis cette adresse (CORS).</p></td>
                </tr>
                <tr>
                    <th scope="row"><label for="arcatalogue-app-admin">Administration depuis l'éditeur</label></th>
                    <td><select id="arcatalogue-app-admin" name="arcatalogue_settings[app_admin]">
                            <option value="0">Personne</option>
                            <?php foreach (get_users(['capability' => 'manage_options', 'fields' => ['ID', 'display_name', 'user_login']]) as $u) : ?>
                                <option value="<?php echo (int) $u->ID; ?>" <?php selected($s['app_admin'], (int) $u->ID); ?>><?php echo esc_html($u->display_name . ' (' . $u->user_login . ')'); ?></option>
                            <?php endforeach; ?>
                        </select>
                        <p class="description">Seul ce compte peut masquer, afficher, revérifier ou supprimer des projets depuis l'éditeur AR, avec un
                            <a href="<?php echo esc_url(admin_url('profile.php#application-passwords-section')); ?>">mot de passe d'application</a>
                            créé dans son profil (révocable à tout moment). Les autres administrateurs gèrent le catalogue ici, dans WordPress.</p></td>
                </tr>
                <tr>
                    <th scope="row">Profil</th>
                    <td><label><input type="checkbox" name="arcatalogue_settings[promo]" value="1" <?php checked($s['promo']); ?>> Obligatoire dans le cartel</label></td>
                </tr>
            </table>
            <?php submit_button(); ?>
        </form>
        <h2>Adresse du catalogue</h2>
        <p>À indiquer dans le <code>theme.json</code> du template (<code>"catalogue"</code>) :</p>
        <p><code><?php echo esc_html($base); ?></code></p>
    </div>
    <?php
}

// ---------- liste des projets ----------

add_filter('manage_' . ARCATALOGUE_POST_TYPE . '_posts_columns', function (array $cols): array {
    return [
        'cb' => $cols['cb'] ?? '',
        'title' => 'Projet',
        'arcatalogue_authors' => 'Auteurs',
        'arcatalogue_year' => 'Année',
        'arcatalogue_state' => 'État',
        'arcatalogue_checked' => 'Vérifié',
        'date' => $cols['date'] ?? 'Date',
    ];
});

add_action('manage_' . ARCATALOGUE_POST_TYPE . '_posts_custom_column', function (string $col, int $id): void {
    $card = json_decode((string) get_post_meta($id, '_arcatalogue_card', true), true);
    $card = is_array($card) ? $card : [];
    switch ($col) {
        case 'arcatalogue_authors':
            $names = array_map(fn ($a) => is_array($a) ? (string) ($a['name'] ?? '') : '', $card['authors'] ?? []);
            echo esc_html(arcatalogue_list(array_values(array_filter($names))));
            if (!empty($card['promo'])) {
                echo '<br><small>' . esc_html((string) $card['promo']) . '</small>';
            }
            break;
        case 'arcatalogue_year':
            echo esc_html((string) ($card['year'] ?? ''));
            break;
        case 'arcatalogue_state':
            $p = get_post($id);
            if (!$p) {
                break;
            }
            // Pastille verte (accessible) ou rouge (plus accessible), toujours doublée du mot.
            $ok = arcatalogue_is_ok($p);
            printf('<span class="arcatalogue-dot arcatalogue-dot--%s" aria-hidden="true"></span>%s', $ok ? 'ok' : 'off', $ok ? 'Accessible' : '<strong style="color:#b32d2e">Plus accessible</strong>');
            if (arcatalogue_is_hidden($p)) {
                echo '<br><strong>Masqué</strong>';
            }
            if (!$ok) {
                $problems = json_decode((string) get_post_meta($id, '_arcatalogue_problems', true), true);
                foreach (is_array($problems) ? $problems : [] as $pb) {
                    echo '<br><small>' . esc_html((string) $pb) . '</small>';
                }
            }
            break;
        case 'arcatalogue_checked':
            $d = (string) get_post_meta($id, '_arcatalogue_checked', true);
            $t = $d !== '' ? strtotime($d) : false;
            echo $t ? esc_html(wp_date('j M Y, H:i', $t)) : '';
            break;
    }
}, 10, 2);

add_filter('post_row_actions', function (array $actions, WP_Post $p): array {
    if ($p->post_type !== ARCATALOGUE_POST_TYPE) {
        return $actions;
    }
    // Les infos viennent du cartel du projet : pas de modification ici.
    unset($actions['edit'], $actions['inline hide-if-no-js']);
    if (!current_user_can('edit_post', $p->ID) || $p->post_status !== 'publish') {
        return $actions;
    }
    $link = fn (string $do, string $label): string => sprintf(
        '<a href="%s">%s</a>',
        esc_url(wp_nonce_url(admin_url('admin-post.php?action=arcatalogue&do=' . $do . '&post=' . $p->ID), 'arcatalogue-' . $p->ID)),
        esc_html($label)
    );
    $mine = [];
    $mine['arcatalogue_hide'] = arcatalogue_is_hidden($p) ? $link('show', 'Afficher') : $link('hide', 'Masquer');
    $mine['arcatalogue_check'] = $link('check', 'Revérifier');
    $json = arcatalogue_project_json($p);
    if ($json['reader']) {
        $mine['arcatalogue_open'] = sprintf('<a href="%s" target="_blank" rel="noopener">Ouvrir</a>', esc_url($json['reader']));
    }
    return $mine + $actions;
}, 10, 2);

// Pas de modification des titres depuis la liste : on désactive le lien du titre vers l'écran de modification.
add_filter('get_edit_post_link', function ($link, $id) {
    return get_post_type($id) === ARCATALOGUE_POST_TYPE ? '' : $link;
}, 10, 2);

add_action('admin_post_arcatalogue', function (): void {
    $id = isset($_GET['post']) ? (int) $_GET['post'] : 0;
    $do = isset($_GET['do']) ? sanitize_key((string) $_GET['do']) : '';
    check_admin_referer('arcatalogue-' . $id);
    $p = get_post($id);
    if (!$p || $p->post_type !== ARCATALOGUE_POST_TYPE || !current_user_can('edit_post', $id)) {
        wp_die('Projet introuvable.');
    }
    $msg = '';
    if ($do === 'hide') {
        update_post_meta($id, '_arcatalogue_hidden', '1');
        $msg = 'hidden';
    } elseif ($do === 'show') {
        delete_post_meta($id, '_arcatalogue_hidden');
        $msg = 'shown';
    } elseif ($do === 'check') {
        $msg = arcatalogue_recheck($p) ? 'ok' : 'unreachable';
    }
    wp_safe_redirect(add_query_arg('arcatalogue_msg', $msg, admin_url('edit.php?post_type=' . ARCATALOGUE_POST_TYPE)));
    exit;
});

add_action('admin_notices', function (): void {
    $screen = get_current_screen();
    if (!$screen || $screen->post_type !== ARCATALOGUE_POST_TYPE) {
        return;
    }
    $problem = arcatalogue_settings_problem();
    if ($problem !== '' && current_user_can('manage_options')) {
        printf('<div class="notice notice-warning"><p>%s <a href="%s">Régler le catalogue</a></p></div>', esc_html($problem), esc_url(admin_url('options-general.php?page=arcatalogue')));
    }
    $msgs = [
        'hidden' => 'Projet masqué : il n\'apparaît plus dans le catalogue ni dans le lecteur.',
        'shown' => 'Projet affiché de nouveau.',
        'ok' => 'Projet revérifié : il est accessible.',
        'unreachable' => 'Projet revérifié : il n\'est plus accessible (voir la colonne État).',
    ];
    $m = isset($_GET['arcatalogue_msg']) ? sanitize_key((string) $_GET['arcatalogue_msg']) : '';
    if (isset($msgs[$m])) {
        printf('<div class="notice notice-success is-dismissible"><p>%s</p></div>', esc_html($msgs[$m]));
    }
});

// Titre de la liste : du texte, pas un lien (il n'y a pas d'écran de modification).
add_action('admin_head-edit.php', function (): void {
    $screen = get_current_screen();
    if ($screen && $screen->post_type === ARCATALOGUE_POST_TYPE) {
        $t = '.post-type-' . esc_attr(ARCATALOGUE_POST_TYPE);
        echo '<style>' . $t . ' a.row-title{pointer-events:none;color:inherit}'
            . $t . ' .arcatalogue-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:-1px}'
            . $t . ' .arcatalogue-dot--ok{background:#00a32a}'
            . $t . ' .arcatalogue-dot--off{background:#d63638}</style>';
    }
});
