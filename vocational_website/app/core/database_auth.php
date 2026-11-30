<?php
declare(strict_types=1);

function portal_password_reset_user(string $email): ?array
{
    return db_row(
        "SELECT user_id, full_name, email FROM users
         WHERE LOWER(email) = LOWER(?) AND role IN ('Applicant', 'Student')
         LIMIT 1",
        [$email]
    );
}

function portal_ensure_password_reset_table(): void
{
    static $tableReady = false;
    if ($tableReady) {
        return;
    }

    database_connection()->exec(
        'CREATE TABLE IF NOT EXISTS password_reset_tokens (
            user_id INT(11) NOT NULL PRIMARY KEY,
            token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            code_hash VARCHAR(255) NULL,
            code_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
            expires_at DATETIME NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY password_reset_token_hash (token_hash)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
    if (!db_row("SHOW COLUMNS FROM password_reset_tokens LIKE 'code_hash'")) {
        database_connection()->exec(
            'ALTER TABLE password_reset_tokens ADD COLUMN code_hash VARCHAR(255) NULL AFTER token_hash'
        );
    }
    if (!db_row("SHOW COLUMNS FROM password_reset_tokens LIKE 'code_attempts'")) {
        database_connection()->exec(
            'ALTER TABLE password_reset_tokens ADD COLUMN code_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER code_hash'
        );
    }
    $tableReady = true;
}

function portal_create_password_reset_token(int $userId): ?array
{
    portal_ensure_password_reset_table();

    $recentRequest = db_row(
        'SELECT created_at FROM password_reset_tokens
         WHERE user_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 1 MINUTE)',
        [$userId]
    );
    if ($recentRequest) {
        return null;
    }

    $token = bin2hex(random_bytes(32));
    $code = str_pad((string) random_int(0, 99999999), 8, '0', STR_PAD_LEFT);
    db_execute(
        'INSERT INTO password_reset_tokens (user_id, token_hash, code_hash, code_attempts, expires_at, created_at)
         VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 30 MINUTE), NOW())
         ON DUPLICATE KEY UPDATE token_hash = VALUES(token_hash), code_hash = VALUES(code_hash),
             code_attempts = 0, expires_at = VALUES(expires_at), created_at = NOW()',
        [$userId, hash('sha256', $token), password_hash($code, PASSWORD_DEFAULT)]
    );

    return ['token' => $token, 'code' => $code];
}

function portal_password_reset_token_is_valid(string $token): bool
{
    if (!preg_match('/\A[a-f0-9]{64}\z/', $token)) {
        return false;
    }

    portal_ensure_password_reset_table();

    return db_row(
        'SELECT user_id FROM password_reset_tokens WHERE token_hash = ? AND expires_at > NOW()',
        [hash('sha256', $token)]
    ) !== null;
}

function portal_complete_password_reset(string $credential, string $newPassword, ?string $email = null): void
{
    if (strlen($newPassword) < 8) {
        throw new RuntimeException('Your password must be at least 8 characters long.');
    }
    $isCode = preg_match('/\A[0-9]{8}\z/', $credential) === 1;
    if ($isCode && (!is_string($email) || !filter_var($email, FILTER_VALIDATE_EMAIL))) {
        throw new RuntimeException('Enter the email address that received the reset code.');
    }
    if (!$isCode && !preg_match('/\A[a-f0-9]{64}\z/', $credential)) {
        throw new RuntimeException('This reset link or code is invalid or has expired. Request a new one.');
    }

    portal_ensure_password_reset_table();
    $pdo = database_connection();
    $pdo->beginTransaction();
    try {
        if ($isCode) {
            $reset = db_row(
                'SELECT r.user_id, r.code_hash, r.code_attempts
                 FROM password_reset_tokens r JOIN users u ON u.user_id = r.user_id
                 WHERE LOWER(u.email) = LOWER(?) AND r.expires_at > NOW()
                 FOR UPDATE',
                [$email]
            );
            if (!$reset || (int) $reset['code_attempts'] >= 5 || empty($reset['code_hash'])) {
                throw new RuntimeException('This reset link or code is invalid or has expired. Request a new one.');
            }
            if (!password_verify($credential, (string) $reset['code_hash'])) {
                db_execute(
                    'UPDATE password_reset_tokens SET code_attempts = code_attempts + 1 WHERE user_id = ?',
                    [(int) $reset['user_id']]
                );
                $pdo->commit();
                throw new RuntimeException('That reset code is incorrect or has expired. Check the email and code, or request a new one.');
            }
        } else {
            $reset = db_row(
                'SELECT user_id FROM password_reset_tokens
                 WHERE token_hash = ? AND expires_at > NOW() FOR UPDATE',
                [hash('sha256', $credential)]
            );
        }
        if (!$reset) {
            throw new RuntimeException('This reset link or code is invalid or has expired. Request a new one.');
        }

        $user = db_row(
            "SELECT password_salt FROM users WHERE user_id = ? AND role IN ('Applicant', 'Student')",
            [(int) $reset['user_id']]
        );
        if (!$user) {
            throw new RuntimeException('This reset link is invalid or has expired. Request a new one.');
        }

        db_execute(
            'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE user_id = ?',
            [hash('sha256', $newPassword . (string) $user['password_salt']), (int) $reset['user_id']]
        );
        db_execute('DELETE FROM password_reset_tokens WHERE user_id = ?', [(int) $reset['user_id']]);
        $pdo->commit();
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $exception;
    }
}

function portal_student_message_state(int $userId): array
{
    static $tableReady = false;
    if (!$tableReady) {
        database_connection()->exec(
            'CREATE TABLE IF NOT EXISTS student_announcement_reads (
                user_id INT(11) NOT NULL,
                announcement_id INT(11) NOT NULL,
                read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user_id, announcement_id),
                KEY student_announcement_reads_announcement (announcement_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        $tableReady = true;
    }

    $result = portal_read('announcements?' . http_build_query(['user_id' => $userId]));
    $announcements = $result['announcements'] ?? [];
    if (!$announcements) {
        return ['items' => [], 'unread_count' => 0];
    }

    $ids = array_values(array_map(
        static fn (array $announcement): int => (int) $announcement['id'],
        $announcements
    ));
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $readRows = db_rows(
        "SELECT announcement_id FROM student_announcement_reads
         WHERE user_id = ? AND announcement_id IN ({$placeholders})",
        array_merge([$userId], $ids)
    );
    $readIds = array_fill_keys(array_map(
        static fn (array $row): int => (int) $row['announcement_id'],
        $readRows
    ), true);
    $items = [];
    $unreadCount = 0;
    foreach ($announcements as $announcement) {
        $announcement['is_read'] = isset($readIds[(int) $announcement['id']]);
        if (!$announcement['is_read']) {
            $unreadCount++;
        }
        $items[] = $announcement;
    }

    return ['items' => $items, 'unread_count' => $unreadCount];
}

function portal_mark_student_messages_read(int $userId, array $announcementIds): void
{
    if (!$announcementIds) {
        return;
    }
    $statement = database_connection()->prepare(
        'INSERT IGNORE INTO student_announcement_reads (user_id, announcement_id) VALUES (?, ?)'
    );
    foreach (array_unique(array_map('intval', $announcementIds)) as $announcementId) {
        if ($announcementId > 0) {
            $statement->execute([$userId, $announcementId]);
        }
    }
}

function portal_announcement_email_recipients(string $audience, ?int $programmeId): array
{
    if (!in_array($audience, ['all', 'applicants', 'students', 'programme'], true)) {
        throw new RuntimeException('Choose a valid announcement audience.');
    }
    if ($audience === 'programme' && (!$programmeId || $programmeId < 1)) {
        throw new RuntimeException('Choose a programme for a programme-specific announcement.');
    }

    $conditions = "u.role IN ('Applicant', 'Student')";
    $parameters = [];
    if ($audience === 'applicants') {
        $conditions .= " AND u.role = 'Applicant'";
    } elseif ($audience === 'students') {
        $conditions .= " AND u.role = 'Student'";
    } elseif ($audience === 'programme') {
        $conditions .= ' AND COALESCE(
            (SELECT e.programme_id FROM enrollments e
             WHERE e.user_id = u.user_id OR e.student_id = u.user_id
             ORDER BY e.enrollment_id DESC LIMIT 1),
            (SELECT a.program_id FROM applications a
             WHERE a.applicant_id = u.user_id
             ORDER BY a.submitted_at DESC, a.application_id DESC LIMIT 1)
        ) = ?';
        $parameters[] = $programmeId;
    }

    return array_values(array_filter(
        db_rows(
            "SELECT u.user_id, u.full_name, u.email FROM users u
             WHERE {$conditions} AND u.email IS NOT NULL AND u.email <> ''
             ORDER BY u.user_id",
            $parameters
        ),
        static fn (array $recipient): bool => filter_var($recipient['email'] ?? null, FILTER_VALIDATE_EMAIL) !== false
    ));
}

function authenticate_student(string $studentNumber, string $password): ?array
{
    $user = db_row(
        'SELECT user_id, student_number, full_name, role, must_change_password, password_hash, password_salt
         FROM users WHERE student_number = ? LIMIT 1',
        [$studentNumber]
    );
    if (!$user || !hash_equals((string) $user['password_hash'], hash('sha256', $password . (string) $user['password_salt']))) {
        return null;
    }

    return $user;
}

function authenticate_admin(string $email, string $password): ?array
{
    $user = db_row(
        "SELECT user_id, full_name, email, role, password_hash, password_salt
         FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1",
        [$email]
    );
    if (!$user || !in_array(strtolower((string) $user['role']), ['admin', 'administrator'], true)
        || !hash_equals((string) $user['password_hash'], hash('sha256', $password . (string) $user['password_salt']))) {
        return null;
    }
    return $user;
}

function portal_student_id(): int
{
    require_login();
    return (int) $_SESSION['student']['user_id'];
}

function student_scope_query(): string
{
    return http_build_query(['user_id' => portal_student_id()]);
}

function portal_assert_admin(): int
{
    require_admin();
    return (int) $_SESSION['admin']['user_id'];
}
