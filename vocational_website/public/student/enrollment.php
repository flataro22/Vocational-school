<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/views/layouts/portal.php';
require_login();

$error = '';
$message = '';
$data = [];
$studentQuery = student_scope_query();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!post_is_valid()) {
            throw new RuntimeException('Invalid enrollment request.');
        }
        if (empty($_POST['terms_accepted'])) {
            throw new RuntimeException('Accept the enrollment terms before submitting.');
        }

        $allowedTypes = [
            'national_id' => ['image/jpeg', 'jpeg'],
            'certificate' => ['image/jpeg', 'jpeg'],
            'photo' => ['image/jpeg', 'jpeg'],
        ];
        $mimeTypes = [
            'image/jpeg' => 'jpeg',
            'image/png' => 'png',
            'image/webp' => 'webp',
        ];
        $documents = [];
        $totalBytes = 0;
        if (!class_exists('finfo')) {
            throw new RuntimeException('PHP fileinfo is required to validate enrollment documents.');
        }

        foreach (array_keys($allowedTypes) as $type) {
            $file = $_FILES[$type] ?? null;
            if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
                throw new RuntimeException('Upload all three required documents before confirming enrollment.');
            }
            if (!is_uploaded_file((string) $file['tmp_name'])) {
                throw new RuntimeException('A selected enrollment document could not be verified.');
            }
            $size = (int) $file['size'];
            if ($size <= 0 || $size > 5 * 1024 * 1024) {
                throw new RuntimeException('Each document must be an image no larger than 5 MB.');
            }
            $totalBytes += $size;
            if ($totalBytes > 4_500_000) {
                throw new RuntimeException('The combined image size must be under 4.5 MB. Resize the images and try again.');
            }
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $mime = $finfo->file((string) $file['tmp_name']);
            if (!isset($mimeTypes[$mime])) {
                throw new RuntimeException('Documents must be JPEG, PNG, or WebP images.');
            }
            $binary = file_get_contents((string) $file['tmp_name']);
            if ($binary === false) {
                throw new RuntimeException('A selected document could not be read.');
            }
            $documents[] = [
                'document_type' => $type,
                'file_uri' => 'data:' . $mime . ';base64,' . base64_encode($binary),
            ];
        }

        $result = portal_create('enrollments/confirm?' . $studentQuery, [
            'documents' => $documents,
            'terms_accepted' => true,
        ]);
        $message = (string) ($result['message'] ?? 'Enrollment confirmation submitted.');
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
    }
}

try {
    $data = portal_read('enrollments/my?' . $studentQuery);
} catch (Throwable $exception) {
    $error = $error ?: $exception->getMessage();
}
$application = $data['application'] ?? null;
$enrollment = $data['enrollment'] ?? null;
$intake = $data['intake'] ?? null;
$documents = $enrollment['documents'] ?? [];
$uploadedTypes = array_column($documents, 'document_type');
$accepted = strtolower((string) ($application['status'] ?? '')) === 'accepted';

render_page_start('Enrollment', 'enrollment');
render_page_heading('STUDENT SERVICES', 'Enrollment', 'Complete your admission steps and print your enrollment permit.');
render_alert($error);
render_alert($message, 'success');
if (($enrollment['status'] ?? '') === 'confirmed'): ?>
    <section class="content-card success-panel"><span class="success-icon"><?= portal_icon('enrollment') ?></span><h2>Enrollment confirmed</h2><p>Your student number: <strong><?= e((string) ($enrollment['student_number'] ?? $data['student_number'] ?? 'Not assigned')) ?></strong></p><p><?= e((string) ($application['programme_name'] ?? $data['programme']['name'] ?? '')) ?> · <?= e((string) ($intake['name'] ?? '')) ?></p><div class="admin-record-actions"><a class="button button-outline" href="enrollment-permit"><?= portal_icon('enrollment') ?> Print enrollment permit</a><?php if (($enrollment['payment_status'] ?? 'unpaid') === 'cleared'): ?><a class="button button-primary" href="registration"><?= portal_icon('registration') ?> Continue to registration</a><?php else: ?><a class="button button-primary" href="payments"><?= portal_icon('payments') ?> View tuition status</a><?php endif; ?></div></section>
<?php elseif (!$application): ?>
    <section class="empty-state"><span class="empty-icon"><?= portal_icon('enrollment') ?></span><h2>No programme place found</h2><p>Apply to a programme, or contact the administrator if you have been offered a place directly.</p><a class="button button-primary" href="programs"><?= portal_icon('programs') ?> Browse programmes</a></section>
<?php elseif (!$accepted): ?>
    <section class="content-card"><h2><?= portal_icon('application') ?> Application decision required</h2><p>Your application status is <strong><?= e(ucwords(str_replace('_', ' ', (string) $application['status']))) ?></strong>. Enrollment becomes available after admission approval.</p><a class="button button-outline" href="application"><?= portal_icon('application') ?> View application status</a></section>
<?php elseif (($enrollment['status'] ?? '') === 'pending'): ?>
    <section class="content-card"><h2>Enrollment awaiting confirmation</h2><p>Your enrollment documents have been received. The institution must confirm your enrollment before you can register for units.</p></section>
<?php else: ?>
    <section class="content-card enrollment-intro">
        <p class="eyebrow">APPLICATION ACCEPTED</p>
        <h2><?= e((string) ($application['programme_name'] ?? $data['programme']['name'] ?? 'Programme')) ?></h2>
        <p>Upload the required documents and accept the enrollment terms. The institution will review your submission.</p>
        <?php if ($intake): ?><p class="muted small">Enrollment window: <?= e(format_portal_date($intake['enrollment_open_at'] ?? null)) ?> — <?= e(format_portal_date($intake['enrollment_close_at'] ?? null)) ?></p><?php endif; ?>
    </section>
    <form class="content-card enrollment-form" method="post" action="enrollment" enctype="multipart/form-data">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <h2>Required documents</h2>
        <p class="muted">JPEG, PNG or WebP only. Each file may be up to 5 MB; all three files together must be under 4.5 MB.</p>
        <?php foreach ([
            'national_id' => 'National ID or passport',
            'certificate' => 'Highest qualification certificate',
            'photo' => 'Passport photo',
        ] as $type => $label): ?>
            <label class="upload-field" for="<?= e($type) ?>">
                <span><strong><?= e($label) ?></strong><small><?= in_array($type, $uploadedTypes, true) ? 'Previously submitted' : 'Choose an image file' ?></small></span>
                <input id="<?= e($type) ?>" name="<?= e($type) ?>" type="file" accept="image/jpeg,image/png,image/webp" required>
            </label>
        <?php endforeach; ?>
        <label class="checkbox-line"><input type="checkbox" name="terms_accepted" value="1" required><span>I confirm that the information and documents provided are correct and accept the enrollment terms.</span></label>
        <button class="button button-primary" type="submit">Submit enrollment documents</button>
    </form>
<?php endif;
render_page_end();
