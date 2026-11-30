-- Run once against vocational_institution_db.
-- Existing Users columns expected: user_id, full_name, email, phone,
-- password_hash, password_salt, role.
ALTER TABLE Users
ADD COLUMN student_number VARCHAR(32) NULL
AFTER user_id,
    ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 1
AFTER role;
UPDATE Users
SET must_change_password = 0
WHERE must_change_password IS NULL;
ALTER TABLE Users
ADD UNIQUE KEY uq_users_student_number (student_number);
-- Every student created by the admin API receives a unique student_number
-- and must_change_password = 1. Existing administrator records can remain
-- without a student number.