<?php
declare(strict_types=1);

function portal_update(string $path, array $payload, bool $admin = false): array
{
    if (!$admin) {
        throw new PortalDataException('Administrator access is required.', 403);
    }
    $adminId = portal_assert_admin();
    if (preg_match('#^admin/students/(\d+)$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $studentId = (int) $match[1];
        $student = db_row(
            "SELECT user_id FROM users WHERE user_id = ? AND role IN ('Applicant', 'Student')",
            [$studentId]
        );
        if (!$student) {
            throw new PortalDataException('Student account was not found.', 404);
        }

        $name = trim((string) ($payload['full_name'] ?? ''));
        $email = strtolower(trim((string) ($payload['email'] ?? '')));
        $phone = trim((string) ($payload['phone_number'] ?? ''));
        $role = (string) ($payload['role'] ?? '');
        if ($name === '' || strlen($name) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL)
            || strlen($email) > 100 || $phone === '' || strlen($phone) > 20
            || !in_array($role, ['Applicant', 'Student'], true)) {
            throw new PortalDataException('Enter a name, valid email, phone number and student/applicant role.');
        }
        $dateOfBirth = trim((string) ($payload['date_of_birth'] ?? ''));
        if ($dateOfBirth !== '') {
            $birthDate = DateTimeImmutable::createFromFormat('!Y-m-d', $dateOfBirth);
            if (!$birthDate || $birthDate->format('Y-m-d') !== $dateOfBirth) {
                throw new PortalDataException('Enter a valid date of birth.');
            }
        }
        $photoData = array_key_exists('profile_photo_data', $payload)
            ? $payload['profile_photo_data']
            : null;

        $statement = database_connection()->prepare(
            'UPDATE users SET full_name = ?, email = ?, phone_number = ?, role = ?,
                    date_of_birth = ?, gender = ?, nationality = ?, national_id = ?,
                    residential_address = ?, emergency_contact_name = ?,
                    emergency_contact_relationship = ?, emergency_contact_phone = ?,
                    previous_school = ?, highest_qualification = ?,
                    profile_photo_data = COALESCE(?, profile_photo_data)
             WHERE user_id = ?'
        );
        try {
            $statement->execute([
                $name, $email, $phone, $role, $dateOfBirth ?: null,
                trim((string) ($payload['gender'] ?? '')) ?: null,
                trim((string) ($payload['nationality'] ?? '')) ?: null,
                trim((string) ($payload['national_id'] ?? '')) ?: null,
                trim((string) ($payload['residential_address'] ?? '')) ?: null,
                trim((string) ($payload['emergency_contact_name'] ?? '')) ?: null,
                trim((string) ($payload['emergency_contact_relationship'] ?? '')) ?: null,
                trim((string) ($payload['emergency_contact_phone'] ?? '')) ?: null,
                trim((string) ($payload['previous_school'] ?? '')) ?: null,
                trim((string) ($payload['highest_qualification'] ?? '')) ?: null,
                $photoData, $studentId,
            ]);
        } catch (PDOException $exception) {
            if ((string) $exception->getCode() === '23000') {
                throw new PortalDataException('That email address is already assigned to another account.', 409);
            }
            throw $exception;
        }
        return ['message' => 'Student record updated.'];
    }
    if (preg_match('#^admin/programs/(\d+)$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $programId = (int) $match[1];
        $code = strtoupper(trim((string) ($payload['program_code'] ?? '')));
        $name = trim((string) ($payload['program_name'] ?? ''));
        $category = trim((string) ($payload['category'] ?? ''));
        $duration = filter_var($payload['duration_months'] ?? null, FILTER_VALIDATE_INT);
        $fee = trim((string) ($payload['tuition_fee'] ?? ''));
        if ($code === '' || strlen($code) > 24 || $name === '' || strlen($name) > 180
            || $category === '' || strlen($category) > 80 || $duration === false || $duration < 1
            || !is_numeric($fee) || (float) $fee < 0) {
            throw new PortalDataException('Enter a programme code, name, category, positive duration and valid non-negative fee.');
        }
        if (!db_row('SELECT program_id FROM vocational_programs WHERE program_id = ?', [$programId])) {
            throw new PortalDataException('Programme was not found.', 404);
        }
        $active = !empty($payload['is_active']) ? 1 : 0;
        db_execute(
            'UPDATE vocational_programs
             SET program_code = ?, program_name = ?, category = ?, duration_months = ?,
                 tuition_fee = ?, description = ?, is_active = ?
             WHERE program_id = ?',
            [
                $code, $name, $category, $duration, (float) $fee,
                trim((string) ($payload['description'] ?? '')) ?: null, $active, $programId,
            ]
        );
        if ($active) {
            db_execute(
                'INSERT IGNORE INTO programme_intakes (programme_id, intake_id)
                 SELECT ?, id FROM intakes WHERE is_active = 1',
                [$programId]
            );
        }
        return ['message' => 'Programme details updated.'];
    }
    if (preg_match('#^admin/students/(\d+)/delete$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $studentId = (int) $match[1];
        $student = db_row(
            "SELECT user_id, full_name FROM users WHERE user_id = ? AND role IN ('Applicant', 'Student')",
            [$studentId]
        );
        if (!$student) {
            throw new PortalDataException('Student account was not found.', 404);
        }
        $history = db_row(
            'SELECT
                (SELECT COUNT(*) FROM applications WHERE applicant_id = ?) AS applications,
                (SELECT COUNT(*) FROM enrollments WHERE student_id = ? OR user_id = ?) AS enrollments,
                (SELECT COUNT(*) FROM registrations WHERE student_id = ?) AS registrations',
            [$studentId, $studentId, $studentId, $studentId]
        ) ?? [];
        if ((int) ($history['applications'] ?? 0) + (int) ($history['enrollments'] ?? 0)
            + (int) ($history['registrations'] ?? 0) > 0) {
            throw new PortalDataException(
                'This account has academic history and cannot be deleted without removing official records. Update the account instead.',
                409
            );
        }
        db_execute(
            "DELETE FROM users WHERE user_id = ? AND role IN ('Applicant', 'Student')",
            [$studentId]
        );
        return ['message' => 'Student account deleted.'];
    }
    if (preg_match('#^admin/applications/(\d+)/decision$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $decision = (string) ($payload['decision'] ?? '');
        if (!in_array($decision, ['accepted', 'rejected', 'waitlisted'], true)) {
            throw new PortalDataException('Decision must be accepted, rejected, or waitlisted.');
        }
        $changed = db_execute(
            "UPDATE applications SET status = ?, remarks = ?, review_notes = ?, reviewed_by = ?, reviewed_at = NOW()
             WHERE application_id = ? AND LOWER(status) IN ('submitted', 'pending', 'under review', 'under_review')",
            [$decision, $payload['remarks'] ?: null, $payload['remarks'] ?: null, $adminId, (int) $match[1]]
        );
        if (!$changed) {
            throw new PortalDataException('Application was not found or has already been decided.', 409);
        }
        return ['message' => "Application {$decision}."];
    }
    if (preg_match('#^admin/enrollments/(\d+)/payment$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $status = (string) ($payload['payment_status'] ?? '');
        if (!in_array($status, ['unpaid', 'partial', 'cleared'], true)) {
            throw new PortalDataException('Payment status must be unpaid, partial, or cleared.');
        }
        $enrollmentId = (int) $match[1];
        if (!db_row('SELECT enrollment_id FROM enrollments WHERE enrollment_id = ?', [$enrollmentId])) {
            throw new PortalDataException('Enrollment not found.', 404);
        }
        db_execute(
            "UPDATE enrollments SET payment_status = ?, payment_cleared_at = IF(? = 'cleared', NOW(), NULL), payment_cleared_by = ?
             WHERE enrollment_id = ?",
            [$status, $status, $status === 'cleared' ? $adminId : null, $enrollmentId]
        );
        return ['message' => 'Payment status updated.'];
    }
    if (preg_match('#^admin/enrollments/(\d+)/confirm$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $enrollment = db_row(
            'SELECT e.enrollment_id, e.student_id, e.student_number, u.student_number AS account_student_number
             FROM enrollments e JOIN users u ON u.user_id = e.student_id WHERE e.enrollment_id = ?',
            [(int) $match[1]]
        );
        if (!$enrollment) {
            throw new PortalDataException('Enrollment not found.', 404);
        }
        $studentNumber = $enrollment['student_number'] ?: $enrollment['account_student_number'] ?: portal_new_student_number(database_connection());
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            db_execute(
                "UPDATE enrollments SET status = 'confirmed', student_number = ?, confirmed_at = NOW() WHERE enrollment_id = ?",
                [$studentNumber, $enrollment['enrollment_id']]
            );
            db_execute(
                "UPDATE users SET student_number = ?, role = 'Student', must_change_password = 1 WHERE user_id = ?",
                [$studentNumber, $enrollment['student_id']]
            );
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        return ['student_number' => $studentNumber, 'message' => 'Enrollment confirmed.'];
    }
    if (preg_match('#^admin/programs/(\d+)/publication$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $active = !empty($payload['is_active']) ? 1 : 0;
        $exists = db_row('SELECT program_id FROM vocational_programs WHERE program_id = ?', [(int) $match[1]]);
        if (!$exists) {
            throw new PortalDataException('Programme not found.', 404);
        }
        db_execute('UPDATE vocational_programs SET is_active = ? WHERE program_id = ?', [$active, (int) $match[1]]);
        if ($active) {
            db_execute(
                'INSERT IGNORE INTO programme_intakes (programme_id, intake_id)
                 SELECT ?, id FROM intakes WHERE is_active = 1',
                [(int) $match[1]]
            );
        }
        return ['message' => $active ? 'Programme published.' : 'Programme unpublished.'];
    }
    if (preg_match('#^academic-years/(\d+)/activate$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            db_execute('UPDATE academic_years SET is_active = 0');
            $changed = db_execute('UPDATE academic_years SET is_active = 1 WHERE id = ?', [(int) $match[1]]);
            if (!$changed) {
                throw new PortalDataException('Academic year not found.', 404);
            }
            db_execute('UPDATE intakes SET is_active = 0 WHERE academic_year_id <> ?', [(int) $match[1]]);
            db_execute('UPDATE terms SET is_active = 0 WHERE academic_year_id <> ?', [(int) $match[1]]);
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        return ['message' => 'Academic year activated.'];
    }
    if (preg_match('#^terms/(\d+)/activate$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            $term = db_row('SELECT id, academic_year_id FROM terms WHERE id = ?', [(int) $match[1]]);
            if (!$term) {
                throw new PortalDataException('Term not found.', 404);
            }
            db_execute('UPDATE terms SET is_active = 0');
            db_execute('UPDATE academic_years SET is_active = 0');
            db_execute('UPDATE academic_years SET is_active = 1 WHERE id = ?', [(int) $term['academic_year_id']]);
            db_execute('UPDATE terms SET is_active = 1 WHERE id = ?', [(int) $match[1]]);
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
        return ['message' => 'Term activated.'];
    }
    if (preg_match('#^intakes/(\d+)/activate$#', trim(parse_url($path, PHP_URL_PATH) ?: '', '/'), $match)) {
        $pdo = database_connection();
        $pdo->beginTransaction();
        try {
            $intake = db_row('SELECT id, academic_year_id FROM intakes WHERE id = ?', [(int) $match[1]]);
            if (!$intake) {
                throw new PortalDataException('Intake not found.', 404);
            }
            db_execute('UPDATE intakes SET is_active = 0');
            db_execute('UPDATE academic_years SET is_active = 0');
            db_execute('UPDATE academic_years SET is_active = 1 WHERE id = ?', [(int) $intake['academic_year_id']]);
            db_execute('UPDATE terms SET is_active = 0 WHERE academic_year_id <> ?', [(int) $intake['academic_year_id']]);
            db_execute('UPDATE intakes SET is_active = 1 WHERE id = ?', [(int) $match[1]]);
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
        return ['message' => 'Intake and its academic year are now active.'];
    }
    throw new PortalDataException('This administrator update is not available.', 404);
}

function portal_datetime(mixed $value): ?string
{
    if (!is_string($value) || trim($value) === '') {
        return null;
    }
    return str_replace('T', ' ', trim($value));
}
