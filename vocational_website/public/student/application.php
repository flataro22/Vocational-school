<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$error = '';
$data = [];
try {
    $data = portal_read('applications/my?' . student_scope_query());
} catch (Throwable $exception) {
    $error = $exception->getMessage();
}
$application = $data['application'] ?? null;
$enrollment = $data['enrollment'] ?? null;
$status = strtolower((string) ($application['status'] ?? ''));

render_page_start('Application status', 'application');
render_page_heading('ADMISSIONS', 'Application status', 'Track the progress of your programme application.');
render_alert($error);
if (!$application): ?>
    <section class="empty-state"><span class="empty-icon"><?= portal_icon('application') ?></span><h2>No application yet</h2><p>Browse the programme catalogue and submit an application when admissions are open.</p><a class="button button-primary" href="programs"><?= portal_icon('programs') ?> Browse programmes</a></section>
<?php else: ?>
    <section class="content-card application-summary">
        <div class="section-heading">
            <div><p class="eyebrow">CURRENT STATUS</p><h2><?= e((string) ($application['programme_name'] ?? 'Programme application')) ?></h2></div>
            <span class="status-pill status-<?= e(preg_replace('/[^a-z0-9-]/', '', $status) ?: 'pending') ?>"><?= e(ucwords(str_replace('_', ' ', $status))) ?></span>
        </div>
        <div class="timeline">
            <?php
            $steps = [
                ['Application submitted', $application['submitted_at'] ?? null, true],
                ['Under review', $application['reviewed_at'] ?? null, in_array($status, ['under_review', 'accepted', 'rejected', 'waitlisted'], true)],
                [$status === 'rejected' ? 'Rejected' : ($status === 'waitlisted' ? 'Waitlisted' : 'Decision recorded'), $application['reviewed_at'] ?? null, in_array($status, ['accepted', 'rejected', 'waitlisted'], true)],
                ['Enrollment confirmed', $enrollment['confirmed_at'] ?? null, ($enrollment['status'] ?? '') === 'confirmed'],
            ];
            foreach ($steps as [$label, $date, $done]): ?>
                <div class="timeline-step <?= $done ? 'is-done' : '' ?>">
                    <span class="timeline-dot" aria-hidden="true"></span>
                    <div><strong><?= e($label) ?></strong><p><?= e(format_portal_date($date, true)) ?></p></div>
                </div>
            <?php endforeach; ?>
        </div>
        <?php render_info_rows([
            ['Intake', $application['intake_name'] ?? null],
            ['Programme code', $application['programme_code'] ?? null],
            ['Entry qualification', $application['entry_qualification'] ?? null],
            ['Special notes', $application['special_notes'] ?? 'None'],
            ['Admissions remarks', $application['remarks'] ?? 'No remarks'],
        ]); ?>
        <?php if ($status === 'accepted' && ($enrollment['status'] ?? '') !== 'confirmed'): ?>
            <a class="button button-primary" href="enrollment"><?= portal_icon('enrollment') ?> Continue to enrollment →</a>
        <?php elseif (($enrollment['status'] ?? '') === 'confirmed'): ?>
            <a class="button button-primary" href="registration"><?= portal_icon('registration') ?> Continue to unit registration →</a>
        <?php endif; ?>
    </section>
<?php endif;
render_page_end();
