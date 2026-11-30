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

render_public_page_start('About', 'about');
?>
<section class="public-page-hero about-hero">
    <p class="eyebrow">ABOUT THE PORTAL</p>
    <h1>One place to explore programmes and manage your vocational journey.</h1>
    <p>The Vocational Portal connects public programme information with the student services available after sign-in.</p>
</section>
<?php if ($error !== ''): ?><div class="public-alert" role="alert"><?= e($error) ?></div><?php endif; ?>
<section class="about-overview">
    <div class="about-lead"><p class="eyebrow">A CLEARER WAY TO GET STARTED</p><h2>From finding a programme to keeping track of your studies.</h2></div>
    <div class="about-copy"><p>Use the public catalogue to review programmes currently marked active by the institution. If you have a student account, sign in to manage your application, enrollment, course-unit registration, fees, announcements and profile details.</p><p>The public pages display information held in the local institution database. When an item has not been published or configured, the site labels it as unavailable instead of filling the gap with sample information.</p></div>
</section>
<section class="about-facts">
    <article><span class="about-fact-number"><?= e((string) ($data['stats']['active_programmes'] ?? 0)) ?></span><h2>Active programmes</h2><p>Programmes currently marked active in the catalogue.</p></article>
    <article><span class="about-fact-number"><?= e((string) ($data['stats']['active_intakes'] ?? 0)) ?></span><h2>Configured intakes</h2><p>Intakes currently marked active by administrators.</p></article>
    <article><span class="about-fact-number"><?= e((string) ($data['stats']['published_units'] ?? 0)) ?></span><h2>Course units</h2><p>Units connected to programmes currently marked active.</p></article>
</section>
<section class="public-section about-steps">
    <div class="public-section-heading"><div><p class="eyebrow">HOW TO USE THE SITE</p><h2>Choose the next step that works for you.</h2></div></div>
    <div class="about-step-grid">
        <article><span><?= portal_icon('programs') ?></span><h3>Browse</h3><p>Review the active programme catalogue and admission status.</p><a class="text-link" href="courses"><?= portal_icon('programs') ?> View programmes <span aria-hidden="true">→</span></a></article>
        <article><span><?= portal_icon('login') ?></span><h3>Sign in</h3><p>Use your student number and password to open your private portal.</p><a class="text-link" href="login"><?= portal_icon('login') ?> Student sign in <span aria-hidden="true">→</span></a></article>
        <article><span><?= portal_icon('dashboard') ?></span><h3>Manage</h3><p>Follow application and enrollment information, register units, and read notices.</p><a class="text-link" href="login"><?= portal_icon('dashboard') ?> Open the portal <span aria-hidden="true">→</span></a></article>
    </div>
</section>
<section class="about-note">
    <span class="about-note-icon" aria-hidden="true">i</span>
    <div><h2>Information is kept current by administrators</h2><p>Programme availability, fees and admission windows depend on records configured in the institution database. Ask the institution directly when you need details that are not shown on this site.</p></div>
</section>
<?php render_public_page_end(); ?>
