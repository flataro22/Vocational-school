<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$error = '';
$message = '';
$data = [];
$query = student_scope_query();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!post_is_valid()) {
            throw new RuntimeException('Invalid unit registration request.');
        }
        $termId = filter_var($_POST['term_id'] ?? null, FILTER_VALIDATE_INT);
        if (!$termId) {
            throw new RuntimeException('The active term is unavailable. Refresh and try again.');
        }
        $action = (string) ($_POST['action'] ?? 'save');
        if ($action === 'drop') {
            $unitId = filter_var($_POST['unit_id'] ?? null, FILTER_VALIDATE_INT);
            if (!$unitId) {
                throw new RuntimeException('Choose a valid unit to drop.');
            }
            portal_delete('registrations/' . $unitId . '?' . $query . '&term_id=' . $termId);
            $message = 'The unit has been dropped.';
        } elseif ($action === 'save') {
            $selected = $_POST['unit_ids'] ?? [];
            if (!is_array($selected)) {
                throw new RuntimeException('Choose one or more units to register.');
            }
            $unitIds = array_values(array_unique(array_filter(array_map(
                static fn ($value) => filter_var($value, FILTER_VALIDATE_INT),
                $selected
            ))));
            if (!$unitIds) {
                throw new RuntimeException('Choose one or more units to register.');
            }
            $result = portal_create('registrations?' . $query, [
                'term_id' => $termId,
                'unit_ids' => $unitIds,
            ]);
            $message = (string) ($result['message'] ?? 'Unit registration saved.');
        } else {
            throw new RuntimeException('Unknown registration action.');
        }
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
    }
}

try {
    $data = portal_read('registrations/my?' . $query);
} catch (Throwable $exception) {
    $error = $error ?: $exception->getMessage();
}
$term = $data['term'] ?? null;
$units = $data['available_units'] ?? [];
$registrations = $data['registrations'] ?? [];
$registered = array_values(array_filter($registrations, static fn ($row) => ($row['status'] ?? '') === 'registered'));
$registeredIds = array_map(static fn ($row) => (int) $row['unit_id'], $registered);
$enrollment = $data['enrollment'] ?? [];
$payment = $data['payment'] ?? [];
$registrationOpen = !empty($data['registration_open']);

render_page_start('Unit registration', 'registration');
render_page_heading('ACADEMIC SERVICES', 'Unit registration', 'Select units for the active term. Core units are required.');
render_alert($error);
render_alert($message, 'success');
if (!$term): ?>
    <section class="empty-state"><span class="empty-icon"><?= portal_icon('registration') ?></span><h2>No active term</h2><p>The institution has not opened an academic term yet.</p></section>
<?php elseif (($enrollment['status'] ?? '') !== 'confirmed'): ?>
    <section class="empty-state"><span class="empty-icon"><?= portal_icon('enrollment') ?></span><h2>Enrollment required</h2><p>Confirm your enrollment before registering for academic units.</p><a class="button button-primary" href="enrollment"><?= portal_icon('enrollment') ?> Go to enrollment</a></section>
<?php elseif (($payment['status'] ?? 'unpaid') !== 'cleared'): ?>
    <section class="empty-state"><span class="empty-icon"><?= portal_icon('payments') ?></span><h2>Payment clearance required</h2><p>Registration is blocked until the finance office confirms payment clearance.</p><a class="button button-primary" href="payments"><?= portal_icon('payments') ?> View fee information</a></section>
<?php else: ?>
    <section class="window-card">
        <div><p class="eyebrow">ACTIVE TERM</p><h2><?= e((string) $term['name']) ?></h2></div>
        <p><?= e(format_portal_date($term['registration_open_at'] ?? null)) ?> — <?= e(format_portal_date($term['registration_close_at'] ?? null)) ?></p>
        <span class="credit-range"><?= e((string) ($term['min_credits'] ?? '0')) ?>–<?= e((string) ($term['max_credits'] ?? '0')) ?> credits</span>
    </section>
    <?php if ($registered): ?>
        <section class="content-card">
            <div class="section-heading"><div><p class="eyebrow">CURRENT SELECTION</p><h2>Registered units</h2></div><a class="button button-outline" href="units"><?= portal_icon('units') ?> My units</a></div>
            <div class="table-wrap"><table><thead><tr><th>Code</th><th>Unit</th><th>Credits</th><th>Type</th><th></th></tr></thead><tbody>
                <?php foreach ($registered as $row): ?>
                    <tr><td><?= e((string) $row['unit_code']) ?></td><td><?= e((string) $row['unit_name']) ?></td><td><?= e((string) $row['credit_units']) ?></td><td><?= !empty($row['is_core']) ? 'Core' : 'Elective' ?></td>
                        <td><?php if (empty($row['is_core']) && $registrationOpen): ?><form method="post" action="registration" class="table-action">
                            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="drop">
                            <input type="hidden" name="term_id" value="<?= e((string) $term['id']) ?>"><input type="hidden" name="unit_id" value="<?= e((string) $row['unit_id']) ?>">
                            <button class="text-button danger-text" type="submit">Drop</button>
                        </form><?php else: ?><span class="muted small">Required</span><?php endif; ?></td></tr>
                <?php endforeach; ?>
            </tbody></table></div>
            <p class="muted small">Registered credits: <?= e((string) array_sum(array_map(static fn ($row) => (int) ($row['credit_units'] ?? 0), $registered))) ?></p>
            <a class="button button-outline" href="registration-permit?term_id=<?= e((string) $term['id']) ?>">Print registration permit</a>
        </section>
    <?php endif; ?>
    <?php if (!$registrationOpen): ?>
        <section class="notice"><strong>Registration window closed</strong><span>Unit selection and changes are available only during the registration dates shown above.</span></section>
    <?php elseif (!$units): ?>
        <section class="empty-state"><h2>No units available</h2><p>The institution has not published course units for this term.</p></section>
    <?php else: ?>
        <form class="content-card" method="post" action="registration">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="save">
            <input type="hidden" name="term_id" value="<?= e((string) $term['id']) ?>">
            <div class="section-heading"><div><p class="eyebrow">AVAILABLE UNITS</p><h2>Choose your units</h2></div></div>
            <div class="unit-list">
                <?php foreach ($units as $unit):
                    $isCore = !empty($unit['is_core']);
                    $isSelected = $isCore || in_array((int) $unit['id'], $registeredIds, true);
                ?>
                    <label class="unit-option <?= $isCore ? 'unit-core' : '' ?>">
                        <input type="checkbox" name="unit_ids[]" value="<?= e((string) $unit['id']) ?>" <?= $isSelected ? 'checked' : '' ?> <?= $isCore ? 'disabled' : '' ?>>
                        <?php if ($isCore): ?><input type="hidden" name="unit_ids[]" value="<?= e((string) $unit['id']) ?>"><?php endif; ?>
                        <span class="unit-copy"><strong><?= e((string) $unit['code']) ?> · <?= e((string) $unit['name']) ?></strong>
                            <small><?= e((string) ($unit['credit_units'] ?? 0)) ?> credits · <?= $isCore ? 'Core unit' : 'Elective' ?></small>
                            <?php if (!empty($unit['description'])): ?><small><?= e((string) $unit['description']) ?></small><?php endif; ?>
                            <?php if (!empty($unit['prerequisites'])): ?><small>Prerequisite: <?= e(implode(', ', array_column($unit['prerequisites'], 'code'))) ?></small><?php endif; ?>
                        </span>
                    </label>
                <?php endforeach; ?>
            </div>
            <p class="muted small">The API validates registration dates, required core units, credit limits and prerequisites before saving.</p>
            <button class="button button-primary" type="submit">Save unit registration</button>
        </form>
    <?php endif; ?>
<?php endif;
render_page_end();
