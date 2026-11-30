<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$error = '';
$data = [];
try {
    $data = portal_read('registrations/my?' . student_scope_query());
} catch (Throwable $exception) {
    $error = $exception->getMessage();
}
$term = $data['term'] ?? null;
$rows = array_values(array_filter(
    $data['registrations'] ?? [],
    static fn ($row) => ($row['status'] ?? '') === 'registered'
));
$credits = array_sum(array_map(static fn ($row) => (int) ($row['credit_units'] ?? 0), $rows));

render_page_start('My units', 'units');
render_page_heading('STUDENT SERVICES', 'My units', 'View the units you are registered for in the active term.');
render_alert($error);
if ($term): ?><section class="window-card"><div><p class="eyebrow">ACTIVE TERM</p><h2><?= e((string) $term['name']) ?></h2></div><span class="credit-range"><?= count($rows) ?> units · <?= e((string) $credits) ?> credits</span></section><?php endif; ?>
<?php if (!$rows): ?>
    <section class="empty-state"><span class="empty-icon"><?= portal_icon('units') ?></span><h2>No registered units</h2><p>You have not registered for units in this term yet.</p><a class="button button-primary" href="registration"><?= portal_icon('registration') ?> Register now</a></section>
<?php else: ?>
    <section class="content-card">
        <div class="section-heading"><div><p class="eyebrow">CURRENT SELECTION</p><h2>Registered units</h2></div>
            <?php if ($term): ?><a class="button button-outline" href="registration-permit?term_id=<?= e((string) $term['id']) ?>">Print registration permit</a><?php endif; ?>
        </div>
        <div class="table-wrap"><table><thead><tr><th>Unit code</th><th>Unit name</th><th>Credits</th><th>Type</th><th>Status</th></tr></thead><tbody>
            <?php foreach ($rows as $row): ?>
                <tr><td><strong><?= e((string) $row['unit_code']) ?></strong></td><td><?= e((string) $row['unit_name']) ?></td><td><?= e((string) ($row['credit_units'] ?? 0)) ?></td><td><?= !empty($row['is_core']) ? 'Core' : 'Elective' ?></td><td><span class="status-pill status-open">Registered</span></td></tr>
            <?php endforeach; ?>
        </tbody></table></div>
        <div class="total-row"><span>Total registered credits</span><strong><?= e((string) $credits) ?></strong></div>
    </section>
<?php endif;
render_page_end();
