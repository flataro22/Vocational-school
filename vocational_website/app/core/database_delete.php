<?php
declare(strict_types=1);

function portal_delete(string $path, bool $admin = false): array
{
    $parts = parse_url('/' . ltrim($path, '/'));
    $route = trim((string) ($parts['path'] ?? ''), '/');
    parse_str((string) ($parts['query'] ?? ''), $query);
    if (preg_match('#^registrations/(\d+)$#', $route, $match)) {
        $userId = portal_require_student_scope($query);
        $termId = filter_var($query['term_id'] ?? null, FILTER_VALIDATE_INT);
        $term = $termId ? db_row('SELECT * FROM terms WHERE id = ? AND is_active = 1', [$termId]) : null;
        if (!$term || !portal_is_window_open($term['registration_open_at'], $term['registration_close_at'])) {
            throw new PortalDataException('The registration window is not open.', 403);
        }
        $registration = db_row(
            "SELECT r.id, u.is_core FROM registrations r JOIN course_units u ON u.id = r.unit_id
             WHERE r.student_id = ? AND r.term_id = ? AND r.unit_id = ? AND r.status = 'registered'",
            [$userId, $termId, (int) $match[1]]
        );
        if (!$registration) {
            throw new PortalDataException('Registered unit not found.', 404);
        }
        if ($registration['is_core']) {
            throw new PortalDataException('Core units cannot be dropped.', 403);
        }
        db_execute("UPDATE registrations SET status = 'dropped', dropped_at = NOW() WHERE id = ?", [$registration['id']]);
        return ['message' => 'Unit dropped.'];
    }
    throw new PortalDataException('This action is not available.', 404);
}
