<?php
declare(strict_types=1);

function portal_latest_application(int $userId): ?array
{
    $row = db_row(
        "SELECT a.application_id AS id, a.applicant_id AS user_id, a.program_id, a.intake_id,
                a.entry_qualification, a.special_notes, LOWER(REPLACE(a.status, ' ', '_')) AS status,
                a.reviewed_at, a.remarks, a.submitted_at,
                p.program_name AS programme_name, p.program_code AS programme_code,
                p.tuition_fee AS programme_fee, i.name AS intake_name,
                i.enrollment_open_at, i.enrollment_close_at
         FROM applications a
         LEFT JOIN vocational_programs p ON p.program_id = a.program_id
         LEFT JOIN intakes i ON i.id = a.intake_id
         WHERE a.applicant_id = ?
         ORDER BY a.submitted_at DESC, a.application_id DESC LIMIT 1",
        [$userId]
    );
    return $row ?: null;
}

function portal_latest_enrollment(int $userId): ?array
{
    $row = db_row(
        "SELECT e.enrollment_id AS id, e.user_id, e.student_id, e.application_id,
                e.programme_id, e.intake_id, e.student_number, e.status,
                e.confirmed_at, e.payment_status, e.payment_cleared_at, e.created_at,
                p.program_name AS programme_name, i.name AS intake_name
         FROM enrollments e
         LEFT JOIN vocational_programs p ON p.program_id = e.programme_id
         LEFT JOIN intakes i ON i.id = e.intake_id
         WHERE e.user_id = ? OR e.student_id = ?
         ORDER BY e.enrollment_id DESC LIMIT 1",
        [$userId, $userId]
    );
    if (!$row) {
        return null;
    }
    if (strtolower((string) $row['status']) === 'enrolled') {
        $row['status'] = 'confirmed';
    } else {
        $row['status'] = strtolower((string) $row['status']);
    }
    return $row;
}

function portal_active_term(): ?array
{
    return db_row(
        'SELECT t.*, y.name AS academic_year_name
         FROM terms t JOIN academic_years y ON y.id = t.academic_year_id
         WHERE t.is_active = 1 ORDER BY t.id DESC LIMIT 1'
    );
}

function portal_public_data(): array
{
    $programmes = db_rows(
        'SELECT program_id AS id, program_code AS code, program_name AS name, category,
                duration_months AS duration, tuition_fee AS fee, description
         FROM vocational_programs
         WHERE is_active = 1
         ORDER BY display_order, program_name'
    );
    $intake = db_row(
        'SELECT i.name, i.admission_open_at, i.admission_close_at, y.name AS academic_year
         FROM intakes i JOIN academic_years y ON y.id = i.academic_year_id
         WHERE i.is_active = 1
         ORDER BY i.created_at DESC, i.id DESC LIMIT 1'
    );
    $announcements = db_rows(
        "SELECT id, title, body, created_at
         FROM announcements
         WHERE audience = 'all'
         ORDER BY created_at DESC, id DESC
         LIMIT 3"
    );
    $stats = db_row(
        'SELECT
            (SELECT COUNT(*) FROM vocational_programs WHERE is_active = 1) AS active_programmes,
            (SELECT COUNT(*) FROM intakes WHERE is_active = 1) AS active_intakes,
            (SELECT COUNT(*) FROM course_units u
             JOIN vocational_programs p ON p.program_id = u.programme_id
             WHERE p.is_active = 1) AS published_units'
    ) ?? [];

    return [
        'programmes' => $programmes,
        'intake' => $intake,
        'announcements' => $announcements,
        'stats' => array_map('intval', $stats),
        'admissions_open' => $intake
            ? portal_is_window_open($intake['admission_open_at'], $intake['admission_close_at'])
            : false,
    ];
}

function portal_is_window_open(?string $opensAt, ?string $closesAt): bool
{
    if (!$opensAt || !$closesAt) {
        return false;
    }
    $now = time();
    $opens = strtotime($opensAt);
    $closes = strtotime($closesAt);
    return $opens !== false && $closes !== false && $opens <= $now && $now <= $closes;
}

function portal_require_student_scope(array $query = [], array $body = []): int
{
    $userId = portal_student_id();
    $requestedId = $query['user_id'] ?? $body['user_id'] ?? null;
    if ($requestedId !== null && $requestedId !== '' && (int) $requestedId !== $userId) {
        throw new PortalDataException('You cannot access another student account.', 403);
    }
    $number = $query['student_number'] ?? $body['student_number'] ?? null;
    if ($number !== null && $number !== '') {
        $owner = db_row('SELECT user_id FROM users WHERE student_number = ? LIMIT 1', [(string) $number]);
        if (!$owner || (int) $owner['user_id'] !== $userId) {
            throw new PortalDataException('You cannot access another student account.', 403);
        }
    }
    return $userId;
}

function portal_registration_data(int $userId): array
{
    $term = portal_active_term();
    $enrollment = portal_latest_enrollment($userId);
    $programmeId = $enrollment['programme_id'] ?? null;
    if (!$programmeId) {
        $application = portal_latest_application($userId);
        $programmeId = $application['program_id'] ?? null;
    }
    $units = [];
    $registrations = [];
    if ($term && $programmeId) {
        $units = db_rows(
            'SELECT u.id, u.code, u.name, u.credit_units, u.is_core, u.description
             FROM course_units u JOIN unit_terms ut ON ut.unit_id = u.id
             WHERE u.programme_id = ? AND ut.term_id = ?
             ORDER BY u.is_core DESC, u.code',
            [$programmeId, $term['id']]
        );
        foreach ($units as &$unit) {
            $unit['prerequisites'] = db_rows(
                'SELECT pre.id, pre.code, pre.name
                 FROM unit_prerequisites up JOIN course_units pre ON pre.id = up.prerequisite_unit_id
                 WHERE up.unit_id = ? ORDER BY pre.code',
                [$unit['id']]
            );
        }
        unset($unit);
        $registrations = db_rows(
            'SELECT r.id, r.unit_id, r.term_id, r.status, u.code AS unit_code,
                    u.name AS unit_name, u.credit_units, u.is_core
             FROM registrations r JOIN course_units u ON u.id = r.unit_id
             WHERE r.student_id = ? AND r.term_id = ? ORDER BY u.code',
            [$userId, $term['id']]
        );
    }
    return [
        'term' => $term,
        'enrollment' => $enrollment,
        'payment' => $enrollment ? ['status' => $enrollment['payment_status'] ?: 'unpaid'] : null,
        'registration_open' => $term
            ? portal_is_window_open($term['registration_open_at'], $term['registration_close_at'])
            : false,
        'available_units' => $units,
        'registrations' => $registrations,
    ];
}
