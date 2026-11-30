<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$error = '';
$message = '';
$programs = [];
$intake = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!post_is_valid()) {
            throw new RuntimeException('Invalid application request.');
        }
        $programId = filter_var($_POST['program_id'] ?? null, FILTER_VALIDATE_INT);
        $qualification = trim((string) ($_POST['entry_qualification'] ?? ''));
        if (!$programId || $qualification === '') {
            throw new RuntimeException('Select a programme and enter your highest qualification.');
        }
        $result = portal_create('apply', [
            'user_id' => (int) $_SESSION['student']['user_id'],
            'program_id' => $programId,
            'entry_qualification' => $qualification,
            'special_notes' => trim((string) ($_POST['special_notes'] ?? '')),
        ]);
        $message = (string) ($result['message'] ?? 'Your application has been submitted.');
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
    }
}

try {
    $catalog = portal_read('programs');
    $programs = $catalog['programs'] ?? [];
    $intake = $catalog['intake'] ?? null;
    if (!$intake && !empty($catalog['enrollment_message'])) {
        $message = $message ?: (string) $catalog['enrollment_message'];
    }
} catch (Throwable $exception) {
    $error = $error ?: $exception->getMessage();
}

render_page_start('Programme catalogue', 'programs');
render_page_heading('ADMISSIONS', 'Programme catalogue', 'Review available vocational programmes and apply during an open intake.');
render_alert($error);
render_alert($message, 'info');
if ($intake): ?>
    <section class="window-card">
        <div><p class="eyebrow">ACTIVE INTAKE</p><h2><?= e((string) $intake['name']) ?></h2></div>
        <p>Applications: <?= e(format_portal_date($intake['admission_open_at'] ?? null)) ?> — <?= e(format_portal_date($intake['admission_close_at'] ?? null)) ?></p>
        <span class="status-pill <?= !empty($catalog['registration_open']) ? 'status-open' : 'status-closed' ?>">
            <?= !empty($catalog['registration_open']) ? 'Admissions open' : 'Admissions closed' ?>
        </span>
    </section>
<?php endif; ?>
<?php if (!$programs): ?>
    <section class="empty-state"><span class="empty-icon"><?= portal_icon('programs') ?></span><h2>No programmes available</h2><p><?= e($message !== '' ? $message : 'The institution has not published an active intake yet.') ?></p></section>
<?php else: ?>
    <section class="program-grid">
        <?php foreach ($programs as $program): ?>
            <article class="program-card">
                <div class="program-meta"><span class="category-tag"><?= e(display_value($program['category'] ?? null, 'General')) ?></span><span><?= e((string) ($program['code'] ?? '')) ?></span></div>
                <h2><?= e((string) ($program['name'] ?? 'Programme')) ?></h2>
                <p><?= e(display_value($program['description'] ?? null, 'Vocational training programme')) ?></p>
                <div class="course-meta"><span><?= e(display_value($program['duration'] ?? null)) ?> <?= e((string) ($program['duration_unit'] ?? 'months')) ?></span><span><?= e(display_value($program['fee'] ?? null, 'Fee not published')) ?></span></div>
                <?php if (!empty($catalog['registration_open'])): ?>
                    <details class="application-details">
                        <summary class="button button-primary">Apply for this programme <span aria-hidden="true">→</span></summary>
                        <form method="post" action="programs" class="inline-form">
                            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                            <input type="hidden" name="program_id" value="<?= e((string) $program['id']) ?>">
                            <label for="qualification-<?= e((string) $program['id']) ?>">Highest entry qualification</label>
                            <input id="qualification-<?= e((string) $program['id']) ?>" name="entry_qualification" maxlength="160" placeholder="e.g. UCE, UACE, Certificate" required>
                            <label for="notes-<?= e((string) $program['id']) ?>">Special notes (optional)</label>
                            <textarea id="notes-<?= e((string) $program['id']) ?>" name="special_notes" rows="3" maxlength="1000"></textarea>
                            <button class="button button-primary" type="submit">Submit application</button>
                        </form>
                    </details>
                <?php else: ?>
                    <span class="button button-disabled">Applications are closed</span>
                <?php endif; ?>
            </article>
        <?php endforeach; ?>
    </section>
<?php endif;
render_page_end();
