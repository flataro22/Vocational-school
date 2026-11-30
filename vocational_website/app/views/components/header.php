<?php
declare(strict_types=1);

function render_auth_brand(string $theme): void
{
    $themeClass = $theme === 'light' ? 'brand-light' : 'brand-dark';
    ?>
    <a class="brand <?= e($themeClass) ?>" href="home"><span class="brand-mark">V</span> Vocational Portal</a>
    <?php
}

function render_portal_header(string $active): void
{
    $student = $_SESSION['student'] ?? null;
    $admin = $_SESSION['admin'] ?? null;
    $hasConfirmedEnrollment = false;
    if ($student) {
        $enrollment = portal_latest_enrollment((int) $student['user_id']);
        $hasConfirmedEnrollment = in_array(
            strtolower((string) ($enrollment['status'] ?? '')),
            ['confirmed', 'enrolled'],
            true
        );
    }
    $unreadNotifications = $student
        ? (int) portal_student_message_state((int) $student['user_id'])['unread_count']
        : 0;
    $navigation = [
        'dashboard' => ['Dashboard', 'dashboard', 'dashboard'],
        'programs' => ['Programmes', 'programs', 'programs'],
        'application' => ['Application', 'application', 'application'],
        'enrollment' => ['Enrollment', 'enrollment', 'enrollment'],
        'registration' => ['Registration', 'registration', 'registration'],
        'units' => ['My units', 'units', 'units'],
        'payments' => ['Fees', 'payments', 'payments'],
        'announcements' => ['Messages', 'announcements', 'announcements'],
        'results' => ['Results', 'results', 'units'],
        'attendance' => ['Attendance', 'attendance', 'registration'],
        'profile' => ['Profile', 'profile', 'profile'],
    ];
    ?>
    <header class="portal-header">
        <a class="brand brand-dark" href="<?= $student ? 'dashboard' : 'home' ?>">
            <span class="brand-mark">V</span> Vocational Portal
        </a>
        <?php if ($student): ?>
            <div class="header-actions">
                <a class="notification-link<?= $unreadNotifications > 0 ? ' has-unread' : '' ?>" href="announcements"
                   aria-label="<?= $unreadNotifications > 0 ? e('Notifications, ' . $unreadNotifications . ' unread') : 'Notifications' ?>"
                   title="Messages and notifications" data-notification-link data-count-url="notification-count">
                    <?= portal_icon('announcements') ?>
                    <?php if ($unreadNotifications > 0): ?><span class="notification-count" data-notification-count><?= e((string) $unreadNotifications) ?></span><?php endif; ?>
                </a>
                <span class="account-name"><?= e((string) ($student['full_name'] ?? 'Student')) ?></span>
                <form method="post" action="logout">
                    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                    <button class="button button-outline" type="submit">Sign out</button>
                </form>
            </div>
        <?php elseif (!$admin): ?>
            <a class="button button-outline" href="login"><?= portal_icon('login') ?> Student sign in</a>
        <?php else: ?>
            <div class="header-actions">
                <span class="account-name"><?= e((string) ($admin['full_name'] ?? 'Administrator')) ?></span>
                <form method="post" action="logout">
                    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                    <button class="button button-outline" type="submit">Sign out</button>
                </form>
            </div>
        <?php endif; ?>
    </header>
    <?php if ($student): ?>
        <nav class="portal-nav" aria-label="Student portal">
            <div class="portal-nav-inner">
                <?php foreach ($navigation as $url => [$label, $key, $icon]): if ($url === 'programs' && $hasConfirmedEnrollment) continue; ?>
                    <a class="<?= $active === $key ? 'is-active' : '' ?>" href="<?= e($url) ?>"><?= portal_icon($icon) ?><span><?= e($label) ?></span></a>
                <?php endforeach; ?>
            </div>
        </nav>
    <?php endif; ?>
    <?php
}

function render_public_header(string $active): void
{
    $student = $_SESSION['student'] ?? null;
    $admin = $_SESSION['admin'] ?? null;
    ?>
    <header class="public-header">
        <a class="brand brand-dark" href="home"><span class="brand-mark">V</span> Vocational Portal</a>
        <nav class="public-nav" aria-label="Main navigation">
            <a class="<?= $active === 'home' ? 'is-active' : '' ?>" href="home"><?= portal_icon('home') ?><span>Home</span></a>
            <a class="<?= $active === 'courses' ? 'is-active' : '' ?>" href="courses"><?= portal_icon('programs') ?><span>Programmes</span></a>
            <a class="<?= $active === 'about' ? 'is-active' : '' ?>" href="about"><?= portal_icon('about') ?><span>About</span></a>
        </nav>
        <div class="public-header-actions">
            <?php if ($student): ?>
                <a class="button button-outline" href="dashboard"><?= portal_icon('dashboard') ?> My portal</a>
            <?php elseif ($admin): ?>
                <a class="button button-outline" href="admin"><?= portal_icon('dashboard') ?> Administrator</a>
            <?php else: ?>
                <a class="button button-primary" href="login"><?= portal_icon('login') ?> Student sign in <span aria-hidden="true">→</span></a>
            <?php endif; ?>
        </div>
    </header>
    <?php
}
