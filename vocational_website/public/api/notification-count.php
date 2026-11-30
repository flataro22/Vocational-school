<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    echo json_encode(['error' => 'Only GET is allowed.']);
    exit;
}

if (!isset($_SESSION['student']) || !is_array($_SESSION['student'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Student sign-in is required.']);
    exit;
}

try {
    $state = portal_student_message_state((int) $_SESSION['student']['user_id']);
    echo json_encode(['unread_count' => (int) $state['unread_count']], JSON_THROW_ON_ERROR);
} catch (Throwable $exception) {
    http_response_code(500);
    error_log('Student notification count failed: ' . $exception->getMessage());
    echo json_encode(['error' => 'Notifications are temporarily unavailable.']);
}
