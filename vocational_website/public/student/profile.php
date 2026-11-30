<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/services/email.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$error = '';
$message = '';
$data = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!post_is_valid()) {
            throw new RuntimeException('Invalid password update request.');
        }
        $action = (string) ($_POST['action'] ?? 'change_password');
        $userId = (int) $_SESSION['student']['user_id'];
        if ($action === 'request_email_change') {
            if (!portal_email_is_configured()) {
                throw new RuntimeException('Email delivery is not configured.');
            }
            $currentPassword = (string) ($_POST['email_current_password'] ?? '');
            $account = db_row('SELECT password_hash, password_salt, full_name FROM users WHERE user_id = ?', [$userId]);
            if (!$account || !hash_equals(
                (string) $account['password_hash'],
                hash('sha256', $currentPassword . (string) $account['password_salt'])
            )) {
                throw new RuntimeException('Enter your correct current password to change your email.');
            }
            $newEmail = trim((string) ($_POST['new_email'] ?? ''));
            $code = portal_start_email_change($userId, $newEmail);
            try {
                portal_send_email_change_code($newEmail, (string) $account['full_name'], $code);
            } catch (Throwable $exception) {
                portal_cancel_email_change($userId);
                portal_log_email_error($exception, 'Email verification');
                throw new RuntimeException('The verification email could not be sent. Check the email settings and try again.');
            }
            $message = 'A verification code was sent to ' . $newEmail . '. Enter it below to confirm the address.';
        } elseif ($action === 'confirm_email_change') {
            portal_confirm_email_change($userId, trim((string) ($_POST['verification_code'] ?? '')));
            portal_record_audit('email_changed', 'student_profile', $userId);
            $message = 'Your email address has been verified and updated.';
        } elseif ($action === 'change_password') {
            $oldPassword = (string) ($_POST['old_password'] ?? '');
            $newPassword = (string) ($_POST['new_password'] ?? '');
            $confirmation = (string) ($_POST['password_confirmation'] ?? '');
            if ($oldPassword === '' || strlen($newPassword) < 8) {
                throw new RuntimeException('Enter your current password and a new password of at least 8 characters.');
            }
            if ($newPassword !== $confirmation) {
                throw new RuntimeException('The new passwords do not match.');
            }
            $result = portal_create('change-password', [
                'user_id' => $userId,
                'old_password' => $oldPassword,
                'new_password' => $newPassword,
            ]);
            $_SESSION['force_password_reset'] = false;
            $message = (string) ($result['message'] ?? 'Your password has been updated.');
        } else {
            throw new RuntimeException('Choose a valid account action.');
        }
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
    }
}
try {
    $data = portal_read('student-dashboard?' . student_scope_query());
} catch (Throwable $exception) {
    $error = $error ?: $exception->getMessage();
}
$student = $data['student'] ?? [];

render_page_start('My profile', 'profile');
render_page_heading('STUDENT ACCOUNT', 'My profile', 'View your student record and update your account password.');
render_alert($error);
render_alert($message, 'success');
?>
<section class="content-card profile-identity">
    <?php if (!empty($student['has_profile_photo'])): ?>
        <img class="avatar-mark profile-avatar-image" src="student-photo?id=<?= e((string) $student['user_id']) ?>" alt="Profile photo for <?= e((string) ($student['full_name'] ?? 'student')) ?>">
    <?php else: ?>
        <div class="avatar-mark"><?= e(strtoupper(substr((string) ($student['full_name'] ?? 'S'), 0, 1))) ?></div>
    <?php endif; ?>
    <div><p class="eyebrow">STUDENT ACCOUNT</p><h2><?= e(display_value($student['full_name'] ?? null, (string) $_SESSION['student']['full_name'])) ?></h2><p><?= e(display_value($student['student_number'] ?? null, (string) $_SESSION['student']['student_number'])) ?></p></div>
</section>
<div class="profile-grid">
    <section class="content-card"><p class="eyebrow">PERSONAL INFORMATION</p><h2>Personal details</h2>
        <?php render_info_rows([
            ['Date of birth', $student['date_of_birth'] ?? null],
            ['Gender', $student['gender'] ?? null],
            ['Nationality', $student['nationality'] ?? null],
            ['National ID', $student['national_id'] ?? null],
            ['Email', $student['email'] ?? null],
            ['Phone', $student['phone_number'] ?? null],
            ['Address', $student['residential_address'] ?? null],
        ]); ?>
    </section>
    <section class="content-card"><p class="eyebrow">STUDENT RECORD</p><h2>Academic details</h2>
        <?php render_info_rows([
            ['Student number', $student['student_number'] ?? null],
            ['Programme', $student['program_name'] ?? null],
            ['Previous school', $student['previous_school'] ?? null],
            ['Highest qualification', $student['highest_qualification'] ?? null],
            ['Role', $student['role'] ?? null],
        ]); ?>
    </section>
    <section class="content-card"><p class="eyebrow">EMERGENCY CONTACT</p><h2>Emergency details</h2>
        <?php render_info_rows([
            ['Name', $student['emergency_contact_name'] ?? null],
            ['Relationship', $student['emergency_contact_relationship'] ?? null],
            ['Phone', $student['emergency_contact_phone'] ?? null],
        ]); ?>
    </section>
    <section class="content-card"><p class="eyebrow">ACCOUNT CONTACT</p><h2>Change email address</h2>
        <p class="muted small">Your new address is saved only after you confirm the code sent to it.</p>
        <?php if (!portal_email_is_configured()): ?><p class="muted small">Email verification is unavailable until email delivery is configured.</p><?php endif; ?>
        <form method="post" action="profile" class="inline-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="request_email_change">
            <label for="new_email">New email address</label><input id="new_email" name="new_email" type="email" maxlength="100" autocomplete="email" required>
            <label for="email_current_password">Current password</label><input id="email_current_password" name="email_current_password" type="password" autocomplete="current-password" required>
            <button class="button button-outline" type="submit" <?= !portal_email_is_configured() ? 'disabled' : '' ?>>Send verification code</button>
        </form>
        <form method="post" action="profile" class="inline-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="confirm_email_change">
            <label for="verification_code">8-digit verification code</label><input id="verification_code" name="verification_code" type="text" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" autocomplete="one-time-code" required>
            <button class="button button-outline" type="submit">Verify and update email</button>
        </form>
    </section>
    <section class="content-card"><p class="eyebrow">ACCOUNT SECURITY</p><h2>Change password</h2>
        <form method="post" action="profile" class="inline-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
            <input type="hidden" name="action" value="change_password">
            <label for="old_password">Current password</label><input id="old_password" name="old_password" type="password" autocomplete="current-password" required>
            <label for="new_password">New password</label><input id="new_password" name="new_password" type="password" minlength="8" autocomplete="new-password" required>
            <label for="password_confirmation">Confirm new password</label><input id="password_confirmation" name="password_confirmation" type="password" minlength="8" autocomplete="new-password" required>
            <button class="button button-primary" type="submit">Update password</button>
        </form>
    </section>
</div>
<?php render_page_end(); ?>
