<?php
declare(strict_types=1);

function portal_new_student_number(PDO $pdo): string
{
    for ($attempt = 0; $attempt < 5; $attempt++) {
        $number = 'VET-' . date('Y') . '-' . random_int(100000, 999999);
        $statement = $pdo->prepare('SELECT user_id FROM users WHERE student_number = ? UNION SELECT student_id FROM enrollments WHERE student_number = ? LIMIT 1');
        $statement->execute([$number, $number]);
        if ($statement->fetch() === false) {
            return $number;
        }
    }
    throw new RuntimeException('Could not generate a unique student number. Try again.');
}

function display_value(mixed $value, string $fallback = 'Not available'): string
{
    if ($value === null || $value === '') {
        return $fallback;
    }
    if (is_bool($value)) {
        return $value ? 'Yes' : 'No';
    }
    return is_scalar($value) ? (string) $value : $fallback;
}

function format_portal_date(?string $value, bool $includeTime = false): string
{
    if (!$value) {
        return 'Not set';
    }
    $timestamp = strtotime($value);
    return $timestamp === false ? $value : date($includeTime ? 'M j, Y · g:i A' : 'M j, Y', $timestamp);
}
