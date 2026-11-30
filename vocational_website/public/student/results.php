<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$data = portal_read('student-results?' . student_scope_query());
$results = $data['results'] ?? [];
$competent = count(array_filter(
    $results,
    static fn (array $result): bool => strtolower((string) $result['final_competency_status']) === 'competent'
));
$competencyRate = count($results) > 0 ? round($competent / count($results) * 100, 1) : 0;

render_page_start('Results & transcript', 'results');
render_page_heading('ACADEMIC RECORD', 'Results & transcript', 'Review your recorded course results and print a transcript copy.');
?>
<section class="stat-grid" aria-label="Results summary">
    <article class="stat-card"><span>Recorded results</span><strong><?= count($results) ?></strong></article>
    <article class="stat-card"><span>Competent units</span><strong><?= $competent ?></strong></article>
    <article class="stat-card"><span>Competency rate</span><strong><?= e((string) $competencyRate) ?>%</strong></article>
</section>
<section class="content-card transcript-card">
    <div class="section-heading">
        <div><p class="eyebrow">OFFICIAL ACADEMIC RECORD</p><h2>Student transcript</h2></div>
        <button class="button button-outline" type="button" onclick="window.print()">Print transcript</button>
    </div>
    <?php if (!$results): ?>
        <div class="empty-state"><h2>No results have been published</h2><p>Your results will appear here after they are entered by the institution.</p></div>
    <?php else: ?>
        <div class="table-wrap">
            <table>
                <thead><tr><th>Academic year</th><th>Term</th><th>Programme</th><th>Course unit</th><th>Credits</th><th>Practical</th><th>Theory</th><th>Competency</th></tr></thead>
                <tbody>
                <?php foreach ($results as $result): ?>
                    <tr>
                        <td><?= e(display_value($result['academic_year'] ?? null)) ?></td>
                        <td><?= e(display_value($result['term_name'] ?? null)) ?></td>
                        <td><?= e(display_value($result['programme_name'] ?? null)) ?></td>
                        <td><?= e((string) $result['course_code'] . ' · ' . $result['course_name']) ?></td>
                        <td><?= e(display_value($result['credit_units'] ?? null)) ?></td>
                        <td><?= e(display_value($result['practical_score'] ?? null)) ?></td>
                        <td><?= e(display_value($result['theory_score'] ?? null)) ?></td>
                        <td><?= e(display_value($result['final_competency_status'] ?? null)) ?></td>
                    </tr>
                <?php endforeach; ?>
                </tbody>
            </table>
        </div>
    <?php endif; ?>
</section>
<?php render_page_end(); ?>
