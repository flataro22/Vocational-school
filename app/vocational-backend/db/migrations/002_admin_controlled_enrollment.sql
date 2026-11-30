-- Run after 001_student_authentication.sql against vocational_institution_db.
-- The existing database uses vocational_programs and phone_number.
ALTER TABLE vocational_programs
ADD COLUMN category VARCHAR(80) NOT NULL DEFAULT 'General',
    ADD COLUMN application_open_at DATETIME NULL,
    ADD COLUMN application_close_at DATETIME NULL,
    ADD COLUMN display_order INT NOT NULL DEFAULT 0;
INSERT IGNORE INTO users (
        full_name,
        email,
        phone_number,
        password_hash,
        password_salt,
        role,
        must_change_password
    )
VALUES (
        'Portal Administrator',
        'admin@vocational.local',
        '+256700000001',
        SHA2(CONCAT('AdminDemo123!', 'admin-demo-salt'), 256),
        'admin-demo-salt',
        'Administrator',
        0
    );
INSERT IGNORE INTO users (
        student_number,
        full_name,
        email,
        phone_number,
        password_hash,
        password_salt,
        role,
        must_change_password
    )
VALUES (
        'VET-2026-0001',
        'Amina Namukasa',
        'amina@example.com',
        '+256700000101',
        SHA2(CONCAT('Welcome123!', 'student-0001-salt'), 256),
        'student-0001-salt',
        'Applicant',
        1
    ),
    (
        'VET-2026-0002',
        'Daniel Okello',
        'daniel@example.com',
        '+256700000102',
        SHA2(CONCAT('Welcome123!', 'student-0002-salt'), 256),
        'student-0002-salt',
        'Applicant',
        1
    );
INSERT IGNORE INTO vocational_programs (
        program_code,
        program_name,
        duration_months,
        tuition_fee,
        category,
        is_active,
        display_order
    )
VALUES (
        'VET-AUTO',
        'Automotive Mechanics & Diagnostics',
        12,
        '$1,200',
        'Engineering',
        0,
        1
    ),
    (
        'VET-ELEC',
        'Electrical Installation & Maintenance',
        9,
        '$950',
        'Engineering',
        0,
        2
    ),
    (
        'VET-PLUMB',
        'Plumbing & Pipefitting Systems',
        6,
        '$800',
        'Construction',
        0,
        3
    ),
    (
        'VET-CUL',
        'Culinary Arts & Hotel Management',
        12,
        '$1,500',
        'Hospitality',
        0,
        4
    ),
    (
        'VET-WELD',
        'Welding & Metal Fabrication',
        8,
        '$1,100',
        'Engineering',
        0,
        5
    );