<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';

if (isset($_SESSION['student'])) {
    header('Location: ' . (!empty($_SESSION['force_password_reset']) ? 'reset' : 'dashboard'));
    exit;
}

$error = '';
$studentNumber = '';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    try {
        if (!post_is_valid()) {
            throw new RuntimeException('Invalid sign-in request.');
        }

        $studentNumber = strtoupper(trim((string) ($_POST['student_number'] ?? '')));
        $password = (string) ($_POST['password'] ?? '');
        if ($studentNumber === '' || $password === '') {
            throw new RuntimeException('Enter your student number and password.');
        }

        $result = authenticate_student($studentNumber, $password);
        if (!$result) {
            throw new RuntimeException('The student number or password is incorrect.');
        }
        if (in_array(strtolower((string) ($result['role'] ?? '')), ['admin', 'administrator'], true)) {
            throw new RuntimeException('Use Administrator tools to sign in as an administrator.');
        }

        session_regenerate_id(true);
        unset($_SESSION['admin']);
        $_SESSION['student'] = [
            'user_id' => (int) $result['user_id'],
            'full_name' => (string) ($result['full_name'] ?? 'Student'),
            'student_number' => (string) ($result['student_number'] ?? $studentNumber),
            'role' => (string) ($result['role'] ?? 'Student'),
        ];
        $_SESSION['force_password_reset'] = !empty($result['must_change_password']);
        unset($_SESSION['csrf_token']);

        header('Location: ' . (!empty($_SESSION['force_password_reset']) ? 'reset' : 'dashboard'));
        exit;
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
    }
}
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#153d48">
    <title>Sign in | Vocational Portal</title>
    <?php render_theme_bootstrap(); ?>
    <link rel="stylesheet" href="<?= e(portal_stylesheet_url()) ?>">
</head>
<body class="auth-page">
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <main class="auth-layout" id="main-content" tabindex="-1">
        <section class="welcome-panel" aria-labelledby="welcome-title">
            <?php render_auth_brand('light'); ?>
            <div class="welcome-copy">
                <p class="eyebrow">LEARN · REGISTER · GROW</p>
                <h1 id="welcome-title">Your vocational journey, all in one place.</h1>
                <p>Access your programme, application status, enrollment, unit registration and student services.</p>
            </div>
            <div class="welcome-note"><span class="note-icon" aria-hidden="true">✦</span> Built for your next opportunity.</div>
        </section>

        <section class="form-panel" aria-labelledby="signin-title">
            <div class="form-wrap">
                <?php render_auth_brand('dark'); ?>
                <p class="eyebrow form-eyebrow">STUDENT PORTAL</p>
                <h2 id="signin-title">Sign in to your account</h2>
                <p class="form-intro">Use the student number and password provided by your administrator.</p>

                <?php if ($error !== ''): ?><div class="alert" role="alert"><?= e($error) ?></div><?php endif; ?>

                <form method="post" action="login">
                    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                    <label for="student_number">Student number</label>
                    <input id="student_number" name="student_number" type="text" autocomplete="username"
                           autocapitalize="characters" maxlength="40" placeholder="e.g. VET-2026-0001"
                           value="<?= e($studentNumber) ?>" required>

                    <label for="password">Password</label>
                    <input id="password" name="password" type="password" autocomplete="current-password"
                           placeholder="Enter your password" required>

                    <button class="button button-primary button-full" type="submit"><?= portal_icon('login') ?> Sign in <span aria-hidden="true">→</span></button>
                </form>

                <p class="switch-link"><a href="reset">Forgot or need to change your password?</a></p>
                <p class="secure-note">Student accounts are created by the institution. <a href="home">Explore the public website</a> · <a href="admin">Administrator tools</a></p>
            </div>
        </section>
        <?php render_auth_footer(); ?>
    </main>
    <?php render_floating_tools(); ?>
</body>
</html>
