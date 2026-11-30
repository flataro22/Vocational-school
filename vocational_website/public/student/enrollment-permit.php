<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$error = '';
$data = [];
try {
    $data = portal_read('enrollments/permit?' . student_scope_query());
} catch (Throwable $exception) {
    $error = $exception->getMessage();
}
$student = $data['student'] ?? [];
$enrollment = $data['enrollment'] ?? [];
$programme = $data['programme'] ?? [];
$intake = $data['intake'] ?? [];
$term = $data['term'] ?? [];

render_page_start('Enrollment permit', 'enrollment');
render_page_heading('STUDENT SERVICES', 'Enrollment permit', 'Print or save your confirmed programme admission record.');
render_alert($error);
if ($enrollment): ?>
    <section class="registration-slip">
        <div class="slip-institution"><span class="brand-mark">V</span><div><strong>Vocational Training Institute</strong><small>Student enrollment permit</small></div></div>
        <h2>ENROLLMENT PERMIT</h2>
        <div class="slip-details">
            <div><span>Student</span><strong><?= e((string) ($student['full_name'] ?? 'Not available')) ?></strong></div>
            <div><span>Student number</span><strong><?= e((string) ($student['student_number'] ?? 'Not assigned')) ?></strong></div>
            <div><span>Programme</span><strong><?= e((string) ($programme['program_name'] ?? 'Not available')) ?></strong></div>
            <div><span>Programme code</span><strong><?= e((string) ($programme['program_code'] ?? 'Not available')) ?></strong></div>
            <div><span>Intake</span><strong><?= e((string) ($intake['name'] ?? 'Not available')) ?></strong></div>
            <div><span>Academic term</span><strong><?= e((string) ($term['name'] ?? $enrollment['academic_term'] ?? 'Not set')) ?></strong></div>
            <div><span>Enrollment status</span><strong><?= e(ucfirst((string) ($enrollment['status'] ?? ''))) ?></strong></div>
            <div><span>Tuition clearance</span><strong><?= e(ucfirst((string) ($enrollment['payment_status'] ?? 'unpaid'))) ?></strong></div>
            <div><span>Confirmed</span><strong><?= e(format_portal_date($enrollment['confirmed_at'] ?? null, true)) ?></strong></div>
        </div>
        <div class="slip-signature"><span>Generated <?= e(date('M j, Y g:i A')) ?></span><span>Registrar</span></div>
    </section>
    <button class="button button-primary no-print" type="button" onclick="window.print()">Print / save as PDF</button>
<?php endif;
render_page_end();
