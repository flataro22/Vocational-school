<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

if (!empty($_SESSION['force_password_reset'])) {
    header('Location: reset');
    exit;
}

$student = $_SESSION['student'];
$error = '';
$data = [];
try {
    $data = portal_read('student-dashboard?' . student_scope_query());
} catch (Throwable $exception) {
    $error = $exception->getMessage();
}

$record = $data['student'] ?? [];
$application = $data['application'] ?? null;
$enrollment = $data['enrollment'] ?? null;
$hasConfirmedEnrollment = in_array(
    strtolower((string) ($enrollment['status'] ?? '')),
    ['confirmed', 'enrolled'],
    true
);
$term = $data['active_term'] ?? null;
$messageState = portal_student_message_state((int) $student['user_id']);
$progress = portal_student_progress((int) $student['user_id']);
$firstName = explode(' ', trim((string) ($record['full_name'] ?? $student['full_name'])))[0];
$cards = [
    ['Application', $application['status'] ?? 'Not submitted', 'application'],
    ['Enrollment', $enrollment['status'] ?? 'Not enrolled', 'enrollment'],
    ['Current term', $term['name'] ?? 'Not set', 'registration'],
];
if (!$hasConfirmedEnrollment) {
    array_unshift($cards, ['Programme', $data['program_name'] ?? 'Not assigned', 'programs']);
}

render_page_start('Student dashboard', 'dashboard');
render_page_heading('STUDENT PORTAL', 'Welcome, ' . $firstName, 'Your academic record and student services at a glance.');
render_alert($error);
?>
<section class="identity-card">
    <?php if (!empty($record['has_profile_photo'])): ?>
        <img class="avatar-mark profile-avatar-image" src="student-photo?id=<?= e((string) $record['user_id']) ?>" alt="">
    <?php else: ?>
        <div class="avatar-mark"><?= e(strtoupper(substr((string) ($record['full_name'] ?? $student['full_name']), 0, 1))) ?></div>
    <?php endif; ?>
    <div>
        <p class="eyebrow">STUDENT NUMBER</p>
        <h2><?= e((string) ($record['full_name'] ?? $student['full_name'])) ?></h2>
        <p><?= e((string) ($record['student_number'] ?? $student['student_number'])) ?></p>
    </div>
    <a class="button button-outline" href="profile"><?= portal_icon('profile') ?> View profile</a>
</section>

<section class="stat-grid" aria-label="Academic overview">
    <?php foreach ($cards as [$label, $value, $url]): ?>
        <a class="stat-card" href="<?= e($url) ?>">
            <span><?= e($label) ?></span>
            <strong><?= e(display_value($value)) ?></strong>
            <span class="stat-link">View details →</span>
        </a>
    <?php endforeach; ?>
</section>
<section class="content-card dashboard-message-card" aria-labelledby="dashboard-messages-title">
    <div class="section-heading dashboard-message-heading">
        <div><p class="eyebrow"><?= portal_icon('announcements') ?> INSTITUTION MESSAGES</p><h2 id="dashboard-messages-title">Recent messages</h2></div>
        <?php if ($messageState['unread_count'] > 0): ?><span class="notification-count message-count"><?= e((string) $messageState['unread_count']) ?> new</span><?php endif; ?>
    </div>
    <?php if (!$messageState['items']): ?>
        <p class="muted small">There are no messages for your account yet. Institution announcements will appear here.</p>
    <?php else: ?>
        <div class="dashboard-message-list">
            <?php foreach (array_slice($messageState['items'], 0, 3) as $item): ?>
                <article class="dashboard-message<?= empty($item['is_read']) ? ' is-unread' : '' ?>">
                    <div class="dashboard-message-title">
                        <h3><?= e((string) ($item['title'] ?? 'Announcement')) ?></h3>
                        <?php if (empty($item['is_read'])): ?><span class="message-new-label">NEW</span><?php endif; ?>
                    </div>
                    <p><?= e((string) ($item['body'] ?? '')) ?></p>
                    <time datetime="<?= e((string) ($item['created_at'] ?? '')) ?>"><?= e(format_portal_date($item['created_at'] ?? null, true)) ?></time>
                </article>
            <?php endforeach; ?>
        </div>
        <a class="text-link" href="announcements">Open all messages →</a>
    <?php endif; ?>
</section>

<section class="dashboard-columns">
    <article class="content-card">
        <div class="section-heading">
            <div><p class="eyebrow">NEXT STEPS</p><h2>Student services</h2></div>
        </div>
        <div class="service-grid">
            <?php if (!$hasConfirmedEnrollment): ?><a class="service-link" href="programs"><span class="service-icon"><?= portal_icon('programs') ?></span><strong>Programme catalogue</strong><small>Explore available programmes and apply.</small></a><?php endif; ?>
            <a class="service-link" href="application"><span class="service-icon"><?= portal_icon('application') ?></span><strong>Application status</strong><small>Follow your application progress.</small></a>
            <a class="service-link" href="enrollment"><span class="service-icon"><?= portal_icon('enrollment') ?></span><strong>Enrollment</strong><small>Complete enrollment after acceptance.</small></a>
            <a class="service-link" href="registration"><span class="service-icon"><?= portal_icon('registration') ?></span><strong>Unit registration</strong><small>Choose units for the active term.</small></a>
            <a class="service-link" href="payments"><span class="service-icon"><?= portal_icon('payments') ?></span><strong>Fees & payments</strong><small>Check programme fees and payment status.</small></a>
            <a class="service-link" href="announcements"><span class="service-icon"><?= portal_icon('announcements') ?></span><strong>Announcements</strong><small>Read the latest institution notices.</small></a>
            <a class="service-link" href="results"><span class="service-icon"><?= portal_icon('units') ?></span><strong>Results & transcript</strong><small>Review your recorded course results.</small></a>
            <a class="service-link" href="attendance"><span class="service-icon"><?= portal_icon('registration') ?></span><strong>Attendance</strong><small>Review your attendance record.</small></a>
            <?php if (($enrollment['status'] ?? '') === 'confirmed'): ?>
                <a class="service-link" href="enrollment-permit"><span class="service-icon"><?= portal_icon('enrollment') ?></span><strong>Enrollment permit</strong><small>Print your confirmed programme admission record.</small></a>
            <?php endif; ?>
            <?php if ($term && (int) ($data['credits_registered'] ?? 0) > 0): ?>
                <a class="service-link" href="registration-permit?term_id=<?= e((string) $term['id']) ?>"><span class="service-icon"><?= portal_icon('registration') ?></span><strong>Registration permit</strong><small>Print your registered units for this term.</small></a>
            <?php endif; ?>
        </div>
    </article>
    <aside class="content-card">
        <p class="eyebrow">ACADEMIC DETAILS</p>
        <h2><?= e((string) ($data['program_name'] ?? 'Programme not assigned')) ?></h2>
        <?php render_info_rows([
            ['Programme code', $data['program_code'] ?? null],
            ['Academic year', $data['academic_year'] ?? null],
            ['Active term', $data['current_term'] ?? null],
            ['Registration', $data['registration_open'] ?? false ? 'Open' : 'Closed'],
            ['Payment status', $data['payment_status'] ?? null],
        ]); ?>
        <?php if ($term): ?>
            <p class="muted small">Registration window: <?= e(format_portal_date($term['registration_open_at'] ?? null)) ?> — <?= e(format_portal_date($term['registration_close_at'] ?? null)) ?></p>
        <?php endif; ?>
    </aside>
</section>
<section class="content-card progress-card">
    <div class="section-heading"><div><p class="eyebrow">YOUR STUDY JOURNEY</p><h2>Progress timeline</h2></div></div>
    <ol class="progress-timeline">
        <?php foreach ($progress as [$label, $date, $complete]): ?>
            <li class="<?= $complete ? 'is-complete' : '' ?>">
                <span class="progress-marker" aria-hidden="true"><?= $complete ? '✓' : '' ?></span>
                <div><strong><?= e($label) ?></strong>
                    <?php if ($complete && $date !== null && $date !== ''): ?><time><?= e($date) ?></time>
                    <?php elseif (!$complete): ?><span class="muted small">Not completed</span><?php endif; ?>
                </div>
            </li>
        <?php endforeach; ?>
    </ol>
</section>
<?php render_page_end(); ?>
