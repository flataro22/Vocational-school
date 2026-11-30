
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

CREATE DATABASE IF NOT EXISTS `vocational_institution_db` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `vocational_institution_db`;



CREATE TABLE `academic_years` (
  `id` int(11) NOT NULL,
  `name` varchar(50) NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


INSERT INTO `academic_years` (`id`, `name`, `start_date`, `end_date`, `is_active`, `created_at`) VALUES
(2, '2026/2027', '2026-10-12', '2027-06-03', 0, '2026-10-09 13:23:58');



CREATE TABLE `announcements` (
  `id` int(11) NOT NULL,
  `title` varchar(200) NOT NULL,
  `body` text NOT NULL,
  `audience` enum('all','applicants','students','programme') NOT NULL DEFAULT 'all',
  `programme_id` int(11) DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `applications` (
  `application_id` int(11) NOT NULL,
  `applicant_id` int(11) NOT NULL,
  `program_id` int(11) NOT NULL,
  `application_date` timestamp NOT NULL DEFAULT current_timestamp(),
  `status` varchar(32) NOT NULL DEFAULT 'submitted',
  `review_notes` text DEFAULT NULL,
  `intake_id` int(11) DEFAULT NULL,
  `entry_qualification` varchar(200) DEFAULT NULL,
  `special_notes` text DEFAULT NULL,
  `reviewed_by` int(11) DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `submitted_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


INSERT INTO `applications` (`application_id`, `applicant_id`, `program_id`, `application_date`, `status`, `review_notes`, `intake_id`, `entry_qualification`, `special_notes`, `reviewed_by`, `reviewed_at`, `remarks`, `submitted_at`) VALUES
(1, 4, 1, '2026-10-02 12:19:01', 'submitted', 'it\'s very good app for answering questions', NULL, NULL, NULL, NULL, NULL, 'it\'s very good app for answering questions', '2026-10-02 12:19:01');

DELIMITER $$
CREATE TRIGGER `trg_auto_invoice_tuition` AFTER UPDATE ON `applications` FOR EACH ROW BEGIN
    DECLARE v_tuition DECIMAL(10,2);
    
    IF NEW.status = 'Accepted' AND OLD.status != 'Accepted' THEN
        SELECT tuition_fee INTO v_tuition 
        FROM Vocational_Programs 
        WHERE program_id = NEW.program_id;
        
        INSERT INTO Payments (user_id, application_id, amount_paid, payment_method, transaction_reference, payment_status)
        VALUES (
            NEW.applicant_id,
            NEW.application_id,
            v_tuition,
            'System Invoice',
            CONCAT('INV-', NEW.application_id, '-', UNIX_TIMESTAMP()),
            'Pending'
        );
    END IF;
END
$$
DELIMITER ;



CREATE TABLE `attendance_records` (
  `attendance_id` int(11) NOT NULL,
  `enrollment_id` int(11) NOT NULL,
  `date` date DEFAULT curdate(),
  `status` enum('Present','Absent','Late','Excused') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `audit_log` (
  `id` int(11) NOT NULL,
  `actor_id` int(11) DEFAULT NULL,
  `actor_role` varchar(20) DEFAULT NULL,
  `action` varchar(80) NOT NULL,
  `entity` varchar(50) NOT NULL,
  `entity_id` int(11) DEFAULT NULL,
  `details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`details`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `course_schedules` (
  `schedule_id` int(11) NOT NULL,
  `course_id` int(11) NOT NULL,
  `instructor_id` int(11) NOT NULL,
  `workshop_lab_location` varchar(100) NOT NULL,
  `days_of_week` varchar(50) NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `course_units` (
  `id` int(11) NOT NULL,
  `programme_id` int(11) NOT NULL,
  `code` varchar(20) NOT NULL,
  `name` varchar(150) NOT NULL,
  `description` text DEFAULT NULL,
  `credit_units` int(11) NOT NULL DEFAULT 3,
  `is_core` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `enrollments` (
  `enrollment_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `schedule_id` int(11) DEFAULT NULL,
  `enrollment_date` date DEFAULT curdate(),
  `academic_term` varchar(30) NOT NULL,
  `status` varchar(32) NOT NULL DEFAULT 'pending',
  `user_id` int(11) DEFAULT NULL,
  `application_id` int(11) DEFAULT NULL,
  `programme_id` int(11) DEFAULT NULL,
  `intake_id` int(11) DEFAULT NULL,
  `student_number` varchar(30) DEFAULT NULL,
  `confirmed_at` datetime DEFAULT NULL,
  `payment_status` enum('unpaid','partial','cleared') NOT NULL DEFAULT 'unpaid',
  `payment_cleared_at` datetime DEFAULT NULL,
  `payment_cleared_by` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `enrollment_documents` (
  `id` int(11) NOT NULL,
  `enrollment_id` int(11) NOT NULL,
  `document_type` varchar(50) NOT NULL,
  `file_uri` mediumtext NOT NULL,
  `uploaded_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `intakes` (
  `id` int(11) NOT NULL,
  `academic_year_id` int(11) NOT NULL,
  `name` varchar(100) NOT NULL,
  `admission_open_at` datetime DEFAULT NULL,
  `admission_close_at` datetime DEFAULT NULL,
  `enrollment_open_at` datetime DEFAULT NULL,
  `enrollment_close_at` datetime DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


INSERT INTO `intakes` (`id`, `academic_year_id`, `name`, `admission_open_at`, `admission_close_at`, `enrollment_open_at`, `enrollment_close_at`, `is_active`, `created_at`) VALUES
(2, 2, 'September 2026 Intake', NULL, NULL, '2026-10-03 08:00:00', '2026-11-03 23:59:00', 1, '2026-10-09 13:27:17');



CREATE TABLE `password_reset_tokens` (
  `user_id` int(11) NOT NULL,
  `token_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `code_hash` varchar(255) DEFAULT NULL,
  `code_attempts` tinyint(3) UNSIGNED NOT NULL DEFAULT 0,
  `expires_at` datetime NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `payments` (
  `payment_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `application_id` int(11) DEFAULT NULL,
  `amount_paid` decimal(10,2) NOT NULL CHECK (`amount_paid` > 0),
  `payment_method` varchar(50) NOT NULL,
  `transaction_reference` varchar(100) NOT NULL,
  `payment_status` enum('Pending','Completed','Failed') DEFAULT 'Pending',
  `payment_date` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `programme_intakes` (
  `id` int(11) NOT NULL,
  `programme_id` int(11) NOT NULL,
  `intake_id` int(11) NOT NULL,
  `capacity` int(11) NOT NULL DEFAULT 0,
  `is_open` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


INSERT INTO `programme_intakes` (`id`, `programme_id`, `intake_id`, `capacity`, `is_open`) VALUES
(6, 1, 2, 0, 1),
(7, 4, 2, 0, 1),
(8, 2, 2, 0, 1),
(9, 3, 2, 0, 1),
(10, 5, 2, 0, 1);



CREATE TABLE `programs` (
  `id` int(11) NOT NULL,
  `name` varchar(180) NOT NULL,
  `code` varchar(32) NOT NULL,
  `duration` varchar(60) NOT NULL,
  `fee` varchar(40) NOT NULL,
  `category` varchar(80) NOT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT 0,
  `application_open_at` datetime DEFAULT NULL,
  `application_close_at` datetime DEFAULT NULL,
  `display_order` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `program_courses` (
  `course_id` int(11) NOT NULL,
  `program_id` int(11) NOT NULL,
  `course_code` varchar(20) NOT NULL,
  `course_name` varchar(100) NOT NULL,
  `practical_hours` int(11) NOT NULL CHECK (`practical_hours` >= 0),
  `theory_hours` int(11) NOT NULL CHECK (`theory_hours` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `registrations` (
  `id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `term_id` int(11) NOT NULL,
  `unit_id` int(11) NOT NULL,
  `status` enum('registered','dropped') NOT NULL DEFAULT 'registered',
  `registered_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `dropped_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `student_announcement_reads` (
  `user_id` int(11) NOT NULL,
  `announcement_id` int(11) NOT NULL,
  `read_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `student_grades` (
  `grade_id` int(11) NOT NULL,
  `enrollment_id` int(11) NOT NULL,
  `practical_score` decimal(5,2) DEFAULT NULL CHECK (`practical_score` between 0 and 100),
  `theory_score` decimal(5,2) DEFAULT NULL CHECK (`theory_score` between 0 and 100),
  `final_competency_status` enum('Competent','Not Yet Competent') DEFAULT 'Not Yet Competent'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

DELIMITER $$
CREATE TRIGGER `trg_evaluate_competency` BEFORE INSERT ON `student_grades` FOR EACH ROW BEGIN
    IF NEW.practical_score >= 70.0 AND NEW.theory_score >= 50.0 THEN
        SET NEW.final_competency_status = 'Competent';
    ELSE
        SET NEW.final_competency_status = 'Not Yet Competent';
    END IF;
END
$$
DELIMITER ;



CREATE TABLE `student_profiles` (
  `profile_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `date_of_birth` date NOT NULL,
  `gender` varchar(20) NOT NULL,
  `national_id_passport` varchar(50) NOT NULL,
  `address` text NOT NULL,
  `emergency_contact_name` varchar(100) NOT NULL,
  `emergency_contact_phone` varchar(20) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `submitted_documents` (
  `document_id` int(11) NOT NULL,
  `application_id` int(11) NOT NULL,
  `document_type` varchar(50) NOT NULL,
  `file_path` varchar(255) NOT NULL,
  `verification_status` enum('Pending','Verified','Rejected') DEFAULT 'Pending'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `system_settings` (
  `setting_key` varchar(64) NOT NULL,
  `setting_value` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


INSERT INTO `system_settings` (`setting_key`, `setting_value`) VALUES
('academic_term', 'Semester 1'),
('academic_year', '2026'),
('enrollment_open', '0'),
('registration_open', '0');



CREATE TABLE `terms` (
  `id` int(11) NOT NULL,
  `academic_year_id` int(11) NOT NULL,
  `name` varchar(50) NOT NULL,
  `start_date` date DEFAULT NULL,
  `end_date` date DEFAULT NULL,
  `registration_open_at` datetime DEFAULT NULL,
  `registration_close_at` datetime DEFAULT NULL,
  `late_registration_close_at` datetime DEFAULT NULL,
  `min_credits` int(11) NOT NULL DEFAULT 9,
  `max_credits` int(11) NOT NULL DEFAULT 21,
  `is_active` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `unit_prerequisites` (
  `id` int(11) NOT NULL,
  `unit_id` int(11) NOT NULL,
  `prerequisite_unit_id` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `unit_terms` (
  `id` int(11) NOT NULL,
  `unit_id` int(11) NOT NULL,
  `term_id` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



CREATE TABLE `users` (
  `user_id` int(11) NOT NULL,
  `student_number` varchar(32) DEFAULT NULL,
  `full_name` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `phone_number` varchar(20) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `password_salt` varchar(64) NOT NULL,
  `role` enum('Applicant','Student','Admin','Staff') NOT NULL,
  `must_change_password` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `date_of_birth` date DEFAULT NULL,
  `gender` varchar(32) DEFAULT NULL,
  `nationality` varchar(80) DEFAULT NULL,
  `national_id` varchar(80) DEFAULT NULL,
  `residential_address` text DEFAULT NULL,
  `emergency_contact_name` varchar(160) DEFAULT NULL,
  `emergency_contact_relationship` varchar(80) DEFAULT NULL,
  `emergency_contact_phone` varchar(40) DEFAULT NULL,
  `previous_school` varchar(180) DEFAULT NULL,
  `highest_qualification` varchar(120) DEFAULT NULL,
  `profile_photo_data` mediumtext DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


INSERT INTO `users` (`user_id`, `student_number`, `full_name`, `email`, `phone_number`, `password_hash`, `password_salt`, `role`, `must_change_password`, `created_at`, `date_of_birth`, `gender`, `nationality`, `national_id`, `residential_address`, `emergency_contact_name`, `emergency_contact_relationship`, `emergency_contact_phone`, `previous_school`, `highest_qualification`, `profile_photo_data`) VALUES
(1, NULL, 'Jane Doe', 'jane@example.com', '+256700000000', '6ca3770e833acd4e91d5bd98126b0ebfd7582811becf79ac4bdd7b95652164b5', '03d1fb782733352fa74fbbe4064154e9d45010bbe74c6b9d115ca036c496b727', 'Applicant', 1, '2026-09-25 10:02:30', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(2, NULL, 'Portal Administrator', 'admin@vocational.local', '+256700000001', '79f925006e50071cb4d0c2ad89af01cfd281a68910015792fbfb4b9c48662b7c', 'admin-demo-salt', '', 0, '2026-09-25 14:08:10', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(3, 'VET-2026-0001', 'Amina Namukasa', 'amina@example.com', '+256700000101', 'bd64dd9bff5986f4496b154c5e2b63102ebdb4250010649e42b44c8642d147cc', 'student-0001-salt', 'Applicant', 0, '2026-09-25 14:08:10', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(4, 'VET-2026-0002', 'Daniel Okello', 'daniel@example.com', '+256700000102', 'babcf606b4a53ff4523d8c1d4cc0795849d4df03d795034078d4d78dfc8d1fc6', 'student-0002-salt', 'Applicant', 1, '2026-09-25 14:08:10', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
(5, NULL, 'Ataro Florence', 'flataro22@gmail.com', '', '32457d4bf2e11bf75c17ddb4960fea87fe0908b5d6f3ad64022efa6b2a3418b3', '2d0e4b93a2be92ef34fb61909ffdb842', 'Admin', 0, '2026-11-28 08:45:24', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL);



CREATE TABLE `vocational_programs` (
  `program_id` int(11) NOT NULL,
  `program_code` varchar(20) NOT NULL,
  `program_name` varchar(150) NOT NULL,
  `description` text DEFAULT NULL,
  `duration_months` int(11) NOT NULL CHECK (`duration_months` > 0),
  `tuition_fee` decimal(10,2) NOT NULL CHECK (`tuition_fee` >= 0),
  `is_active` tinyint(1) DEFAULT 1,
  `category` varchar(80) NOT NULL DEFAULT 'General',
  `application_open_at` datetime DEFAULT NULL,
  `application_close_at` datetime DEFAULT NULL,
  `display_order` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


INSERT INTO `vocational_programs` (`program_id`, `program_code`, `program_name`, `description`, `duration_months`, `tuition_fee`, `is_active`, `category`, `application_open_at`, `application_close_at`, `display_order`) VALUES
(1, 'VET-AUTO', 'Automotive Mechanics & Diagnostics', NULL, 12, 0.00, 1, 'Engineering', NULL, NULL, 1),
(2, 'VET-ELEC', 'Electrical Installation & Maintenance', NULL, 9, 0.00, 1, 'Engineering', NULL, NULL, 2),
(3, 'VET-PLUMB', 'Plumbing & Pipefitting Systems', NULL, 6, 0.00, 1, 'Construction', NULL, NULL, 3),
(4, 'VET-CUL', 'Culinary Arts & Hotel Management', NULL, 12, 0.00, 1, 'Hospitality', NULL, NULL, 4),
(5, 'VET-WELD', 'Welding & Metal Fabrication', NULL, 8, 0.00, 1, 'Engineering', NULL, NULL, 5);


ALTER TABLE `academic_years`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_academic_years_name` (`name`);

ALTER TABLE `announcements`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_announcements_audience_created` (`audience`,`created_at`),
  ADD KEY `fk_announcements_programme` (`programme_id`),
  ADD KEY `fk_announcements_creator` (`created_by`);

ALTER TABLE `applications`
  ADD PRIMARY KEY (`application_id`),
  ADD KEY `program_id` (`program_id`),
  ADD KEY `idx_applications_applicant_submitted` (`applicant_id`,`submitted_at`),
  ADD KEY `idx_applications_intake_status` (`intake_id`,`status`),
  ADD KEY `fk_applications_reviewer` (`reviewed_by`);

ALTER TABLE `attendance_records`
  ADD PRIMARY KEY (`attendance_id`),
  ADD UNIQUE KEY `unique_enrollment_date` (`enrollment_id`,`date`);

ALTER TABLE `audit_log`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_audit_log_entity` (`entity`,`entity_id`),
  ADD KEY `idx_audit_log_created` (`created_at`);

ALTER TABLE `course_schedules`
  ADD PRIMARY KEY (`schedule_id`),
  ADD KEY `course_id` (`course_id`),
  ADD KEY `instructor_id` (`instructor_id`);

ALTER TABLE `course_units`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_course_units_programme_code` (`programme_id`,`code`);

ALTER TABLE `enrollments`
  ADD PRIMARY KEY (`enrollment_id`),
  ADD UNIQUE KEY `unique_student_schedule` (`student_id`,`schedule_id`,`academic_term`),
  ADD UNIQUE KEY `uq_enrollments_student_number` (`student_number`),
  ADD KEY `schedule_id` (`schedule_id`),
  ADD KEY `idx_enrollments_user_status` (`user_id`,`status`),
  ADD KEY `fk_enrollments_application` (`application_id`),
  ADD KEY `fk_enrollments_programme` (`programme_id`),
  ADD KEY `fk_enrollments_intake` (`intake_id`),
  ADD KEY `fk_enrollments_payment_clearance_user` (`payment_cleared_by`);

ALTER TABLE `enrollment_documents`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_enrollment_document_type` (`enrollment_id`,`document_type`);

ALTER TABLE `intakes`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_intakes_year_active` (`academic_year_id`,`is_active`);

ALTER TABLE `password_reset_tokens`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `password_reset_token_hash` (`token_hash`);

ALTER TABLE `payments`
  ADD PRIMARY KEY (`payment_id`),
  ADD UNIQUE KEY `transaction_reference` (`transaction_reference`),
  ADD KEY `user_id` (`user_id`),
  ADD KEY `application_id` (`application_id`);

ALTER TABLE `programme_intakes`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_programme_intake` (`programme_id`,`intake_id`),
  ADD KEY `fk_programme_intakes_intake` (`intake_id`);

ALTER TABLE `programs`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `code` (`code`);

ALTER TABLE `program_courses`
  ADD PRIMARY KEY (`course_id`),
  ADD UNIQUE KEY `course_code` (`course_code`),
  ADD KEY `program_id` (`program_id`);

ALTER TABLE `registrations`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_registration_student_term_unit` (`student_id`,`term_id`,`unit_id`),
  ADD KEY `idx_registrations_term_status` (`term_id`,`status`),
  ADD KEY `fk_registrations_unit` (`unit_id`);

ALTER TABLE `student_announcement_reads`
  ADD PRIMARY KEY (`user_id`,`announcement_id`),
  ADD KEY `student_announcement_reads_announcement` (`announcement_id`);

ALTER TABLE `student_grades`
  ADD PRIMARY KEY (`grade_id`),
  ADD UNIQUE KEY `enrollment_id` (`enrollment_id`);

ALTER TABLE `student_profiles`
  ADD PRIMARY KEY (`profile_id`),
  ADD UNIQUE KEY `user_id` (`user_id`),
  ADD UNIQUE KEY `national_id_passport` (`national_id_passport`);

ALTER TABLE `submitted_documents`
  ADD PRIMARY KEY (`document_id`),
  ADD KEY `application_id` (`application_id`);

ALTER TABLE `system_settings`
  ADD PRIMARY KEY (`setting_key`);

ALTER TABLE `terms`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_terms_year_name` (`academic_year_id`,`name`);

ALTER TABLE `unit_prerequisites`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_unit_prerequisite` (`unit_id`,`prerequisite_unit_id`),
  ADD KEY `fk_unit_prerequisites_required` (`prerequisite_unit_id`);

ALTER TABLE `unit_terms`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_unit_term` (`unit_id`,`term_id`),
  ADD KEY `fk_unit_terms_term` (`term_id`);

ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD UNIQUE KEY `uq_users_student_number` (`student_number`);

ALTER TABLE `vocational_programs`
  ADD PRIMARY KEY (`program_id`),
  ADD UNIQUE KEY `program_code` (`program_code`);


ALTER TABLE `academic_years`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

ALTER TABLE `announcements`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

ALTER TABLE `applications`
  MODIFY `application_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

ALTER TABLE `attendance_records`
  MODIFY `attendance_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `audit_log`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `course_schedules`
  MODIFY `schedule_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `course_units`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

ALTER TABLE `enrollments`
  MODIFY `enrollment_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `enrollment_documents`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `intakes`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

ALTER TABLE `payments`
  MODIFY `payment_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `programme_intakes`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

ALTER TABLE `programs`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `program_courses`
  MODIFY `course_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `registrations`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `student_grades`
  MODIFY `grade_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `student_profiles`
  MODIFY `profile_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `submitted_documents`
  MODIFY `document_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `terms`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

ALTER TABLE `unit_prerequisites`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `unit_terms`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

ALTER TABLE `users`
  MODIFY `user_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

ALTER TABLE `vocational_programs`
  MODIFY `program_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;


ALTER TABLE `announcements`
  ADD CONSTRAINT `fk_announcements_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_announcements_programme` FOREIGN KEY (`programme_id`) REFERENCES `vocational_programs` (`program_id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `applications`
  ADD CONSTRAINT `applications_ibfk_1` FOREIGN KEY (`applicant_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `applications_ibfk_2` FOREIGN KEY (`program_id`) REFERENCES `vocational_programs` (`program_id`),
  ADD CONSTRAINT `fk_applications_intake` FOREIGN KEY (`intake_id`) REFERENCES `intakes` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_applications_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `attendance_records`
  ADD CONSTRAINT `attendance_records_ibfk_1` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments` (`enrollment_id`) ON DELETE CASCADE;

ALTER TABLE `course_schedules`
  ADD CONSTRAINT `course_schedules_ibfk_1` FOREIGN KEY (`course_id`) REFERENCES `program_courses` (`course_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `course_schedules_ibfk_2` FOREIGN KEY (`instructor_id`) REFERENCES `users` (`user_id`);

ALTER TABLE `course_units`
  ADD CONSTRAINT `fk_course_units_programme` FOREIGN KEY (`programme_id`) REFERENCES `vocational_programs` (`program_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `enrollments`
  ADD CONSTRAINT `enrollments_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `enrollments_ibfk_2` FOREIGN KEY (`schedule_id`) REFERENCES `course_schedules` (`schedule_id`),
  ADD CONSTRAINT `fk_enrollments_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`application_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_enrollments_intake` FOREIGN KEY (`intake_id`) REFERENCES `intakes` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_enrollments_payment_clearance_user` FOREIGN KEY (`payment_cleared_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_enrollments_programme` FOREIGN KEY (`programme_id`) REFERENCES `vocational_programs` (`program_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_enrollments_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON UPDATE CASCADE;

ALTER TABLE `enrollment_documents`
  ADD CONSTRAINT `fk_enrollment_documents_enrollment` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments` (`enrollment_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `intakes`
  ADD CONSTRAINT `fk_intakes_academic_year` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years` (`id`) ON UPDATE CASCADE;

ALTER TABLE `payments`
  ADD CONSTRAINT `payments_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`),
  ADD CONSTRAINT `payments_ibfk_2` FOREIGN KEY (`application_id`) REFERENCES `applications` (`application_id`) ON DELETE SET NULL;

ALTER TABLE `programme_intakes`
  ADD CONSTRAINT `fk_programme_intakes_intake` FOREIGN KEY (`intake_id`) REFERENCES `intakes` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_programme_intakes_programme` FOREIGN KEY (`programme_id`) REFERENCES `vocational_programs` (`program_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `program_courses`
  ADD CONSTRAINT `program_courses_ibfk_1` FOREIGN KEY (`program_id`) REFERENCES `vocational_programs` (`program_id`) ON DELETE CASCADE;

ALTER TABLE `registrations`
  ADD CONSTRAINT `fk_registrations_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_registrations_term` FOREIGN KEY (`term_id`) REFERENCES `terms` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_registrations_unit` FOREIGN KEY (`unit_id`) REFERENCES `course_units` (`id`) ON UPDATE CASCADE;

ALTER TABLE `student_grades`
  ADD CONSTRAINT `student_grades_ibfk_1` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments` (`enrollment_id`) ON DELETE CASCADE;

ALTER TABLE `student_profiles`
  ADD CONSTRAINT `student_profiles_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

ALTER TABLE `submitted_documents`
  ADD CONSTRAINT `submitted_documents_ibfk_1` FOREIGN KEY (`application_id`) REFERENCES `applications` (`application_id`) ON DELETE CASCADE;

ALTER TABLE `terms`
  ADD CONSTRAINT `fk_terms_academic_year` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years` (`id`) ON UPDATE CASCADE;

ALTER TABLE `unit_prerequisites`
  ADD CONSTRAINT `fk_unit_prerequisites_required` FOREIGN KEY (`prerequisite_unit_id`) REFERENCES `course_units` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_unit_prerequisites_unit` FOREIGN KEY (`unit_id`) REFERENCES `course_units` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `unit_terms`
  ADD CONSTRAINT `fk_unit_terms_term` FOREIGN KEY (`term_id`) REFERENCES `terms` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_unit_terms_unit` FOREIGN KEY (`unit_id`) REFERENCES `course_units` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
