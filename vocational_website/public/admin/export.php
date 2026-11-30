<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require_admin();

$report = (string) ($_GET['report'] ?? '');
$status = trim((string) ($_GET['status'] ?? ''));
if ($report === 'applications' && $status !== ''
    && !in_array($status, ['submitted', 'pending', 'under_review', 'accepted', 'rejected', 'waitlisted'], true)) {
    http_response_code(400);
    exit('Invalid application status.');
}

try {
    $rows = portal_report_rows($report, ['status' => $status]);
} catch (Throwable $exception) {
    http_response_code(400);
    exit(htmlspecialchars($exception->getMessage(), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'));
}
if (!$rows) {
    http_response_code(404);
    exit('There are no records to export.');
}

header('Content-Type: text/csv; charset=UTF-8');
header('Content-Disposition: attachment; filename="vocational-' . preg_replace('/[^a-z0-9-]/i', '', $report) . '.csv"');
header('Cache-Control: no-store, private');
echo "\xEF\xBB\xBF";
$output = fopen('php://output', 'wb');
if ($output === false) {
    throw new RuntimeException('Could not open the report output stream.');
}
$spreadsheetSafe = static function (mixed $value): mixed {
    return is_string($value) && preg_match('/\A[\t\r ]*[=+\-@]/', $value)
        ? "'" . $value
        : $value;
};
fputcsv($output, array_map($spreadsheetSafe, array_keys($rows[0])));
foreach ($rows as $row) {
    fputcsv($output, array_map($spreadsheetSafe, array_values($row)));
}
fclose($output);
