<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$messageState = portal_student_message_state(portal_student_id());
$announcements = $messageState['items'];
portal_mark_student_messages_read(
    portal_student_id(),
    array_map(static fn (array $item): int => (int) $item['id'], $announcements)
);

render_page_start('Announcements', 'announcements');
render_page_heading('STUDENT SERVICES', 'Messages & notifications', 'Notices and updates from your institution.');
if (!$announcements): ?>
    <section class="empty-state"><span class="empty-icon"><?= portal_icon('announcements') ?></span><h2>No announcements</h2><p>Institution notices will appear here when they are published.</p></section>
<?php else: ?>
    <section class="announcement-list">
        <?php foreach ($announcements as $item): ?>
            <article class="content-card announcement-card<?= empty($item['is_read']) ? ' is-unread' : '' ?>">
                <p class="eyebrow"><?= empty($item['is_read']) ? 'NEW · ' : '' ?><?= e(strtoupper((string) ($item['audience'] ?? 'NOTICE'))) ?></p>
                <h2><?= e((string) ($item['title'] ?? 'Announcement')) ?></h2>
                <p><?= nl2br(e((string) ($item['body'] ?? ''))) ?></p>
                <time datetime="<?= e((string) ($item['created_at'] ?? '')) ?>"><?= e(format_portal_date($item['created_at'] ?? null, true)) ?></time>
            </article>
        <?php endforeach; ?>
    </section>
<?php endif;
render_page_end();
