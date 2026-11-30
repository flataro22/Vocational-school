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

$slides = [
    [
        'eyebrow' => 'SKILLS FOR THE NEXT STEP',
        'title' => 'Build practical skills. Open new possibilities.',
        'copy' => 'Explore vocational programmes and find the information you need to take your next step.',
        'action' => 'Explore programmes',
        'url' => 'courses',
    ],
    [
        'eyebrow' => 'YOUR LEARNING, YOUR JOURNEY',
        'title' => 'A clearer path from application to registration.',
        'copy' => 'The student portal brings applications, enrollment and academic services together.',
        'action' => 'Student sign in',
        'url' => 'login',
    ],
    [
        'eyebrow' => 'START WITH WHAT YOU WANT TO LEARN',
        'title' => 'Discover training that turns interest into ability.',
        'copy' => 'Browse programme details and check the latest admission information published by the institution.',
        'action' => 'How it works',
        'url' => 'about',
    ],
];

render_public_page_start('Home');
?>
<?php if ($error !== ''): ?><div class="public-alert" role="alert"><?= e($error) ?></div><?php endif; ?>
<section class="home-hero" aria-label="Welcome">
    <div class="hero-orbit hero-orbit-one" aria-hidden="true"></div>
    <div class="hero-orbit hero-orbit-two" aria-hidden="true"></div>
    <div class="hero-workshop-art" aria-hidden="true">
        <div class="workshop-sun"></div><div class="workshop-window"></div>
        <div class="workshop-bench"></div><div class="workshop-tool tool-one"></div>
        <div class="workshop-tool tool-two"></div><div class="workshop-pot"></div>
    </div>
    <div class="hero-slider" data-slider aria-roledescription="carousel" aria-label="Vocational Portal highlights">
        <?php foreach ($slides as $index => $slide): ?>
            <article class="hero-slide <?= $index === 0 ? 'is-active' : '' ?>" data-slide <?= $index === 0 ? '' : 'hidden' ?> aria-label="<?= e((string) ($index + 1)) ?> of <?= e((string) count($slides)) ?>">
                <p class="eyebrow"><?= e($slide['eyebrow']) ?></p>
                <h1><?= e($slide['title']) ?></h1>
                <p class="hero-copy"><?= e($slide['copy']) ?></p>
                <a class="button button-primary hero-button" href="<?= e($slide['url']) ?>"><?= portal_icon('login') ?> <?= e($slide['action']) ?> <span aria-hidden="true">→</span></a>
            </article>
        <?php endforeach; ?>
        <div class="slider-controls">
            <button type="button" class="slider-arrow" data-slide-prev aria-label="Previous slide">←</button>
            <div class="slider-dots" aria-label="Choose a slide">
                <?php foreach ($slides as $index => $_slide): ?>
                    <button type="button" data-slide-to="<?= e((string) $index) ?>" aria-label="Show slide <?= e((string) ($index + 1)) ?>" aria-current="<?= $index === 0 ? 'true' : 'false' ?>"></button>
                <?php endforeach; ?>
            </div>
            <button type="button" class="slider-arrow" data-slide-next aria-label="Next slide">→</button>
        </div>
    </div>
    <div class="hero-side-note"><span class="hero-side-line"></span><span>LEARN<br>BY DOING</span></div>
</section>

<section class="public-stat-strip" aria-label="Current institution data">
    <div><strong><?= e((string) ($data['stats']['active_programmes'] ?? 0)) ?></strong><span>Active programmes</span></div>
    <div><strong><?= e((string) ($data['stats']['active_intakes'] ?? 0)) ?></strong><span>Configured intakes</span></div>
    <div><strong><?= e((string) ($data['stats']['published_units'] ?? 0)) ?></strong><span>Published course units</span></div>
    <p>Live totals from the institution database</p>
</section>

<section class="public-section programme-feature" id="programmes">
    <div class="public-section-heading">
        <div><p class="eyebrow">FIND YOUR DIRECTION</p><h2>Explore our programmes</h2><p>Browse active programmes listed by the institution. Select one to see its current details.</p></div>
        <a class="text-link" href="courses"><?= portal_icon('programs') ?> View all programmes <span aria-hidden="true">↗</span></a>
    </div>
    <?php if (!$data['programmes']): ?>
        <div class="public-empty"><strong>No active programmes are published yet.</strong><p>Programme listings will appear here when the institution activates them.</p></div>
    <?php else: ?>
        <div class="public-programme-grid">
            <?php foreach (array_slice($data['programmes'], 0, 3) as $index => $programme): ?>
                <article class="public-programme-card">
                    <div class="programme-card-art art-<?= e((string) ($index % 3 + 1)) ?>" aria-hidden="true"><span><?= e(strtoupper(substr((string) ($programme['category'] ?: 'V'), 0, 1))) ?></span></div>
                    <div class="public-programme-copy">
                        <div class="program-meta"><span class="category-tag"><?= e(display_value($programme['category'] ?? null, 'Vocational training')) ?></span><span><?= e((string) $programme['code']) ?></span></div>
                        <h3><?= e((string) $programme['name']) ?></h3>
                        <p><?= e(display_value($programme['description'] ?? null, 'Programme details will be updated by the institution.')) ?></p>
                        <div class="course-meta"><span><?= e(display_value($programme['duration'] ?? null, 'Duration to be confirmed')) ?> <?= !empty($programme['duration']) ? 'months' : '' ?></span><span><?= (float) ($programme['fee'] ?? 0) > 0 ? e(number_format((float) $programme['fee'], 2)) : 'Fee to be confirmed' ?></span></div>
                    </div>
                </article>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>
</section>

<section class="intake-banner">
    <div class="intake-symbol" aria-hidden="true">↗</div>
    <div>
        <p class="eyebrow">ADMISSIONS INFORMATION</p>
        <h2><?= $data['intake'] ? e((string) $data['intake']['name']) : 'Plan your next step' ?></h2>
        <p><?php if ($data['intake']): ?>
            <?= e((string) $data['intake']['academic_year']) ?> academic year ·
            <?= !empty($data['admissions_open']) ? 'Admissions are currently open.' : 'Admissions are not currently open.' ?>
        <?php else: ?>No active intake is currently configured. Check back for updates.<?php endif; ?></p>
    </div>
    <a class="button button-outline" href="courses"><?= portal_icon('application') ?> View admission details <span aria-hidden="true">→</span></a>
</section>

<section class="public-section discover-section">
    <div class="discover-copy">
        <p class="eyebrow">A PRACTICAL WAY FORWARD</p>
        <h2>Learn with a goal in mind.</h2>
        <p>Start by exploring the published programmes. When you are ready, sign in to follow your application, enrollment and student services in one place.</p>
        <a class="button button-primary" href="about"><?= portal_icon('about') ?> Learn how the portal works <span aria-hidden="true">→</span></a>
    </div>
    <div class="journey-list">
        <article><span>01</span><div><h3>Explore</h3><p>Review programme names, categories and available details.</p></div></article>
        <article><span>02</span><div><h3>Apply</h3><p>Sign in to submit and track an application when admissions are open.</p></div></article>
        <article><span>03</span><div><h3>Manage</h3><p>Use your student portal for enrollment, unit registration and notices.</p></div></article>
    </div>
</section>

<section class="public-section public-news-reviews">
    <div class="news-column">
        <div class="public-section-heading compact-heading"><div><p class="eyebrow">PUBLIC NOTICES</p><h2>Latest updates</h2></div></div>
        <?php if (!$data['announcements']): ?>
            <div class="public-empty"><strong>No public notices yet.</strong><p>Institution-wide announcements will appear here when published.</p></div>
        <?php else: ?>
            <div class="public-news-list">
                <?php foreach ($data['announcements'] as $announcement): ?>
                    <?php
                    $announcementBody = (string) $announcement['body'];
                    $announcementExcerpt = function_exists('mb_strimwidth')
                        ? mb_strimwidth($announcementBody, 0, 180, '…', 'UTF-8')
                        : substr($announcementBody, 0, 180);
                    ?>
                    <article><time datetime="<?= e((string) $announcement['created_at']) ?>"><?= e(format_portal_date($announcement['created_at'] ?? null, true)) ?></time><h3><?= e((string) $announcement['title']) ?></h3><p><?= e($announcementExcerpt) ?></p></article>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </div>
    <div class="reviews-column">
        <p class="eyebrow">LEARNER VOICES</p>
        <h2>Reviews from our community</h2>
        <div class="review-empty" aria-live="polite"><span aria-hidden="true">“</span><p>There are no learner reviews published in the institution database yet. Verified reviews will appear here once they are added.</p><span class="review-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>
    </div>
</section>

<section class="public-cta">
    <div><p class="eyebrow">READY WHEN YOU ARE</p><h2>Your next step starts with a programme.</h2><p>Explore the current list or sign in to your student account.</p></div>
    <div class="public-cta-actions"><a class="button button-light" href="courses"><?= portal_icon('programs') ?> Browse programmes <span aria-hidden="true">→</span></a><a class="button button-ghost" href="login"><?= portal_icon('login') ?> Student sign in</a></div>
</section>

<script>
(() => {
    const slider = document.querySelector('[data-slider]');
    if (!slider) return;
    const slides = Array.from(slider.querySelectorAll('[data-slide]'));
    const dots = Array.from(slider.querySelectorAll('[data-slide-to]'));
    let active = 0;
    let timer;
    const show = (next) => {
        active = (next + slides.length) % slides.length;
        slides.forEach((slide, index) => {
            slide.hidden = index !== active;
            slide.classList.toggle('is-active', index === active);
        });
        dots.forEach((dot, index) => dot.setAttribute('aria-current', index === active ? 'true' : 'false'));
    };
    const restart = () => {
        window.clearInterval(timer);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            timer = window.setInterval(() => show(active + 1), 6500);
        }
    };
    slider.querySelector('[data-slide-prev]').addEventListener('click', () => { show(active - 1); restart(); });
    slider.querySelector('[data-slide-next]').addEventListener('click', () => { show(active + 1); restart(); });
    dots.forEach((dot) => dot.addEventListener('click', () => { show(Number(dot.dataset.slideTo)); restart(); }));
    slider.addEventListener('mouseenter', () => window.clearInterval(timer));
    slider.addEventListener('mouseleave', restart);
    restart();
})();
</script>
<?php render_public_page_end(); ?>
