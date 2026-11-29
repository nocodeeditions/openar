<?php
// Réglages du catalogue (une seule option, « arcatalogue_settings ») : le template qu'il référence et le lecteur de ce
// template. Modifiables dans Réglages › Catalogue (admin.php).

defined('ABSPATH') || exit;

/**
 * @return array{name: string, template: string, reader: string, promo: bool, app_admin: int}
 */
function arcatalogue_settings(): array
{
    $s = get_option('arcatalogue_settings', []);
    $s = is_array($s) ? $s : [];
    return [
        'name' => isset($s['name']) && is_string($s['name']) && $s['name'] !== '' ? $s['name'] : 'Catalogue',
        'template' => isset($s['template']) && is_string($s['template']) ? $s['template'] : '',
        'reader' => isset($s['reader']) && is_string($s['reader']) ? $s['reader'] : '',
        'promo' => !empty($s['promo']),
        // Seul compte qui peut administrer le catalogue depuis l'éditeur AR (0 : personne).
        'app_admin' => isset($s['app_admin']) ? (int) $s['app_admin'] : 0,
    ];
}

/** Nettoie les réglages envoyés par le formulaire. */
function arcatalogue_sanitize_settings($raw): array
{
    $raw = is_array($raw) ? $raw : [];
    $template = strtolower(trim((string) ($raw['template'] ?? '')));
    $reader = trim((string) ($raw['reader'] ?? ''));
    if ($reader !== '' && !str_ends_with($reader, '/')) {
        $reader .= '/';
    }
    return [
        'name' => sanitize_text_field((string) ($raw['name'] ?? '')),
        'template' => preg_match('/^[a-z0-9][a-z0-9-]{0,31}$/', $template) ? $template : '',
        'reader' => $reader !== '' && arcatalogue_scheme_ok((string) wp_parse_url($reader, PHP_URL_SCHEME)) && filter_var($reader, FILTER_VALIDATE_URL) ? esc_url_raw($reader) : '',
        'promo' => !empty($raw['promo']),
        'app_admin' => arcatalogue_sanitize_admin((int) ($raw['app_admin'] ?? 0)),
    ];
}

/** Compte autorisé à administrer depuis l'éditeur : un administrateur du site, sinon personne (0). */
function arcatalogue_sanitize_admin(int $id): int
{
    return $id > 0 && user_can($id, 'manage_options') ? $id : 0;
}

/** Ce qui manque pour que le catalogue accepte des demandes ; '' si rien. */
function arcatalogue_settings_problem(): string
{
    $s = arcatalogue_settings();
    if ($s['template'] === '') {
        return 'Le template du catalogue n\'est pas réglé (Réglages, puis le nom du catalogue).';
    }
    if ($s['reader'] === '') {
        return 'L\'adresse du lecteur n\'est pas réglée (Réglages, puis le nom du catalogue).';
    }
    return '';
}

/** Origine du lecteur (https://hôte[:port]), pour la vérification CORS. */
function arcatalogue_reader_origin(): string
{
    $u = wp_parse_url(arcatalogue_settings()['reader']);
    if (!is_array($u) || empty($u['scheme']) || empty($u['host'])) {
        return '';
    }
    return $u['scheme'] . '://' . $u['host'] . (isset($u['port']) ? ':' . $u['port'] : '');
}
