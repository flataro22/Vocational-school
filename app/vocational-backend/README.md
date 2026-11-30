# Vocational Portal Backend Setup

## 1. Configure environment

Copy `.env.example` to `.env` and set the real values. Never commit `.env`.

- `GMAIL_USER` and `GMAIL_APP_PASSWORD` send email reset codes.
- `ADMIN_REGISTRATION_KEY` protects student creation.
- The `TWILIO_*` values are optional; they enable SMS reset codes.
- `DB_*` values point to MySQL.

## 2. Update the database

Run these migrations once against `vocational_institution_db`:

1. `db/migrations/001_student_authentication.sql`
2. `db/migrations/002_admin_controlled_enrollment.sql`
3. `db/migrations/003_student_profile_details.sql`
4. `db/migrations/004_portal_academic_lifecycle.sql`

The fourth migration adds academic years, intakes, terms, course units, registrations, announcements, enrollment documents, and audit logging. It extends the existing `applications` and `enrollments` tables additively, retaining their existing records and legacy columns. Programme references use the existing `vocational_programs` table.

Run each migration once, in order, against the configured database. Back up the database before applying migrations to a production environment.

## 3. Create a student as administrator

Send an authenticated request to `POST /api/admin/students` with the `x-admin-key` header:

```json
{
  "full_name": "Student Name",
  "email": "student@example.com",
  "phone": "+256700000000",
  "date_of_birth": "2005-08-14",
  "gender": "Female",
  "nationality": "Ugandan",
  "national_id": "CM00000000000000",
  "residential_address": "Kampala",
  "emergency_contact_name": "Contact Name",
  "emergency_contact_relationship": "Parent",
  "emergency_contact_phone": "+256700000001",
  "previous_school": "Previous School",
  "highest_qualification": "UCE",
  "profile_photo_data": "data:image/jpeg;base64,...",
  "default_password": "TemporaryPass123!"
}
```

Profile fields and photo are optional. Only the admin endpoint accepts the profile photo; student views receive it read-only. The response contains the generated `student_number`. Give that number and the temporary password to the student.

Create a program with `POST /api/admin/programs`, then publish it with `PATCH /api/admin/programs/:id/publication`:

```json
{
  "is_published": true,
  "application_open_at": "2026-10-01 08:00:00",
  "application_close_at": "2026-12-15 23:59:59"
}
```

Both requests require the `x-admin-key` header. Students only receive programs that are published and within the enrollment dates.

## 4. Student flow

Students log in with the generated student number and temporary password. The first successful login sends them to password recovery. They can receive a one-time code by email or SMS, then choose a permanent password.

Sample local students after migration:

- `VET-2026-0001` / `Welcome123!`
- `VET-2026-0002` / `Welcome123!`

Start the server with:

```bash
npm start
```
