<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';

$error = '';
$data = ['programmes' => [], 'intake' => null, 'announcements' => [], 'stats' => [], 'admissions_open' => false];
try {
    $data = portal_public_data();
} catch (Throwable $exception) {
    $error = $exception->getMessage();
}

render_public_page_start('Programmes', 'courses');
?>
<section class="public-page-hero courses-hero">
    <p class="eyebrow">PROGRAMME CATALOGUE</p>
    <h1>Find a programme that fits your next step.</h1>
    <p>Browse active programmes from the institution database. Fees, duration and programme descriptions are shown when they have been published.</p>
    <div class="catalogue-count"><strong><?= e((string) count($data['programmes'])) ?></strong><span>active programmes currently listed</span></div>
</section>
<?php if ($error !== ''): ?><div class="public-alert" role="alert"><?= e($error) ?></div><?php endif; ?>
<section class="catalogue-intake">
    <div><p class="eyebrow">ADMISSIONS</p><h2><?= $data['intake'] ? e((string) $data['intake']['name']) : 'No active intake configured' ?></h2>
        <?php if ($data['intake']): ?><p><?= e((string) $data['intake']['academic_year']) ?> academic year · <?= !empty($data['admissions_open']) ? 'Admissions are open now.' : 'Admissions are currently closed.' ?></p><?php else: ?><p>Admission details will appear here when an intake is set up.</p><?php endif; ?>
    </div>
    <span class="status-pill <?= !empty($data['admissions_open']) ? 'status-open' : 'status-closed' ?>"><?= !empty($data['admissions_open']) ? 'Admissions open' : 'Admissions closed' ?></span>
</section>
<?php if (!$data['programmes']): ?>
    <div class="public-empty catalogue-empty"><strong>No active programmes are published.</strong><p>Check back later or contact the institution for current offerings.</p></div>
<?php else: ?>
    <section class="catalogue-grid" aria-label="Active programmes">
        <?php foreach ($data['programmes'] as $index => $programme): ?>
            <article class="catalogue-card">
                <div class="programme-card-art art-<?= e((string) ($index % 3 + 1)) ?>" aria-hidden="true"><span><?= e(strtoupper(substr((string) ($programme['category'] ?: 'V'), 0, 1))) ?></span></div>
                <div class="catalogue-card-content">
                    <div class="program-meta"><span class="category-tag"><?= e(display_value($programme['category'] ?? null, 'Vocational training')) ?></span><span><?= e((string) $programme['code']) ?></span></div>
                    <h2><?= e((string) $programme['name']) ?></h2>
                    <p><?= e(display_value($programme['description'] ?? null, 'A programme offered by the institution. Contact the institution for more information.')) ?></p>
                    <dl class="catalogue-details">
                        <div><dt>Duration</dt><dd><?= !empty($programme['duration']) ? e((string) $programme['duration']) . ' months' : 'To be confirmed' ?></dd></div>
                        <div><dt>Tuition fee</dt><dd><?= (float) ($programme['fee'] ?? 0) > 0 ? e(number_format((float) $programme['fee'], 2)) : 'To be confirmed' ?></dd></div>
                    </dl>
                    <?php if (!empty($data['admissions_open'])): ?>
                        <a class="button button-primary" href="login"><?= portal_icon('login') ?> Sign in to apply <span aria-hidden="true">→</span></a>
                    <?php else: ?>
                        <span class="catalogue-closed">Applications are not open</span>
                    <?php endif; ?>
                </div>
            </article>
        <?php endforeach; ?>
    </section>
<?php endif; ?>
<section class="catalogue-help"><div><p class="eyebrow">NEED HELP?</p><h2>Questions about a programme?</h2><p>Programme details and admission dates are managed by the institution. Contact its admissions office for information that is not listed here.</p></div><a class="button button-outline" href="about"><?= portal_icon('about') ?> About the portal <span aria-hidden="true">→</span></a></section>
<?php render_public_page_end(); ?>
