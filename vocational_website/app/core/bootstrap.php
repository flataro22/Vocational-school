<?php
declare(strict_types=1);

function portal_load_local_environment(): void
{
    $environmentFile = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . '.env';
    if (!is_file($environmentFile)) {
        return;
    }

    $lines = file($environmentFile, FILE_IGNORE_NEW_LINES);
    if ($lines === false) {
        throw new RuntimeException('The project .env file could not be read.');
    }

    $allowedKeys = [
        'DB_HOST',
        'DB_PORT',
        'DB_NAME',
        'DB_USER',
        'DB_PASSWORD',
        'APP_TIMEZONE',
        'GMAIL_USER',
        'GMAIL_APP_PASSWORD',
        'MAIL_FROM',
        'APP_BASE_URL',
    ];

    foreach ($lines as $lineNumber => $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        if (!preg_match('/\A([A-Z][A-Z0-9_]*)\s*=\s*(.*)\z/', $line, $matches)) {
            throw new RuntimeException('Invalid .env syntax on line ' . ($lineNumber + 1) . '.');
        }

        $key = $matches[1];
        if (!in_array($key, $allowedKeys, true) || getenv($key) !== false) {
            continue;
        }

        $value = trim($matches[2]);
        if (strlen($value) >= 2
            && (($value[0] === '"' && $value[strlen($value) - 1] === '"')
                || ($value[0] === "'" && $value[strlen($value) - 1] === "'"))) {
            $value = substr($value, 1, -1);
        }

        putenv($key . '=' . $value);
        $_ENV[$key] = $value;
    }
}

portal_load_local_environment();
$applicationTimezone = trim((string) (getenv('APP_TIMEZONE') ?: 'Africa/Kampala'));
if (!in_array($applicationTimezone, timezone_identifiers_list(), true)) {
    throw new RuntimeException('APP_TIMEZONE must be a valid PHP timezone identifier.');
}
date_default_timezone_set($applicationTimezone);

$isHttps = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';

session_set_cookie_params([
    'httponly' => true,
    'secure' => $isHttps,
    'samesite' => 'Lax',
]);
ini_set('session.use_strict_mode', '1');
session_start();

function e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function csrf_token(): string
{
    if (!isset($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf_token'];
}

function csrf_is_valid(): bool
{
    $submittedToken = $_POST['csrf_token'] ?? '';

    return is_string($submittedToken)
        && isset($_SESSION['csrf_token'])
        && hash_equals($_SESSION['csrf_token'], $submittedToken);
}

function require_login(): void
{
    if (!isset($_SESSION['student']) || !is_array($_SESSION['student'])) {
        header('Location: login');
        exit;
    }

    if (!empty($_SESSION['force_password_reset']) && basename((string) ($_SERVER['SCRIPT_NAME'] ?? '')) !== 'reset.php') {
        header('Location: reset');
        exit;
    }
}

function require_admin(): void
{
    if (!isset($_SESSION['admin']) || !is_array($_SESSION['admin'])) {
        header('Location: admin');
        exit;
    }
}

function post_is_valid(): bool
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        return false;
    }

    if (!csrf_is_valid()) {
        http_response_code(400);
        throw new RuntimeException('Your session has expired. Refresh the page and try again.');
    }

    return true;
}
