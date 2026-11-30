-- Run after 002_admin_controlled_enrollment.sql against vocational_institution_db.
ALTER TABLE users
ADD COLUMN date_of_birth DATE NULL,
    ADD COLUMN gender VARCHAR(32) NULL,
    ADD COLUMN nationality VARCHAR(80) NULL,
    ADD COLUMN national_id VARCHAR(80) NULL,
    ADD COLUMN residential_address TEXT NULL,
    ADD COLUMN emergency_contact_name VARCHAR(160) NULL,
    ADD COLUMN emergency_contact_relationship VARCHAR(80) NULL,
    ADD COLUMN emergency_contact_phone VARCHAR(40) NULL,
    ADD COLUMN previous_school VARCHAR(180) NULL,
    ADD COLUMN highest_qualification VARCHAR(120) NULL,
    ADD COLUMN profile_photo_data MEDIUMTEXT NULL;