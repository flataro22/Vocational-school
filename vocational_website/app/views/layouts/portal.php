<?php
declare(strict_types=1);

require_once __DIR__ . '/../components/header.php';
require_once __DIR__ . '/../components/footer.php';

function portal_base_path(): string
{
    $scriptName = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? '/'));
    $publicPosition = strpos($scriptName, '/public/');
    if ($publicPosition !== false) {
        return rtrim(substr($scriptName, 0, $publicPosition), '/');
    }

    $directory = str_replace('\\', '/', dirname($scriptName));
    return $directory === '/' ? '' : rtrim($directory, '/');
}

function portal_stylesheet_url(): string
{
    $basePath = portal_base_path();
    $stylesheetPath = __DIR__ . '/../../../public/assets/css/style.css';
    $version = is_file($stylesheetPath) ? (string) filemtime($stylesheetPath) : (string) time();

    return $basePath . '/assets/css/style.css?v=' . rawurlencode($version);
}

function portal_script_url(): string
{
    $basePath = portal_base_path();
    $scriptPath = __DIR__ . '/../../../public/assets/js/site.js';
    $version = is_file($scriptPath) ? (string) filemtime($scriptPath) : (string) time();

    return $basePath . '/assets/js/site.js?v=' . rawurlencode($version);
}

function render_theme_bootstrap(): void
{
    ?>
    <script>
    try {
        const savedTheme = localStorage.getItem('vocational-portal-theme');
        if (savedTheme === 'dark' || savedTheme === 'light') {
            document.documentElement.dataset.theme = savedTheme;
        } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
            document.documentElement.dataset.theme = 'dark';
        }
    } catch (error) {
        console.warn('Theme preference could not be loaded.', error);
    }
    </script>
    <?php
}

function portal_icon(string $name): string
{
    $paths = [
        'dashboard' => '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
        'programs' => '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 6h13M8 3v17"/>',
        'application' => '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v5h5M10 13h6M10 17h6"/>',
        'enrollment' => '<path d="M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6z"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/>',
        'registration' => '<path d="M8 4h11v17H5V4h3z"/><path d="M9 3v3M15 3v3M8 11h8M8 15h8M8 18h4"/>',
        'units' => '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
        'payments' => '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M7 15h4"/>',
        'announcements' => '<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
        'profile' => '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
        'home' => '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/>',
        'about' => '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
        'search' => '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
        'edit' => '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/>',
        'save' => '<path d="M5 3h12l4 4v14H3V3z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/>',
        'trash' => '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"/>',
        'book' => '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 5h12M8 2v18"/>',
        'login' => '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
        'sun' => '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
        'moon' => '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13z"/>',
        'help' => '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1 .9-1.8 1.2-1.8 2.7M12 17h.01"/>',
        'close' => '<path d="m18 6-12 12M6 6l12 12"/>',
    ];
    if (!isset($paths[$name])) {
        return '';
    }

    return '<svg class="portal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' . $paths[$name] . '</svg>';
}

function render_floating_tools(): void
{
    $isStudent = isset($_SESSION['student']) && is_array($_SESSION['student']);
    $isAdmin = isset($_SESSION['admin']) && is_array($_SESSION['admin']);
    ?>
    <div class="floating-tools">
        <section class="help-popover" id="portal-help-panel" aria-labelledby="portal-help-title" hidden>
            <div class="help-popover-heading">
                <div><p class="eyebrow">PORTAL SUPPORT</p><h2 id="portal-help-title">How can we help?</h2></div>
                <button class="help-close" type="button" data-help-close aria-label="Close help panel"><?= portal_icon('close') ?></button>
            </div>
            <p class="help-intro">Quick links and guidance for using the vocational portal.</p>
            <nav class="help-links" aria-label="Help links">
                <?php if ($isAdmin): ?>
                    <a href="admin?section=students"><?= portal_icon('profile') ?><span><strong>Manage student accounts</strong><small>View records, update details and photos</small></span></a>
                    <a href="admin?section=programs"><?= portal_icon('programs') ?><span><strong>Manage programmes</strong><small>Edit catalogue details and visibility</small></span></a>
                    <a href="admin?section=announcements"><?= portal_icon('announcements') ?><span><strong>Publish an announcement</strong><small>Share an update with your community</small></span></a>
                <?php elseif ($isStudent): ?>
                    <a href="dashboard"><?= portal_icon('dashboard') ?><span><strong>Student dashboard</strong><small>See your next steps and academic summary</small></span></a>
                    <a href="application"><?= portal_icon('application') ?><span><strong>Application status</strong><small>Follow your application progress</small></span></a>
                    <a href="announcements"><?= portal_icon('announcements') ?><span><strong>Messages and notifications</strong><small>Read institution notices</small></span></a>
                    <a href="profile"><?= portal_icon('profile') ?><span><strong>Profile and account help</strong><small>Review your details or change your password</small></span></a>
                <?php else: ?>
                    <a href="courses"><?= portal_icon('programs') ?><span><strong>Browse programmes</strong><small>See the active programme catalogue</small></span></a>
                    <a href="login"><?= portal_icon('login') ?><span><strong>Student sign in</strong><small>Open your student portal</small></span></a>
                    <a href="about"><?= portal_icon('about') ?><span><strong>About the portal</strong><small>Learn how the website works</small></span></a>
                <?php endif; ?>
            </nav>
            <p class="help-contact">For account, admissions or fee questions, contact your institution administrator.</p>
        </section>
        <div class="floating-tool-buttons">
            <button class="floating-tool-button theme-toggle" type="button" data-theme-toggle aria-label="Switch to dark theme" title="Change theme">
                <span data-theme-icon="dark"><?= portal_icon('moon') ?></span><span data-theme-icon="light" hidden><?= portal_icon('sun') ?></span><span class="floating-tool-label" data-theme-label>Dark theme</span>
            </button>
            <button class="floating-tool-button help-toggle" type="button" data-help-toggle aria-controls="portal-help-panel" aria-expanded="false" aria-label="Open help panel" title="Help">
                <?= portal_icon('help') ?><span class="floating-tool-label">Help</span>
            </button>
        </div>
    </div>
    <script src="<?= e(portal_script_url()) ?>" defer></script>
    <?php
}

function render_page_start(string $title, string $active = ''): void
{
    ?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#153d48">
    <title><?= e($title) ?> | Vocational Portal</title>
    <?php render_theme_bootstrap(); ?>
    <link rel="stylesheet" href="<?= e(portal_stylesheet_url()) ?>">
</head>
<body class="portal-page">
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <?php render_portal_header($active); ?>
    <main class="portal-main" id="main-content" tabindex="-1">
    <?php
}

function render_public_page_start(string $title, string $active = 'home'): void
{
    ?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#153d48">
    <meta name="description" content="<?= e($title) ?> | Vocational Portal">
    <title><?= e($title) ?> | Vocational Portal</title>
    <?php render_theme_bootstrap(); ?>
    <link rel="stylesheet" href="<?= e(portal_stylesheet_url()) ?>">
</head>
<body class="public-page">
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <?php render_public_header($active); ?>
    <main class="public-main" id="main-content" tabindex="-1">
    <?php
}

function render_public_page_end(): void
{
    ?>
    </main>
    <?php render_public_footer(); ?>
    <?php render_floating_tools(); ?>
</body>
</html>
    <?php
}

function render_page_end(): void
{
    ?>
    </main>
    <?php render_portal_footer(); ?>
    <?php render_floating_tools(); ?>
</body>
</html>
    <?php
}

function render_alert(string $message, string $tone = 'error'): void
{
    if ($message === '') {
        return;
    }
    ?>
    <div class="alert <?= e($tone) ?>" role="<?= $tone === 'error' ? 'alert' : 'status' ?>"><?= e($message) ?></div>
    <?php
}

function render_page_heading(string $eyebrow, string $title, string $description = ''): void
{
    $icon = match ($title) {
        'Application status' => 'application',
        'Enrollment' => 'enrollment',
        'Unit registration', 'Registration slip', 'My units' => 'registration',
        'Fees & payments' => 'payments',
        'Announcements' => 'announcements',
        'My profile' => 'profile',
        'Programme catalogue' => 'programs',
        default => match ($eyebrow) {
        'STUDENT PORTAL' => 'dashboard',
        'ADMISSIONS' => 'programs',
        'APPLICATION' => 'application',
        'ENROLLMENT' => 'enrollment',
        'COURSE REGISTRATION', 'UNIT REGISTRATION' => 'registration',
        'STUDENT SERVICES' => 'announcements',
        'STUDENT ACCOUNT', 'ACCOUNT DETAILS' => 'profile',
        'FEES & PAYMENTS' => 'payments',
        default => 'book',
        },
    };
    ?>
    <div class="page-heading">
        <div>
            <p class="eyebrow page-heading-eyebrow"><?= portal_icon($icon) ?> <?= e($eyebrow) ?></p>
            <h1><?= e($title) ?></h1>
            <?php if ($description !== ''): ?><p><?= e($description) ?></p><?php endif; ?>
        </div>
    </div>
    <?php
}

function render_info_rows(array $rows): void
{
    ?>
    <dl class="info-list">
        <?php foreach ($rows as [$label, $value]): ?>
            <div><dt><?= e((string) $label) ?></dt><dd><?= e(display_value($value)) ?></dd></div>
        <?php endforeach; ?>
    </dl>
    <?php
}
