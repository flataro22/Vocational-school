<?php
declare(strict_types=1);

function portal_read(string $path, bool $admin = false): array
{
    $parts = parse_url('/' . ltrim($path, '/'));
    $route = trim((string) ($parts['path'] ?? ''), '/');
    parse_str((string) ($parts['query'] ?? ''), $query);

    if ($admin) {
        portal_assert_admin();
    }
    if ($route === 'student-dashboard') {
        $userId = portal_require_student_scope($query);
        $student = db_row(
            'SELECT user_id, student_number, full_name, email, phone_number, role, date_of_birth,
                    gender, nationality, national_id, residential_address, emergency_contact_name,
                    (profile_photo_data IS NOT NULL AND profile_photo_data <> \'\') AS has_profile_photo,
                    emergency_contact_relationship, emergency_contact_phone, previous_school, highest_qualification
             FROM users WHERE user_id = ? LIMIT 1',
            [$userId]
        );
        if (!$student) {
            throw new PortalDataException('Student not found.', 404);
        }
        $application = portal_latest_application($userId);
        $enrollment = portal_latest_enrollment($userId);
        $term = portal_active_term();
        $programmeId = $enrollment['programme_id'] ?? $application['program_id'] ?? null;
        $program = $programmeId ? db_row(
            'SELECT program_name AS name, program_code, tuition_fee FROM vocational_programs WHERE program_id = ?',
            [$programmeId]
        ) : null;
        $registered = $term ? db_row(
            "SELECT COUNT(*) AS count FROM registrations WHERE student_id = ? AND term_id = ? AND status = 'registered'",
            [$userId, $term['id']]
        ) : ['count' => 0];
        $student['program_name'] = $program['name'] ?? null;
        $student['program_fee'] = $program['tuition_fee'] ?? null;
        $student['academic_year'] = $term['academic_year_name'] ?? null;
        $student['current_term'] = $term['name'] ?? null;
        return [
            'student' => $student,
            'application' => $application,
            'enrollment' => $enrollment,
            'active_term' => $term,
            'program_name' => $program['name'] ?? 'Not assigned',
            'program_code' => $program['program_code'] ?? null,
            'program_fee' => $program['tuition_fee'] ?? null,
            'academic_year' => $term['academic_year_name'] ?? 'Not set',
            'current_term' => $term['name'] ?? 'Not set',
            'registration_open' => $term ? portal_is_window_open($term['registration_open_at'], $term['registration_close_at']) : false,
            'payment_status' => $enrollment['payment_status'] ?? 'unpaid',
            'credits_registered' => (int) ($registered['count'] ?? 0),
        ];
    }
    if ($route === 'applications/my') {
        $userId = portal_require_student_scope($query);
        return ['application' => portal_latest_application($userId), 'enrollment' => portal_latest_enrollment($userId)];
    }
    if ($route === 'enrollments/my') {
        $userId = portal_require_student_scope($query);
        $application = portal_latest_application($userId);
        $enrollment = portal_latest_enrollment($userId);
        if ($enrollment) {
            $enrollment['documents'] = db_rows(
                'SELECT document_type, file_uri FROM enrollment_documents WHERE enrollment_id = ?',
                [$enrollment['id']]
            );
        }
        $intakeId = $enrollment['intake_id'] ?? $application['intake_id'] ?? null;
        $intake = $intakeId ? db_row('SELECT * FROM intakes WHERE id = ?', [$intakeId]) : null;
        $programme = $application ? [
            'id' => $application['program_id'],
            'name' => $application['programme_name'],
            'code' => $application['programme_code'],
        ] : ($enrollment ? [
            'id' => $enrollment['programme_id'],
            'name' => $enrollment['programme_name'],
            'code' => db_row(
                'SELECT program_code FROM vocational_programs WHERE program_id = ?',
                [$enrollment['programme_id']]
            )['program_code'] ?? null,
        ] : null);
        $user = db_row('SELECT student_number FROM users WHERE user_id = ?', [$userId]);
        return ['application' => $application, 'enrollment' => $enrollment, 'intake' => $intake, 'programme' => $programme, 'student_number' => $user['student_number'] ?? null];
    }
    if ($route === 'registrations/my') {
        return portal_registration_data(portal_require_student_scope($query));
    }
    if ($route === 'enrollments/permit') {
        $userId = portal_require_student_scope($query);
        $enrollment = portal_latest_enrollment($userId);
        if (!$enrollment || $enrollment['status'] !== 'confirmed') {
            throw new PortalDataException('A confirmed enrollment is required to print this permit.', 403);
        }
        $student = db_row(
            'SELECT user_id, full_name, student_number FROM users WHERE user_id = ?',
            [$userId]
        );
        $programme = db_row(
            'SELECT program_code, program_name, tuition_fee FROM vocational_programs WHERE program_id = ?',
            [$enrollment['programme_id']]
        );
        $intake = $enrollment['intake_id']
            ? db_row('SELECT name FROM intakes WHERE id = ?', [$enrollment['intake_id']])
            : null;
        return [
            'student' => $student ?? [],
            'enrollment' => $enrollment,
            'programme' => $programme ?? [],
            'intake' => $intake ?? [],
            'term' => portal_active_term(),
        ];
    }
    if (preg_match('#^registrations/slip/(\d+)$#', $route, $match)) {
        $userId = portal_require_student_scope($query);
        $term = db_row('SELECT * FROM terms WHERE id = ?', [(int) $match[1]]);
        if (!$term) {
            throw new PortalDataException('Term not found.', 404);
        }
        $enrollment = portal_latest_enrollment($userId);
        if (!$enrollment || $enrollment['status'] !== 'confirmed'
            || ($enrollment['payment_status'] ?? 'unpaid') !== 'cleared') {
            throw new PortalDataException('A confirmed, tuition-cleared enrollment is required for a registration permit.', 403);
        }
        $student = db_row(
            'SELECT u.full_name, u.student_number, p.program_name AS programme_name
             FROM users u LEFT JOIN vocational_programs p ON p.program_id = ?
             WHERE u.user_id = ?',
            [$enrollment['programme_id'], $userId]
        );
        $units = db_rows(
            "SELECT r.id, u.code, u.name, u.credit_units FROM registrations r
             JOIN course_units u ON u.id = r.unit_id
             WHERE r.student_id = ? AND r.term_id = ? AND r.status = 'registered' ORDER BY u.code",
            [$userId, (int) $match[1]]
        );
        if (!$units) {
            throw new PortalDataException('Register units for this term before printing the registration permit.', 403);
        }
        return ['student' => $student ?? [], 'term' => $term, 'units' => $units];
    }
    if ($route === 'programs') {
        $intake = db_row(
            'SELECT i.id, i.name, i.admission_open_at, i.admission_close_at,
                    i.enrollment_open_at, i.enrollment_close_at, y.name AS academic_year
             FROM intakes i JOIN academic_years y ON y.id = i.academic_year_id
             WHERE i.is_active = 1 ORDER BY i.created_at DESC, i.id DESC LIMIT 1'
        );
        if (!$intake) {
            return ['programs' => [], 'intake' => null, 'registration_open' => false, 'enrollment_message' => 'No active intake is configured.'];
        }
        $programs = db_rows(
            'SELECT p.program_id AS id, p.program_name AS name, p.program_code AS code,
                    p.duration_months AS duration, "months" AS duration_unit,
                    p.tuition_fee AS fee, p.category, p.description, p.is_active AS is_published,
                    p.application_open_at, p.application_close_at
             FROM vocational_programs p JOIN programme_intakes pi ON pi.programme_id = p.program_id
             WHERE pi.intake_id = ? AND pi.is_open = 1 AND p.is_active = 1
             ORDER BY p.display_order, p.program_name',
            [$intake['id']]
        );
        return [
            'programs' => $programs,
            'intake' => $intake,
            'registration_open' => portal_is_window_open($intake['admission_open_at'], $intake['admission_close_at']),
            'academic_year' => $intake['academic_year'],
        ];
    }
    if ($route === 'announcements') {
        if ($admin) {
            return ['announcements' => db_rows('SELECT id, title, body, audience, programme_id, created_at FROM announcements ORDER BY created_at DESC, id DESC')];
        }
        $userId = portal_require_student_scope($query);
        $programme = portal_latest_enrollment($userId);
        $programmeId = $programme['programme_id'] ?? null;
        if (!$programmeId) {
            $application = portal_latest_application($userId);
            $programmeId = $application['program_id'] ?? null;
        }
        $user = db_row('SELECT role FROM users WHERE user_id = ?', [$userId]);
        $audience = strtolower((string) ($user['role'] ?? '')) === 'applicant' ? 'applicants' : 'students';
        return ['announcements' => db_rows(
            "SELECT id, title, body, audience, programme_id, created_at FROM announcements
             WHERE audience = 'all' OR audience = ? OR (audience = 'programme' AND programme_id = ?)
             ORDER BY created_at DESC, id DESC",
            [$audience, $programmeId]
        )];
    }
    if ($route === 'student-results') {
        return ['results' => portal_student_academic_results(portal_require_student_scope($query))];
    }
    if ($route === 'student-attendance') {
        $attendance = portal_student_attendance(portal_require_student_scope($query));
        $total = count($attendance);
        $attended = count(array_filter(
            $attendance,
            static fn (array $record): bool => in_array(strtolower((string) $record['status']), ['present', 'late'], true)
        ));
        return [
            'attendance' => $attendance,
            'attendance_summary' => [
                'total' => $total,
                'attended' => $attended,
                'rate' => $total > 0 ? round($attended / $total * 100, 1) : 0,
            ],
        ];
    }

    if (!$admin) {
        throw new PortalDataException('Please sign in to view this information.', 401);
    }
    if ($route === 'admin/dashboard') {
        $applications = db_row(
            "SELECT COUNT(*) AS applications,
                    SUM(LOWER(status) IN ('submitted', 'pending', 'under review', 'under_review')) AS pending,
                    SUM(LOWER(status) = 'accepted') AS accepted,
                    SUM(LOWER(status) = 'rejected') AS rejected FROM applications"
        ) ?? [];
        $enrollments = db_row(
            "SELECT SUM(LOWER(status) IN ('confirmed', 'enrolled')) AS enrolled,
                    SUM(payment_status = 'unpaid') AS unpaid FROM enrollments"
        ) ?? [];
        $registrations = db_row("SELECT COUNT(*) AS registrations FROM registrations WHERE status = 'registered'") ?? [];
        $intakes = db_row('SELECT COUNT(*) AS active_intakes FROM intakes WHERE is_active = 1') ?? [];
        $stats = array_map('intval', array_merge($applications, $enrollments, $registrations, $intakes));
        $windows = db_rows(
            "SELECT CONCAT('admission-', i.id) AS `key`, CONCAT(i.name, ' admissions') AS label,
                    i.admission_close_at AS closes_at, i.admission_open_at AS opens_at FROM intakes i WHERE i.is_active = 1
             UNION ALL
             SELECT CONCAT('enrollment-', i.id), CONCAT(i.name, ' enrollment'),
                    i.enrollment_close_at, i.enrollment_open_at FROM intakes i WHERE i.is_active = 1
             UNION ALL
             SELECT CONCAT('registration-', t.id), CONCAT(t.name, ' registration'),
                    t.registration_close_at, t.registration_open_at FROM terms t WHERE t.is_active = 1"
        );
        foreach ($windows as &$window) {
            $window['state'] = portal_is_window_open($window['opens_at'], $window['closes_at']) ? 'open' : 'closed';
            $window['subtitle'] = $window['closes_at'] ? 'Closes ' . $window['closes_at'] : 'Dates not scheduled';
        }
        unset($window);
        return ['stats' => $stats, 'windows' => $windows];
    }
    if ($route === 'admin/applications') {
        $statusFilter = trim((string) ($query['status'] ?? ''));
        $statusSql = $statusFilter !== '' ? ' WHERE a.status = ?' : '';
        return ['applications' => db_rows(
            'SELECT a.application_id AS id, a.applicant_id AS user_id, u.full_name AS applicant_name,
                    u.email, u.phone_number, a.entry_qualification, a.special_notes, a.status, a.remarks,
                    a.submitted_at, a.reviewed_at, p.program_name AS programme_name, i.name AS intake_name
             FROM applications a JOIN users u ON u.user_id = a.applicant_id
             LEFT JOIN vocational_programs p ON p.program_id = a.program_id
             LEFT JOIN intakes i ON i.id = a.intake_id' . $statusSql
                . ' ORDER BY a.submitted_at DESC, a.application_id DESC',
            $statusFilter !== '' ? [$statusFilter] : []
        )];
    }
    if ($route === 'admin/enrollments') {
        $rows = db_rows(
            'SELECT e.enrollment_id AS id, e.student_id AS user_id, e.application_id,
                    e.student_number, e.status, e.confirmed_at, e.payment_status, u.full_name,
                    COALESCE(p.program_name, vp.program_name) AS programme_name, i.name AS intake_name
             FROM enrollments e JOIN users u ON u.user_id = e.student_id
             LEFT JOIN vocational_programs p ON p.program_id = e.programme_id
             LEFT JOIN applications a ON a.application_id = e.application_id
             LEFT JOIN vocational_programs vp ON vp.program_id = a.program_id
             LEFT JOIN intakes i ON i.id = e.intake_id ORDER BY e.enrollment_id DESC'
        );
        foreach ($rows as &$row) {
            if (strtolower((string) $row['status']) === 'enrolled') {
                $row['status'] = 'confirmed';
            }
        }
        unset($row);
        return [
            'enrollments' => $rows,
            'enrollment_candidates' => db_rows(
                "SELECT u.user_id, u.student_number, u.full_name, u.email, u.role
                 FROM users u
                 WHERE u.role IN ('Applicant', 'Student')
                   AND NOT EXISTS (
                       SELECT 1 FROM enrollments e
                       WHERE (e.student_id = u.user_id OR e.user_id = u.user_id)
                         AND LOWER(e.status) IN ('pending', 'confirmed', 'enrolled')
                   )
                 ORDER BY u.full_name"
            ),
            'enrollment_programmes' => db_rows(
                'SELECT program_id, program_code, program_name
                 FROM vocational_programs WHERE is_active = 1 ORDER BY program_name'
            ),
            'enrollment_intakes' => db_rows(
                'SELECT DISTINCT i.id, i.name, y.name AS academic_year_name
                 FROM intakes i JOIN academic_years y ON y.id = i.academic_year_id
                 JOIN programme_intakes pi ON pi.intake_id = i.id AND pi.is_open = 1
                 WHERE i.is_active = 1 ORDER BY i.created_at DESC, i.id DESC'
            ),
        ];
    }
    if ($route === 'admin/students') {
        portal_ensure_programme_interest_schema();
        return [
            'students' => db_rows(
                "SELECT u.user_id, u.student_number, u.full_name, u.email, u.phone_number, u.role,
                        u.date_of_birth, u.gender, u.nationality, u.national_id, u.residential_address,
                        u.emergency_contact_name, u.emergency_contact_relationship, u.emergency_contact_phone,
                        u.previous_school, u.highest_qualification,
                        (u.profile_photo_data IS NOT NULL AND u.profile_photo_data <> '') AS has_profile_photo,
                        (SELECT COUNT(*) FROM applications a WHERE a.applicant_id = u.user_id) AS application_count,
                        (SELECT COUNT(*) FROM enrollments e WHERE e.student_id = u.user_id OR e.user_id = u.user_id) AS enrollment_count,
                        (SELECT COUNT(*) FROM enrollments e
                         WHERE (e.student_id = u.user_id OR e.user_id = u.user_id)
                           AND LOWER(e.status) IN ('pending', 'confirmed', 'enrolled')) AS active_enrollment_count,
                        (SELECT p.program_name FROM enrollments e
                         LEFT JOIN vocational_programs p ON p.program_id = e.programme_id
                         WHERE (e.student_id = u.user_id OR e.user_id = u.user_id)
                           AND LOWER(e.status) IN ('pending', 'confirmed', 'enrolled')
                         ORDER BY e.enrollment_id DESC LIMIT 1) AS active_programme_name,
                        interest.programme_id AS interested_programme_id,
                        interest_program.program_name AS interested_programme_name
                 FROM users u
                 LEFT JOIN student_programme_interests interest ON interest.user_id = u.user_id
                 LEFT JOIN vocational_programs interest_program ON interest_program.program_id = interest.programme_id
                 WHERE u.role IN ('Applicant', 'Student') ORDER BY u.full_name"
            ),
            'available_programmes' => db_rows(
                'SELECT program_id, program_code, program_name
                 FROM vocational_programs WHERE is_active = 1 ORDER BY program_name'
            ),
            'enrollment_options' => db_rows(
                'SELECT p.program_id, p.program_code, p.program_name, i.id AS intake_id,
                        i.name AS intake_name, y.name AS academic_year_name
                 FROM vocational_programs p
                 JOIN programme_intakes pi ON pi.programme_id = p.program_id AND pi.is_open = 1
                 JOIN intakes i ON i.id = pi.intake_id AND i.is_active = 1
                 JOIN academic_years y ON y.id = i.academic_year_id
                 WHERE p.is_active = 1
                 ORDER BY p.program_name, i.created_at DESC, i.id DESC'
            ),
        ];
    }
    if ($route === 'admin/programs') {
        return ['programs' => db_rows(
            'SELECT program_id, program_code, program_name, category, duration_months, tuition_fee,
                    description, application_open_at, application_close_at, is_active
             FROM vocational_programs ORDER BY display_order, program_name'
        )];
    }
    if ($route === 'admin/course-units') {
        return ['course_units' => db_rows(
            "SELECT u.id, p.program_code, p.program_name, u.code, u.name, u.description,
                    u.credit_units, u.is_core,
                    GROUP_CONCAT(DISTINCT t.name ORDER BY t.start_date SEPARATOR ', ') AS terms
             FROM course_units u JOIN vocational_programs p ON p.program_id = u.programme_id
             LEFT JOIN unit_terms ut ON ut.unit_id = u.id LEFT JOIN terms t ON t.id = ut.term_id
             GROUP BY u.id ORDER BY p.program_name, u.code"
        )];
    }
    if ($route === 'academic-years') {
        return ['academic_years' => db_rows('SELECT * FROM academic_years ORDER BY start_date DESC, id DESC')];
    }
    if ($route === 'intakes') {
        return ['intakes' => db_rows('SELECT i.*, y.name AS academic_year_name FROM intakes i JOIN academic_years y ON y.id = i.academic_year_id ORDER BY i.created_at DESC, i.id DESC')];
    }
    if ($route === 'terms') {
        return ['terms' => db_rows('SELECT t.*, y.name AS academic_year_name FROM terms t JOIN academic_years y ON y.id = t.academic_year_id ORDER BY t.start_date DESC, t.id DESC')];
    }
    if ($route === 'admin/registrations') {
        return ['registrations' => db_rows(
            'SELECT r.id, r.term_id, r.status, u.code AS unit_code, u.name AS unit_name,
                    u.credit_units, s.full_name, s.student_number
             FROM registrations r JOIN course_units u ON u.id = r.unit_id
             JOIN users s ON s.user_id = r.student_id ORDER BY r.term_id DESC, s.full_name, u.code'
        )];
    }
    if ($route === 'admin/results') {
        portal_ensure_feature_schema();
        return [
            'results' => db_rows(
                'SELECT g.grade_id, g.enrollment_id, g.course_unit_id, g.term_id,
                        g.practical_score, g.theory_score, g.final_competency_status,
                        u.student_number, u.full_name, e.academic_term,
                        cu.code AS unit_code, cu.name AS unit_name, t.name AS term_name
                 FROM student_grades g
                 JOIN enrollments e ON e.enrollment_id = g.enrollment_id
                 JOIN users u ON u.user_id = e.student_id
                 LEFT JOIN course_units cu ON cu.id = g.course_unit_id
                 LEFT JOIN terms t ON t.id = g.term_id
                 ORDER BY u.full_name, t.start_date DESC, cu.code'
            ),
            'result_enrollments' => db_rows(
                "SELECT e.enrollment_id, e.student_number, u.full_name, e.programme_id
                 FROM enrollments e JOIN users u ON u.user_id = e.student_id
                 WHERE LOWER(e.status) IN ('confirmed', 'enrolled')
                 ORDER BY u.full_name"
            ),
            'result_units' => db_rows(
                'SELECT u.id, u.programme_id, u.code, u.name, p.program_code
                 FROM course_units u JOIN vocational_programs p ON p.program_id = u.programme_id
                 ORDER BY p.program_name, u.code'
            ),
            'result_terms' => db_rows('SELECT id, name FROM terms ORDER BY start_date DESC, id DESC'),
        ];
    }
    if ($route === 'admin/attendance') {
        return [
            'attendance' => db_rows(
                'SELECT a.attendance_id, a.enrollment_id, a.date, a.status,
                        e.student_number, u.full_name, e.academic_term
                 FROM attendance_records a
                 JOIN enrollments e ON e.enrollment_id = a.enrollment_id
                 JOIN users u ON u.user_id = e.student_id
                 ORDER BY a.date DESC, u.full_name LIMIT 500'
            ),
            'attendance_enrollments' => db_rows(
                "SELECT e.enrollment_id, e.student_number, u.full_name, e.academic_term
                 FROM enrollments e JOIN users u ON u.user_id = e.student_id
                 WHERE LOWER(e.status) IN ('confirmed', 'enrolled')
                 ORDER BY u.full_name"
            ),
        ];
    }
    if ($route === 'admin/audit') {
        return ['audit_entries' => portal_audit_entries()];
    }
    if ($route === 'admin/reports') {
        return ['report_counts' => [
            'students' => (int) (db_row("SELECT COUNT(*) AS total FROM users WHERE role IN ('Applicant', 'Student')")['total'] ?? 0),
            'applications' => (int) (db_row('SELECT COUNT(*) AS total FROM applications')['total'] ?? 0),
            'enrollments' => (int) (db_row('SELECT COUNT(*) AS total FROM enrollments')['total'] ?? 0),
            'results' => (int) (db_row('SELECT COUNT(*) AS total FROM student_grades')['total'] ?? 0),
        ]];
    }
    if ($route === 'admin/email-delivery') {
        return ['failed_deliveries' => portal_failed_announcement_deliveries()];
    }
    if ($route === 'admin/settings') {
        return [
            'settings' => [
                'intakes' => db_rows(
                    'SELECT i.id, i.name, i.admission_open_at, i.admission_close_at,
                            i.enrollment_open_at, i.enrollment_close_at, i.is_active,
                            y.name AS academic_year_name
                     FROM intakes i JOIN academic_years y ON y.id = i.academic_year_id
                     ORDER BY i.is_active DESC, i.created_at DESC'
                ),
                'terms' => db_rows(
                    'SELECT t.id, t.name, t.registration_open_at, t.registration_close_at,
                            t.is_active, y.name AS academic_year_name
                     FROM terms t JOIN academic_years y ON y.id = t.academic_year_id
                     ORDER BY t.is_active DESC, t.start_date DESC'
                ),
            ],
        ];
    }
    throw new PortalDataException('This portal section is not available.', 404);
}
