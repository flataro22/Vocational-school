<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$error = '';
$data = [];
$termId = filter_var($_GET['term_id'] ?? null, FILTER_VALIDATE_INT);
if (!$termId) {
    $error = 'Choose a valid active term to view the registration slip.';
} else {
    try {
        $data = portal_read('registrations/slip/' . $termId . '?' . student_scope_query());
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
    }
}
$student = $data['student'] ?? [];
$term = $data['term'] ?? [];
$units = $data['units'] ?? [];
$credits = array_sum(array_map(static fn ($unit) => (int) ($unit['credit_units'] ?? 0), $units));

render_page_start('Registration permit', 'units');
render_page_heading('STUDENT SERVICES', 'Registration permit', 'A printable permit showing your confirmed units for the selected term.');
render_alert($error);
if ($term): ?>
    <section class="registration-slip">
        <div class="slip-institution"><span class="brand-mark">V</span><div><strong>Vocational Training Institute</strong><small>Student registration permit</small></div></div>
        <h2>REGISTRATION PERMIT</h2>
        <div class="slip-details">
            <div><span>Student</span><strong><?= e((string) ($student['full_name'] ?? 'Not available')) ?></strong></div>
            <div><span>Student number</span><strong><?= e((string) ($student['student_number'] ?? $_SESSION['student']['student_number'])) ?></strong></div>
            <div><span>Programme</span><strong><?= e((string) ($student['programme_name'] ?? 'Not available')) ?></strong></div>
            <div><span>Term</span><strong><?= e((string) ($term['name'] ?? 'Not available')) ?></strong></div>
        </div>
        <?php if (!$units): ?><p class="muted">No registered units are available for this term.</p><?php else: ?>
            <div class="table-wrap"><table><thead><tr><th>Code</th><th>Unit</th><th>Credit units</th></tr></thead><tbody>
                <?php foreach ($units as $unit): ?><tr><td><?= e((string) $unit['code']) ?></td><td><?= e((string) $unit['name']) ?></td><td><?= e((string) $unit['credit_units']) ?></td></tr><?php endforeach; ?>
                <tr class="table-total"><td colspan="2">Total credits</td><td><?= e((string) $credits) ?></td></tr>
            </tbody></table></div>
        <?php endif; ?>
        <div class="slip-signature"><span>Generated <?= e(date('M j, Y g:i A')) ?></span><span>Registrar</span></div>
    </section>
    <button class="button button-primary no-print" type="button" onclick="window.print()">Print / save as PDF</button>
<?php endif;
render_page_end();
