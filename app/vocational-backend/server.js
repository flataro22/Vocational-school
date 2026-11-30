const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const createPortalRouter = require('./portalRoutes');
require('dotenv').config();

const app = express();
const passwordResetCodes = new Map();
const RESET_CODE_LIFETIME_MS = 10 * 60 * 1000;
const DEFAULT_SETTINGS = {
    registration_open: '0',
    enrollment_open: '0',
    academic_year: '2026',
    academic_term: 'Semester 1',
};

const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3307),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'vocational_institution_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
};

const mailTransport = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
    },
});

async function sendSmsCode(phone, code) {
    const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER } = process.env;
    if (!phone || !TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_FROM_NUMBER) {
        throw new Error('SMS delivery is not configured');
    }

    const body = new URLSearchParams({
        To: phone,
        From: TWILIO_FROM_NUMBER,
        Body: `Vocational Portal password reset code: ${code}. It expires in 10 minutes.`,
    });
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`, {
        method: 'POST',
        headers: {
            Authorization: `Basic ${Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64')}`,
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
    });
    if (!response.ok) throw new Error(`SMS provider returned ${response.status}`);
}

// Middleware
app.use(express.json({ limit: '7mb' }));
app.use(cors());

// Configure MySQL Connection Pool
const db = mysql.createPool(dbConfig);

app.use('/api', createPortalRouter(db, {
    requireAdmin,
    requireStudent: authenticateStudent,
}));

// Verify Database Connection
db.getConnection((err, connection) => {
    if (err) {
        console.error('❌ MySQL Connection Failed:', err.message);
    } else {
        console.log('✅ Connected to MySQL Database (vocational_institution_db)');
        connection.release();
    }
});

// ==========================================
// API ENDPOINTS
// ==========================================

// 1. Student Login
app.post('/api/login', (req, res) => {
    const { student_number, password } = req.body;

    if (!process.env.AUTH_TOKEN_SECRET && !process.env.ADMIN_REGISTRATION_KEY) {
        return res.status(503).json({ message: 'Student session signing is not configured.' });
    }
    if (!student_number || !password) {
        return res.status(400).json({ message: 'Student number and password are required' });
    }

    const sql = `
        SELECT user_id, full_name, email, phone_number, role, must_change_password
        FROM Users
        WHERE student_number = ?
          AND password_hash = SHA2(CONCAT(?, password_salt), 256)
        LIMIT 1
    `;

    db.query(sql, [student_number.trim(), password], (err, results) => {
        if (err) {
            console.error('Login Error:', err);
            return res.status(500).json({ message: 'Database query failed' });
        }

        const authData = results[0];

        if (authData) {
            res.status(200).json({
                is_authenticated: true,
                user_id: authData.user_id,
                full_name: authData.full_name,
                email: authData.email,
                phone: authData.phone_number,
                role: authData.role,
                must_change_password: Boolean(authData.must_change_password),
                token: createAuthToken(authData.user_id),
            });
        } else {
            res.status(401).json({ is_authenticated: false, message: 'Invalid student number or password' });
        }
    });
});

// 2. Admin-only student registration
app.post('/api/admin/students', (req, res) => {
    const adminKey = req.get('x-admin-key');
    const {
        full_name,
        email,
        phone,
        default_password,
        date_of_birth,
        gender,
        nationality,
        national_id,
        residential_address,
        emergency_contact_name,
        emergency_contact_relationship,
        emergency_contact_phone,
        previous_school,
        highest_qualification,
        profile_photo_data,
    } = req.body;

    if (!process.env.ADMIN_REGISTRATION_KEY || adminKey !== process.env.ADMIN_REGISTRATION_KEY) {
        return res.status(403).json({ message: 'Administrator authorization required' });
    }
    if (!full_name || !email || !phone || !default_password) {
        return res.status(400).json({ message: 'Full name, email, phone, and default password are required' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({ message: 'Enter a valid email address' });
    }
    if (default_password.length < 8) {
        return res.status(400).json({ message: 'Default password must be at least 8 characters long' });
    }
    if (date_of_birth && !/^\d{4}-\d{2}-\d{2}$/.test(date_of_birth)) {
        return res.status(400).json({ message: 'Date of birth must use YYYY-MM-DD format' });
    }
    if (gender && !['Female', 'Male', 'Non-binary', 'Prefer not to say'].includes(gender)) {
        return res.status(400).json({ message: 'Select a valid gender option' });
    }
    if (!hasValidProfilePhoto(profile_photo_data)) {
        return res.status(400).json({ message: 'Profile photo must be a JPEG, PNG, or WebP image under 5 MB' });
    }

    const studentNumber = `VET-${new Date().getFullYear()}-${crypto.randomInt(100000, 1000000)}`;
    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const sql = `
        INSERT INTO Users
            (student_number, full_name, email, phone_number, password_hash, password_salt, role, must_change_password,
             date_of_birth, gender, nationality, national_id, residential_address, emergency_contact_name,
             emergency_contact_relationship, emergency_contact_phone, previous_school, highest_qualification, profile_photo_data)
        VALUES (?, ?, ?, ?, SHA2(CONCAT(?, ?), 256), ?, 'Applicant', 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(sql, [
        studentNumber,
        full_name.trim(),
        email.trim().toLowerCase(),
        phone.trim(),
        default_password,
        passwordSalt,
        passwordSalt,
        date_of_birth || null,
        gender || null,
        nationality?.trim() || null,
        national_id?.trim() || null,
        residential_address?.trim() || null,
        emergency_contact_name?.trim() || null,
        emergency_contact_relationship?.trim() || null,
        emergency_contact_phone?.trim() || null,
        previous_school?.trim() || null,
        highest_qualification?.trim() || null,
        profile_photo_data || null,
    ], (err) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Student number or email already exists' });
            console.error('Admin student registration error:', err);
            return res.status(500).json({ message: 'Could not register student' });
        }
        res.status(201).json({ student_number: studentNumber, message: 'Student registered successfully' });
    });
});

app.get('/api/admin/students', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const sql = `
        SELECT student_number, full_name, email, phone_number, date_of_birth, gender, nationality,
               national_id, residential_address, emergency_contact_name, emergency_contact_relationship,
               emergency_contact_phone, previous_school, highest_qualification
        FROM users
        WHERE student_number IS NOT NULL
        ORDER BY full_name
        LIMIT 200
    `;
    db.query(sql, (err, students) => {
        if (err) return res.status(500).json({ message: 'Could not load student directory' });
        res.json({ students });
    });
});

app.get('/api/admin/students/:student_number/profile', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const sql = `
        SELECT student_number, full_name, email, phone_number, date_of_birth, gender, nationality,
               national_id, residential_address, emergency_contact_name, emergency_contact_relationship,
               emergency_contact_phone, previous_school, highest_qualification, profile_photo_data
        FROM users
        WHERE student_number = ?
        LIMIT 1
    `;
    db.query(sql, [req.params.student_number], (err, rows) => {
        if (err) return res.status(500).json({ message: 'Could not load student profile' });
        if (!rows[0]) return res.status(404).json({ message: 'Student not found' });
        res.json({ student: rows[0] });
    });
});

app.patch('/api/admin/students/:student_number/profile', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const {
        full_name,
        email,
        phone,
        date_of_birth,
        gender,
        nationality,
        national_id,
        residential_address,
        emergency_contact_name,
        emergency_contact_relationship,
        emergency_contact_phone,
        previous_school,
        highest_qualification,
        profile_photo_data,
    } = req.body;

    if (!full_name?.trim() || !email?.trim() || !phone?.trim()) {
        return res.status(400).json({ message: 'Full name, email, and phone are required' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({ message: 'Enter a valid email address' });
    }
    if (date_of_birth && !/^\d{4}-\d{2}-\d{2}$/.test(date_of_birth)) {
        return res.status(400).json({ message: 'Date of birth must use YYYY-MM-DD format' });
    }
    if (gender && !['Female', 'Male', 'Non-binary', 'Prefer not to say'].includes(gender)) {
        return res.status(400).json({ message: 'Select a valid gender option' });
    }
    if (!hasValidProfilePhoto(profile_photo_data)) {
        return res.status(400).json({ message: 'Profile photo must be a JPEG, PNG, or WebP image under 5 MB' });
    }

    const profileFields = [
        ['full_name', full_name.trim()],
        ['email', email.trim().toLowerCase()],
        ['phone_number', phone.trim()],
        ['date_of_birth', date_of_birth || null],
        ['gender', gender || null],
        ['nationality', nationality?.trim() || null],
        ['national_id', national_id?.trim() || null],
        ['residential_address', residential_address?.trim() || null],
        ['emergency_contact_name', emergency_contact_name?.trim() || null],
        ['emergency_contact_relationship', emergency_contact_relationship?.trim() || null],
        ['emergency_contact_phone', emergency_contact_phone?.trim() || null],
        ['previous_school', previous_school?.trim() || null],
        ['highest_qualification', highest_qualification?.trim() || null],
    ];
    if (profile_photo_data) profileFields.push(['profile_photo_data', profile_photo_data]);
    const assignments = profileFields.map(([column]) => `${column} = ?`).join(', ');
    const values = profileFields.map(([, value]) => value);
    values.push(req.params.student_number);

    db.query(`UPDATE users SET ${assignments} WHERE student_number = ?`, values, (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Email address is already assigned to another account' });
            return res.status(500).json({ message: 'Could not update student profile' });
        }
        if (result.affectedRows === 0) {
            return db.query('SELECT user_id FROM users WHERE student_number = ? LIMIT 1', [req.params.student_number], (lookupError, rows) => {
                if (lookupError) return res.status(500).json({ message: 'Could not verify student record' });
                if (!rows[0]) return res.status(404).json({ message: 'Student not found' });
                res.json({ message: 'Student profile updated successfully' });
            });
        }
        res.json({ message: 'Student profile updated successfully' });
    });
});

// 3. Request Password Reset Code
app.get('/api/registration-status', async (req, res) => {
    try {
        const settings = await getSystemSettings();
        res.json({
            registration_open: Boolean(Number(settings.registration_open)),
            enrollment_open: Boolean(Number(settings.enrollment_open)),
            academic_year: settings.academic_year || DEFAULT_SETTINGS.academic_year,
            academic_term: settings.academic_term || DEFAULT_SETTINGS.academic_term,
        });
    } catch (error) {
        console.error('Registration status error:', error);
        res.status(500).json({ message: 'Unable to load registration status.' });
    }
});

app.get('/api/programs', async (req, res) => {
    try {
        const settings = await getSystemSettings();
        const sql = `
            SELECT program_id AS id, program_name AS name, program_code AS code,
                   CONCAT(duration_months, ' Months') AS duration,
                   tuition_fee AS fee, category,
                   application_open_at, application_close_at
            FROM vocational_programs
            WHERE is_active = 1
            ORDER BY display_order, program_name
        `;
        db.query(sql, (err, programs) => {
            if (err) {
                console.error('Program catalog error:', err);
                return res.status(500).json({ message: 'Unable to load program catalog' });
            }
            const registrationOpen = Boolean(Number(settings.registration_open));
            if (!registrationOpen) {
                return res.status(200).json({
                    programs: [],
                    enrollment_message: 'Registration is currently closed. The administrator must open the intake before students can apply.',
                    registration_open: false,
                    enrollment_open: Boolean(Number(settings.enrollment_open)),
                    academic_year: settings.academic_year || DEFAULT_SETTINGS.academic_year,
                    academic_term: settings.academic_term || DEFAULT_SETTINGS.academic_term,
                });
            }
            res.status(200).json({
                programs,
                registration_open: true,
                enrollment_open: Boolean(Number(settings.enrollment_open)),
                academic_year: settings.academic_year || DEFAULT_SETTINGS.academic_year,
                academic_term: settings.academic_term || DEFAULT_SETTINGS.academic_term,
            });
        });
    } catch (error) {
        console.error('Program catalog setup error:', error);
        res.status(500).json({ message: 'Unable to load program catalog' });
    }
});

// 4. Request Password Reset Code
app.post('/api/request-password-reset', async (req, res) => {
    const { student_number, delivery_method = 'email' } = req.body;

    if (!student_number || !['email', 'sms'].includes(delivery_method)) {
        return res.status(400).json({ message: 'Student number and a valid delivery method are required' });
    }

    if (delivery_method === 'email' && (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD)) {
        return res.status(503).json({ message: 'Password recovery email is not configured' });
    }

    const lookupSql = 'SELECT email, phone_number FROM users WHERE student_number = ? LIMIT 1';
    db.query(lookupSql, [student_number.trim()], async (lookupError, rows) => {
        if (lookupError) return res.status(500).json({ message: 'Database query failed' });
        const student = rows[0];
        if (!student) return res.status(404).json({ message: 'Student number not found' });

        const code = crypto.randomInt(100000, 1000000).toString();
        const normalizedEmail = student.email?.trim().toLowerCase();

        try {
            if (delivery_method === 'email') {
                if (!normalizedEmail) return res.status(400).json({ message: 'No email is registered for this student' });
                await mailTransport.sendMail({
                    from: process.env.MAIL_FROM || process.env.GMAIL_USER,
                    to: normalizedEmail,
                    subject: 'Vocational Portal password reset code',
                    text: `Your Vocational Portal password reset code is ${code}. It expires in 10 minutes.`,
                });
            } else {
                await sendSmsCode(student.phone_number, code);
            }

            passwordResetCodes.set(student_number.trim(), { code, expiresAt: Date.now() + RESET_CODE_LIFETIME_MS });
            res.status(200).json({ message: 'Verification code sent successfully' });
        } catch (error) {
            console.error('Password reset delivery error:', error.message);
            res.status(502).json({ message: 'Unable to send password reset code' });
        }
    });
});

// 5. Reset Password
app.post('/api/reset-password', (req, res) => {
    const { student_number, resetCode, newPassword } = req.body;

    if (!student_number || !resetCode || !newPassword) {
        return res.status(400).json({ message: 'Missing required parameters' });
    }

    const normalizedStudentNumber = student_number.trim();
    const resetRequest = passwordResetCodes.get(normalizedStudentNumber);
    if (!resetRequest || resetRequest.code !== String(resetCode) || resetRequest.expiresAt < Date.now()) {
        passwordResetCodes.delete(normalizedStudentNumber);
        return res.status(400).json({ message: 'Invalid or expired reset code' });
    }

    const sql = `
    UPDATE Users 
    SET password_hash = SHA2(CONCAT(?, password_salt), 256)
    WHERE student_number = ?
  `;

    db.query(sql, [newPassword, normalizedStudentNumber], (err, result) => {
        if (err) {
            console.error('Reset Password Error:', err);
            return res.status(500).json({ message: 'Database update failed' });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Account not found' });
        }

        db.query('UPDATE Users SET must_change_password = 0 WHERE student_number = ?', [normalizedStudentNumber]);
        passwordResetCodes.delete(normalizedStudentNumber);
        res.status(200).json({ message: 'Password updated successfully' });
    });
});

// 6. Submit Application
app.post('/api/apply', async (req, res) => {
    const { user_id, program_id, entry_qualification, special_notes } = req.body;

    if (!user_id || !program_id) {
        return res.status(400).json({ message: 'User ID and Program ID are required.' });
    }

    let settings;
    try {
        settings = await getSystemSettings();
    } catch (error) {
        console.error('Application settings lookup error:', error);
        return res.status(500).json({ message: 'Unable to verify whether registration is open.' });
    }
    if (!Boolean(Number(settings.registration_open))) {
        return res.status(403).json({ message: 'Registration is currently closed.' });
    }

    const sql = `
        INSERT INTO applications (applicant_id, program_id, status, review_notes, application_date)
        SELECT ?, p.program_id, 'Pending', ?, NOW()
        FROM vocational_programs p
        WHERE p.program_id = ?
            AND p.is_active = 1
  `;

    db.query(sql, [user_id, special_notes || entry_qualification || '', program_id], (err, result) => {
        if (err) {
            console.error('Application Submission Error:', err);
            return res.status(500).json({ message: 'Failed to submit application to database.', error: err.message });
        }
        if (result.affectedRows === 0) {
            return res.status(403).json({ message: 'This program is not currently open for applications.' });
        }
        res.status(200).json({
            message: 'Application submitted successfully!',
            application_id: result.insertId,
        });
    });
});
function requireAdmin(req, res) {
    if (!process.env.ADMIN_REGISTRATION_KEY || req.get('x-admin-key') !== process.env.ADMIN_REGISTRATION_KEY) {
        res.status(403).json({ message: 'Administrator authorization required' });
        return false;
    }
    return true;
}

function createAuthToken(userId) {
    const secret = process.env.AUTH_TOKEN_SECRET || process.env.ADMIN_REGISTRATION_KEY;
    if (!secret) throw new Error('AUTH_TOKEN_SECRET or ADMIN_REGISTRATION_KEY must be configured');
    const payload = Buffer.from(JSON.stringify({ sub: Number(userId), exp: Date.now() + 12 * 60 * 60 * 1000 })).toString('base64url');
    const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    return `${payload}.${signature}`;
}

function authenticateStudent(req, res, next) {
    const secret = process.env.AUTH_TOKEN_SECRET || process.env.ADMIN_REGISTRATION_KEY;
    const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    const [payload, signature] = String(token || '').split('.');
    if (!secret || !payload || !signature) return res.status(401).json({ message: 'A valid student session is required.' });
    const expected = crypto.createHmac('sha256', secret).update(payload).digest();
    let provided;
    try { provided = Buffer.from(signature, 'base64url'); } catch { return res.status(401).json({ message: 'Invalid student session.' }); }
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
        return res.status(401).json({ message: 'Invalid student session.' });
    }
    try {
        const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (!Number.isInteger(data.sub) || data.exp < Date.now()) return res.status(401).json({ message: 'Student session expired.' });
        req.authUserId = data.sub;
        next();
    } catch {
        res.status(401).json({ message: 'Invalid student session.' });
    }
}

function getSystemSettings() {
    return new Promise((resolve, reject) => {
        db.query('SELECT setting_key, setting_value FROM system_settings', (err, rows) => {
            if (err) return reject(err);
            const settings = { ...DEFAULT_SETTINGS };
            rows.forEach((row) => {
                settings[row.setting_key] = row.setting_value;
            });
            resolve(settings);
        });
    });
}

function updateSystemSettings(settings) {
    const entries = Object.entries(settings)
        .filter(([key]) => ['registration_open', 'enrollment_open', 'academic_year', 'academic_term'].includes(key));
    return Promise.all(entries.map(([key, value]) => new Promise((resolve, reject) => {
        db.query(
            `INSERT INTO system_settings (setting_key, setting_value)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
            [key, String(value)],
            (err) => err ? reject(err) : resolve()
        );
    })));
}

function ensureSystemSettings() {
    db.query(`
        CREATE TABLE IF NOT EXISTS system_settings (
            setting_key VARCHAR(64) NOT NULL PRIMARY KEY,
            setting_value TEXT NOT NULL
        )
    `, (err) => {
        if (err) {
            console.error('System settings table init failed:', err.message);
            return;
        }
        const defaults = Object.entries(DEFAULT_SETTINGS);
        const tasks = defaults.map(([key, value]) => new Promise((resolve) => {
            db.query(
                `INSERT INTO system_settings (setting_key, setting_value)
                 VALUES (?, ?)
                 ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
                [key, String(value)],
                (error) => resolve()
            );
        }));
        Promise.all(tasks).then(() => {
            console.log('✅ System settings initialized');
        }).catch((error) => console.error('System settings initialization error:', error.message));
    });
}

function hasValidProfilePhoto(photoData) {
    if (!photoData) return true;
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(photoData)) return false;
    const encodedData = photoData.slice(photoData.indexOf(',') + 1);
    return Buffer.byteLength(encodedData, 'base64') <= 5 * 1024 * 1024;
}

app.get('/api/admin/programs', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const sql = `
        SELECT
            program_id AS id,
            program_name AS name,
            program_code AS code,
            duration_months AS duration,
            tuition_fee AS fee,
            category,
            is_active AS is_published,
            application_open_at,
            application_close_at
        FROM vocational_programs
        ORDER BY display_order, program_name
    `;
    db.query(sql, (err, programs) => {
        if (err) return res.status(500).json({ message: 'Could not load admin programmes' });
        res.json({ programs });
    });
});

app.post('/api/admin/programs', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const { name, code, duration, fee, category, application_open_at, application_close_at } = req.body;
    if (!name || !code || !duration || !fee || !category) {
        return res.status(400).json({ message: 'Name, code, duration, fee, and category are required' });
    }
    const sql = `
        INSERT INTO vocational_programs
            (program_name, program_code, duration_months, tuition_fee, category, is_active, application_open_at, application_close_at, display_order)
        VALUES (?, ?, ?, ?, ?, 0, ?, ?, 0)
    `;
    db.query(sql, [name.trim(), code.trim().toUpperCase(), Number.parseInt(duration, 10) || 0, fee, category, application_open_at || null, application_close_at || null], (err, result) => {
        if (err) return res.status(500).json({ message: 'Could not create program' });
        res.status(201).json({ id: result.insertId, message: 'Program created as unpublished' });
    });
});

app.patch('/api/admin/programs/:id/publication', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const { is_published, application_open_at, application_close_at } = req.body;
    if (typeof is_published !== 'boolean') return res.status(400).json({ message: 'is_published must be boolean' });
    const sql = `
        UPDATE vocational_programs
        SET is_active = ?, application_open_at = ?, application_close_at = ?
        WHERE program_id = ?
    `;
    db.query(sql, [is_published ? 1 : 0, application_open_at || null, application_close_at || null, req.params.id], (err, result) => {
        if (err) return res.status(500).json({ message: 'Could not update program publication' });
        if (result.affectedRows === 0) return res.status(404).json({ message: 'Program not found' });
        res.json({ message: is_published ? 'Program published' : 'Program unpublished' });
    });
});

app.get('/api/student-dashboard', async (req, res) => {
    const { user_id, student_number } = req.query;
    if (!user_id && !student_number) return res.status(400).json({ message: 'Student identity is required' });

    try {
        const settings = await getSystemSettings();
        const registrationOpen = Boolean(Number(settings.registration_open));
        const enrollmentOpen = Boolean(Number(settings.enrollment_open));
        const identityClause = user_id ? 'u.user_id = ?' : 'u.student_number = ?';
        const identityValue = user_id || student_number;
        const sql = `
            SELECT
                u.user_id,
                u.student_number,
                u.full_name,
                u.email,
                u.phone_number,
                u.date_of_birth,
                u.gender,
                u.nationality,
                u.national_id,
                u.residential_address,
                u.emergency_contact_name,
                u.emergency_contact_relationship,
                u.emergency_contact_phone,
                u.previous_school,
                u.highest_qualification,
                u.profile_photo_data,
                u.role,
                vp.program_name,
                vp.program_code,
                vp.tuition_fee AS program_fee,
                a.status AS registration_status,
                e.status AS enrollment_status,
                e.academic_term,
                YEAR(CURDATE()) AS academic_year
            FROM users u
            LEFT JOIN applications a ON a.applicant_id = u.user_id
            LEFT JOIN vocational_programs vp ON vp.program_id = a.program_id
            LEFT JOIN enrollments e ON e.student_id = u.user_id
            WHERE ${identityClause}
            ORDER BY a.application_date DESC, e.enrollment_date DESC
            LIMIT 1
        `;
        db.query(sql, [identityValue], (err, rows) => {
            if (err) {
                console.error('Dashboard error:', err);
                return res.status(500).json({ message: 'Unable to load student dashboard' });
            }
            if (!rows[0]) return res.status(404).json({ message: 'Student not found' });
            const row = rows[0];
            const registrationStatus = row.registration_status || 'Not submitted';
            const enrollmentStatus = row.enrollment_status || (enrollmentOpen ? 'Enrollment open' : 'Enrollment closed');
            res.json({
                student: row,
                program_name: row.program_name || 'Not assigned',
                program_code: row.program_code || null,
                program_fee: row.program_fee || null,
                academic_year: settings.academic_year || String(row.academic_year || 'Not set'),
                current_term: row.academic_term || settings.academic_term || 'Not set',
                registration_status: registrationStatus,
                enrollment_status: enrollmentStatus,
                registration_open: registrationOpen,
                enrollment_open: enrollmentOpen,
                academic_term: settings.academic_term || row.academic_term || 'Not set',
                academic_year_setting: settings.academic_year || String(row.academic_year || 'Not set'),
            });
        });
    } catch (error) {
        console.error('Dashboard data initialization error:', error);
        res.status(500).json({ message: 'Unable to load student dashboard' });
    }
});

app.get('/api/admin/settings', (req, res) => {
    if (!requireAdmin(req, res)) return;
    getSystemSettings().then((settings) => {
        res.json({
            registration_open: Boolean(Number(settings.registration_open)),
            enrollment_open: Boolean(Number(settings.enrollment_open)),
            academic_year: settings.academic_year || DEFAULT_SETTINGS.academic_year,
            academic_term: settings.academic_term || DEFAULT_SETTINGS.academic_term,
        });
    }).catch((error) => {
        console.error('Admin settings error:', error);
        res.status(500).json({ message: 'Unable to load institution settings.' });
    });
});

app.put('/api/admin/settings', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const { registration_open, enrollment_open, academic_year, academic_term } = req.body || {};
    const settings = {
        registration_open: registration_open === true || registration_open === 'true' ? 1 : 0,
        enrollment_open: enrollment_open === true || enrollment_open === 'true' ? 1 : 0,
        academic_year: academic_year || DEFAULT_SETTINGS.academic_year,
        academic_term: academic_term || DEFAULT_SETTINGS.academic_term,
    };
    updateSystemSettings(settings).then(() => {
        res.json({
            message: 'Institution settings updated successfully.',
            ...settings,
            registration_open: Boolean(Number(settings.registration_open)),
            enrollment_open: Boolean(Number(settings.enrollment_open)),
        });
    }).catch((error) => {
        console.error('Admin settings update error:', error);
        res.status(500).json({ message: 'Unable to save institution settings.' });
    });
});

// Start Server after registering all routes.
const PORT = 5000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Backend Server running on http://0.0.0.0:${PORT}`);
    ensureSystemSettings();
});