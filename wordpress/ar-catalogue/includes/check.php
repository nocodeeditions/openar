<?php
// Vérification d'un projet (docs/catalogue.md, « Projet accessible ») : le catalogue lit lui-même scene.json chez
// l'hébergeur du projet. Mêmes règles que l'éditeur (src/core/scene-doc.ts, src/core/card.ts).

defined('ABSPATH') || exit;

const ARCATALOGUE_MAX_SCENE = 5 * 1024 * 1024;
const ARCATALOGUE_MAX_AUTHORS = 8;
const ARCATALOGUE_NAME_MAX = 80;
/** Image repère la plus lourde que le catalogue télécharge pour calculer son empreinte. */
const ARCATALOGUE_MAX_IMAGE = 30 * 1024 * 1024;

/**
 * Adresses en http autorisées (développement seulement) : add_filter('arcatalogue_allow_http', '__return_true').
 * En production, tout est en https.
 */
function arcatalogue_scheme_ok(string $scheme): bool
{
    return $scheme === 'https' || ($scheme === 'http' && apply_filters('arcatalogue_allow_http', false));
}

/** Adresse du dossier du projet, ramenée à sa forme canonique ; null si elle n'est pas valide. */
function arcatalogue_normalize_url(string $raw): ?string
{
    $u = wp_parse_url(trim($raw));
    if (!is_array($u) || empty($u['scheme']) || empty($u['host']) || !arcatalogue_scheme_ok(strtolower($u['scheme']))) {
        return null;
    }
    if (isset($u['user']) || isset($u['pass'])) {
        return null;
    }
    $path = $u['path'] ?? '/';
    $path = preg_replace('~/(index\.html|scene\.json)$~', '/', $path) ?? '/';
    if (!str_ends_with($path, '/')) {
        $path .= '/';
    }
    $port = isset($u['port']) ? ':' . (int) $u['port'] : '';
    return strtolower($u['scheme']) . '://' . strtolower($u['host']) . $port . $path;
}

/** Texte sur une ligne, espaces réduits, coupé à $max caractères. */
function arcatalogue_text($v, int $max): string
{
    if (!is_string($v)) {
        return '';
    }
    $v = trim((string) preg_replace('/\s+/u', ' ', $v));
    return mb_substr($v, 0, $max);
}

/**
 * Cartel public (publicCard de src/core/card.ts) : ni description, ni crédits, ni accord.
 *
 * @return array<string, mixed>
 */
function arcatalogue_public_card(array $card): array
{
    $authors = [];
    foreach (is_array($card['authors'] ?? null) ? $card['authors'] : [] as $a) {
        if (!is_array($a)) {
            continue;
        }
        $name = arcatalogue_text($a['name'] ?? '', ARCATALOGUE_NAME_MAX);
        if ($name === '') {
            continue;
        }
        $author = ['name' => $name];
        $insta = is_string($a['instagram'] ?? null) ? $a['instagram'] : '';
        if (preg_match('/^[A-Za-z0-9._]{1,30}$/', $insta)) {
            $author['instagram'] = $insta;
        }
        $authors[] = $author;
        if (count($authors) >= ARCATALOGUE_MAX_AUTHORS) {
            break;
        }
    }
    $out = ['group' => ($card['group'] ?? false) === true, 'authors' => $authors];
    $year = $card['year'] ?? null;
    if (is_int($year) && $year >= 1990 && $year <= 2100) {
        $out['year'] = $year;
    }
    $promo = arcatalogue_text($card['promo'] ?? '', 40);
    if ($promo !== '') {
        $out['promo'] = $promo;
    }
    $site = is_string($card['website'] ?? null) ? $card['website'] : '';
    if (str_starts_with($site, 'https://') && filter_var($site, FILTER_VALIDATE_URL) && strlen($site) <= 300) {
        $out['website'] = esc_url_raw($site);
    }
    return $out;
}

/**
 * Vérifie le projet à l'adresse $url (déjà canonique).
 *
 * @return array{ok: bool, problems: string[], name?: string, card?: array, thumb?: ?string}
 */
function arcatalogue_check(string $url): array
{
    $refuse = fn (string ...$p): array => ['ok' => false, 'problems' => $p];
    $settings_problem = arcatalogue_settings_problem();
    if ($settings_problem !== '') {
        return $refuse($settings_problem);
    }
    $s = arcatalogue_settings();
    $origin = arcatalogue_reader_origin();

    // 1. Adresse publique. wp_safe_remote_get refuse les adresses locales et privées.
    $res = wp_safe_remote_get($url . 'scene.json', [
        'timeout' => 10,
        'redirection' => 3,
        'limit_response_size' => ARCATALOGUE_MAX_SCENE + 1,
        'headers' => ['Origin' => $origin, 'Accept' => 'application/json'],
        'user-agent' => 'Catalogue/' . ARCATALOGUE_VERSION . ' (WordPress)',
    ]);
    if (is_wp_error($res)) {
        return $refuse('L\'adresse du projet ne répond pas (ou n\'est pas une adresse publique).');
    }
    $code = (int) wp_remote_retrieve_response_code($res);
    if ($code !== 200) {
        return $refuse(sprintf('Le fichier scene.json est introuvable à cette adresse (code %d) : vérifiez que le projet est bien publié.', $code));
    }
    $body = (string) wp_remote_retrieve_body($res);
    if (strlen($body) > ARCATALOGUE_MAX_SCENE) {
        return $refuse('Le fichier scene.json est trop gros (5 Mo au plus).');
    }
    $doc = json_decode($body, true);
    if (!is_array($doc)) {
        return $refuse('Cette adresse ne mène pas à un projet de l\'éditeur AR (scene.json illisible).');
    }

    $problems = [];
    // 2. Lisible depuis le lecteur.
    $allow = trim((string) wp_remote_retrieve_header($res, 'access-control-allow-origin'));
    if ($allow !== '*' && rtrim($allow, '/') !== $origin) {
        $problems[] = sprintf('L\'hébergeur du projet n\'autorise pas sa lecture depuis le lecteur : il doit répondre avec l\'en-tête « Access-Control-Allow-Origin: * » (ou « %s »).', $origin);
    }

    // 3. Bon template, format connu.
    $format = $doc['format'] ?? null;
    if ($format === null) {
        $problems[] = is_array($doc['project'] ?? null)
            ? 'Ce projet a été publié avec une ancienne version de l\'éditeur : publiez-le de nouveau, puis refaites la demande.'
            : 'Cette adresse ne mène pas à un projet de l\'éditeur AR.';
        return $refuse(...$problems);
    }
    $version = $doc['version'] ?? null;
    if ($format !== 'ar-scene' || !is_int($version) || $version < 1) {
        return $refuse('Cette adresse ne mène pas à un projet de l\'éditeur AR.');
    }
    if ($version > ARCATALOGUE_SCENE_VERSION) {
        $problems[] = 'Ce projet utilise un format plus récent que ce catalogue : mettez à jour le plugin Catalogue.';
    }
    $template = is_string($doc['template'] ?? null) ? $doc['template'] : '';
    if ($template !== $s['template']) {
        $problems[] = sprintf('Ce projet a été fait avec un autre template (« %s ») : ce catalogue ne référence que les projets « %s ».', $template !== '' ? $template : '?', $s['template']);
    }

    // 4. Infos obligatoires (cardProblems de src/core/card.ts, avec l'accord des auteurs).
    $project = is_array($doc['project'] ?? null) ? $doc['project'] : [];
    $card_raw = is_array($project['card'] ?? null) ? $project['card'] : [];
    $name = arcatalogue_text($project['name'] ?? '', 120);
    $card = arcatalogue_public_card($card_raw);
    $missing = [];
    if ($name === '') {
        $missing[] = 'le titre du projet';
    }
    if (count($card['authors']) === 0) {
        $missing[] = $card['group'] ? 'au moins un auteur' : 'l\'auteur';
    }
    if (!isset($card['year'])) {
        $missing[] = 'l\'année';
    }
    if ($s['promo'] && !isset($card['promo'])) {
        $missing[] = 'le profil';
    }
    if (($card_raw['consent'] ?? false) !== true) {
        $missing[] = 'l\'accord des auteurs pour publier ces informations';
    }
    if ($missing) {
        $problems[] = 'Il manque ' . arcatalogue_list($missing) . ' (cartel du projet, dans l\'éditeur), puis publiez de nouveau.';
    }

    // 5. Pas désactivé par l'auteur (interrupteur « Publié » du tableau de bord de l'éditeur).
    if (arcatalogue_disabled_on_target($url)) {
        $problems[] = 'L\'auteur a désactivé ce projet dans le tableau de bord de l\'éditeur (interrupteur « Publié »).';
    }

    if ($problems) {
        return $refuse(...$problems);
    }
    $cover = is_string($doc['cover'] ?? null) ? $doc['cover'] : '';
    $thumb = preg_match('~^assets/([^/]+)$~', $cover, $m) ? $url . 'assets/' . rawurlencode($m[1]) : null;
    $ar = arcatalogue_ar_summary($doc, $url);

    // 6. Images repères libres : le lecteur reconnaît toutes les images du catalogue à la fois, deux projets sur la
    // même image ne se distingueraient pas. Le premier projet montré garde l'image.
    $hashes = [];
    foreach ($ar['images'] as $im) {
        $h = $im['image'] !== null ? arcatalogue_file_hash($im['image']) : null;
        if ($h === null) {
            continue;
        }
        $hashes[] = $h;
        $other = arcatalogue_image_owner($h, $url);
        if ($other !== null) {
            $problems[] = sprintf('L\'image repère de la scène « %s » est déjà utilisée par le projet « %s » du catalogue : le lecteur ne pourrait pas les distinguer. Choisissez une autre image, puis publiez de nouveau.', $im['sceneName'], $other);
        }
    }
    if ($problems) {
        return $refuse(...$problems);
    }
    foreach ($ar['images'] as $i => $im) {
        unset($ar['images'][$i]['sceneName']);
    }
    return ['ok' => true, 'problems' => [], 'name' => $name, 'card' => $card, 'thumb' => $thumb, 'ar' => $ar, 'hashes' => array_values(array_unique($hashes))];
}

/** Empreinte (SHA-256) d'un fichier en ligne ; null s'il est illisible ou trop lourd. */
function arcatalogue_file_hash(string $url): ?string
{
    $res = wp_safe_remote_get($url, [
        'timeout' => 20,
        'redirection' => 3,
        'limit_response_size' => ARCATALOGUE_MAX_IMAGE + 1,
        'user-agent' => 'Catalogue/' . ARCATALOGUE_VERSION . ' (WordPress)',
    ]);
    if (is_wp_error($res) || (int) wp_remote_retrieve_response_code($res) !== 200) {
        return null;
    }
    $body = (string) wp_remote_retrieve_body($res);
    return $body !== '' && strlen($body) <= ARCATALOGUE_MAX_IMAGE ? hash('sha256', $body) : null;
}

/**
 * Titre du projet montré par le catalogue (accessible, non masqué) qui utilise déjà l'image d'empreinte `$hash` ; null
 * si elle est libre. Le projet à l'adresse `$url` ne compte pas ; s'il est déjà au catalogue, seuls les projets entrés
 * avant lui comptent (le premier garde l'image).
 */
function arcatalogue_image_owner(string $hash, string $url): ?string
{
    $self = arcatalogue_find_by_url($url);
    $args = arcatalogue_visible_query([
        'posts_per_page' => 1,
        'orderby' => 'date',
        'order' => 'ASC',
        'post__not_in' => $self ? [$self->ID] : [],
    ]);
    $args['meta_query'][] = ['key' => '_arcatalogue_hash', 'value' => $hash];
    if ($self) {
        $args['date_query'] = [['before' => $self->post_date_gmt, 'column' => 'post_date_gmt']];
    }
    $q = new WP_Query($args);
    return $q->posts ? $q->posts[0]->post_title : null;
}

/** Fichier d'un projet (assets/<nom>), en adresse complète ; null si le nom n'est pas un simple nom de fichier. */
function arcatalogue_asset_url(string $url, $file): ?string
{
    if (!is_string($file) || $file === '' || str_contains($file, '/') || str_contains($file, '\\') || strlen($file) > 200) {
        return null;
    }
    return $url . 'assets/' . rawurlencode($file);
}

/**
 * Ce que le lecteur doit savoir pour reconnaître le projet sans ouvrir son scene.json : ses images repères (scène,
 * fichier de suivi .mind, image elle-même) et sa scène « World » (la première posée au sol, au mur ou géolocalisée).
 * Mêmes règles que l'éditeur (src/export/publish.ts) et le lecteur (src/viewer/main.ts).
 *
 * @return array{images: array<int, array{scene: int, target: string, image: ?string}>, world: ?array}
 */
function arcatalogue_ar_summary(array $doc, string $url): array
{
    $project = is_array($doc['project'] ?? null) ? $doc['project'] : [];
    $assets = [];
    foreach (is_array($project['assets'] ?? null) ? $project['assets'] : [] as $a) {
        if (is_array($a) && is_int($a['id'] ?? null)) {
            $assets[$a['id']] = $a;
        }
    }
    $images = [];
    $world = null;
    foreach (is_array($project['scenes'] ?? null) ? $project['scenes'] : [] as $s) {
        if (!is_array($s) || !is_int($s['id'] ?? null)) {
            continue;
        }
        $anchor = is_string($s['anchor'] ?? null) ? $s['anchor'] : '';
        if ($anchor === 'Image') {
            $a = $assets[$s['anchor_image'] ?? -1] ?? null;
            $target = is_array($a) ? arcatalogue_asset_url($url, $a['target'] ?? null) : null;
            if ($target !== null && count($images) < 50) {
                $images[] = ['scene' => $s['id'], 'target' => $target, 'image' => arcatalogue_asset_url($url, $a['file'] ?? null), 'sceneName' => arcatalogue_text($s['name'] ?? '', 60) ?: 'Scène'];
            }
            continue;
        }
        if ($world !== null || !in_array($anchor, ['Horizontal', 'Vertical', 'Geo'], true)) {
            continue;
        }
        $geo = null;
        $g = $s['geo'] ?? null;
        if ($anchor === 'Geo' && is_array($g) && is_numeric($g[0] ?? null) && is_numeric($g[1] ?? null)) {
            $geo = [
                'lat' => (float) $g[0],
                'lng' => (float) $g[1],
                'radius' => is_numeric($s['geo_radius'] ?? null) ? (float) $s['geo_radius'] : 30.0,
                'heading' => is_numeric($s['geo_heading'] ?? null) ? (float) $s['geo_heading'] : 0.0,
            ];
        }
        $ql = is_string($doc['quicklook'] ?? null) && $doc['quicklook'] === 'scene.usdz';
        $world = ['scene' => $s['id'], 'fixed' => ($s['fixed_view'] ?? false) === true, 'quicklook' => $ql && $geo === null, 'geo' => $geo];
    }
    return ['images' => $images, 'world' => $world];
}

/**
 * Projet publié par l'éditeur sur une cible (…/p/<id>/) : la liste projects.json de la cible (catalog.json avant
 * l'éditeur 0.38) dit s'il est désactivé. Sans liste lisible (autre hébergement), on ne sait pas : il n'est pas désactivé.
 */
function arcatalogue_disabled_on_target(string $url): bool
{
    if (!preg_match('~^(.*/)p/([a-z0-9]{10})/$~', $url, $m)) {
        return false;
    }
    $args = [
        'timeout' => 8,
        'redirection' => 2,
        'limit_response_size' => ARCATALOGUE_MAX_SCENE,
        'user-agent' => 'Catalogue/' . ARCATALOGUE_VERSION . ' (WordPress)',
    ];
    $res = wp_safe_remote_get($m[1] . 'projects.json', $args);
    if (is_wp_error($res) || (int) wp_remote_retrieve_response_code($res) !== 200) {
        $res = wp_safe_remote_get($m[1] . 'catalog.json', $args);
    }
    if (is_wp_error($res) || (int) wp_remote_retrieve_response_code($res) !== 200) {
        return false;
    }
    $list = json_decode((string) wp_remote_retrieve_body($res), true);
    foreach (is_array($list['projects'] ?? null) ? $list['projects'] : [] as $e) {
        if (is_array($e) && ($e['id'] ?? null) === $m[2]) {
            return ($e['published'] ?? true) === false;
        }
    }
    return false;
}

/** « a », « a et b », « a, b et c ». */
function arcatalogue_list(array $items): string
{
    if (count($items) <= 1) {
        return (string) ($items[0] ?? '');
    }
    $last = array_pop($items);
    return implode(', ', $items) . ' et ' . $last;
}
