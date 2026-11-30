<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/services/email.php';
require __DIR__ . '/../../app/views/layouts/portal.php';

header('Cache-Control: no-store, private');
header('Referrer-Policy: no-referrer');

$error = '';
$message = '';
$signedIn = isset($_SESSION['student']) && is_array($_SESSION['student']);
$emailRecoveryConfigured = portal_email_is_configured();
$resetToken = trim((string) ($_GET['token'] ?? $_POST['token'] ?? ''));
$resetCode = trim((string) ($_POST['reset_code'] ?? ''));
$resetEmail = trim((string) ($_POST['reset_email'] ?? $_POST['email'] ?? ''));
$resetComplete = false;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!post_is_valid()) {
            throw new RuntimeException('Invalid password recovery request.');
        }
        $action = (string) ($_POST['action'] ?? '');
        if ($action === 'request_reset' && !$signedIn) {
            $resetEmail = trim((string) ($_POST['email'] ?? ''));
            if (!filter_var($resetEmail, FILTER_VALIDATE_EMAIL)) {
                throw new RuntimeException('Enter a valid email address.');
            }
            $user = portal_password_reset_user($resetEmail);
            if (!$user) {
                throw new RuntimeException('No student or applicant account was found with that email address.');
            }
            if (!$emailRecoveryConfigured) {
                throw new RuntimeException('Email recovery is not configured on this website. Please contact your institution administrator.');
            }
            $credentials = portal_create_password_reset_token((int) $user['user_id']);
            if ($credentials === null) {
                throw new RuntimeException('A reset email was recently requested for this account. Wait one minute before requesting another.');
            }
            try {
                portal_send_password_reset_email(
                    (string) $user['email'],
                    (string) $user['full_name'],
                    portal_password_reset_url($credentials['token']),
                    $credentials['code']
                );
            } catch (Throwable $exception) {
                db_execute('DELETE FROM password_reset_tokens WHERE user_id = ?', [(int) $user['user_id']]);
                portal_log_email_error($exception, 'Password recovery');
                throw new RuntimeException('The account was found, but the reset email could not be sent. Check the email settings and try again.');
            }
            $message = 'A reset link and 8-digit code were sent to ' . (string) $user['email'] . '. Check your inbox and spam folder.';
        } elseif ($action === 'complete_reset' && !$signedIn) {
            $newPassword = (string) ($_POST['new_password'] ?? '');
            $confirmation = (string) ($_POST['password_confirmation'] ?? '');
            if ($newPassword !== $confirmation) {
                throw new RuntimeException('The passwords do not match.');
            }
            portal_complete_password_reset(
                $resetCode !== '' ? $resetCode : $resetToken,
                $newPassword,
                $resetEmail !== '' ? $resetEmail : null
            );
            $resetComplete = true;
            $message = 'Your password has been reset. You can now sign in.';
            unset($_SESSION['csrf_token']);
        } elseif ($signedIn && $action === 'change_password') {
            $currentPassword = (string) ($_POST['current_password'] ?? '');
            $newPassword = (string) ($_POST['new_password'] ?? '');
            $confirmation = (string) ($_POST['password_confirmation'] ?? '');
            $userId = (int) $_SESSION['student']['user_id'];
            $user = db_row('SELECT password_hash, password_salt FROM users WHERE user_id = ?', [$userId]);
            if (!$user) {
                throw new RuntimeException('The student account could not be found.');
            }
            if (empty($_SESSION['force_password_reset'])
                && !hash_equals((string) $user['password_hash'], hash('sha256', $currentPassword . (string) $user['password_salt']))) {
                throw new RuntimeException('The current password is incorrect.');
            }
            if (strlen($newPassword) < 8) {
                throw new RuntimeException('Your password must be at least 8 characters long.');
            }
            if ($newPassword !== $confirmation) {
                throw new RuntimeException('The passwords do not match.');
            }
            db_execute(
                'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE user_id = ?',
                [hash('sha256', $newPassword . (string) $user['password_salt']), $userId]
            );
            $_SESSION['force_password_reset'] = false;
            unset($_SESSION['csrf_token']);
            $message = 'Your password has been updated.';
        } else {
            throw new RuntimeException('Invalid password recovery request.');
        }
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
    }
}
$resetLinkValid = !$signedIn && !$resetComplete && $resetToken !== ''
    && portal_password_reset_token_is_valid($resetToken);
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#153d48">
    <title>Password change | Vocational Portal</title>
    <?php render_theme_bootstrap(); ?>
    <link rel="stylesheet" href="<?= e(portal_stylesheet_url()) ?>">
</head>
<body class="auth-page">
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <main class="auth-layout reset-layout" id="main-content" tabindex="-1">
        <section class="welcome-panel">
            <?php render_auth_brand('light'); ?>
            <div class="welcome-copy">
                <p class="eyebrow">ACCOUNT SECURITY</p>
                <h1>Keep your student account secure.</h1>
                <p>Use the one-time link or 8-digit code sent to your email to regain access to your student account.</p>
            </div>
            <div class="welcome-note">Choose a password with at least 8 characters.</div>
        </section>
        <section class="form-panel">
            <div class="form-wrap">
                <?php render_auth_brand('dark'); ?>
                <p class="eyebrow form-eyebrow">PASSWORD UPDATE</p>
                <?php if (!$signedIn && $resetLinkValid): ?>
                    <h2>Choose a new password</h2>
                    <p class="form-intro">This reset link can only be used once and expires in 30 minutes.</p>
                    <?php if ($error !== ''): ?><div class="alert" role="alert"><?= e($error) ?></div><?php endif; ?>
                    <form method="post" action="reset?token=<?= e(rawurlencode($resetToken)) ?>">
                        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                        <input type="hidden" name="action" value="complete_reset">
                        <input type="hidden" name="token" value="<?= e($resetToken) ?>">
                        <label for="new_password">New password</label>
                        <input id="new_password" name="new_password" type="password" minlength="8" autocomplete="new-password" required>
                        <label for="password_confirmation">Confirm new password</label>
                        <input id="password_confirmation" name="password_confirmation" type="password" minlength="8" autocomplete="new-password" required>
                        <button class="button button-primary button-full" type="submit">Reset password <span aria-hidden="true">→</span></button>
                    </form>
                <?php elseif (!$signedIn): ?>
                    <h2><?= $resetComplete ? 'Password reset complete' : 'Forgot your password?' ?></h2>
                    <?php if ($message !== ''): ?><div class="alert success" role="status"><?= e($message) ?></div><?php endif; ?>
                    <?php if ($error !== ''): ?><div class="alert" role="alert"><?= e($error) ?></div><?php endif; ?>
                    <?php if (!$resetComplete): ?>
                        <?php if ($resetToken !== '' && $error === ''): ?><div class="alert" role="status">This reset link is invalid or has expired. Request a new one below.</div><?php endif; ?>
                        <?php if (!$emailRecoveryConfigured && $error === ''): ?><div class="alert" role="status">Email recovery is not configured on this web server. Please contact your institution administrator.</div><?php endif; ?>
                        <p class="form-intro">Enter the email address linked to your student account. If it is found, we’ll email a one-time link and an 8-digit reset code. Both expire after 30 minutes.</p>
                        <form method="post" action="reset">
                            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                            <input type="hidden" name="action" value="request_reset">
                            <label for="email">Email address</label>
                            <input id="email" name="email" type="email" autocomplete="email" value="<?= e($resetEmail) ?>" required>
                            <button class="button button-primary button-full" type="submit">Email reset link and code <span aria-hidden="true">→</span></button>
                        </form>
                        <?php if ($emailRecoveryConfigured): ?>
                            <div class="auth-form-divider"><span>OR USE YOUR EMAIL CODE</span></div>
                            <form method="post" action="reset">
                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                <input type="hidden" name="action" value="complete_reset">
                                <label for="reset_email">Account email</label>
                                <input id="reset_email" name="reset_email" type="email" autocomplete="email" value="<?= e($resetEmail) ?>" required>
                                <label for="reset_code">8-digit reset code</label>
                                <input id="reset_code" name="reset_code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{8}" maxlength="8" required>
                                <label for="code_new_password">New password</label>
                                <input id="code_new_password" name="new_password" type="password" minlength="8" autocomplete="new-password" required>
                                <label for="code_password_confirmation">Confirm new password</label>
                                <input id="code_password_confirmation" name="password_confirmation" type="password" minlength="8" autocomplete="new-password" required>
                                <button class="button button-outline button-full" type="submit">Verify code and reset password</button>
                            </form>
                        <?php endif; ?>
                    <?php endif; ?>
                    <p class="switch-link"><a href="login"><?= portal_icon('login') ?> Back to sign in</a></p>
                <?php else: ?>
                    <h2>Set a new password</h2>
                    <p class="form-intro">Signed in as <?= e((string) ($_SESSION['student']['student_number'] ?? 'student')) ?>.</p>
                    <?php if ($error !== ''): ?><div class="alert" role="alert"><?= e($error) ?></div><?php endif; ?>
                    <?php if ($message !== ''): ?><div class="alert success" role="status"><?= e($message) ?></div><?php endif; ?>
                    <form method="post" action="reset">
                        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                        <input type="hidden" name="action" value="change_password">
                        <?php if (empty($_SESSION['force_password_reset'])): ?>
                            <label for="current_password">Current password</label>
                            <input id="current_password" name="current_password" type="password" autocomplete="current-password" required>
                        <?php endif; ?>
                        <label for="new_password">New password</label>
                        <input id="new_password" name="new_password" type="password" minlength="8" autocomplete="new-password" required>
                        <label for="password_confirmation">Confirm new password</label>
                        <input id="password_confirmation" name="password_confirmation" type="password" minlength="8" autocomplete="new-password" required>
                        <button class="button button-primary button-full" type="submit">Update password <span aria-hidden="true">→</span></button>
                    </form>
                    <?php if ($message !== ''): ?><p class="switch-link"><a href="dashboard">Continue to dashboard</a></p><?php endif; ?>
                <?php endif; ?>
            </div>
        </section>
        <?php render_auth_footer(); ?>
    </main>
    <?php render_floating_tools(); ?>
</body>
</html>
