<?php
declare(strict_types=1);

require __DIR__ . '/../../app/core/bootstrap.php';
require __DIR__ . '/../../app/core/database.php';
require __DIR__ . '/../../app/services/email.php';
require __DIR__ . '/../../app/views/layouts/portal.php';

function admin_uploaded_profile_photo(): ?string
{
    $upload = $_FILES['profile_photo'] ?? null;
    if (!is_array($upload) || (int) ($upload['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    if ((int) ($upload['error'] ?? UPLOAD_ERR_OK) !== UPLOAD_ERR_OK) {
        throw new RuntimeException('The profile photo could not be uploaded. Choose a smaller image and try again.');
    }
    $temporaryPath = (string) ($upload['tmp_name'] ?? '');
    $fileSize = (int) ($upload['size'] ?? 0);
    if ($temporaryPath === '' || !is_uploaded_file($temporaryPath)
        || $fileSize < 1 || $fileSize > 2 * 1024 * 1024) {
        throw new RuntimeException('Profile photos must be smaller than 2 MB.');
    }
    $image = @getimagesize($temporaryPath);
    $fileInfo = new finfo(FILEINFO_MIME_TYPE);
    $mimeType = $fileInfo->file($temporaryPath);
    $allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!$image || (int) $image[0] < 1 || (int) $image[1] < 1
        || (int) $image[0] * (int) $image[1] > 16000000
        || !is_string($mimeType) || !in_array($mimeType, $allowedTypes, true)
        || ($image['mime'] ?? '') !== $mimeType) {
        throw new RuntimeException('Choose a valid JPEG, PNG or WebP image for the profile photo.');
    }
    $contents = file_get_contents($temporaryPath);
    if ($contents === false) {
        throw new RuntimeException('The uploaded profile photo could not be read.');
    }
    return 'data:' . $mimeType . ';base64,' . base64_encode($contents);
}

$sections = [
    'dashboard' => ['Dashboard', '/admin/dashboard', ''],
    'applications' => ['Applications', '/admin/applications', 'applications'],
    'enrollments' => ['Enrollments', '/admin/enrollments', 'enrollments'],
    'students' => ['Students', '/admin/students', 'students'],
    'programs' => ['Programmes', '/admin/programs', 'programs'],
    'units' => ['Course units', '/admin/course-units', 'course_units'],
    'academic-years' => ['Academic years', '/academic-years', 'academic_years'],
    'intakes' => ['Intakes', '/intakes', 'intakes'],
    'terms' => ['Terms', '/terms', 'terms'],
    'registrations' => ['Registrations', '/admin/registrations', 'registrations'],
    'announcements' => ['Announcements', '/announcements', 'announcements'],
    'results' => ['Results & transcripts', '/admin/results', 'results'],
    'attendance' => ['Attendance', '/admin/attendance', 'attendance'],
    'audit' => ['Audit history', '/admin/audit', 'audit_entries'],
    'reports' => ['Reports & exports', '/admin/reports', 'report_counts'],
    'settings' => ['Academic settings', '/admin/settings', 'settings'],
    'email-delivery' => ['Email delivery', '/admin/email-delivery', 'failed_deliveries'],
];
$sectionIcons = [
    'dashboard' => 'dashboard',
    'applications' => 'application',
    'enrollments' => 'enrollment',
    'students' => 'profile',
    'programs' => 'programs',
    'units' => 'units',
    'academic-years' => 'registration',
    'intakes' => 'application',
    'terms' => 'registration',
    'registrations' => 'units',
    'announcements' => 'announcements',
    'results' => 'units',
    'attendance' => 'registration',
    'audit' => 'dashboard',
    'reports' => 'dashboard',
    'settings' => 'registration',
    'email-delivery' => 'announcements',
];

$error = '';
$message = '';
$resultNote = '';
$administratorCount = (int) (db_row(
    "SELECT COUNT(*) AS total FROM users WHERE LOWER(COALESCE(role, '')) IN ('admin', 'administrator')"
)['total'] ?? 0);
$section = (string) ($_GET['section'] ?? 'dashboard');
if (!isset($sections[$section])) {
    $section = 'dashboard';
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!post_is_valid()) {
            throw new RuntimeException('Invalid administrator request.');
        }
        $action = (string) ($_POST['action'] ?? '');
        if ($action === 'setup_first_admin') {
            if (!in_array((string) ($_SERVER['REMOTE_ADDR'] ?? ''), ['127.0.0.1', '::1'], true)) {
                throw new RuntimeException('Initial administrator setup is only allowed from this computer.');
            }
            if ((int) (db_row("SELECT COUNT(*) AS total FROM users WHERE LOWER(COALESCE(role, '')) IN ('admin', 'administrator')")['total'] ?? 0) > 0) {
                throw new RuntimeException('An administrator account already exists.');
            }
            $name = trim((string) ($_POST['full_name'] ?? ''));
            $email = strtolower(trim((string) ($_POST['email'] ?? '')));
            $password = (string) ($_POST['password'] ?? '');
            if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 12) {
                throw new RuntimeException('Enter a name, valid email and password of at least 12 characters.');
            }
            $salt = bin2hex(random_bytes(16));
            $statement = database_connection()->prepare(
                "INSERT INTO users (full_name, email, phone_number, password_hash, password_salt, role, must_change_password)
                 VALUES (?, ?, '', ?, ?, 'Admin', 0)"
            );
            $statement->execute([$name, $email, hash('sha256', $password . $salt), $salt]);
            session_regenerate_id(true);
            $_SESSION['admin'] = [
                'user_id' => (int) database_connection()->lastInsertId(),
                'full_name' => $name,
                'email' => $email,
            ];
            unset($_SESSION['csrf_token']);
            header('Location: admin');
            exit;
        }
        if ($action === 'admin_login') {
            $email = trim((string) ($_POST['email'] ?? ''));
            $password = (string) ($_POST['password'] ?? '');
            if ($email === '' || $password === '') {
                throw new RuntimeException('Enter your administrator email and password.');
            }
            $administrator = authenticate_admin($email, $password);
            if (!$administrator) {
                throw new RuntimeException('The administrator email or password is incorrect.');
            }
            session_regenerate_id(true);
            unset($_SESSION['student'], $_SESSION['force_password_reset']);
            $_SESSION['admin'] = [
                'user_id' => (int) $administrator['user_id'],
                'full_name' => (string) $administrator['full_name'],
                'email' => (string) $administrator['email'],
            ];
            unset($_SESSION['csrf_token']);
            header('Location: admin');
            exit;
        }

        require_admin();
        $section = (string) ($_POST['section'] ?? 'dashboard');
        if (!isset($sections[$section])) {
            $section = 'dashboard';
        }
        if ($action === 'decide_application') {
            $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
            $decision = (string) ($_POST['decision'] ?? '');
            if (!$id || !in_array($decision, ['accepted', 'rejected', 'waitlisted'], true)) {
                throw new RuntimeException('Choose a valid application decision.');
            }
            $response = portal_update('/admin/applications/' . $id . '/decision', [
                'decision' => $decision,
                'remarks' => trim((string) ($_POST['remarks'] ?? '')),
            ], true);
            $message = (string) ($response['message'] ?? 'Application decision updated.');
        } elseif ($action === 'update_payment') {
            $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
            $paymentStatus = (string) ($_POST['payment_status'] ?? '');
            if (!$id || !in_array($paymentStatus, ['unpaid', 'partial', 'cleared'], true)) {
                throw new RuntimeException('Choose a valid payment status.');
            }
            $response = portal_update('/admin/enrollments/' . $id . '/payment', ['payment_status' => $paymentStatus], true);
            $message = (string) ($response['message'] ?? 'Payment status updated.');
        } elseif ($action === 'assign_programme_enrollment') {
            $placementOption = (string) ($_POST['placement_option'] ?? '');
            if ($placementOption !== '' && preg_match('/^(\d+):(\d+)$/', $placementOption, $placementMatch)) {
                $programmeId = (int) $placementMatch[1];
                $intakeId = (int) $placementMatch[2];
            } else {
                $programmeId = filter_var($_POST['programme_id'] ?? null, FILTER_VALIDATE_INT);
                $intakeId = filter_var($_POST['intake_id'] ?? null, FILTER_VALIDATE_INT);
            }
            $response = portal_create('/admin/enrollments', [
                'user_id' => filter_var($_POST['user_id'] ?? null, FILTER_VALIDATE_INT),
                'programme_id' => $programmeId,
                'intake_id' => $intakeId,
            ], true);
            $message = (string) ($response['message'] ?? 'Student enrolled in programme.');
            $resultNote = 'Student number: ' . (string) ($response['student_number'] ?? 'Not returned');
            $section = ($_POST['section'] ?? '') === 'students' ? 'students' : 'enrollments';
        } elseif ($action === 'confirm_enrollment') {
            $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
            if (!$id) {
                throw new RuntimeException('Choose a valid enrollment.');
            }
            $response = portal_update('/admin/enrollments/' . $id . '/confirm', [], true);
            $message = (string) ($response['message'] ?? 'Enrollment confirmed.');
            if (!empty($response['student_number'])) {
                $resultNote = 'Student number: ' . (string) $response['student_number'];
            }
        } elseif ($action === 'publish_announcement') {
            $title = trim((string) ($_POST['title'] ?? ''));
            $body = trim((string) ($_POST['body'] ?? ''));
            $audience = (string) ($_POST['audience'] ?? 'all');
            $programmeId = filter_var($_POST['programme_id'] ?? null, FILTER_VALIDATE_INT) ?: null;
            $sendEmail = !empty($_POST['send_email']);
            if ($title === '' || $body === '') {
                throw new RuntimeException('Enter an announcement title and message.');
            }
            if ($audience === 'programme' && !$programmeId) {
                throw new RuntimeException('Choose a programme for a programme-specific announcement.');
            }
            if ($sendEmail && !portal_email_is_configured()) {
                throw new RuntimeException('Email delivery is not configured. Configure the Gmail SMTP settings before selecting email delivery.');
            }
            $recipients = $sendEmail
                ? portal_announcement_email_recipients($audience, $programmeId)
                : [];
            $response = portal_create('/admin/announcements', [
                'title' => $title,
                'body' => $body,
                'audience' => $audience,
                'programme_id' => $programmeId,
            ], true);
            $message = (string) ($response['message'] ?? 'Announcement published.');
            if ($sendEmail) {
                portal_announcement_email_queue((int) $response['id'], $recipients);
                $delivery = portal_send_announcement_delivery_batch((int) $response['id']);
                $resultNote = "Email delivery: {$delivery['sent']} sent, {$delivery['failed']} failed.";
            }
        } elseif ($action === 'retry_announcement_emails') {
            $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
            if (!$id) {
                throw new RuntimeException('Choose a valid announcement.');
            }
            $delivery = portal_send_announcement_delivery_batch((int) $id);
            $resultNote = "Email retry complete: {$delivery['sent']} sent, {$delivery['failed']} failed.";
            $section = 'announcements';
        } elseif ($action === 'retry_all_failed_emails') {
            if (!portal_email_is_configured()) {
                throw new RuntimeException('Email delivery is not configured.');
            }
            $failedDeliveries = portal_failed_announcement_deliveries();
            $announcementIds = array_values(array_unique(array_map(
                static fn (array $delivery): int => (int) $delivery['announcement_id'],
                $failedDeliveries
            )));
            $sent = 0;
            $failed = 0;
            foreach ($announcementIds as $announcementId) {
                $delivery = portal_send_announcement_delivery_batch($announcementId);
                $sent += $delivery['sent'];
                $failed += $delivery['failed'];
            }
            $resultNote = "Email retry complete: {$sent} sent, {$failed} failed.";
            $section = 'email-delivery';
        } elseif ($action === 'record_attendance') {
            $enrollmentId = filter_var($_POST['enrollment_id'] ?? null, FILTER_VALIDATE_INT);
            $date = trim((string) ($_POST['date'] ?? ''));
            $status = (string) ($_POST['status'] ?? '');
            $validDate = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
            if (!$enrollmentId || !$validDate || $validDate->format('Y-m-d') !== $date
                || !in_array($status, ['Present', 'Absent', 'Late', 'Excused'], true)) {
                throw new RuntimeException('Choose an enrolled student, valid date and attendance status.');
            }
            db_execute(
                'INSERT INTO attendance_records (enrollment_id, date, status)
                 VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE status = VALUES(status)',
                [$enrollmentId, $date, $status]
            );
            $message = 'Attendance record saved.';
            $section = 'attendance';
        } elseif ($action === 'record_result') {
            portal_ensure_feature_schema();
            $enrollmentId = filter_var($_POST['enrollment_id'] ?? null, FILTER_VALIDATE_INT);
            $unitId = filter_var($_POST['course_unit_id'] ?? null, FILTER_VALIDATE_INT);
            $termId = filter_var($_POST['term_id'] ?? null, FILTER_VALIDATE_INT);
            $practical = filter_var($_POST['practical_score'] ?? null, FILTER_VALIDATE_FLOAT);
            $theory = filter_var($_POST['theory_score'] ?? null, FILTER_VALIDATE_FLOAT);
            if (!$enrollmentId || !$unitId || !$termId || $practical === false || $theory === false
                || $practical < 0 || $practical > 100 || $theory < 0 || $theory > 100) {
                throw new RuntimeException('Choose an enrollment, course unit, term and scores from 0 to 100.');
            }
            $enrollment = db_row(
                'SELECT COALESCE(e.programme_id, a.program_id) AS programme_id
                 FROM enrollments e LEFT JOIN applications a ON a.application_id = e.application_id
                 WHERE e.enrollment_id = ? AND LOWER(e.status) IN (\'confirmed\', \'enrolled\')',
                [$enrollmentId]
            );
            $unit = db_row('SELECT programme_id FROM course_units WHERE id = ?', [$unitId]);
            if (!$enrollment || !$unit || (int) $enrollment['programme_id'] !== (int) $unit['programme_id']) {
                throw new RuntimeException('The selected course unit does not belong to this enrolled student.');
            }
            if (!db_row('SELECT id FROM unit_terms WHERE unit_id = ? AND term_id = ?', [$unitId, $termId])) {
                throw new RuntimeException('The selected course unit is not assigned to that term.');
            }
            $competency = $practical >= 70 && $theory >= 50 ? 'Competent' : 'Not Yet Competent';
            $existingGrade = db_row(
                'SELECT grade_id FROM student_grades WHERE enrollment_id = ? AND course_unit_id = ? AND term_id = ?',
                [$enrollmentId, $unitId, $termId]
            );
            if ($existingGrade) {
                db_execute(
                    'UPDATE student_grades SET practical_score = ?, theory_score = ?, final_competency_status = ? WHERE grade_id = ?',
                    [$practical, $theory, $competency, (int) $existingGrade['grade_id']]
                );
            } else {
                db_execute(
                    'INSERT INTO student_grades
                        (enrollment_id, course_unit_id, term_id, practical_score, theory_score, final_competency_status)
                     VALUES (?, ?, ?, ?, ?, ?)',
                    [$enrollmentId, $unitId, $termId, $practical, $theory, $competency]
                );
            }
            $message = 'Result recorded.';
            $section = 'results';
        } elseif ($action === 'update_academic_settings') {
            $intakeId = filter_var($_POST['intake_id'] ?? null, FILTER_VALIDATE_INT);
            $termId = filter_var($_POST['term_id'] ?? null, FILTER_VALIDATE_INT);
            if (!$intakeId || !$termId
                || !db_row('SELECT id FROM intakes WHERE id = ? AND is_active = 1', [$intakeId])
                || !db_row('SELECT id FROM terms WHERE id = ? AND is_active = 1', [$termId])) {
                throw new RuntimeException('Choose an active intake and active term.');
            }
            $dates = [
                'admission_open_at' => trim((string) ($_POST['admission_open_at'] ?? '')),
                'admission_close_at' => trim((string) ($_POST['admission_close_at'] ?? '')),
                'enrollment_open_at' => trim((string) ($_POST['enrollment_open_at'] ?? '')),
                'enrollment_close_at' => trim((string) ($_POST['enrollment_close_at'] ?? '')),
                'registration_open_at' => trim((string) ($_POST['registration_open_at'] ?? '')),
                'registration_close_at' => trim((string) ($_POST['registration_close_at'] ?? '')),
            ];
            foreach ($dates as $key => $value) {
                if ($value !== '') {
                    $dateTime = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $value);
                    $dateErrors = DateTimeImmutable::getLastErrors();
                    if (!$dateTime || ($dateErrors !== false
                        && ($dateErrors['warning_count'] > 0 || $dateErrors['error_count'] > 0))
                        || $dateTime->format('Y-m-d\TH:i') !== $value) {
                        throw new RuntimeException('Enter valid academic window dates.');
                    }
                }
                $dates[$key] = $value === '' ? null : str_replace('T', ' ', $value) . ':00';
            }
            if ($dates['admission_open_at'] && $dates['admission_close_at']
                && $dates['admission_open_at'] > $dates['admission_close_at']) {
                throw new RuntimeException('Admission closing time must be after its opening time.');
            }
            if ($dates['enrollment_open_at'] && $dates['enrollment_close_at']
                && $dates['enrollment_open_at'] > $dates['enrollment_close_at']) {
                throw new RuntimeException('Enrollment closing time must be after its opening time.');
            }
            if ($dates['registration_open_at'] && $dates['registration_close_at']
                && $dates['registration_open_at'] > $dates['registration_close_at']) {
                throw new RuntimeException('Registration closing time must be after its opening time.');
            }
            db_execute(
                'UPDATE intakes SET admission_open_at = ?, admission_close_at = ?,
                    enrollment_open_at = ?, enrollment_close_at = ? WHERE id = ?',
                [$dates['admission_open_at'], $dates['admission_close_at'], $dates['enrollment_open_at'], $dates['enrollment_close_at'], $intakeId]
            );
            db_execute(
                'UPDATE terms SET registration_open_at = ?, registration_close_at = ? WHERE id = ?',
                [$dates['registration_open_at'], $dates['registration_close_at'], $termId]
            );
            $message = 'Academic dates updated.';
            $section = 'settings';
        } elseif ($action === 'update_student') {
            $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
            if (!$id) {
                throw new RuntimeException('Choose a valid student account.');
            }
            $payload = [
                'full_name' => trim((string) ($_POST['full_name'] ?? '')),
                'email' => trim((string) ($_POST['email'] ?? '')),
                'phone_number' => trim((string) ($_POST['phone_number'] ?? '')),
                'role' => (string) ($_POST['role'] ?? ''),
                'date_of_birth' => trim((string) ($_POST['date_of_birth'] ?? '')),
                'gender' => trim((string) ($_POST['gender'] ?? '')),
                'nationality' => trim((string) ($_POST['nationality'] ?? '')),
                'national_id' => trim((string) ($_POST['national_id'] ?? '')),
                'residential_address' => trim((string) ($_POST['residential_address'] ?? '')),
                'emergency_contact_name' => trim((string) ($_POST['emergency_contact_name'] ?? '')),
                'emergency_contact_relationship' => trim((string) ($_POST['emergency_contact_relationship'] ?? '')),
                'emergency_contact_phone' => trim((string) ($_POST['emergency_contact_phone'] ?? '')),
                'previous_school' => trim((string) ($_POST['previous_school'] ?? '')),
                'highest_qualification' => trim((string) ($_POST['highest_qualification'] ?? '')),
            ];
            $photoData = admin_uploaded_profile_photo();
            if ($photoData !== null) {
                $payload['profile_photo_data'] = $photoData;
            }
            $response = portal_update('/admin/students/' . $id, $payload, true);
            $message = (string) ($response['message'] ?? 'Student record updated.');
            $section = 'students';
        } elseif ($action === 'delete_student') {
            $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
            if (!$id || empty($_POST['confirm_delete'])) {
                throw new RuntimeException('Confirm that you want to delete this student account.');
            }
            $response = portal_update('/admin/students/' . $id . '/delete', [], true);
            $message = (string) ($response['message'] ?? 'Student account deleted.');
            $section = 'students';
        } elseif ($action === 'create_student') {
            $name = trim((string) ($_POST['full_name'] ?? ''));
            $email = trim((string) ($_POST['email'] ?? ''));
            $phone = trim((string) ($_POST['phone'] ?? ''));
            $password = (string) ($_POST['default_password'] ?? '');
            if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $phone === '' || strlen($password) < 8) {
                throw new RuntimeException('Enter a name, valid email, phone number and temporary password of at least 8 characters.');
            }
            $response = portal_create('/admin/students', [
                'full_name' => $name,
                'email' => $email,
                'phone' => $phone,
                'role' => (string) ($_POST['role'] ?? 'Applicant'),
                'default_password' => $password,
                'date_of_birth' => trim((string) ($_POST['date_of_birth'] ?? '')) ?: null,
                'gender' => trim((string) ($_POST['gender'] ?? '')) ?: null,
                'nationality' => trim((string) ($_POST['nationality'] ?? '')) ?: null,
                'residential_address' => trim((string) ($_POST['residential_address'] ?? '')) ?: null,
                'previous_school' => trim((string) ($_POST['previous_school'] ?? '')) ?: null,
                'highest_qualification' => trim((string) ($_POST['highest_qualification'] ?? '')) ?: null,
            ], true);
            $message = (string) ($response['message'] ?? 'Student created.');
            $resultNote = 'Student number: ' . (string) ($response['student_number'] ?? 'Not returned');
            if (!empty($response['programme_of_interest'])) {
                $resultNote .= ' · Programme of interest: ' . (string) $response['programme_of_interest'];
            }
            $section = 'students';
        } elseif ($action === 'reset_student_password') {
            $studentNumber = strtoupper(trim((string) ($_POST['student_number'] ?? '')));
            $password = (string) ($_POST['new_password'] ?? '');
            if ($studentNumber === '' || strlen($password) < 8) {
                throw new RuntimeException('Enter the student number and a temporary password of at least 8 characters.');
            }
            $student = db_row('SELECT user_id, password_salt FROM users WHERE student_number = ?', [$studentNumber]);
            if (!$student) {
                throw new RuntimeException('Student number not found.');
            }
            $newSalt = bin2hex(random_bytes(16));
            db_execute(
                'UPDATE users SET password_salt = ?, password_hash = ?, must_change_password = 1 WHERE user_id = ?',
                [$newSalt, hash('sha256', $password . $newSalt), $student['user_id']]
            );
            $message = 'Temporary password set. The student will be asked to change it at next sign-in.';
            $section = 'students';
        } elseif ($action === 'create_course_unit') {
            $response = portal_create('/admin/course-units', [
                'programme_id' => filter_var($_POST['programme_id'] ?? null, FILTER_VALIDATE_INT),
                'term_id' => filter_var($_POST['term_id'] ?? null, FILTER_VALIDATE_INT),
                'code' => trim((string) ($_POST['code'] ?? '')),
                'name' => trim((string) ($_POST['name'] ?? '')),
                'description' => trim((string) ($_POST['description'] ?? '')),
                'credit_units' => filter_var($_POST['credit_units'] ?? null, FILTER_VALIDATE_INT),
                'is_core' => !empty($_POST['is_core']),
            ], true);
            $message = (string) ($response['message'] ?? 'Course unit created.');
            $section = 'units';
        } elseif ($action === 'update_program') {
            $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
            if (!$id) {
                throw new RuntimeException('Choose a valid programme.');
            }
            $response = portal_update('/admin/programs/' . $id, [
                'program_code' => trim((string) ($_POST['program_code'] ?? '')),
                'program_name' => trim((string) ($_POST['program_name'] ?? '')),
                'category' => trim((string) ($_POST['category'] ?? '')),
                'duration_months' => filter_var($_POST['duration_months'] ?? null, FILTER_VALIDATE_INT),
                'tuition_fee' => trim((string) ($_POST['tuition_fee'] ?? '')),
                'description' => trim((string) ($_POST['description'] ?? '')),
                'is_active' => !empty($_POST['is_active']),
            ], true);
            $message = (string) ($response['message'] ?? 'Programme details updated.');
            $section = 'programs';
        } elseif ($action === 'create_program') {
            $response = portal_create('/admin/programs', [
                'program_code' => trim((string) ($_POST['program_code'] ?? '')),
                'program_name' => trim((string) ($_POST['program_name'] ?? '')),
                'category' => trim((string) ($_POST['category'] ?? 'General')),
                'duration_months' => filter_var($_POST['duration_months'] ?? null, FILTER_VALIDATE_INT),
                'tuition_fee' => trim((string) ($_POST['tuition_fee'] ?? '')),
                'description' => trim((string) ($_POST['description'] ?? '')),
                'is_active' => !empty($_POST['is_active']),
            ], true);
            $message = (string) ($response['message'] ?? 'Programme created.');
            $section = 'programs';
        } elseif ($action === 'create_academic_year') {
            $response = portal_create('/academic-years', [
                'name' => trim((string) ($_POST['name'] ?? '')),
                'start_date' => trim((string) ($_POST['start_date'] ?? '')),
                'end_date' => trim((string) ($_POST['end_date'] ?? '')),
                'is_active' => !empty($_POST['is_active']),
            ], true);
            $message = (string) ($response['message'] ?? 'Academic year created.');
            $section = 'academic-years';
        } elseif ($action === 'create_intake') {
            $response = portal_create('/intakes', [
                'name' => trim((string) ($_POST['name'] ?? '')),
                'academic_year_id' => filter_var($_POST['academic_year_id'] ?? null, FILTER_VALIDATE_INT),
                'admission_open_at' => trim((string) ($_POST['admission_open_at'] ?? '')),
                'admission_close_at' => trim((string) ($_POST['admission_close_at'] ?? '')),
                'enrollment_open_at' => trim((string) ($_POST['enrollment_open_at'] ?? '')),
                'enrollment_close_at' => trim((string) ($_POST['enrollment_close_at'] ?? '')),
                'is_active' => !empty($_POST['is_active']),
            ], true);
            $message = (string) ($response['message'] ?? 'Intake created.');
            $section = 'intakes';
        } elseif ($action === 'create_term') {
            $response = portal_create('/terms', [
                'name' => trim((string) ($_POST['name'] ?? '')),
                'academic_year_id' => filter_var($_POST['academic_year_id'] ?? null, FILTER_VALIDATE_INT),
                'start_date' => trim((string) ($_POST['start_date'] ?? '')),
                'end_date' => trim((string) ($_POST['end_date'] ?? '')),
                'registration_open_at' => trim((string) ($_POST['registration_open_at'] ?? '')),
                'registration_close_at' => trim((string) ($_POST['registration_close_at'] ?? '')),
                'late_registration_close_at' => trim((string) ($_POST['late_registration_close_at'] ?? '')),
                'min_credits' => filter_var($_POST['min_credits'] ?? null, FILTER_VALIDATE_INT),
                'max_credits' => filter_var($_POST['max_credits'] ?? null, FILTER_VALIDATE_INT),
                'is_active' => !empty($_POST['is_active']),
            ], true);
            $message = (string) ($response['message'] ?? 'Term created.');
            $section = 'terms';
        } elseif ($action === 'catalog_update') {
            $kind = (string) ($_POST['kind'] ?? '');
            $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
            $active = !empty($_POST['is_active']);
            if (!$id || !in_array($kind, ['program', 'academic_year', 'intake', 'term'], true)) {
                throw new RuntimeException('Choose a valid programme or academic record.');
            }
            if ($kind === 'program') {
                $response = portal_update('/admin/programs/' . $id . '/publication', ['is_active' => $active], true);
                $section = 'programs';
            } elseif ($kind === 'academic_year') {
                $response = portal_update('/academic-years/' . $id . '/activate', [], true);
                $section = 'academic-years';
            } elseif ($kind === 'intake') {
                $response = portal_update('/intakes/' . $id . '/activate', [], true);
                $section = 'intakes';
            } else {
                $response = portal_update('/terms/' . $id . '/activate', [], true);
                $section = 'terms';
            }
            $message = (string) ($response['message'] ?? 'Academic settings updated.');
        } else {
            throw new RuntimeException('Unknown administrator action.');
        }
        if (isset($_SESSION['admin']) && $action !== 'retry_all_failed_emails') {
            portal_record_audit(
                $action,
                $section,
                filter_var($_POST['id'] ?? $response['id'] ?? null, FILTER_VALIDATE_INT) ?: null,
                ['section' => $section]
            );
        }
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
    }
}

$data = [];
if (!empty($_SESSION['admin'])) {
    try {
        $readPath = $sections[$section][1];
        if ($section === 'applications' && isset($_GET['status'])) {
            $readPath .= '?' . http_build_query(['status' => (string) $_GET['status']]);
        }
        $data = portal_read($readPath, true);
        if ($section === 'email-delivery') {
            $data['failed_deliveries'] = portal_failed_announcement_deliveries();
        }
    } catch (Throwable $exception) {
        $error = $error ?: $exception->getMessage();
    }
}

if (empty($_SESSION['admin']) && $administratorCount === 0
    && in_array((string) ($_SERVER['REMOTE_ADDR'] ?? ''), ['127.0.0.1', '::1'], true)):
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#153d48">
    <title>Set up administrator | Vocational Portal</title>
    <?php render_theme_bootstrap(); ?>
    <link rel="stylesheet" href="<?= e(portal_stylesheet_url()) ?>">
</head>
<body class="auth-page">
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <main class="auth-layout reset-layout" id="main-content" tabindex="-1">
        <section class="welcome-panel">
            <?php render_auth_brand('light'); ?>
            <div class="welcome-copy"><p class="eyebrow">FIRST-TIME SETUP</p><h1>Create the first administrator.</h1><p>This local setup is available only while no administrator account exists.</p></div>
            <div class="welcome-note">Choose a unique, strong password.</div>
        </section>
        <section class="form-panel"><div class="form-wrap">
            <?php render_auth_brand('dark'); ?>
            <p class="eyebrow form-eyebrow">LOCAL DATABASE SETUP</p><h2>Administrator account</h2>
            <p class="form-intro">This account will manage the shared vocational database.</p>
            <?php if ($error !== ''): ?><div class="alert" role="alert"><?= e($error) ?></div><?php endif; ?>
            <form method="post" action="admin">
                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="setup_first_admin">
                <label for="full_name">Full name</label><input id="full_name" name="full_name" maxlength="160" required>
                <label for="email">Administrator email</label><input id="email" name="email" type="email" autocomplete="username" required>
                <label for="password">Password (at least 12 characters)</label><input id="password" name="password" type="password" minlength="12" autocomplete="new-password" required>
                <button class="button button-primary button-full" type="submit">Create administrator <span aria-hidden="true">→</span></button>
            </form>
        </div></section>
        <?php render_auth_footer(); ?>
    </main>
    <?php render_floating_tools(); ?>
</body>
</html>
<?php
    exit;
endif;

if (empty($_SESSION['admin'])):
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#153d48">
    <title>Administrator tools | Vocational Portal</title>
    <?php render_theme_bootstrap(); ?>
    <link rel="stylesheet" href="<?= e(portal_stylesheet_url()) ?>">
</head>
<body class="auth-page">
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <main class="auth-layout reset-layout" id="main-content" tabindex="-1">
        <section class="welcome-panel">
            <?php render_auth_brand('light'); ?>
            <div class="welcome-copy"><p class="eyebrow">ADMINISTRATION</p><h1>Manage the academic portal.</h1><p>Review applications, confirm enrollment, manage students and publish notices.</p></div>
            <div class="welcome-note">Authorized administrators only.</div>
        </section>
        <section class="form-panel"><div class="form-wrap">
            <?php render_auth_brand('dark'); ?>
            <p class="eyebrow form-eyebrow">SECURE ADMIN ACCESS</p><h2>Administrator tools</h2>
            <p class="form-intro">Sign in with an administrator account in the shared vocational database.</p>
            <?php if ($error !== ''): ?><div class="alert" role="alert"><?= e($error) ?></div><?php endif; ?>
            <form method="post" action="admin">
                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="admin_login">
                <label for="email">Administrator email</label><input id="email" name="email" type="email" autocomplete="username" required>
                <label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required>
                <button class="button button-primary button-full" type="submit">Sign in to admin portal <span aria-hidden="true">→</span></button>
            </form>
            <p class="switch-link"><a href="login">Back to student sign in</a></p>
        </div></section>
        <?php render_auth_footer(); ?>
    </main>
    <?php render_floating_tools(); ?>
</body>
</html>
<?php
    exit;
endif;

$sectionLabel = $sections[$section][0];
$rows = $data[$sections[$section][2] ?? ''] ?? [];
if (!is_array($rows)) {
    $rows = [];
}
$formatDateTimeLocal = static function ($value): string {
    if (!$value) {
        return '';
    }
    $timestamp = strtotime((string) $value);
    return $timestamp === false ? '' : date('Y-m-d\TH:i', $timestamp);
};
render_page_start('Administrator tools');
?>
<div class="admin-heading">
    <div><p class="eyebrow page-heading-eyebrow"><?= portal_icon($sectionIcons[$section] ?? 'dashboard') ?> ADMINISTRATOR PORTAL</p><h1><?= e($sectionLabel) ?></h1><p>Manage the institution's vocational learning and academic records.</p></div>
    <span class="muted small">Signed in as <?= e((string) ($_SESSION['admin']['email'] ?? 'Administrator')) ?></span>
</div>
<nav class="admin-nav" aria-label="Administrator sections">
    <?php foreach ($sections as $key => [$label]): ?><a class="<?= $key === $section ? 'is-active' : '' ?>" href="admin?section=<?= e($key) ?>"><?= portal_icon($sectionIcons[$key] ?? 'dashboard') ?><span><?= e($label) ?></span></a><?php endforeach; ?>
</nav>
<?php
render_alert($error);
render_alert($message, 'success');
render_alert($resultNote, 'info');

$availableYears = [];
$availablePrograms = [];
$availableTerms = [];
if (in_array($section, ['intakes', 'terms'], true)) {
    try {
        $availableYears = portal_read('/academic-years', true)['academic_years'] ?? [];
    } catch (Throwable $exception) {
        $error = $error ?: $exception->getMessage();
    }
}
if (in_array($section, ['units', 'announcements'], true)) {
    try {
        $availablePrograms = db_rows('SELECT program_id, program_code, program_name FROM vocational_programs ORDER BY program_name');
        if ($section === 'units') {
            $availableTerms = db_rows('SELECT id, name FROM terms ORDER BY start_date DESC, id DESC');
        }
    } catch (Throwable $exception) {
        $error = $error ?: $exception->getMessage();
    }
}

if ($section === 'dashboard' && !empty($data['stats']) && is_array($data['stats'])): ?>
    <section class="stat-grid admin-stats">
        <?php foreach ($data['stats'] as $label => $value): ?>
            <article class="stat-card"><span><?= e(ucwords(str_replace('_', ' ', (string) $label))) ?></span><strong><?= e(display_value($value, '0')) ?></strong></article>
        <?php endforeach; ?>
    </section>
    <?php if (!empty($data['windows']) && is_array($data['windows'])): ?>
        <section class="content-card"><p class="eyebrow">ACTIVE WINDOWS</p><h2>Academic dates</h2>
            <div class="window-list"><?php foreach ($data['windows'] as $window): ?><div><strong><?= e((string) $window['label']) ?></strong><span class="status-pill <?= ($window['state'] ?? '') === 'open' ? 'status-open' : 'status-closed' ?>"><?= e(ucfirst((string) ($window['state'] ?? 'closed'))) ?></span><small><?= e((string) ($window['subtitle'] ?? '')) ?></small></div><?php endforeach; ?></div>
        </section>
    <?php endif; ?>
<?php endif; ?>

<?php if ($section === 'enrollments'): ?>
    <section class="content-card">
        <p class="eyebrow">PROGRAMME ADMISSION</p><h2>Enroll a student in a programme</h2>
        <p class="muted small">This administrator action confirms the programme place and assigns a student number. The account starts with tuition unpaid; clear payment below before unit registration is available.</p>
        <?php if (empty($data['enrollment_candidates']) || empty($data['enrollment_programmes']) || empty($data['enrollment_intakes'])): ?>
            <p class="muted">To create a new enrolment, first add a student/applicant, publish a programme, create an intake and ensure that programme is open for the intake.</p>
        <?php else: ?>
            <form method="post" action="admin?section=enrollments" class="admin-create-form">
                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="assign_programme_enrollment"><input type="hidden" name="section" value="enrollments">
                <label>Student account<select name="user_id" required><option value="">Choose student</option><?php foreach ($data['enrollment_candidates'] as $candidate): ?><option value="<?= e((string) $candidate['user_id']) ?>"><?= e((string) ($candidate['student_number'] ?: 'No student number') . ' · ' . $candidate['full_name'] . ' · ' . $candidate['role']) ?></option><?php endforeach; ?></select></label>
                <label>Published programme<select name="programme_id" required><option value="">Choose programme</option><?php foreach ($data['enrollment_programmes'] as $programme): ?><option value="<?= e((string) $programme['program_id']) ?>"><?= e((string) $programme['program_code'] . ' · ' . $programme['program_name']) ?></option><?php endforeach; ?></select></label>
                <label>Open intake<select name="intake_id" required><option value="">Choose intake</option><?php foreach ($data['enrollment_intakes'] as $intakeOption): ?><option value="<?= e((string) $intakeOption['id']) ?>"><?= e((string) $intakeOption['name'] . ' · ' . $intakeOption['academic_year_name']) ?></option><?php endforeach; ?></select></label>
                <button class="button button-primary" type="submit">Enroll student</button>
            </form>
        <?php endif; ?>
    </section>
<?php endif; ?>

<?php if ($section === 'results'): ?>
    <section class="content-card">
        <p class="eyebrow">ASSESSMENT RECORDING</p><h2>Record or update a result</h2>
        <form method="post" action="admin?section=results" class="admin-create-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="record_result"><input type="hidden" name="section" value="results">
            <label>Enrolled student<select name="enrollment_id" required><option value="">Choose student</option><?php foreach ($data['result_enrollments'] ?? [] as $enrollment): ?><option value="<?= e((string) $enrollment['enrollment_id']) ?>"><?= e((string) $enrollment['student_number'] . ' · ' . $enrollment['full_name']) ?></option><?php endforeach; ?></select></label>
            <label>Course unit<select name="course_unit_id" required><option value="">Choose unit</option><?php foreach ($data['result_units'] ?? [] as $unit): ?><option value="<?= e((string) $unit['id']) ?>"><?= e((string) $unit['program_code'] . ' · ' . $unit['code'] . ' · ' . $unit['name']) ?></option><?php endforeach; ?></select></label>
            <label>Term<select name="term_id" required><option value="">Choose term</option><?php foreach ($data['result_terms'] ?? [] as $termOption): ?><option value="<?= e((string) $termOption['id']) ?>"><?= e((string) $termOption['name']) ?></option><?php endforeach; ?></select></label>
            <label>Practical score<input type="number" name="practical_score" min="0" max="100" step="0.01" required></label>
            <label>Theory score<input type="number" name="theory_score" min="0" max="100" step="0.01" required></label>
            <button class="button button-primary" type="submit">Save result</button>
        </form>
    </section>
    <?php if ($rows): ?><section class="content-card"><h2>Recorded results</h2><div class="table-wrap"><table><thead><tr><th>Student</th><th>Unit</th><th>Term</th><th>Practical</th><th>Theory</th><th>Competency</th></tr></thead><tbody><?php foreach ($rows as $record): ?><tr><td><?= e((string) $record['student_number'] . ' · ' . $record['full_name']) ?></td><td><?= e(display_value($record['unit_code'] ?? null, 'Unassigned course')) ?></td><td><?= e(display_value($record['term_name'] ?? $record['academic_term'] ?? null)) ?></td><td><?= e(display_value($record['practical_score'] ?? null)) ?></td><td><?= e(display_value($record['theory_score'] ?? null)) ?></td><td><?= e((string) $record['final_competency_status']) ?></td></tr><?php endforeach; ?></tbody></table></div></section><?php endif; ?>
<?php elseif ($section === 'attendance'): ?>
    <section class="content-card"><p class="eyebrow">ATTENDANCE RECORDING</p><h2>Record attendance</h2>
        <form method="post" action="admin?section=attendance" class="admin-action-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="record_attendance"><input type="hidden" name="section" value="attendance">
            <label>Enrolled student<select name="enrollment_id" required><option value="">Choose student</option><?php foreach ($data['attendance_enrollments'] ?? [] as $enrollment): ?><option value="<?= e((string) $enrollment['enrollment_id']) ?>"><?= e((string) $enrollment['student_number'] . ' · ' . $enrollment['full_name']) ?></option><?php endforeach; ?></select></label>
            <label>Date<input type="date" name="date" value="<?= e(date('Y-m-d')) ?>" required></label>
            <label>Status<select name="status"><option>Present</option><option>Absent</option><option>Late</option><option>Excused</option></select></label>
            <button class="button button-primary" type="submit">Save attendance</button>
        </form>
    </section>
    <?php if ($rows): ?><section class="content-card"><h2>Recent attendance</h2><div class="table-wrap"><table><thead><tr><th>Date</th><th>Student</th><th>Student number</th><th>Term</th><th>Status</th></tr></thead><tbody><?php foreach ($rows as $record): ?><tr><td><?= e((string) $record['date']) ?></td><td><?= e((string) $record['full_name']) ?></td><td><?= e(display_value($record['student_number'] ?? null)) ?></td><td><?= e((string) $record['academic_term']) ?></td><td><?= e((string) $record['status']) ?></td></tr><?php endforeach; ?></tbody></table></div></section><?php endif; ?>
<?php elseif ($section === 'audit'): ?>
    <section class="content-card"><p class="eyebrow">ADMINISTRATOR ACTIVITY</p><h2>Recent audit history</h2>
        <?php if (!$rows): ?><p class="muted">No activity has been recorded yet.</p><?php else: ?><div class="table-wrap"><table><thead><tr><th>Date</th><th>Administrator</th><th>Action</th><th>Section</th><th>Record</th></tr></thead><tbody><?php foreach ($rows as $entry): ?><tr><td><?= e(format_portal_date($entry['created_at'] ?? null, true)) ?></td><td><?= e(display_value($entry['actor_name'] ?? null, 'System')) ?></td><td><?= e((string) $entry['action']) ?></td><td><?= e((string) $entry['entity']) ?></td><td><?= e(display_value($entry['entity_id'] ?? null)) ?></td></tr><?php endforeach; ?></tbody></table></div><?php endif; ?>
    </section>
<?php elseif ($section === 'reports'): ?>
    <section class="stat-grid admin-stats"><?php foreach ($rows as $label => $count): ?><article class="stat-card"><span><?= e(ucfirst((string) $label)) ?></span><strong><?= e((string) $count) ?></strong></article><?php endforeach; ?></section>
    <section class="content-card"><p class="eyebrow">DOWNLOAD DATA</p><h2>Administrative reports</h2><div class="admin-record-actions">
        <?php foreach (['students' => 'Student directory', 'applications' => 'Applications', 'enrollments' => 'Enrollments', 'results' => 'Results'] as $reportName => $label): ?><a class="button button-outline" href="admin/export?report=<?= e($reportName) ?>"><?= e($label) ?> CSV</a><?php endforeach; ?>
    </div>
    <form method="get" action="admin/export" class="admin-action-form"><input type="hidden" name="report" value="applications"><label>Application status<select name="status"><option value="">All statuses</option><option>submitted</option><option>pending</option><option>accepted</option><option>rejected</option><option>waitlisted</option></select></label><button class="button button-outline" type="submit">Export filtered applications</button></form>
    </section>
<?php elseif ($section === 'applications'): ?>
    <section class="content-card"><p class="eyebrow">APPLICATION DIRECTORY</p><h2>Filter applications</h2>
        <form method="get" action="admin" class="admin-action-form">
            <input type="hidden" name="section" value="applications">
            <label for="application-status-filter">Status<select id="application-status-filter" name="status">
                <option value="">All statuses</option>
                <?php foreach (['submitted', 'pending', 'under_review', 'accepted', 'rejected', 'waitlisted'] as $statusOption): ?>
                    <option value="<?= e($statusOption) ?>" <?= (string) ($_GET['status'] ?? '') === $statusOption ? 'selected' : '' ?>><?= e(ucwords(str_replace('_', ' ', $statusOption))) ?></option>
                <?php endforeach; ?>
            </select></label>
            <button class="button button-outline" type="submit">Apply filter</button>
            <a class="button button-outline" href="admin?section=applications">Clear filter</a>
        </form>
    </section>
<?php elseif ($section === 'email-delivery'): ?>
    <section class="content-card"><p class="eyebrow">ANNOUNCEMENT EMAILS</p><h2>Failed deliveries</h2>
        <form method="post" action="admin?section=email-delivery"><input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="retry_all_failed_emails"><input type="hidden" name="section" value="email-delivery"><button class="button button-primary" type="submit">Retry all failed emails</button></form>
        <?php if (!$rows): ?><p class="muted">There are no failed or pending announcement emails.</p><?php else: ?><div class="table-wrap"><table><thead><tr><th>Announcement</th><th>Recipient</th><th>Status</th><th>Attempts</th><th>Last error</th><th>Updated</th></tr></thead><tbody><?php foreach ($rows as $delivery): ?><tr><td><?= e((string) $delivery['title']) ?></td><td><?= e((string) $delivery['recipient_email']) ?></td><td><?= e(ucfirst((string) $delivery['status'])) ?></td><td><?= e((string) $delivery['attempts']) ?></td><td><?= e(display_value($delivery['last_error'] ?? null)) ?></td><td><?= e(format_portal_date($delivery['updated_at'] ?? null, true)) ?></td></tr><?php endforeach; ?></tbody></table></div><?php endif; ?>
    </section>
<?php elseif ($section === 'settings'): ?>
    <?php $settingsData = $rows; ?>
    <?php $activeIntakes = array_values(array_filter($settingsData['intakes'] ?? [], static fn (array $record): bool => !empty($record['is_active']))); ?>
    <?php $activeTerms = array_values(array_filter($settingsData['terms'] ?? [], static fn (array $record): bool => !empty($record['is_active']))); ?>
    <section class="content-card"><p class="eyebrow">ACADEMIC CALENDAR</p><h2>Update active dates</h2>
        <?php if (!$activeIntakes || !$activeTerms): ?><p class="notice"><strong>Activate your calendar first.</strong><span>Choose an intake and term from their administrator sections before editing the active dates.</span></p><?php endif; ?>
        <form method="post" action="admin?section=settings" class="admin-create-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="update_academic_settings"><input type="hidden" name="section" value="settings">
            <label>Active intake<select name="intake_id" required><?php foreach ($settingsData['intakes'] ?? [] as $intake): if (empty($intake['is_active'])) continue; ?><option value="<?= e((string) $intake['id']) ?>"><?= e((string) $intake['name'] . ' · ' . $intake['academic_year_name']) ?></option><?php endforeach; ?></select></label>
            <label>Active term<select name="term_id" required><?php foreach ($settingsData['terms'] ?? [] as $termOption): if (empty($termOption['is_active'])) continue; ?><option value="<?= e((string) $termOption['id']) ?>"><?= e((string) $termOption['name'] . ' · ' . $termOption['academic_year_name']) ?></option><?php endforeach; ?></select></label>
            <?php foreach ([
                'admission_open_at' => ['Admissions open', 'intakes'],
                'admission_close_at' => ['Admissions close', 'intakes'],
                'enrollment_open_at' => ['Enrollment opens', 'intakes'],
                'enrollment_close_at' => ['Enrollment closes', 'intakes'],
                'registration_open_at' => ['Registration opens', 'terms'],
                'registration_close_at' => ['Registration closes', 'terms'],
            ] as $field => [$label, $collection]):
                $selectedRecord = null;
                foreach ($settingsData[$collection] ?? [] as $candidate) {
                    if (!empty($candidate['is_active'])) {
                        $selectedRecord = $candidate;
                        break;
                    }
                }
            ?><label><?= e($label) ?><input type="datetime-local" name="<?= e($field) ?>" value="<?= e($formatDateTimeLocal($selectedRecord[$field] ?? null)) ?>"></label><?php endforeach; ?>
            <button class="button button-primary" type="submit" <?= !$activeIntakes || !$activeTerms ? 'disabled' : '' ?>>Update academic dates</button>
        </form>
        <p class="muted small">Existing dates are shown below. Leave a date blank only when the corresponding window is not scheduled.</p>
        <?php foreach ($settingsData['intakes'] ?? [] as $intake): ?><p><?= e((string) $intake['name']) ?>: admissions <?= e(display_value($intake['admission_open_at'] ?? null)) ?> — <?= e(display_value($intake['admission_close_at'] ?? null)) ?>; enrollment <?= e(display_value($intake['enrollment_open_at'] ?? null)) ?> — <?= e(display_value($intake['enrollment_close_at'] ?? null)) ?></p><?php endforeach; ?>
        <?php foreach ($settingsData['terms'] ?? [] as $termOption): ?><p><?= e((string) $termOption['name']) ?>: registration <?= e(display_value($termOption['registration_open_at'] ?? null)) ?> — <?= e(display_value($termOption['registration_close_at'] ?? null)) ?></p><?php endforeach; ?>
    </section>
<?php endif; ?>

<?php if ($section === 'students'): ?>
    <section class="content-card"><p class="eyebrow">STUDENT ACCOUNTS</p><h2>Create a student account</h2>
        <?php if (empty($data['available_programmes'])): ?><p class="muted">Create and publish a programme before adding a student account.</p><?php endif; ?>
        <form method="post" action="admin?section=students" class="admin-create-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="create_student"><input type="hidden" name="section" value="students">
            <label>Full name<input name="full_name" maxlength="100" required></label><label>Email<input name="email" type="email" maxlength="100" required></label><label>Phone<input name="phone" type="tel" maxlength="20" required></label>
            <label>Account type<select name="role"><option value="Applicant">Applicant</option><option value="Student">Student</option></select></label>
            <label>Programme of interest<select name="programme_of_interest" required><option value="">Choose programme</option><?php foreach ($data['available_programmes'] ?? [] as $programme): ?><option value="<?= e((string) $programme['program_id']) ?>"><?= e((string) $programme['program_code'] . ' · ' . $programme['program_name']) ?></option><?php endforeach; ?></select></label>
            <label>Temporary password<input name="default_password" type="password" minlength="8" required></label><label>Date of birth<input name="date_of_birth" type="date"></label>
            <label>Gender<select name="gender"><option value="">Not specified</option><option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option></select></label>
            <label>Nationality<input name="nationality"></label><label>Previous school<input name="previous_school"></label><label>Highest qualification<input name="highest_qualification"></label><label class="wide-field">Residential address<input name="residential_address"></label>
            <button class="button button-primary" type="submit" <?= empty($data['available_programmes']) ? 'disabled' : '' ?>>Create student</button>
        </form>
    </section>
    <section class="content-card"><p class="eyebrow">ACCOUNT SUPPORT</p><h2>Reset a student password</h2>
        <form method="post" action="admin?section=students" class="admin-action-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="reset_student_password"><input type="hidden" name="section" value="students">
            <label>Student number<input name="student_number" required></label><label>Temporary password<input name="new_password" type="password" minlength="8" required></label>
            <button class="button button-outline" type="submit">Set temporary password</button>
        </form>
    </section>
    <?php if ($rows): ?>
        <section class="content-card">
            <div class="section-heading">
                <div><p class="eyebrow">STUDENT DIRECTORY</p><h2>Student and applicant accounts</h2></div>
                <span class="course-count"><?= count($rows) ?> records</span>
            </div>
            <label class="student-search"><span><?= portal_icon('search') ?> Find a student</span><input type="search" data-student-search placeholder="Search name, student number, email or role"></label>
            <div class="admin-student-list">
                <?php foreach ($rows as $row): ?>
                    <?php $studentId = (int) $row['user_id']; ?>
                    <article class="admin-student-record" data-student-record data-search="<?= e(strtolower(implode(' ', array_map(
                        static fn($value): string => (string) ($value ?? ''),
                        [$row['full_name'], $row['student_number'], $row['email'], $row['role']]
                    )))) ?>">
                        <div class="admin-student-summary">
                            <?php if (!empty($row['has_profile_photo'])): ?>
                                <img class="student-avatar" src="student-photo?id=<?= e((string) $studentId) ?>" alt="">
                            <?php else: ?>
                                <span class="student-avatar student-avatar-fallback" aria-hidden="true"><?= e(strtoupper(substr((string) $row['full_name'], 0, 1))) ?></span>
                            <?php endif; ?>
                            <div class="admin-student-identity">
                                <strong><?= e((string) $row['full_name']) ?></strong>
                                <span><?= e(display_value($row['student_number'] ?? null, 'Applicant · no student number')) ?> · <?= e((string) $row['email']) ?></span>
                                <small><?= e((string) $row['role']) ?> · <?= e((string) $row['application_count']) ?> applications · <?= e((string) $row['enrollment_count']) ?> enrollments</small>
                            </div>
                            <span class="status-pill <?= strtolower((string) $row['role']) === 'student' ? 'status-confirmed' : 'status-pending' ?>"><?= e((string) $row['role']) ?></span>
                        </div>
                        <details class="student-record-details">
                            <summary><?= portal_icon('edit') ?> View and edit record</summary>
                            <div class="student-record-body">
                                <div class="student-record-readonly">
                                    <p><strong>Student number</strong><span><?= e(display_value($row['student_number'] ?? null)) ?></span></p>
                                    <p><strong>Programme of interest</strong><span><?= e(display_value($row['interested_programme_name'] ?? null, 'Not selected')) ?></span></p>
                                    <p><strong>Applications</strong><span><?= e((string) $row['application_count']) ?></span></p>
                                    <p><strong>Enrollments</strong><span><?= e((string) $row['enrollment_count']) ?></span></p>
                                    <?php if (!empty($row['active_enrollment_count'])): ?>
                                        <p><strong>Current programme</strong><span><?= e(display_value($row['active_programme_name'] ?? null, 'Programme not available')) ?></span></p>
                                    <?php endif; ?>
                                </div>
                                <?php if (empty($row['active_enrollment_count'])): ?>
                                    <section class="content-card">
                                        <p class="eyebrow">PROGRAMME PLACEMENT</p>
                                        <h3>Assign a programme</h3>
                                        <p class="muted small">This confirms the student's place and leaves tuition unpaid. Record full tuition clearance before unit registration.</p>
                                        <?php if (!empty($data['enrollment_options'])): ?>
                                            <form method="post" action="admin?section=students" class="admin-action-form">
                                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                                <input type="hidden" name="action" value="assign_programme_enrollment">
                                                <input type="hidden" name="section" value="students">
                                                <input type="hidden" name="user_id" value="<?= e((string) $studentId) ?>">
                                                <label>Programme and intake<select name="placement_option" required>
                                                    <option value="">Choose programme and intake</option>
                                                    <?php foreach ($data['enrollment_options'] as $placement): ?>
                                                        <option value="<?= e((string) $placement['program_id'] . ':' . $placement['intake_id']) ?>"><?= e((string) $placement['program_code'] . ' · ' . $placement['program_name'] . ' — ' . $placement['intake_name'] . ' ' . $placement['academic_year_name']) ?></option>
                                                    <?php endforeach; ?>
                                                </select></label>
                                                <button class="button button-primary" type="submit">Assign programme and enroll</button>
                                            </form>
                                        <?php else: ?>
                                            <p class="muted">No published programme is open for an active intake. Publish a programme, activate an intake, and open the programme for that intake before assigning students.</p>
                                        <?php endif; ?>
                                    </section>
                                <?php endif; ?>
                                <form method="post" action="admin?section=students" enctype="multipart/form-data" class="admin-create-form student-edit-form">
                                    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                    <input type="hidden" name="action" value="update_student">
                                    <input type="hidden" name="section" value="students">
                                    <input type="hidden" name="id" value="<?= e((string) $studentId) ?>">
                                    <label>Full name<input name="full_name" maxlength="100" value="<?= e((string) $row['full_name']) ?>" required></label>
                                    <label>Email<input name="email" type="email" maxlength="100" value="<?= e((string) $row['email']) ?>" required></label>
                                    <label>Phone<input name="phone_number" maxlength="20" value="<?= e((string) $row['phone_number']) ?>" required></label>
                                    <label>Account status
                                        <select name="role">
                                            <option value="Applicant" <?= $row['role'] === 'Applicant' ? 'selected' : '' ?>>Applicant</option>
                                            <option value="Student" <?= $row['role'] === 'Student' ? 'selected' : '' ?>>Student</option>
                                        </select>
                                    </label>
                                    <label>Date of birth<input name="date_of_birth" type="date" value="<?= e((string) ($row['date_of_birth'] ?? '')) ?>"></label>
                                    <label>Gender<input name="gender" maxlength="32" value="<?= e((string) ($row['gender'] ?? '')) ?>"></label>
                                    <label>Nationality<input name="nationality" maxlength="80" value="<?= e((string) ($row['nationality'] ?? '')) ?>"></label>
                                    <label>National ID<input name="national_id" maxlength="80" value="<?= e((string) ($row['national_id'] ?? '')) ?>"></label>
                                    <label>Previous school<input name="previous_school" maxlength="180" value="<?= e((string) ($row['previous_school'] ?? '')) ?>"></label>
                                    <label>Highest qualification<input name="highest_qualification" maxlength="120" value="<?= e((string) ($row['highest_qualification'] ?? '')) ?>"></label>
                                    <label class="wide-field">Residential address<textarea name="residential_address" rows="2"><?= e((string) ($row['residential_address'] ?? '')) ?></textarea></label>
                                    <label>Emergency contact name<input name="emergency_contact_name" maxlength="160" value="<?= e((string) ($row['emergency_contact_name'] ?? '')) ?>"></label>
                                    <label>Emergency contact relationship<input name="emergency_contact_relationship" maxlength="80" value="<?= e((string) ($row['emergency_contact_relationship'] ?? '')) ?>"></label>
                                    <label>Emergency contact phone<input name="emergency_contact_phone" maxlength="40" value="<?= e((string) ($row['emergency_contact_phone'] ?? '')) ?>"></label>
                                    <label class="wide-field">Profile photo <span class="field-hint">JPEG, PNG or WebP · maximum 2 MB</span><input name="profile_photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
                                    <button class="button button-primary" type="submit"><?= portal_icon('save') ?> Save student record</button>
                                </form>
                                <form method="post" action="admin?section=students" class="student-delete-form" onsubmit="return confirm('Delete this account? Accounts with applications, enrollment, or registration history are protected.');">
                                    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                    <input type="hidden" name="action" value="delete_student">
                                    <input type="hidden" name="section" value="students">
                                    <input type="hidden" name="id" value="<?= e((string) $studentId) ?>">
                                    <label class="checkbox-line"><input type="checkbox" name="confirm_delete" value="1" required><span>I understand this permanently deletes the account if it has no academic history.</span></label>
                                    <button class="button button-danger" type="submit"><?= portal_icon('trash') ?> Delete account</button>
                                </form>
                            </div>
                        </details>
                    </article>
                <?php endforeach; ?>
                <p class="student-search-empty" data-student-empty hidden>No accounts match your search.</p>
            </div>
        </section>
        <script>
        (() => {
            const search = document.querySelector('[data-student-search]');
            const records = Array.from(document.querySelectorAll('[data-student-record]'));
            const empty = document.querySelector('[data-student-empty]');
            if (!search) return;
            search.addEventListener('input', () => {
                const query = search.value.trim().toLowerCase();
                let visible = 0;
                records.forEach((record) => {
                    const match = record.dataset.search.includes(query);
                    record.hidden = !match;
                    if (match) visible += 1;
                });
                empty.hidden = visible > 0;
            });
        })();
        </script>
    <?php endif; ?>
<?php elseif ($section === 'programs'): ?>
    <section class="content-card"><p class="eyebrow">PROGRAMME CATALOGUE</p><h2>Create a programme</h2>
        <form method="post" action="admin?section=programs" class="admin-create-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="create_program"><input type="hidden" name="section" value="programs">
            <label>Programme code<input name="program_code" maxlength="24" required></label><label>Programme name<input name="program_name" maxlength="180" required></label>
            <label>Category<input name="category" maxlength="80" value="General"></label><label>Duration (months)<input name="duration_months" type="number" min="1" required></label>
            <label>Tuition fee<input name="tuition_fee" type="number" min="0" step="0.01" placeholder="e.g. 1200000" required></label><label class="wide-field">Description<textarea name="description" rows="3"></textarea></label>
            <label class="checkbox-line"><input type="checkbox" name="is_active" value="1"><span>Publish immediately and include in active intakes</span></label>
            <button class="button button-primary" type="submit">Create programme</button>
        </form>
    </section>
    <?php if ($rows): ?>
        <section class="content-card">
            <div class="section-heading"><div><p class="eyebrow">PROGRAMME DETAILS</p><h2>Manage existing programmes</h2></div><span class="course-count"><?= count($rows) ?> programmes</span></div>
            <div class="admin-programme-list">
                <?php foreach ($rows as $row): ?>
                    <details class="admin-programme-record">
                        <summary><span class="programme-summary-icon"><?= portal_icon('book') ?></span><span><strong><?= e((string) $row['program_name']) ?></strong><small><?= e((string) $row['program_code']) ?> · <?= e((string) $row['category']) ?></small></span><span class="status-pill <?= !empty($row['is_active']) ? 'status-open' : 'status-closed' ?>"><?= !empty($row['is_active']) ? 'Published' : 'Unpublished' ?></span></summary>
                        <form method="post" action="admin?section=programs" class="admin-create-form">
                            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                            <input type="hidden" name="action" value="update_program">
                            <input type="hidden" name="section" value="programs">
                            <input type="hidden" name="id" value="<?= e((string) $row['program_id']) ?>">
                            <label>Programme code<input name="program_code" maxlength="24" value="<?= e((string) $row['program_code']) ?>" required></label>
                            <label>Programme name<input name="program_name" maxlength="180" value="<?= e((string) $row['program_name']) ?>" required></label>
                            <label>Category<input name="category" maxlength="80" value="<?= e((string) $row['category']) ?>" required></label>
                            <label>Duration (months)<input name="duration_months" type="number" min="1" value="<?= e((string) $row['duration_months']) ?>" required></label>
                            <label>Tuition fee<input name="tuition_fee" type="number" min="0" step="0.01" value="<?= e((string) $row['tuition_fee']) ?>" required></label>
                            <label class="wide-field">Description<textarea name="description" rows="3"><?= e((string) ($row['description'] ?? '')) ?></textarea></label>
                            <label class="checkbox-line"><input type="checkbox" name="is_active" value="1" <?= !empty($row['is_active']) ? 'checked' : '' ?>><span>Published in the public catalogue</span></label>
                            <button class="button button-primary" type="submit"><?= portal_icon('save') ?> Save programme details</button>
                        </form>
                    </details>
                <?php endforeach; ?>
            </div>
        </section>
    <?php endif; ?>
<?php elseif ($section === 'units'): ?>
    <section class="content-card"><p class="eyebrow">COURSE CATALOGUE</p><h2>Add a course unit</h2>
        <?php if (!$availablePrograms || !$availableTerms): ?><p class="muted">Create a programme and academic term first.</p><?php else: ?>
        <form method="post" action="admin?section=units" class="admin-create-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="create_course_unit"><input type="hidden" name="section" value="units">
            <label>Programme<select name="programme_id" required><?php foreach ($availablePrograms as $program): ?><option value="<?= e((string) $program['program_id']) ?>"><?= e((string) $program['program_code'] . ' · ' . $program['program_name']) ?></option><?php endforeach; ?></select></label>
            <label>Term<select name="term_id" required><?php foreach ($availableTerms as $term): ?><option value="<?= e((string) $term['id']) ?>"><?= e((string) $term['name']) ?></option><?php endforeach; ?></select></label>
            <label>Unit code<input name="code" maxlength="20" required></label><label>Unit name<input name="name" maxlength="150" required></label>
            <label>Credit units<input name="credit_units" type="number" min="1" value="3" required></label>
            <label class="checkbox-line"><input type="checkbox" name="is_core" value="1" checked><span>Core unit (required for registration)</span></label>
            <label class="wide-field">Description<textarea name="description" rows="3"></textarea></label>
            <button class="button button-primary" type="submit">Add course unit</button>
        </form><?php endif; ?>
    </section>
<?php elseif ($section === 'academic-years'): ?>
    <section class="content-card"><p class="eyebrow">ACADEMIC CALENDAR</p><h2>Create an academic year</h2>
        <form method="post" action="admin?section=academic-years" class="admin-create-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="create_academic_year"><input type="hidden" name="section" value="academic-years">
            <label>Name<input name="name" maxlength="50" placeholder="e.g. 2026" required></label><label>Start date<input name="start_date" type="date" required></label><label>End date<input name="end_date" type="date" required></label>
            <label class="checkbox-line"><input type="checkbox" name="is_active" value="1"><span>Set as active academic year</span></label>
            <button class="button button-primary" type="submit">Create academic year</button>
        </form>
    </section>
<?php elseif ($section === 'intakes'): ?>
    <section class="content-card"><p class="eyebrow">ADMISSIONS SCHEDULE</p><h2>Create an intake</h2>
        <?php if (!$availableYears): ?><p class="muted">Create an academic year first.</p><?php else: ?>
        <form method="post" action="admin?section=intakes" class="admin-create-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="create_intake"><input type="hidden" name="section" value="intakes">
            <label>Intake name<input name="name" maxlength="100" placeholder="e.g. January intake" required></label>
            <label>Academic year<select name="academic_year_id" required><?php foreach ($availableYears as $year): ?><option value="<?= e((string) $year['id']) ?>"><?= e((string) $year['name']) ?></option><?php endforeach; ?></select></label>
            <label>Admissions open<input name="admission_open_at" type="datetime-local"></label><label>Admissions close<input name="admission_close_at" type="datetime-local"></label>
            <label>Enrollment opens<input name="enrollment_open_at" type="datetime-local"></label><label>Enrollment closes<input name="enrollment_close_at" type="datetime-local"></label>
            <label class="checkbox-line"><input type="checkbox" name="is_active" value="1" checked><span>Make this the active intake</span></label>
            <button class="button button-primary" type="submit">Create intake</button>
        </form><?php endif; ?>
    </section>
<?php elseif ($section === 'terms'): ?>
    <section class="content-card"><p class="eyebrow">ACADEMIC CALENDAR</p><h2>Create a term</h2>
        <?php if (!$availableYears): ?><p class="muted">Create an academic year first.</p><?php else: ?>
        <form method="post" action="admin?section=terms" class="admin-create-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="create_term"><input type="hidden" name="section" value="terms">
            <label>Term name<input name="name" maxlength="50" placeholder="e.g. Semester 1" required></label>
            <label>Academic year<select name="academic_year_id" required><?php foreach ($availableYears as $year): ?><option value="<?= e((string) $year['id']) ?>"><?= e((string) $year['name']) ?></option><?php endforeach; ?></select></label>
            <label>Start date<input name="start_date" type="date"></label><label>End date<input name="end_date" type="date"></label>
            <label>Registration opens<input name="registration_open_at" type="datetime-local"></label><label>Registration closes<input name="registration_close_at" type="datetime-local"></label>
            <label>Minimum credits<input name="min_credits" type="number" min="0" value="9" required></label><label>Maximum credits<input name="max_credits" type="number" min="0" value="21" required></label>
            <label class="checkbox-line"><input type="checkbox" name="is_active" value="1" checked><span>Make this the active term for student registration</span></label>
            <button class="button button-primary" type="submit">Create term</button>
        </form><?php endif; ?>
    </section>
<?php elseif ($section === 'applications' && $rows): ?>
    <?php foreach ($rows as $row): ?>
        <article class="content-card admin-record">
            <div class="section-heading"><div><p class="eyebrow">APPLICATION #<?= e((string) ($row['id'] ?? '')) ?></p><h2><?= e((string) ($row['applicant_name'] ?? 'Applicant')) ?> · <?= e((string) ($row['programme_name'] ?? 'Programme')) ?></h2></div><span class="status-pill status-pending"><?= e(ucwords(str_replace('_', ' ', (string) ($row['status'] ?? 'pending')))) ?></span></div>
            <?php render_info_rows([['Email', $row['email'] ?? null], ['Phone', $row['phone_number'] ?? null], ['Intake', $row['intake_name'] ?? null], ['Qualification', $row['entry_qualification'] ?? null], ['Submitted', format_portal_date($row['submitted_at'] ?? null, true)], ['Notes', $row['special_notes'] ?? null]]); ?>
            <?php if (in_array(($row['status'] ?? ''), ['submitted', 'pending', 'under_review'], true)): ?>
                <form method="post" action="admin?section=applications" class="admin-action-form">
                    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="decide_application"><input type="hidden" name="section" value="applications"><input type="hidden" name="id" value="<?= e((string) $row['id']) ?>">
                    <label>Remarks<input name="remarks" maxlength="1000"></label>
                    <button class="button button-primary" name="decision" value="accepted">Accept</button><button class="button button-outline" name="decision" value="waitlisted">Waitlist</button><button class="button button-danger" name="decision" value="rejected">Reject</button>
                </form>
            <?php endif; ?>
        </article>
    <?php endforeach; ?>
<?php elseif ($section === 'applications'): ?>
    <section class="empty-state"><h2>No applications match this filter</h2><p>Change the status filter or clear it to view all applications.</p></section>
<?php elseif ($section === 'enrollments' && $rows): ?>
    <?php foreach ($rows as $row): ?>
        <article class="content-card admin-record">
            <div class="section-heading"><div><p class="eyebrow">ENROLLMENT #<?= e((string) ($row['id'] ?? '')) ?></p><h2><?= e((string) ($row['full_name'] ?? 'Student')) ?> · <?= e((string) ($row['programme_name'] ?? 'Programme')) ?></h2></div><span class="status-pill status-pending"><?= e(ucfirst((string) ($row['status'] ?? 'pending'))) ?></span></div>
            <?php render_info_rows([['Student number', $row['student_number'] ?? null], ['Intake', $row['intake_name'] ?? null], ['Payment clearance', $row['payment_status'] ?? 'unpaid']]); ?>
            <div class="admin-action-row">
                <form method="post" action="admin?section=enrollments"><input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="update_payment"><input type="hidden" name="section" value="enrollments"><input type="hidden" name="id" value="<?= e((string) $row['id']) ?>"><label>Payment status<select name="payment_status"><option value="unpaid" <?= ($row['payment_status'] ?? '') === 'unpaid' ? 'selected' : '' ?>>Unpaid</option><option value="partial" <?= ($row['payment_status'] ?? '') === 'partial' ? 'selected' : '' ?>>Partial</option><option value="cleared" <?= ($row['payment_status'] ?? '') === 'cleared' ? 'selected' : '' ?>>Cleared in full</option></select></label><button class="button button-outline" type="submit">Update payment</button></form>
                <?php if (($row['status'] ?? '') !== 'confirmed'): ?><form method="post" action="admin?section=enrollments"><input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="confirm_enrollment"><input type="hidden" name="section" value="enrollments"><input type="hidden" name="id" value="<?= e((string) $row['id']) ?>"><button class="button button-primary" type="submit">Confirm enrollment</button></form><?php endif; ?>
            </div>
        </article>
    <?php endforeach; ?>
<?php elseif ($section === 'announcements'): ?>
    <section class="content-card"><p class="eyebrow">INSTITUTION NOTICES</p><h2>Publish an announcement</h2>
        <form method="post" action="admin?section=announcements" class="inline-form">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="publish_announcement"><input type="hidden" name="section" value="announcements">
            <label>Title<input name="title" maxlength="180" required></label><label>Message<textarea name="body" rows="5" required></textarea></label>
            <label>Audience<select name="audience"><option value="all">Everyone</option><option value="applicants">Applicants</option><option value="students">Students</option><option value="programme">Programme</option></select></label>
            <label>Programme (required for programme-specific notices)<select name="programme_id"><option value="">Choose a programme</option><?php foreach ($availablePrograms as $program): ?><option value="<?= e((string) $program['program_id']) ?>"><?= e((string) $program['program_code'] . ' · ' . $program['program_name']) ?></option><?php endforeach; ?></select></label>
            <label class="wide-field"><span><input type="checkbox" name="send_email" value="1"> Also email this announcement to users in the selected audience</span></label>
            <button class="button button-primary" type="submit">Publish announcement</button>
        </form>
    </section>
    <?php if ($rows): ?><section class="content-card">
        <div class="section-heading"><div><p class="eyebrow">PUBLISHED NOTICES</p><h2>Announcements</h2></div><span class="course-count"><?= count($rows) ?> records</span></div>
        <?php foreach ($rows as $notice): ?><article class="announcement-card">
            <p class="eyebrow"><?= e(strtoupper((string) ($notice['audience'] ?? 'ALL'))) ?> · <?= e(format_portal_date($notice['created_at'] ?? null, true)) ?></p>
            <h2><?= e((string) $notice['title']) ?></h2><p><?= nl2br(e((string) $notice['body'])) ?></p>
            <?php $noticeDeliveries = portal_announcement_email_delivery((int) $notice['id']); ?>
            <?php if ($noticeDeliveries): ?>
                <?php
                $sentCount = count(array_filter($noticeDeliveries, static fn (array $delivery): bool => $delivery['status'] === 'sent'));
                $failedCount = count(array_filter($noticeDeliveries, static fn (array $delivery): bool => $delivery['status'] === 'failed'));
                $pendingCount = count($noticeDeliveries) - $sentCount - $failedCount;
                ?>
                <p class="muted small">Email status: <?= e((string) $sentCount) ?> sent, <?= e((string) $failedCount) ?> failed, <?= e((string) $pendingCount) ?> pending.</p>
                <?php if ($failedCount + $pendingCount > 0): ?>
                    <form method="post" action="admin?section=announcements" class="admin-action-form">
                        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="retry_announcement_emails"><input type="hidden" name="section" value="announcements"><input type="hidden" name="id" value="<?= e((string) $notice['id']) ?>">
                        <button class="button button-outline" type="submit">Retry unsent emails</button>
                    </form>
                <?php endif; ?>
            <?php endif; ?>
        </article><?php endforeach; ?>
    </section><?php endif; ?>
<?php endif; ?>

<?php if ($rows): ?>
    <?php if (!in_array($section, ['applications', 'enrollments', 'students', 'announcements'], true)): ?>
        <section class="content-card">
            <div class="section-heading"><div><p class="eyebrow">PORTAL RECORDS</p><h2><?= e($sectionLabel) ?></h2></div><span class="course-count"><?= count($rows) ?> records</span></div>
            <div class="table-wrap"><table><thead><tr>
                <?php $columns = array_values(array_filter(array_keys($rows[0]), static fn ($key) => !in_array(strtolower((string) $key), ['profile_photo_data', 'file_uri', 'password_hash', 'password_salt'], true))); ?>
                <?php foreach ($columns as $column): ?><th><?= e(ucwords(str_replace('_', ' ', (string) $column))) ?></th><?php endforeach; ?>
            </tr></thead><tbody><?php foreach ($rows as $row): ?><tr><?php foreach ($columns as $column): ?><td><?= e(display_value($row[$column] ?? null)) ?></td><?php endforeach; ?></tr><?php endforeach; ?></tbody></table></div>
            <?php if (in_array($section, ['programs', 'academic-years', 'intakes', 'terms'], true)): ?>
                <div class="admin-record-actions">
                    <?php foreach ($rows as $record):
                        $recordId = $record['program_id'] ?? $record['id'] ?? null;
                        $isActive = (bool) ($record['is_active'] ?? false);
                        $kind = $section === 'programs' ? 'program' : ($section === 'academic-years' ? 'academic_year' : ($section === 'intakes' ? 'intake' : 'term'));
                        if (!$recordId || ($section !== 'programs' && $isActive)) continue;
                        $nextActive = $section === 'programs' ? !$isActive : true;
                    ?>
                        <form method="post" action="admin?section=<?= e($section) ?>">
                            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="catalog_update"><input type="hidden" name="section" value="<?= e($section) ?>">
                            <input type="hidden" name="kind" value="<?= e($kind) ?>"><input type="hidden" name="id" value="<?= e((string) $recordId) ?>"><input type="hidden" name="is_active" value="<?= $nextActive ? '1' : '0' ?>">
                            <button class="button button-outline" type="submit"><?= $section === 'programs' ? ($isActive ? 'Unpublish' : 'Publish') : 'Activate' ?> <?= e((string) ($record['program_name'] ?? $record['name'] ?? 'record')) ?></button>
                        </form>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </section>
    <?php endif; ?>
<?php elseif (!in_array($section, ['dashboard', 'students', 'announcements'], true)): ?>
    <section class="empty-state"><h2>No <?= e(strtolower($sectionLabel)) ?> found</h2><p>Records will appear here when they are created in the portal.</p></section>
<?php endif; ?>
<?php render_page_end(); ?>
