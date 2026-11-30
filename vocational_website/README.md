# Vocational Portal Website

This project is the PHP website for the vocational institution portal. It uses the institution's MySQL database directly, so the mobile app's Node.js API does not need to be running.

The public pages let visitors browse programmes and read institution notices. Students can sign in to follow their applications and use their academic services. Administrators can manage records and publish notices.

## Run the website on Windows

The steps below use XAMPP.

1. Install XAMPP with Apache, PHP 8.0 or later, and MySQL/MariaDB.
2. Put the project folder at `C:\xampp\htdocs\vocational_website`. If you use another folder name or location, update the rewrite settings in `.htaccess`.
3. Open the XAMPP Control Panel and start **Apache** and **MySQL**.
4. Open <http://localhost/phpmyadmin>.
5. Import `vocational-database.sql` using phpMyAdmin's **Import** tab. The file creates the `vocational_institution_db` database.
6. Check the database settings in the project's `.env` file. The supplied values are for a local XAMPP setup using port `3307`. Change the port or credentials if your MySQL installation uses different settings.
7. Open <http://localhost/vocational_website/>.

If the project is copied to another computer, that computer needs its own XAMPP setup and database import. `localhost` always means the computer where the browser is running.

## Settings

The website reads its settings from the `.env` file in the project folder. If it is missing, copy `.env.example` to `.env` and update the values.

| Setting | What it is for | Example |
|---|---|---|
| `DB_HOST` | MySQL server | `localhost` |
| `DB_PORT` | MySQL port | `3307` |
| `DB_NAME` | Database name | `vocational_institution_db` |
| `DB_USER` | Database username | `root` |
| `DB_PASSWORD` | Database password | Empty in a default local XAMPP setup |
| `APP_BASE_URL` | Website address used in password reset emails | `http://localhost/vocational_website` |
| `APP_TIMEZONE` | Timezone used for admissions, enrollment and registration dates | `Africa/Kampala` |

Use the port shown in your XAMPP MySQL configuration; it may be `3306` or `3307`. The `APP_BASE_URL` should match the address you use to open the website.
The application timezone should match the local timezone used when entering academic dates in MySQL. The supplied value is set for East Africa Time.

### Email settings

Email is optional. Gmail SMTP is used for password recovery and for announcements that an administrator chooses to email.

To turn it on:

1. Enable 2-Step Verification on the Gmail account that will send the messages.
2. Create a Google App Password.
3. Add the Gmail address to `GMAIL_USER` and `MAIL_FROM` in `.env`.
4. Add the App Password to `GMAIL_APP_PASSWORD`.
5. Make sure `APP_BASE_URL` is correct, then submit a new reset request or send a test announcement.

Use a Google App Password, not your regular Gmail password. Keep `.env` private; it is excluded from Git and blocked from direct web access. Do not send it with the project. Email failures are recorded in the Apache error log.

## Pages to try

Start with the public pages; no account is needed to view them:

| Address | Page |
|---|---|
| `/` or `/home` | Home |
| `/courses` | Programme catalogue |
| `/about` | About the portal |

For the default XAMPP install, for example, the catalogue is at <http://localhost/vocational_website/courses>.

The login and administrator pages need accounts in the imported database:

| Address | Page |
|---|---|
| `/login` | Student sign-in |
| `/admin` | Administrator sign-in and management |
| `/dashboard` | Student dashboard |
| `/programs`, `/application`, `/enrollment` | Programmes and admissions |
| `/enrollment-permit` | Printable confirmed enrollment permit |
| `/registration`, `/units`, `/registration-permit` | Unit registration and printable permit |
| `/payments`, `/announcements`, `/profile` | Student account services |
| `/results`, `/attendance` | Transcript and attendance history |
| `/reset` | Password recovery or password change |

Use account details supplied by the institution or database owner. If there is no administrator account in the database, open `/admin` on the same computer to use the initial administrator setup.

## Main features

- Public home page, programme catalogue and institution information.
- Student applications, enrollment, registrations, payments and profile pages.
- Student transcript, attendance history and a progress timeline.
- Administrator tools for managing students, programmes, results, attendance and academic dates, and reviewing applications.
- Audit history for administrator actions and CSV reports for students, applications, enrollments and results.
- Announcements for everyone, applicants, students or a selected programme.
- Optional email delivery of announcements to users in the selected audience, with delivery status and retry tools.
- Student email-address changes confirmed using a one-time email code.
- Password recovery using an emailed one-time link or 8-digit code. Both expire after 30 minutes; the code allows up to five attempts.
- Theme, help, notification controls, keyboard focus outlines and skip-to-content links.

The first time academic records are opened, the website adds the course-unit and term fields needed by its results module and creates tables for pending email changes and announcement delivery status. The MySQL account needs permission to alter and create tables. Back up the database before first use.

## Academic setup and student flow

Use the administrator sections in this order so that students have a complete path:

1. Create an academic year and activate it.
2. Create an intake for that year, set admission and enrollment dates, and make it active.
3. Publish the programmes available in the active intake.
4. Create a term for the active year, set its registration dates, and activate it.
5. Add the programme's course units and assign each unit to that term. Mark required units as core.
6. Create an applicant/student account and select their programme of interest. This records their preference; it does not enroll them. Accept an application, or use **Enrollments** (or the student's directory record) to place an existing account directly into an active programme and intake.
7. In **Enrollments**, change the student's payment status to **Cleared in full** after finance confirms tuition. Unpaid and partial payments do not allow unit registration.
8. The student signs in, registers the required units during the open term window, then prints the enrollment and registration permits from the portal.

The portal keeps one academic year, intake and term active at a time. Activating an intake or term also activates its academic year. Date windows use `APP_TIMEZONE`; it must match the timezone used for the MySQL academic calendar.

This working database includes a testing-only student account and a clearly labelled demonstration programme with sample units. The demonstration data is in the current local MySQL database, not in `vocational-database.sql`. The account requires a password change at first sign-in.

## Project layout

```text
app/
  core/
    bootstrap.php       Session setup and local environment loading
    database.php        Loads the database modules used by the pages
    database_connection.php
                        MySQL connection and query helpers
    database_auth.php   Sign-in, password recovery and message-read logic
    database_academic.php
                        Shared programme, intake and registration queries
    database_read.php   Portal data reads
    database_create.php Database create operations
    database_update.php Database update operations
    database_delete.php Database delete operations
    database_write.php  Shared database write operations
    database_format.php Formatting and student-number helpers
    database_features.php
                        Results, attendance, audit, reports and email tracking
    database_exceptions.php
                        Database operation exception type
  services/             Email delivery
  views/
    components/         Shared headers and footers
    layouts/            Shared page layouts
public/
  admin/                Administrator pages
  api/                  Browser-facing endpoints
  assets/               CSS and JavaScript
  auth/                 Login, password reset and logout
  site/                 Public pages
  student/              Student pages
docs/diagrams/          Shared website and mobile-app diagrams
.env                    Local settings; keep private
.env.example            Configuration template
.htaccess               Clean URLs and access restrictions
vocational-database.sql Database export
```

The `.htaccess` file maps clean addresses such as `/courses` and `/login` to the grouped PHP pages. It also blocks direct web requests to private application files, `.env`, and the SQL export.

## System diagrams

The shared website and mobile-app diagrams are in [docs/diagrams/](./docs/diagrams/). Open the SVG files to view or submit them; the PlantUML files are editable sources. The diagrams use the common vocational database model and workflows.

## Showing the project to someone else

For a lecturer or reviewer using the same computer, start Apache and MySQL and share the local address, such as `http://localhost/vocational_website/`.

If they need to run the project on their own computer, share the source and a database export that you are allowed to distribute. Leave out `.env`; they should create their own from `.env.example` and enter their own settings.

Check `vocational-database.sql` before sharing it. Database exports can contain real names, contact details, profile information and password hashes. Use approved demonstration data or remove private records before giving the file to someone else. Never distribute real account credentials.

To show the site on another device on the same trusted local network, the hosting computer must allow Apache through its private-network firewall. The visitor uses the hosting computer's local IP address, not `localhost`. Do not expose this default XAMPP setup to the public internet. A public deployment needs HTTPS, a properly configured web root, secured environment settings, and a restricted database account.

## Troubleshooting

| Issue | What to check |
|---|---|
| The site does not open | Make sure Apache is running and check the URL and port. |
| A page gives a 404 | Keep `.htaccess` in the project root and check that Apache rewrite rules are enabled. |
| Database connection fails | Start MySQL and check the `DB_*` values in `.env`. Confirm the SQL import completed. |
| Programmes or notices are missing | Check that the database has records and that the relevant programmes or intakes are active. |
| Sign-in does not work | Use an account and password that exist in the imported database. |
| An email is not delivered | Check the Gmail App Password, the email settings in `.env`, `APP_BASE_URL`, internet access on port 587 and the Apache error log. |
| Reset email links use the wrong address | Update `APP_BASE_URL` and request a new email. |

The website writes to the same database used by the vocational app. Back up the database before testing changes, especially when using administrator tools. Use demonstration data for a presentation wherever possible.
