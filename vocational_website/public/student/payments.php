<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$error = '';
$data = [];
try {
    $data = portal_read('student-dashboard?' . student_scope_query());
} catch (Throwable $exception) {
    $error = $exception->getMessage();
}

render_page_start('Fees & payments', 'payments');
render_page_heading('STUDENT SERVICES', 'Fees & payments', 'Review published programme fee details and your payment clearance status.');
render_alert($error);
?>
<section class="fee-panel">
    <div class="fee-icon"><?= portal_icon('payments') ?></div>
    <p class="eyebrow">PUBLISHED PROGRAMME FEE</p>
    <h2><?= e(display_value($data['program_fee'] ?? null, 'Not published')) ?></h2>
    <p><?= e(display_value($data['program_name'] ?? null, 'No programme assigned')) ?><?= !empty($data['program_code']) ? ' · ' . e((string) $data['program_code']) : '' ?></p>
</section>
<section class="content-card">
    <div class="section-heading"><div><p class="eyebrow">CLEARANCE STATUS</p><h2>Payment status</h2></div>
        <span class="status-pill <?= ($data['payment_status'] ?? 'unpaid') === 'cleared' ? 'status-open' : 'status-pending' ?>"><?= e(strtoupper((string) ($data['payment_status'] ?? 'unpaid'))) ?></span>
    </div>
    <p>Payment processing, balances, transaction history and receipts are handled by the finance office. Registration may require the finance office to confirm clearance.</p>
    <div class="notice"><strong>Need help?</strong><span>Contact the finance office for the amount due, payment instructions or an official receipt. Confirm fees with the institution before making a payment.</span></div>
</section>
<?php render_page_end(); ?>
