<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';

$studentId = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
if (!$studentId || (!isset($_SESSION['admin']) && (int) ($_SESSION['student']['user_id'] ?? 0) !== $studentId)) {
    http_response_code(403);
    exit;
}

$photoData = db_row('SELECT profile_photo_data FROM users WHERE user_id = ? LIMIT 1', [$studentId]);
$photo = (string) ($photoData['profile_photo_data'] ?? '');
if (!preg_match('#^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$#', $photo, $match)) {
    http_response_code(404);
    exit;
}

$image = base64_decode($match[2], true);
if ($image === false || strlen($image) > 2 * 1024 * 1024) {
    http_response_code(404);
    exit;
}

header('Content-Type: ' . $match[1]);
header('Content-Length: ' . strlen($image));
header('Cache-Control: private, max-age=300');
header('X-Content-Type-Options: nosniff');
echo $image;
