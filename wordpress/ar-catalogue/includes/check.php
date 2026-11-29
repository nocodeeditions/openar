<?php
// Vérification d'un projet (docs/catalogue.md, « Projet accessible ») : le catalogue lit lui-même scene.json chez
// l'hébergeur du projet. Mêmes règles que l'éditeur (src/core/scene-doc.ts, src/core/card.ts).

defined('ABSPATH') || exit;

const ARCATALOGUE_MAX_SCENE = 5 * 1024 * 1024;
const ARCATALOGUE_MAX_AUTHORS = 8;
const ARCATALOGUE_NAME_MAX = 80;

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

    if ($problems) {
        return $refuse(...$problems);
    }
    $cover = is_string($doc['cover'] ?? null) ? $doc['cover'] : '';
    $thumb = preg_match('~^assets/([^/]+)$~', $cover, $m) ? $url . 'assets/' . rawurlencode($m[1]) : null;
    return ['ok' => true, 'problems' => [], 'name' => $name, 'card' => $card, 'thumb' => $thumb];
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
