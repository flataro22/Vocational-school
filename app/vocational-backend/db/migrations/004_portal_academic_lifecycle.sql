-- Run once after 003_student_profile_details.sql.
-- Extends the existing portal schema without replacing legacy student records.
CREATE TABLE IF NOT EXISTS academic_years (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_academic_years_name (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE TABLE IF NOT EXISTS intakes (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    academic_year_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    admission_open_at DATETIME NULL,
    admission_close_at DATETIME NULL,
    enrollment_open_at DATETIME NULL,
    enrollment_close_at DATETIME NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_intakes_year_active (academic_year_id, is_active),
    CONSTRAINT fk_intakes_academic_year FOREIGN KEY (academic_year_id) REFERENCES academic_years (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE TABLE IF NOT EXISTS programme_intakes (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    programme_id INT NOT NULL,
    intake_id INT NOT NULL,
    capacity INT NOT NULL DEFAULT 0,
    is_open TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uq_programme_intake (programme_id, intake_id),
    CONSTRAINT fk_programme_intakes_programme FOREIGN KEY (programme_id) REFERENCES vocational_programs (program_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_programme_intakes_intake FOREIGN KEY (intake_id) REFERENCES intakes (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE TABLE IF NOT EXISTS terms (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    academic_year_id INT NOT NULL,
    name VARCHAR(50) NOT NULL,
    start_date DATE NULL,
    end_date DATE NULL,
    registration_open_at DATETIME NULL,
    registration_close_at DATETIME NULL,
    late_registration_close_at DATETIME NULL,
    min_credits INT NOT NULL DEFAULT 9,
    max_credits INT NOT NULL DEFAULT 21,
    is_active TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_terms_year_name (academic_year_id, name),
    CONSTRAINT fk_terms_academic_year FOREIGN KEY (academic_year_id) REFERENCES academic_years (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE TABLE IF NOT EXISTS course_units (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    programme_id INT NOT NULL,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT NULL,
    credit_units INT NOT NULL DEFAULT 3,
    is_core TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_course_units_programme_code (programme_id, code),
    CONSTRAINT fk_course_units_programme FOREIGN KEY (programme_id) REFERENCES vocational_programs (program_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE TABLE IF NOT EXISTS unit_terms (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    unit_id INT NOT NULL,
    term_id INT NOT NULL,
    UNIQUE KEY uq_unit_term (unit_id, term_id),
    CONSTRAINT fk_unit_terms_unit FOREIGN KEY (unit_id) REFERENCES course_units (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_unit_terms_term FOREIGN KEY (term_id) REFERENCES terms (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE TABLE IF NOT EXISTS unit_prerequisites (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    unit_id INT NOT NULL,
    prerequisite_unit_id INT NOT NULL,
    UNIQUE KEY uq_unit_prerequisite (unit_id, prerequisite_unit_id),
    CONSTRAINT fk_unit_prerequisites_unit FOREIGN KEY (unit_id) REFERENCES course_units (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_unit_prerequisites_required FOREIGN KEY (prerequisite_unit_id) REFERENCES course_units (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
ALTER TABLE applications
ADD COLUMN intake_id INT NULL,
    ADD COLUMN entry_qualification VARCHAR(200) NULL,
    ADD COLUMN special_notes TEXT NULL,
    ADD COLUMN reviewed_by INT NULL,
    ADD COLUMN reviewed_at DATETIME NULL,
    ADD COLUMN remarks TEXT NULL,
    ADD COLUMN submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    MODIFY COLUMN status VARCHAR(32) NOT NULL DEFAULT 'submitted',
    ADD KEY idx_applications_applicant_submitted (applicant_id, submitted_at),
    ADD KEY idx_applications_intake_status (intake_id, status),
    ADD CONSTRAINT fk_applications_intake FOREIGN KEY (intake_id) REFERENCES intakes (id) ON DELETE
SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_applications_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (user_id) ON DELETE
SET NULL ON UPDATE CASCADE;
UPDATE applications
SET status = CASE
        WHEN status IS NULL
        OR TRIM(status) = ''
        OR LOWER(TRIM(status)) = 'pending' THEN 'submitted'
        WHEN LOWER(TRIM(status)) IN ('under review', 'under_review') THEN 'under_review'
        ELSE LOWER(REPLACE(TRIM(status), ' ', '_'))
    END;
UPDATE applications
SET submitted_at = application_date,
    remarks = review_notes
WHERE submitted_at IS NOT NULL;
ALTER TABLE enrollments
MODIFY COLUMN schedule_id INT(11) NULL,
    MODIFY COLUMN status VARCHAR(32) NOT NULL DEFAULT 'pending',
    ADD COLUMN user_id INT NULL,
    ADD COLUMN application_id INT NULL,
    ADD COLUMN programme_id INT NULL,
    ADD COLUMN intake_id INT NULL,
    ADD COLUMN student_number VARCHAR(30) NULL,
    ADD COLUMN confirmed_at DATETIME NULL,
    ADD COLUMN payment_status ENUM('unpaid', 'partial', 'cleared') NOT NULL DEFAULT 'unpaid',
    ADD COLUMN payment_cleared_at DATETIME NULL,
    ADD COLUMN payment_cleared_by INT NULL,
    ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD UNIQUE KEY uq_enrollments_student_number (student_number),
    ADD KEY idx_enrollments_user_status (user_id, status),
    ADD CONSTRAINT fk_enrollments_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT fk_enrollments_application FOREIGN KEY (application_id) REFERENCES applications (application_id) ON DELETE
SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_enrollments_programme FOREIGN KEY (programme_id) REFERENCES vocational_programs (program_id) ON DELETE
SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_enrollments_intake FOREIGN KEY (intake_id) REFERENCES intakes (id) ON DELETE
SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_enrollments_payment_clearance_user FOREIGN KEY (payment_cleared_by) REFERENCES users (user_id) ON DELETE
SET NULL ON UPDATE CASCADE;
UPDATE enrollments
SET user_id = student_id,
    confirmed_at = enrollment_date,
    created_at = COALESCE(enrollment_date, created_at);
CREATE TABLE IF NOT EXISTS enrollment_documents (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    enrollment_id INT NOT NULL,
    document_type VARCHAR(50) NOT NULL,
    file_uri MEDIUMTEXT NOT NULL,
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_enrollment_document_type (enrollment_id, document_type),
    CONSTRAINT fk_enrollment_documents_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (enrollment_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE TABLE IF NOT EXISTS registrations (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    term_id INT NOT NULL,
    unit_id INT NOT NULL,
    status ENUM('registered', 'dropped') NOT NULL DEFAULT 'registered',
    registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dropped_at DATETIME NULL,
    UNIQUE KEY uq_registration_student_term_unit (student_id, term_id, unit_id),
    KEY idx_registrations_term_status (term_id, status),
    CONSTRAINT fk_registrations_student FOREIGN KEY (student_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_registrations_term FOREIGN KEY (term_id) REFERENCES terms (id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_registrations_unit FOREIGN KEY (unit_id) REFERENCES course_units (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE TABLE IF NOT EXISTS announcements (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    audience ENUM('all', 'applicants', 'students', 'programme') NOT NULL DEFAULT 'all',
    programme_id INT NULL,
    created_by INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_announcements_audience_created (audience, created_at),
    CONSTRAINT fk_announcements_programme FOREIGN KEY (programme_id) REFERENCES vocational_programs (program_id) ON DELETE
    SET NULL ON UPDATE CASCADE,
        CONSTRAINT fk_announcements_creator FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE
    SET NULL ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE TABLE IF NOT EXISTS audit_log (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    actor_id INT NULL,
    actor_role VARCHAR(20) NULL,
    action VARCHAR(80) NOT NULL,
    entity VARCHAR(50) NOT NULL,
    entity_id INT NULL,
    details JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_audit_log_entity (entity, entity_id),
    KEY idx_audit_log_created (created_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;