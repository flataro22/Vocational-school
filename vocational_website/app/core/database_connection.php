<?php
declare(strict_types=1);

function database_connection(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getenv('DB_HOST') ?: 'localhost';
    $port = getenv('DB_PORT') ?: '3307';
    $database = getenv('DB_NAME') ?: 'vocational_institution_db';
    $username = getenv('DB_USER') ?: 'root';
    $password = getenv('DB_PASSWORD') ?: '';

    try {
        $pdo = new PDO(
            "mysql:host={$host};port={$port};dbname={$database};charset=utf8mb4",
            $username,
            $password,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    } catch (PDOException $exception) {
        throw new RuntimeException(
            "Cannot connect to MySQL at {$host}:{$port} (database {$database}). Start MySQL in XAMPP and check DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD."
        );
    }

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS system_settings (
            setting_key VARCHAR(64) NOT NULL PRIMARY KEY,
            setting_value TEXT NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
    $settings = $pdo->prepare(
        'INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES (?, ?)'
    );
    foreach ([
        ['registration_open', '0'],
        ['enrollment_open', '0'],
        ['academic_year', date('Y')],
        ['academic_term', 'Semester 1'],
    ] as $setting) {
        $settings->execute($setting);
    }

    return $pdo;
}

function db_rows(string $sql, array $parameters = []): array
{
    $statement = database_connection()->prepare($sql);
    $statement->execute($parameters);
    return $statement->fetchAll();
}

function db_row(string $sql, array $parameters = []): ?array
{
    $statement = database_connection()->prepare($sql);
    $statement->execute($parameters);
    $row = $statement->fetch();
    return $row === false ? null : $row;
}

function db_execute(string $sql, array $parameters = []): int
{
    $statement = database_connection()->prepare($sql);
    $statement->execute($parameters);
    return $statement->rowCount();
}
