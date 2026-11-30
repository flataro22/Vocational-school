<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$data = portal_read('student-attendance?' . student_scope_query());
$attendance = $data['attendance'] ?? [];
$summary = $data['attendance_summary'] ?? ['total' => 0, 'attended' => 0, 'rate' => 0];

render_page_start('Attendance', 'attendance');
render_page_heading('ACADEMIC RECORD', 'Attendance', 'Review attendance recorded for your enrollment.');
?>
<section class="stat-grid" aria-label="Attendance summary">
    <article class="stat-card"><span>Sessions recorded</span><strong><?= e((string) $summary['total']) ?></strong></article>
    <article class="stat-card"><span>Attended or late</span><strong><?= e((string) $summary['attended']) ?></strong></article>
    <article class="stat-card"><span>Attendance rate</span><strong><?= e((string) $summary['rate']) ?>%</strong></article>
</section>
<section class="content-card">
    <div class="section-heading"><div><p class="eyebrow">ATTENDANCE RECORD</p><h2>Sessions</h2></div></div>
    <?php if (!$attendance): ?>
        <div class="empty-state"><h2>No attendance records yet</h2><p>Attendance will appear here when the institution records it.</p></div>
    <?php else: ?>
        <div class="table-wrap">
            <table><thead><tr><th>Date</th><th>Term</th><th>Course</th><th>Status</th></tr></thead>
                <tbody><?php foreach ($attendance as $record): ?>
                    <tr><td><?= e((string) $record['date']) ?></td><td><?= e(display_value($record['term_name'] ?? null)) ?></td><td><?= e((string) $record['course_code'] . ' · ' . $record['course_name']) ?></td><td><?= e((string) $record['status']) ?></td></tr>
                <?php endforeach; ?></tbody>
            </table>
        </div>
    <?php endif; ?>
</section>
<?php render_page_end(); ?>
