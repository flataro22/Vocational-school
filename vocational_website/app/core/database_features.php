<?php
declare(strict_types=1);

function portal_ensure_feature_schema(): void
{
    static $schemaReady = false;
    if ($schemaReady) {
        return;
    }

    $pdo = database_connection();
    foreach ([
        'course_unit_id' => 'INT(11) NULL',
        'term_id' => 'INT(11) NULL',
    ] as $column => $definition) {
        if (!db_row("SHOW COLUMNS FROM student_grades LIKE '{$column}'")) {
            $pdo->exec("ALTER TABLE student_grades ADD COLUMN {$column} {$definition}");
        }
    }
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS email_change_tokens (
            user_id INT(11) NOT NULL PRIMARY KEY,
            new_email VARCHAR(100) NOT NULL,
            code_hash VARCHAR(255) NOT NULL,
            attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
            expires_at DATETIME NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY email_change_address (new_email)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS announcement_email_deliveries (
            id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
            announcement_id INT(11) NOT NULL,
            user_id INT(11) NOT NULL,
            recipient_email VARCHAR(100) NOT NULL,
            status ENUM(\'pending\', \'sent\', \'failed\') NOT NULL DEFAULT \'pending\',
            attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            last_error VARCHAR(500) DEFAULT NULL,
            sent_at DATETIME DEFAULT NULL,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY announcement_email_recipient (announcement_id, user_id),
            KEY announcement_email_status (announcement_id, status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
    $schemaReady = true;
}

function portal_ensure_programme_interest_schema(): void
{
    static $schemaReady = false;
    if ($schemaReady) {
        return;
    }

    database_connection()->exec(
        'CREATE TABLE IF NOT EXISTS student_programme_interests (
            user_id INT(11) NOT NULL PRIMARY KEY,
            programme_id INT(11) NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY student_programme_interest_programme (programme_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
    $schemaReady = true;
}

function portal_record_audit(string $action, string $entity, ?int $entityId, array $details = []): void
{
    $actor = $_SESSION['admin'] ?? $_SESSION['student'] ?? null;
    db_execute(
        'INSERT INTO audit_log (actor_id, actor_role, action, entity, entity_id, details)
         VALUES (?, ?, ?, ?, ?, ?)',
        [
            is_array($actor) ? (int) ($actor['user_id'] ?? 0) : null,
            isset($_SESSION['admin']) ? 'Admin' : (isset($_SESSION['student']) ? 'Student' : null),
            substr($action, 0, 80),
            substr($entity, 0, 50),
            $entityId,
            $details ? json_encode($details, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) : null,
        ]
    );
}

function portal_student_academic_results(int $userId): array
{
    portal_ensure_feature_schema();
    return db_rows(
        'SELECT g.grade_id, g.practical_score, g.theory_score, g.final_competency_status,
                e.enrollment_id, e.academic_term, e.enrollment_date, e.student_number,
                COALESCE(t.name, e.academic_term) AS term_name,
                COALESCE(u.code, pc.course_code, \'Course\') AS course_code,
                COALESCE(u.name, pc.course_name, \'Course result\') AS course_name,
                COALESCE(u.credit_units, 0) AS credit_units,
                COALESCE(vp.program_name, p.name) AS programme_name,
                COALESCE(ay.name, \'\') AS academic_year
         FROM student_grades g
         JOIN enrollments e ON e.enrollment_id = g.enrollment_id
         LEFT JOIN course_units u ON u.id = g.course_unit_id
         LEFT JOIN terms t ON t.id = g.term_id
         LEFT JOIN course_schedules cs ON cs.schedule_id = e.schedule_id
         LEFT JOIN program_courses pc ON pc.course_id = cs.course_id
         LEFT JOIN vocational_programs vp ON vp.program_id = e.programme_id
         LEFT JOIN programs p ON p.id = pc.program_id
         LEFT JOIN academic_years ay ON ay.id = t.academic_year_id
         WHERE e.student_id = ? OR e.user_id = ?
         ORDER BY COALESCE(t.start_date, e.enrollment_date) DESC, course_code',
        [$userId, $userId]
    );
}

function portal_student_attendance(int $userId): array
{
    return db_rows(
        'SELECT a.attendance_id, a.date, a.status, e.enrollment_id, e.academic_term,
                e.academic_term AS term_name,
                COALESCE(pc.course_code, \'Course\') AS course_code,
                COALESCE(pc.course_name, \'Course\') AS course_name
         FROM attendance_records a
         JOIN enrollments e ON e.enrollment_id = a.enrollment_id
         LEFT JOIN course_schedules cs ON cs.schedule_id = e.schedule_id
         LEFT JOIN program_courses pc ON pc.course_id = cs.course_id
         WHERE e.student_id = ? OR e.user_id = ?
         ORDER BY a.date DESC, a.attendance_id DESC',
        [$userId, $userId]
    );
}

function portal_announcement_email_queue(int $announcementId, array $recipients): void
{
    portal_ensure_feature_schema();
    $statement = database_connection()->prepare(
        'INSERT INTO announcement_email_deliveries (announcement_id, user_id, recipient_email)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE recipient_email = VALUES(recipient_email),
             status = IF(status = \'sent\', status, \'pending\')'
    );
    foreach ($recipients as $recipient) {
        $statement->execute([
            $announcementId,
            (int) $recipient['user_id'],
            (string) $recipient['email'],
        ]);
    }
}

function portal_announcement_email_delivery(int $announcementId): array
{
    portal_ensure_feature_schema();
    return db_rows(
        'SELECT d.id, d.announcement_id, d.user_id, d.recipient_email, d.status, d.attempts,
                d.last_error, d.sent_at, u.full_name
         FROM announcement_email_deliveries d JOIN users u ON u.user_id = d.user_id
         WHERE d.announcement_id = ? ORDER BY d.id',
        [$announcementId]
    );
}

function portal_announcement_email_pending(int $announcementId): array
{
    portal_ensure_feature_schema();
    return db_rows(
        'SELECT d.id, d.recipient_email, u.full_name
         FROM announcement_email_deliveries d JOIN users u ON u.user_id = d.user_id
         WHERE d.announcement_id = ? AND d.status IN (\'pending\', \'failed\')
         ORDER BY d.id',
        [$announcementId]
    );
}

function portal_failed_announcement_deliveries(): array
{
    portal_ensure_feature_schema();
    return db_rows(
        'SELECT d.id, d.announcement_id, d.recipient_email, d.status, d.attempts,
                d.last_error, d.updated_at, a.title
         FROM announcement_email_deliveries d
         JOIN announcements a ON a.id = d.announcement_id
         WHERE d.status IN (\'failed\', \'pending\')
         ORDER BY d.updated_at DESC, d.id DESC'
    );
}

function portal_send_announcement_delivery_batch(int $announcementId): array
{
    require_once __DIR__ . '/../services/email.php';
    $notice = db_row('SELECT title, body FROM announcements WHERE id = ?', [$announcementId]);
    if (!$notice) {
        throw new RuntimeException('Announcement was not found.');
    }
    if (!portal_email_is_configured()) {
        throw new RuntimeException('Email delivery is not configured.');
    }
    $deliveries = portal_announcement_email_pending($announcementId);
    $sent = 0;
    $failed = 0;
    foreach ($deliveries as $delivery) {
        try {
            portal_send_announcement_email(
                (string) $delivery['recipient_email'],
                (string) $delivery['full_name'],
                (string) $notice['title'],
                (string) $notice['body']
            );
            portal_mark_announcement_email_delivery((int) $delivery['id'], 'sent');
            $sent++;
        } catch (Throwable $exception) {
            portal_log_email_error($exception, 'Announcement');
            portal_mark_announcement_email_delivery(
                (int) $delivery['id'],
                'failed',
                $exception->getMessage()
            );
            $failed++;
        }
    }
    return ['sent' => $sent, 'failed' => $failed, 'attempted' => count($deliveries)];
}

function portal_mark_announcement_email_delivery(
    int $deliveryId,
    string $status,
    ?string $error = null
): void {
    if (!in_array($status, ['sent', 'failed'], true)) {
        throw new RuntimeException('Invalid email delivery status.');
    }
    portal_ensure_feature_schema();
    db_execute(
        'UPDATE announcement_email_deliveries
         SET status = ?, attempts = attempts + 1, last_error = ?, sent_at = ?
         WHERE id = ?',
        [$status, $error === null ? null : substr($error, 0, 500), $status === 'sent' ? date('Y-m-d H:i:s') : null, $deliveryId]
    );
}

function portal_start_email_change(int $userId, string $newEmail): string
{
    portal_ensure_feature_schema();
    $newEmail = strtolower(trim($newEmail));
    if (!filter_var($newEmail, FILTER_VALIDATE_EMAIL) || strlen($newEmail) > 100) {
        throw new RuntimeException('Enter a valid email address.');
    }
    $currentAccount = db_row('SELECT email FROM users WHERE user_id = ?', [$userId]);
    if (!$currentAccount) {
        throw new RuntimeException('The student account could not be found.');
    }
    if (strtolower((string) $currentAccount['email']) === $newEmail) {
        throw new RuntimeException('That is already the email address on your account.');
    }
    if (db_row('SELECT user_id FROM users WHERE LOWER(email) = LOWER(?) AND user_id <> ?', [$newEmail, $userId])) {
        throw new RuntimeException('That email address is already in use.');
    }
    if (db_row('SELECT user_id FROM email_change_tokens WHERE LOWER(new_email) = LOWER(?) AND user_id <> ?', [$newEmail, $userId])) {
        throw new RuntimeException('That email address is awaiting verification for another account.');
    }
    if (db_row(
        'SELECT user_id FROM email_change_tokens WHERE user_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL 1 MINUTE)',
        [$userId]
    )) {
        throw new RuntimeException('Wait one minute before requesting another verification code.');
    }
    $code = str_pad((string) random_int(0, 99999999), 8, '0', STR_PAD_LEFT);
    db_execute(
        'INSERT INTO email_change_tokens (user_id, new_email, code_hash, attempts, expires_at, created_at)
         VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 30 MINUTE), NOW())
         ON DUPLICATE KEY UPDATE new_email = VALUES(new_email), code_hash = VALUES(code_hash),
             attempts = 0, expires_at = VALUES(expires_at), created_at = NOW()',
        [$userId, $newEmail, password_hash($code, PASSWORD_DEFAULT)]
    );

    return $code;
}

function portal_confirm_email_change(int $userId, string $code): void
{
    portal_ensure_feature_schema();
    if (!preg_match('/\A[0-9]{8}\z/', $code)) {
        throw new RuntimeException('Enter the 8-digit verification code.');
    }
    $pdo = database_connection();
    $pdo->beginTransaction();
    try {
        $pending = db_row(
            'SELECT new_email, code_hash, attempts FROM email_change_tokens
             WHERE user_id = ? AND expires_at > NOW() FOR UPDATE',
            [$userId]
        );
        if (!$pending || (int) $pending['attempts'] >= 5) {
            throw new RuntimeException('The email verification code is invalid or expired. Request a new code.');
        }
        if (!password_verify($code, (string) $pending['code_hash'])) {
            db_execute('UPDATE email_change_tokens SET attempts = attempts + 1 WHERE user_id = ?', [$userId]);
            $pdo->commit();
            throw new RuntimeException('The verification code is incorrect.');
        }
        if (db_row('SELECT user_id FROM users WHERE LOWER(email) = LOWER(?) AND user_id <> ?', [
            $pending['new_email'],
            $userId,
        ])) {
            throw new RuntimeException('That email address is already in use.');
        }
        db_execute('UPDATE users SET email = ? WHERE user_id = ?', [$pending['new_email'], $userId]);
        db_execute('DELETE FROM email_change_tokens WHERE user_id = ?', [$userId]);
        $pdo->commit();
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $exception;
    }
}

function portal_cancel_email_change(int $userId): void
{
    portal_ensure_feature_schema();
    db_execute('DELETE FROM email_change_tokens WHERE user_id = ?', [$userId]);
}

function portal_audit_entries(int $limit = 200): array
{
    $limit = max(1, min($limit, 500));
    return db_rows(
        'SELECT a.id, a.actor_id, a.actor_role, a.action, a.entity, a.entity_id, a.details,
                a.created_at, u.full_name AS actor_name
         FROM audit_log a LEFT JOIN users u ON u.user_id = a.actor_id
         ORDER BY a.created_at DESC, a.id DESC LIMIT ' . $limit
    );
}

function portal_report_rows(string $report, array $filters = []): array
{
    if ($report === 'applications') {
        $sql = 'SELECT u.student_number, u.full_name, u.email, a.status, p.program_name,
                       i.name AS intake_name, a.submitted_at
                FROM applications a JOIN users u ON u.user_id = a.applicant_id
                LEFT JOIN vocational_programs p ON p.program_id = a.program_id
                LEFT JOIN intakes i ON i.id = a.intake_id WHERE 1 = 1';
        $parameters = [];
        if (!empty($filters['status'])) {
            $sql .= ' AND a.status = ?';
            $parameters[] = $filters['status'];
        }
        return db_rows($sql . ' ORDER BY a.submitted_at DESC', $parameters);
    }
    if ($report === 'enrollments') {
        return db_rows(
            'SELECT e.student_number, u.full_name, u.email, p.program_name, e.academic_term,
                    e.status, e.payment_status, e.enrollment_date
             FROM enrollments e JOIN users u ON u.user_id = e.student_id
             LEFT JOIN vocational_programs p ON p.program_id = e.programme_id
             ORDER BY e.enrollment_date DESC'
        );
    }
    if ($report === 'students') {
        return db_rows(
            "SELECT student_number, full_name, email, phone_number, role, created_at
             FROM users WHERE role IN ('Applicant', 'Student') ORDER BY full_name"
        );
    }
    if ($report === 'results') {
        portal_ensure_feature_schema();
        $userId = (int) ($filters['user_id'] ?? 0);
        return $userId > 0
            ? portal_student_academic_results($userId)
            : db_rows(
                'SELECT u.student_number, u.full_name, e.academic_term, g.practical_score,
                        g.theory_score, g.final_competency_status, g.grade_id
                 FROM student_grades g JOIN enrollments e ON e.enrollment_id = g.enrollment_id
                 JOIN users u ON u.user_id = e.student_id
                 ORDER BY u.full_name, e.academic_term'
            );
    }
    throw new RuntimeException('Choose a valid report.');
}

function portal_student_progress(int $userId): array
{
    $application = portal_latest_application($userId);
    $enrollment = portal_latest_enrollment($userId);
    $term = portal_active_term();
    $paymentStatus = (string) ($enrollment['payment_status'] ?? 'unpaid');
    $registered = $term
        ? (int) (db_row(
            "SELECT COUNT(*) AS total FROM registrations
             WHERE student_id = ? AND term_id = ? AND status = 'registered'",
            [$userId, $term['id']]
        )['total'] ?? 0)
        : 0;

    return [
        ['Application submitted', $application ? (string) $application['submitted_at'] : null, (bool) $application],
        ['Application reviewed', $application && !empty($application['reviewed_at']) ? (string) $application['reviewed_at'] : null, !empty($application['reviewed_at'])],
        ['Enrollment confirmed', $enrollment && in_array(strtolower((string) $enrollment['status']), ['confirmed', 'enrolled'], true)
            ? (string) ($enrollment['confirmed_at'] ?? $enrollment['created_at'] ?? '')
            : null, $enrollment && in_array(strtolower((string) $enrollment['status']), ['confirmed', 'enrolled'], true)],
        ['Fees cleared', $paymentStatus === 'cleared' ? (string) ($enrollment['payment_cleared_at'] ?? '') : null, $paymentStatus === 'cleared'],
        ['Units registered', $registered > 0 ? (string) $registered : null, $registered > 0],
    ];
}
