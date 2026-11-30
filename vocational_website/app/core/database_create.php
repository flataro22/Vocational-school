<?php
declare(strict_types=1);

function portal_create(string $path, array $payload, bool $admin = false): array
{
    $parts = parse_url('/' . ltrim($path, '/'));
    $route = trim((string) ($parts['path'] ?? ''), '/');
    parse_str((string) ($parts['query'] ?? ''), $query);
    if ($admin) {
        portal_assert_admin();
    }

    if ($route === 'apply') {
        $userId = portal_require_student_scope([], $payload);
        $programId = filter_var($payload['program_id'] ?? null, FILTER_VALIDATE_INT);
        $qualification = trim((string) ($payload['entry_qualification'] ?? ''));
        if (!$programId || $qualification === '') {
            throw new PortalDataException('Programme and entry qualification are required.');
        }
        $intake = db_row(
            "SELECT i.id, pi.capacity FROM intakes i
             JOIN programme_intakes pi ON pi.intake_id = i.id
             JOIN vocational_programs p ON p.program_id = pi.programme_id
             WHERE i.is_active = 1 AND pi.is_open = 1 AND p.is_active = 1
               AND pi.programme_id = ? AND i.admission_open_at <= NOW() AND i.admission_close_at >= NOW()
             ORDER BY i.id DESC LIMIT 1",
            [$programId]
        );
        if (!$intake) {
            throw new PortalDataException('This programme is not open for applications.', 403);
        }
        $notes = trim((string) ($payload['special_notes'] ?? ''));
        $statement = database_connection()->prepare(
            "INSERT INTO applications (applicant_id, program_id, intake_id, entry_qualification, special_notes, status, review_notes, application_date, submitted_at)
             VALUES (?, ?, ?, ?, ?, 'submitted', ?, NOW(), NOW())"
        );
        $statement->execute([$userId, $programId, $intake['id'], $qualification, $notes ?: null, $notes ?: $qualification]);
        return ['application_id' => (int) database_connection()->lastInsertId(), 'message' => 'Application submitted.'];
    }
    if ($route === 'enrollments/confirm') {
        $userId = portal_require_student_scope($query, $payload);
        $documents = $payload['documents'] ?? [];
        $types = ['national_id', 'certificate', 'photo'];
        if (empty($payload['terms_accepted']) || !is_array($documents)) {
            throw new PortalDataException('Accept the enrollment terms and upload all three required documents.');
        }
        $byType = [];
        foreach ($documents as $document) {
            $type = (string) ($document['document_type'] ?? '');
            $dataUri = (string) ($document['file_uri'] ?? '');
            if (!in_array($type, $types, true) || !preg_match('#^data:image/(jpeg|png|webp);base64,#', $dataUri)) {
                throw new PortalDataException('Documents must be JPEG, PNG, or WebP images.');
            }
            $binary = base64_decode(substr($dataUri, strpos($dataUri, ',') + 1), true);
            if ($binary === false || strlen($binary) > 5 * 1024 * 1024) {
                throw new PortalDataException('Each document must be under 5 MB.');
            }
            $byType[$type] = $dataUri;
        }
        foreach ($types as $type) {
            if (empty($byType[$type])) {
                throw new PortalDataException('Upload all three required enrollment documents.');
            }
        }
        $application = portal_latest_application($userId);
        if (!$application || $application['status'] !== 'accepted') {
            throw new PortalDataException('An accepted application is required.', 403);
        }
        $intake = db_row('SELECT * FROM intakes WHERE id = ? AND is_active = 1', [$application['intake_id']]);
        if (!$intake || !portal_is_window_open($intake['enrollment_open_at'], $intake['enrollment_close_at'])) {
            throw new PortalDataException('The enrollment window is not open.', 403);
        }
        $existing = portal_latest_enrollment($userId);
        if ($existing && $existing['status'] === 'confirmed') {
            return ['student_number' => $existing['student_number'], 'message' => 'Enrollment is already confirmed.'];
        }
        if ($existing && $existing['status'] === 'pending') {
            throw new PortalDataException('Your enrollment is awaiting administrator confirmation.', 409);
        }
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            $user = db_row('SELECT student_number FROM users WHERE user_id = ? FOR UPDATE', [$userId]);
            $studentNumber = $user['student_number'] ?: portal_new_student_number($pdo);
            if (!$user['student_number']) {
                db_execute('UPDATE users SET student_number = ? WHERE user_id = ?', [$studentNumber, $userId]);
            }
            $settings = db_row("SELECT setting_value FROM system_settings WHERE setting_key = 'academic_term' LIMIT 1");
            $insert = $pdo->prepare(
                "INSERT INTO enrollments (student_id, user_id, application_id, programme_id, intake_id, student_number, schedule_id, enrollment_date, academic_term, status)
                 VALUES (?, ?, ?, ?, ?, ?, NULL, CURDATE(), ?, 'pending')"
            );
            $insert->execute([$userId, $userId, $application['id'], $application['program_id'], $application['intake_id'], $studentNumber, $settings['setting_value'] ?? 'Semester 1']);
            $enrollmentId = (int) $pdo->lastInsertId();
            $documentInsert = $pdo->prepare(
                'INSERT INTO enrollment_documents (enrollment_id, document_type, file_uri) VALUES (?, ?, ?)'
            );
            foreach ($byType as $type => $uri) {
                $documentInsert->execute([$enrollmentId, $type, $uri]);
            }
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        return ['student_number' => $studentNumber, 'message' => 'Enrollment submitted for confirmation.'];
    }
    if ($route === 'registrations') {
        $userId = portal_require_student_scope($query, $payload);
        $termId = filter_var($payload['term_id'] ?? $query['term_id'] ?? null, FILTER_VALIDATE_INT);
        $unitIds = array_values(array_unique(array_filter(array_map(
            static fn ($value) => filter_var($value, FILTER_VALIDATE_INT),
            is_array($payload['unit_ids'] ?? null) ? $payload['unit_ids'] : []
        ))));
        if (!$termId || !$unitIds) {
            throw new PortalDataException('Select a term and at least one valid unit.');
        }
        $term = db_row('SELECT * FROM terms WHERE id = ? AND is_active = 1', [$termId]);
        if (!$term || !portal_is_window_open($term['registration_open_at'], $term['registration_close_at'])) {
            throw new PortalDataException('The registration window is not open.', 403);
        }
        $enrollment = portal_latest_enrollment($userId);
        if (!$enrollment || $enrollment['status'] !== 'confirmed') {
            throw new PortalDataException('Confirmed enrollment is required.', 403);
        }
        if (($enrollment['payment_status'] ?? 'unpaid') !== 'cleared') {
            throw new PortalDataException('Payment clearance is required before registration.', 403);
        }
        $units = db_rows(
            'SELECT u.id, u.code, u.credit_units, u.is_core FROM course_units u
             JOIN unit_terms ut ON ut.unit_id = u.id
             WHERE u.programme_id = ? AND ut.term_id = ? AND u.id IN (' . implode(',', array_fill(0, count($unitIds), '?')) . ')',
            array_merge([$enrollment['programme_id'], $termId], $unitIds)
        );
        if (count($units) !== count($unitIds)) {
            throw new PortalDataException('One or more selected units are unavailable for your programme and term.');
        }
        $core = db_rows(
            'SELECT u.id FROM course_units u JOIN unit_terms ut ON ut.unit_id = u.id
             WHERE u.programme_id = ? AND ut.term_id = ? AND u.is_core = 1',
            [$enrollment['programme_id'], $termId]
        );
        foreach ($core as $required) {
            if (!in_array((int) $required['id'], $unitIds, true)) {
                throw new PortalDataException('All core units must be included.');
            }
        }
        $credits = array_sum(array_map(static fn ($unit) => (int) $unit['credit_units'], $units));
        if ($credits < (int) $term['min_credits'] || $credits > (int) $term['max_credits']) {
            throw new PortalDataException("Selected credits must be between {$term['min_credits']} and {$term['max_credits']}.");
        }
        $prerequisites = db_rows(
            'SELECT u.code AS unit_code, pre.code AS prerequisite_code
             FROM unit_prerequisites up
             JOIN course_units u ON u.id = up.unit_id
             JOIN course_units pre ON pre.id = up.prerequisite_unit_id
             WHERE up.unit_id IN (' . implode(',', array_fill(0, count($unitIds), '?')) . ')',
            $unitIds
        );
        if ($prerequisites) {
            $passed = db_rows(
                "SELECT DISTINCT pc.course_code AS code
                 FROM student_grades g
                 JOIN enrollments e ON e.enrollment_id = g.enrollment_id
                 JOIN course_schedules s ON s.schedule_id = e.schedule_id
                 JOIN program_courses pc ON pc.course_id = s.course_id
                 WHERE e.student_id = ? AND LOWER(g.final_competency_status) IN ('competent', 'passed', 'pass')",
                [$userId]
            );
            $passedCodes = array_column($passed, 'code');
            $missing = array_values(array_filter(
                $prerequisites,
                static fn ($item) => !in_array($item['prerequisite_code'], $passedCodes, true)
            ));
            if ($missing) {
                $codes = array_unique(array_column($missing, 'prerequisite_code'));
                throw new PortalDataException('Missing prerequisite: ' . implode(', ', $codes));
            }
        }
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            $insert = $pdo->prepare(
                "INSERT INTO registrations (student_id, term_id, unit_id, status)
                 VALUES (?, ?, ?, 'registered')
                 ON DUPLICATE KEY UPDATE status = 'registered', registered_at = CURRENT_TIMESTAMP, dropped_at = NULL"
            );
            foreach ($unitIds as $unitId) {
                $insert->execute([$userId, $termId, $unitId]);
            }
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        return ['message' => 'Registration saved.', 'unit_ids' => $unitIds, 'total_credits' => $credits];
    }
    if ($route === 'change-password') {
        $userId = portal_require_student_scope([], $payload);
        $old = (string) ($payload['old_password'] ?? '');
        $new = (string) ($payload['new_password'] ?? '');
        if ($old === '' || strlen($new) < 8) {
            throw new PortalDataException('Provide the current password and a new password of at least 8 characters.');
        }
        $user = db_row('SELECT password_hash, password_salt FROM users WHERE user_id = ?', [$userId]);
        if (!$user || !hash_equals((string) $user['password_hash'], hash('sha256', $old . (string) $user['password_salt']))) {
            throw new PortalDataException('Current password is incorrect.', 400);
        }
        db_execute(
            'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE user_id = ?',
            [hash('sha256', $new . (string) $user['password_salt']), $userId]
        );
        return ['message' => 'Password updated successfully.'];
    }
    if ($route === 'admin/students') {
        portal_assert_admin();
        portal_ensure_programme_interest_schema();
        $name = trim((string) ($payload['full_name'] ?? ''));
        $email = trim((string) ($payload['email'] ?? ''));
        $phone = trim((string) ($payload['phone'] ?? ''));
        $password = (string) ($payload['default_password'] ?? '');
        $role = (string) ($payload['role'] ?? 'Applicant');
        $programmeId = filter_var($payload['programme_of_interest'] ?? null, FILTER_VALIDATE_INT);
        $programme = $programmeId
            ? db_row('SELECT program_id, program_name FROM vocational_programs WHERE program_id = ? AND is_active = 1', [$programmeId])
            : null;
        if ($name === '' || strlen($name) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL)
            || strlen($email) > 100 || $phone === '' || strlen($phone) > 20 || strlen($password) < 8
            || !in_array($role, ['Applicant', 'Student'], true) || !$programme) {
            throw new PortalDataException('Enter the account details, choose a programme of interest, and use a password of at least 8 characters.');
        }
        $salt = bin2hex(random_bytes(16));
        $studentNumber = portal_new_student_number(database_connection());
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            $statement = $pdo->prepare(
                "INSERT INTO users (student_number, full_name, email, phone_number, password_hash, password_salt, role, must_change_password,
                                    date_of_birth, gender, nationality, residential_address, previous_school, highest_qualification)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)"
            );
            $statement->execute([
                $studentNumber, $name, strtolower($email), $phone, hash('sha256', $password . $salt), $salt, $role,
                $payload['date_of_birth'] ?? null, $payload['gender'] ?? null, $payload['nationality'] ?? null,
                $payload['residential_address'] ?? null, $payload['previous_school'] ?? null, $payload['highest_qualification'] ?? null,
            ]);
            $userId = (int) $pdo->lastInsertId();
            db_execute(
                'INSERT INTO student_programme_interests (user_id, programme_id) VALUES (?, ?)',
                [$userId, $programmeId]
            );
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if ($exception instanceof PDOException && (string) $exception->getCode() === '23000') {
                throw new PortalDataException('That email address is already assigned to another account.', 409);
            }
            throw $exception;
        }
        return [
            'student_number' => $studentNumber,
            'programme_of_interest' => (string) $programme['program_name'],
            'message' => 'Student account created with the selected programme of interest.',
        ];
    }
    if ($route === 'admin/enrollments') {
        portal_assert_admin();
        $userId = filter_var($payload['user_id'] ?? null, FILTER_VALIDATE_INT);
        $programmeId = filter_var($payload['programme_id'] ?? null, FILTER_VALIDATE_INT);
        $intakeId = filter_var($payload['intake_id'] ?? null, FILTER_VALIDATE_INT);
        if (!$userId || !$programmeId || !$intakeId) {
            throw new PortalDataException('Choose a student, programme and intake.');
        }
        $user = db_row(
            "SELECT user_id, student_number FROM users WHERE user_id = ? AND role IN ('Applicant', 'Student')",
            [$userId]
        );
        $programme = db_row(
            'SELECT program_id FROM vocational_programs WHERE program_id = ? AND is_active = 1',
            [$programmeId]
        );
        $intake = db_row(
            'SELECT id FROM intakes WHERE id = ? AND is_active = 1',
            [$intakeId]
        );
        $programmeIntake = db_row(
            'SELECT is_open FROM programme_intakes WHERE programme_id = ? AND intake_id = ?',
            [$programmeId, $intakeId]
        );
        if (!$user || !$programme || !$intake || !$programmeIntake || !(bool) $programmeIntake['is_open']) {
            throw new PortalDataException('That student, published programme or open intake is no longer available.');
        }
        $existing = db_row(
            "SELECT enrollment_id FROM enrollments
             WHERE (student_id = ? OR user_id = ?) AND LOWER(status) IN ('pending', 'confirmed', 'enrolled')
             ORDER BY enrollment_id DESC LIMIT 1",
            [$userId, $userId]
        );
        if ($existing) {
            throw new PortalDataException('This student already has a pending or confirmed enrollment. Update the existing enrollment instead.');
        }
        $studentNumber = (string) ($user['student_number'] ?: portal_new_student_number(database_connection()));
        $activeTerm = portal_active_term();
        $academicTerm = substr((string) ($activeTerm['name'] ?? 'Enrollment'), 0, 30);
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            db_execute(
                "UPDATE users SET student_number = ?, role = 'Student' WHERE user_id = ?",
                [$studentNumber, $userId]
            );
            $statement = $pdo->prepare(
                "INSERT INTO enrollments
                (student_id, user_id, application_id, programme_id, intake_id, student_number,
                 schedule_id, enrollment_date, academic_term, status, confirmed_at, payment_status)
             VALUES (?, ?, NULL, ?, ?, ?, NULL, CURDATE(), ?, 'confirmed', NOW(), 'unpaid')"
            );
            $statement->execute([
                $userId, $userId, $programmeId, $intakeId, $studentNumber, $academicTerm,
            ]);
            $enrollmentId = (int) $pdo->lastInsertId();
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
        return [
            'id' => $enrollmentId,
            'student_number' => $studentNumber,
            'message' => 'Student enrolled in the selected programme. Record tuition clearance before unit registration.',
        ];
    }
    if ($route === 'admin/programs') {
        portal_assert_admin();
        $code = strtoupper(trim((string) ($payload['program_code'] ?? '')));
        $name = trim((string) ($payload['program_name'] ?? ''));
        $category = trim((string) ($payload['category'] ?? 'General'));
        $duration = filter_var($payload['duration_months'] ?? null, FILTER_VALIDATE_INT);
        $fee = trim((string) ($payload['tuition_fee'] ?? ''));
        if ($code === '' || $name === '' || $duration === false || $duration < 1
            || !is_numeric($fee) || (float) $fee < 0) {
            throw new PortalDataException('Programme code, name, duration and fee are required.');
        }
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            $nextOrder = (int) (db_row('SELECT COALESCE(MAX(display_order), 0) + 1 AS next_order FROM vocational_programs')['next_order'] ?? 1);
            $statement = $pdo->prepare(
                'INSERT INTO vocational_programs (program_code, program_name, description, duration_months,
                                                  tuition_fee, category, is_active, display_order)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $statement->execute([
                $code, $name, trim((string) ($payload['description'] ?? '')) ?: null, $duration,
                (float) $fee, $category, !empty($payload['is_active']) ? 1 : 0, $nextOrder,
            ]);
            $programId = (int) $pdo->lastInsertId();
            if (!empty($payload['is_active'])) {
                db_execute(
                    'INSERT IGNORE INTO programme_intakes (programme_id, intake_id)
                     SELECT ?, id FROM intakes WHERE is_active = 1',
                    [$programId]
                );
            }
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        return ['message' => 'Programme created.'];
    }
    if ($route === 'admin/announcements') {
        portal_assert_admin();
        $title = trim((string) ($payload['title'] ?? ''));
        $body = trim((string) ($payload['body'] ?? ''));
        $audience = (string) ($payload['audience'] ?? 'all');
        if ($title === '' || $body === '' || !in_array($audience, ['all', 'applicants', 'students', 'programme'], true)) {
            throw new PortalDataException('Provide a title, body, and valid audience.');
        }
        $programmeId = filter_var($payload['programme_id'] ?? null, FILTER_VALIDATE_INT) ?: null;
        if ($audience === 'programme' && !$programmeId) {
            throw new PortalDataException('A programme audience requires a programme.');
        }
        db_execute(
            'INSERT INTO announcements (title, body, audience, programme_id, created_by) VALUES (?, ?, ?, ?, ?)',
            [$title, $body, $audience, $programmeId, portal_assert_admin()]
        );
        return [
            'id' => (int) database_connection()->lastInsertId(),
            'message' => 'Announcement published.',
        ];
    }
    if ($route === 'academic-years') {
        $name = trim((string) ($payload['name'] ?? ''));
        $start = (string) ($payload['start_date'] ?? '');
        $end = (string) ($payload['end_date'] ?? '');
        if ($name === '' || !$start || !$end || strtotime($start) === false || strtotime($end) === false || strtotime($start) > strtotime($end)) {
            throw new PortalDataException('Provide an academic year name and valid start/end dates.');
        }
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            if (!empty($payload['is_active'])) {
                db_execute('UPDATE academic_years SET is_active = 0');
            }
            db_execute(
                'INSERT INTO academic_years (name, start_date, end_date, is_active) VALUES (?, ?, ?, ?)',
                [$name, $start, $end, !empty($payload['is_active']) ? 1 : 0]
            );
            $yearId = (int) $pdo->lastInsertId();
            if (!empty($payload['is_active'])) {
                db_execute('UPDATE intakes SET is_active = 0 WHERE academic_year_id <> ?', [$yearId]);
                db_execute('UPDATE terms SET is_active = 0 WHERE academic_year_id <> ?', [$yearId]);
            }
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        return ['message' => 'Academic year created.'];
    }
    if ($route === 'intakes') {
        $name = trim((string) ($payload['name'] ?? ''));
        $yearId = filter_var($payload['academic_year_id'] ?? null, FILTER_VALIDATE_INT);
        $active = !empty($payload['is_active']);
        if ($name === '' || !$yearId || !db_row('SELECT id FROM academic_years WHERE id = ?', [$yearId])) {
            throw new PortalDataException('Intake name and academic year are required.');
        }
        foreach (['admission_open_at', 'admission_close_at', 'enrollment_open_at', 'enrollment_close_at'] as $dateField) {
            $dateValue = trim((string) ($payload[$dateField] ?? ''));
            if ($dateValue !== '' && !DateTimeImmutable::createFromFormat('Y-m-d\TH:i', $dateValue)) {
                throw new PortalDataException('Enter valid admission and enrollment dates.');
            }
        }
        foreach ([['admission_open_at', 'admission_close_at'], ['enrollment_open_at', 'enrollment_close_at']] as [$openField, $closeField]) {
            $openValue = trim((string) ($payload[$openField] ?? ''));
            $closeValue = trim((string) ($payload[$closeField] ?? ''));
            if ($openValue !== '' && $closeValue !== '' && $openValue > $closeValue) {
                throw new PortalDataException('Each intake closing time must be after its opening time.');
            }
        }
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            if ($active) {
                db_execute('UPDATE intakes SET is_active = 0');
                db_execute('UPDATE academic_years SET is_active = 0');
                db_execute('UPDATE academic_years SET is_active = 1 WHERE id = ?', [$yearId]);
                db_execute('UPDATE terms SET is_active = 0 WHERE academic_year_id <> ?', [$yearId]);
            }
            $insert = $pdo->prepare(
                'INSERT INTO intakes (name, academic_year_id, admission_open_at, admission_close_at,
                                      enrollment_open_at, enrollment_close_at, is_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $insert->execute([
                $name,
                $yearId,
                portal_datetime($payload['admission_open_at'] ?? null),
                portal_datetime($payload['admission_close_at'] ?? null),
                portal_datetime($payload['enrollment_open_at'] ?? null),
                portal_datetime($payload['enrollment_close_at'] ?? null),
                $active ? 1 : 0,
            ]);
            $intakeId = (int) $pdo->lastInsertId();
            db_execute(
                'INSERT IGNORE INTO programme_intakes (programme_id, intake_id)
                 SELECT program_id, ? FROM vocational_programs',
                [$intakeId]
            );
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        return ['message' => 'Intake created.'];
    }
    if ($route === 'terms') {
        $name = trim((string) ($payload['name'] ?? ''));
        $yearId = filter_var($payload['academic_year_id'] ?? null, FILTER_VALIDATE_INT);
        $minimum = filter_var($payload['min_credits'] ?? 9, FILTER_VALIDATE_INT);
        $maximum = filter_var($payload['max_credits'] ?? 21, FILTER_VALIDATE_INT);
        $year = $yearId ? db_row('SELECT id FROM academic_years WHERE id = ?', [$yearId]) : null;
        if ($name === '' || !$year || $minimum === false || $maximum === false || $minimum < 0 || $maximum < $minimum) {
            throw new PortalDataException('Provide a term name, academic year and valid credit limits.');
        }
        $startDate = trim((string) ($payload['start_date'] ?? ''));
        $endDate = trim((string) ($payload['end_date'] ?? ''));
        foreach ([$startDate, $endDate] as $dateValue) {
            if ($dateValue !== '') {
                $date = DateTimeImmutable::createFromFormat('!Y-m-d', $dateValue);
                $dateErrors = DateTimeImmutable::getLastErrors();
                if (!$date || ($dateErrors !== false
                    && ($dateErrors['warning_count'] > 0 || $dateErrors['error_count'] > 0))
                    || $date->format('Y-m-d') !== $dateValue) {
                    throw new PortalDataException('Enter valid term start and end dates.');
                }
            }
        }
        if ($startDate !== '' && $endDate !== '' && $startDate > $endDate) {
            throw new PortalDataException('Term end date must be on or after its start date.');
        }
        $registrationOpen = trim((string) ($payload['registration_open_at'] ?? ''));
        $registrationClose = trim((string) ($payload['registration_close_at'] ?? ''));
        if ($registrationOpen !== '' && $registrationClose !== '' && $registrationOpen > $registrationClose) {
            throw new PortalDataException('Registration closing time must be after its opening time.');
        }
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            if (!empty($payload['is_active'])) {
                db_execute('UPDATE terms SET is_active = 0');
                db_execute('UPDATE academic_years SET is_active = 0');
                db_execute('UPDATE academic_years SET is_active = 1 WHERE id = ?', [$yearId]);
                db_execute('UPDATE intakes SET is_active = 0 WHERE academic_year_id <> ?', [$yearId]);
            }
            db_execute(
                'INSERT INTO terms (name, academic_year_id, start_date, end_date, registration_open_at,
                                    registration_close_at, late_registration_close_at, min_credits, max_credits, is_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $name, $yearId, $startDate ?: null, $endDate ?: null,
                    portal_datetime($payload['registration_open_at'] ?? null),
                    portal_datetime($payload['registration_close_at'] ?? null),
                    portal_datetime($payload['late_registration_close_at'] ?? null),
                    $minimum, $maximum, !empty($payload['is_active']) ? 1 : 0,
                ]
            );
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
        return ['message' => 'Term created.'];
    }
    if ($route === 'admin/course-units') {
        portal_assert_admin();
        $programmeId = filter_var($payload['programme_id'] ?? null, FILTER_VALIDATE_INT);
        $termId = filter_var($payload['term_id'] ?? null, FILTER_VALIDATE_INT);
        $code = strtoupper(trim((string) ($payload['code'] ?? '')));
        $name = trim((string) ($payload['name'] ?? ''));
        $credits = filter_var($payload['credit_units'] ?? 3, FILTER_VALIDATE_INT);
        if (!$programmeId || !$termId || $code === '' || $name === '' || $credits === false || $credits < 1) {
            throw new PortalDataException('Programme, term, unit code, name and positive credits are required.');
        }
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            $statement = $pdo->prepare(
                'INSERT INTO course_units (programme_id, code, name, description, credit_units, is_core)
                 VALUES (?, ?, ?, ?, ?, ?)'
            );
            $statement->execute([
                $programmeId, $code, $name, trim((string) ($payload['description'] ?? '')) ?: null,
                $credits, !empty($payload['is_core']) ? 1 : 0,
            ]);
            db_execute('INSERT INTO unit_terms (unit_id, term_id) VALUES (?, ?)', [(int) $pdo->lastInsertId(), $termId]);
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        return ['message' => 'Course unit created and assigned to the term.'];
    }
    throw new PortalDataException('This action is not available.', 404);
}
