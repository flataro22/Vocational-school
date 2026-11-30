const express = require('express');
const crypto = require('crypto');

const VALID_DECISIONS = new Set(['accepted', 'rejected', 'waitlisted']);
const WINDOW_FIELDS = new Set([
    'admission_open_at', 'admission_close_at',
    'enrollment_open_at', 'enrollment_close_at',
    'registration_open_at', 'registration_close_at',
]);

module.exports = function createPortalRouter(db, { requireAdmin, requireStudent }) {
    const router = express.Router();
    const pool = db.promise();

    const query = async (sql, values = []) => {
        const [result] = await pool.query(sql, values);
        return result;
    };

    const asyncRoute = (handler) => async (req, res, next) => {
        try {
            await handler(req, res, next);
        } catch (error) {
            if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
            console.error(`Portal API ${req.method} ${req.path}:`, error.message);
            res.status(500).json({ message: 'The request could not be completed.' });
        }
    };

    const adminOnly = (req, res, next) => {
        if (requireAdmin(req, res)) next();
    };
    const announcementAuth = (req, res, next) => (
        req.get('x-admin-key') ? adminOnly(req, res, next) : requireStudent(req, res, next)
    );

    const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode });

    const studentIdFor = async (req) => {
        const suppliedId = req.query.user_id ?? req.body?.user_id;
        if (suppliedId && Number(suppliedId) !== req.authUserId) {
            throw fail(403, 'You cannot access another student account.');
        }
        const suppliedNumber = req.query.student_number ?? req.body?.student_number;
        if (suppliedNumber) {
            const rows = await query('SELECT user_id FROM users WHERE student_number = ? LIMIT 1', [String(suppliedNumber).trim()]);
            if (!rows[0] || Number(rows[0].user_id) !== req.authUserId) {
                throw fail(403, 'You cannot access another student account.');
            }
        }
        return req.authUserId;
    };

    const latestApplication = async (userId) => {
        const rows = await query(`
            SELECT a.application_id AS id, a.applicant_id AS user_id, a.program_id,
                   a.intake_id, a.entry_qualification, a.special_notes, a.status,
                   a.reviewed_at, a.remarks, a.submitted_at,
                   p.program_name AS programme_name, p.program_code AS programme_code,
                   p.tuition_fee AS programme_fee, i.name AS intake_name,
                   i.enrollment_open_at, i.enrollment_close_at
            FROM applications a
            LEFT JOIN vocational_programs p ON p.program_id = a.program_id
            LEFT JOIN intakes i ON i.id = a.intake_id
            WHERE a.applicant_id = ?
            ORDER BY a.submitted_at DESC, a.application_id DESC
            LIMIT 1
        `, [userId]);
        if (!rows[0]) return null;
        rows[0].status = normalizeApplicationStatus(rows[0].status);
        return rows[0];
    };

    const latestEnrollment = async (userId) => {
        const rows = await query(`
            SELECT e.enrollment_id AS id, e.user_id, e.student_id, e.application_id,
                   e.programme_id, e.intake_id, e.student_number, e.status,
                   e.confirmed_at, e.payment_status, e.payment_cleared_at, e.created_at,
                   p.program_name AS programme_name, i.name AS intake_name
            FROM enrollments e
            LEFT JOIN vocational_programs p ON p.program_id = e.programme_id
            LEFT JOIN intakes i ON i.id = e.intake_id
            WHERE e.user_id = ? OR e.student_id = ?
            ORDER BY e.enrollment_id DESC
            LIMIT 1
        `, [userId, userId]);
        if (!rows[0]) return null;
        rows[0].status = normalizeEnrollmentStatus(rows[0].status);
        return rows[0];
    };

    const getActiveTerm = async () => {
        const rows = await query(`
            SELECT t.*, y.name AS academic_year_name
            FROM terms t
            JOIN academic_years y ON y.id = t.academic_year_id
            WHERE t.is_active = 1
            ORDER BY t.id DESC
            LIMIT 1
        `);
        return rows[0] || null;
    };

    const getStudentProgrammeId = async (userId) => {
        const enrollment = await latestEnrollment(userId);
        if (enrollment?.programme_id) return enrollment.programme_id;
        const application = await latestApplication(userId);
        return application?.program_id || null;
    };

    const getUnitsForTerm = async (programmeId, termId) => {
        if (!programmeId || !termId) return [];
        const units = await query(`
            SELECT u.id, u.code, u.name, u.credit_units, u.is_core, u.description
            FROM course_units u
            JOIN unit_terms ut ON ut.unit_id = u.id
            WHERE u.programme_id = ? AND ut.term_id = ?
            ORDER BY u.is_core DESC, u.code
        `, [programmeId, termId]);
        if (!units.length) return units;
        const prerequisites = await query(`
            SELECT up.unit_id, pre.id, pre.code, pre.name
            FROM unit_prerequisites up
            JOIN course_units pre ON pre.id = up.prerequisite_unit_id
            WHERE up.unit_id IN (?)
            ORDER BY pre.code
        `, [units.map((unit) => unit.id)]);
        const byUnit = new Map(units.map((unit) => [unit.id, unit]));
        prerequisites.forEach((prerequisite) => {
            const unit = byUnit.get(prerequisite.unit_id);
            if (unit) (unit.prerequisites ||= []).push({
                id: prerequisite.id,
                code: prerequisite.code,
                name: prerequisite.name,
            });
        });
        return units;
    };

    const isWindowOpen = (openAt, closeAt) => {
        if (!openAt || !closeAt) return false;
        const now = Date.now();
        return new Date(openAt).getTime() <= now && now <= new Date(closeAt).getTime();
    };

    const normalizeDateTime = (value) => {
        if (!value) return null;
        return String(value).replace('T', ' ').replace(/\.\d{3}Z?$/, '').replace(/Z$/, '');
    };

    const validateDocument = (document) => {
        if (!document || !['national_id', 'certificate', 'photo'].includes(document.document_type)) {
            throw fail(400, 'A supported enrollment document type is required.');
        }
        const dataUri = document.file_uri;
        if (typeof dataUri !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(dataUri)) {
            throw fail(400, 'Documents must be JPEG, PNG, or WebP images.');
        }
        const base64 = dataUri.slice(dataUri.indexOf(',') + 1);
        if (Buffer.byteLength(base64, 'base64') > 5 * 1024 * 1024) {
            throw fail(413, 'Each document must be under 5 MB.');
        }
    };

    const generateStudentNumber = () => `VET-${new Date().getFullYear()}-${crypto.randomInt(100000, 1000000)}`;

    async function saveEnrollmentDocuments(connection, enrollmentId, documents) {
        for (const document of documents) {
            validateDocument(document);
            await connection.query(
                `INSERT INTO enrollment_documents (enrollment_id, document_type, file_uri)
                 VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE file_uri = VALUES(file_uri), uploaded_at = CURRENT_TIMESTAMP`,
                [enrollmentId, document.document_type, document.file_uri]
            );
        }
    }

    function normalizeApplicationStatus(status) {
        const normalized = String(status || '').trim().toLowerCase().replace(/\s+/g, '_');
        if (normalized === 'pending') return 'submitted';
        if (normalized === 'under_review') return normalized;
        return ['submitted', 'accepted', 'rejected', 'waitlisted'].includes(normalized) ? normalized : 'submitted';
    }

    function normalizeEnrollmentStatus(status) {
        const normalized = String(status || '').trim().toLowerCase();
        if (normalized === 'enrolled') return 'confirmed';
        if (normalized === 'dropped') return 'cancelled';
        return normalized || 'pending';
    }

    router.get('/admin/dashboard', adminOnly, asyncRoute(async (req, res) => {
        const [applicationRows, enrollmentRows, registrationRows, intakeRows, windows] = await Promise.all([
            query(`SELECT COUNT(*) AS applications,
                          SUM(LOWER(status) IN ('submitted', 'pending', 'under review', 'under_review')) AS pending,
                          SUM(LOWER(status) = 'accepted') AS accepted,
                          SUM(LOWER(status) = 'rejected') AS rejected
                   FROM applications`),
            query(`SELECT SUM(LOWER(status) IN ('confirmed', 'enrolled')) AS enrolled,
                          SUM(payment_status = 'unpaid') AS unpaid
                   FROM enrollments`),
            query("SELECT COUNT(*) AS registrations FROM registrations WHERE status = 'registered'"),
            query('SELECT COUNT(*) AS active_intakes FROM intakes WHERE is_active = 1'),
            query(`SELECT CONCAT('admission-', i.id) AS \`key\`, CONCAT(i.name, ' admissions') AS label,
                          i.admission_close_at AS closes_at, i.admission_open_at AS opens_at
                   FROM intakes i WHERE i.is_active = 1
                   UNION ALL
                   SELECT CONCAT('enrollment-', i.id), CONCAT(i.name, ' enrollment'),
                          i.enrollment_close_at, i.enrollment_open_at
                   FROM intakes i WHERE i.is_active = 1
                   UNION ALL
                   SELECT CONCAT('registration-', t.id), CONCAT(t.name, ' registration'),
                          t.registration_close_at, t.registration_open_at
                   FROM terms t WHERE t.is_active = 1`),
        ]);
        const stats = { ...(applicationRows[0] || {}), ...(enrollmentRows[0] || {}), ...(registrationRows[0] || {}), ...(intakeRows[0] || {}) };
        stats.applications = Number(stats.applications || 0);
        for (const key of ['pending', 'accepted', 'rejected', 'enrolled', 'unpaid', 'registrations', 'active_intakes']) stats[key] = Number(stats[key] || 0);
        res.json({
            stats, windows: windows.map((window) => ({
                key: window.key,
                label: window.label,
                subtitle: window.closes_at ? `Closes ${window.closes_at}` : 'Dates not scheduled',
                state: isWindowOpen(window.opens_at, window.closes_at) ? 'open' : 'closed',
            }))
        });
    }));

    router.get('/academic-years', adminOnly, asyncRoute(async (req, res) => {
        const academic_years = await query('SELECT * FROM academic_years ORDER BY start_date DESC, id DESC');
        res.json({ academic_years });
    }));

    router.post('/academic-years', adminOnly, asyncRoute(async (req, res) => {
        const { name, start_date, end_date, is_active = false } = req.body || {};
        if (!name?.trim() || !start_date || !end_date || new Date(start_date) > new Date(end_date)) {
            throw fail(400, 'Provide an academic year name and valid start/end dates.');
        }
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            if (is_active) await connection.query('UPDATE academic_years SET is_active = 0');
            const [result] = await connection.query(
                'INSERT INTO academic_years (name, start_date, end_date, is_active) VALUES (?, ?, ?, ?)',
                [name.trim(), start_date, end_date, is_active ? 1 : 0]
            );
            await connection.commit();
            res.status(201).json({ id: result.insertId, message: 'Academic year created.' });
        } catch (error) {
            await connection.rollback();
            if (error.code === 'ER_DUP_ENTRY') throw fail(409, 'That academic year already exists.');
            throw error;
        } finally { connection.release(); }
    }));

    router.patch('/academic-years/:id/activate', adminOnly, asyncRoute(async (req, res) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            await connection.query('UPDATE academic_years SET is_active = 0');
            const [result] = await connection.query('UPDATE academic_years SET is_active = 1 WHERE id = ?', [req.params.id]);
            if (!result.affectedRows) throw fail(404, 'Academic year not found.');
            await connection.commit();
            res.json({ message: 'Academic year activated.' });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally { connection.release(); }
    }));

    router.get('/intakes', adminOnly, asyncRoute(async (req, res) => {
        const intakes = await query(`
            SELECT i.*, y.name AS academic_year_name
            FROM intakes i JOIN academic_years y ON y.id = i.academic_year_id
            ORDER BY i.created_at DESC, i.id DESC
        `);
        res.json({ intakes });
    }));

    router.post('/intakes', adminOnly, asyncRoute(async (req, res) => {
        const { name, academic_year_id, admission_open_at, admission_close_at, enrollment_open_at, enrollment_close_at } = req.body || {};
        if (!name?.trim() || !Number(academic_year_id)) throw fail(400, 'Intake name and academic year are required.');
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const [result] = await connection.query(
                `INSERT INTO intakes (name, academic_year_id, admission_open_at, admission_close_at, enrollment_open_at, enrollment_close_at)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [name.trim(), Number(academic_year_id), normalizeDateTime(admission_open_at), normalizeDateTime(admission_close_at), normalizeDateTime(enrollment_open_at), normalizeDateTime(enrollment_close_at)]
            );
            await connection.query(
                `INSERT IGNORE INTO programme_intakes (programme_id, intake_id)
                 SELECT program_id, ? FROM vocational_programs`,
                [result.insertId]
            );
            await connection.commit();
            res.status(201).json({ id: result.insertId, message: 'Intake created.' });
        } catch (error) {
            await connection.rollback();
            if (error.code === 'ER_NO_REFERENCED_ROW_2') throw fail(404, 'Academic year not found.');
            throw error;
        } finally { connection.release(); }
    }));

    router.get('/intakes/:id/programmes', adminOnly, asyncRoute(async (req, res) => {
        const programmes = await query(`
            SELECT p.program_id AS id, p.program_name AS name, p.program_code AS code,
                   pi.capacity, pi.is_open
            FROM programme_intakes pi
            JOIN vocational_programs p ON p.program_id = pi.programme_id
            WHERE pi.intake_id = ? ORDER BY p.program_name
        `, [req.params.id]);
        res.json({ programmes });
    }));

    router.post('/intakes/:id/programmes', adminOnly, asyncRoute(async (req, res) => {
        const { programme_id, capacity = 0, is_open = true } = req.body || {};
        if (!Number(programme_id) || Number(capacity) < 0) throw fail(400, 'A programme and valid capacity are required.');
        await query(`INSERT INTO programme_intakes (programme_id, intake_id, capacity, is_open)
                     VALUES (?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE capacity = VALUES(capacity), is_open = VALUES(is_open)`,
            [Number(programme_id), req.params.id, Number(capacity), is_open ? 1 : 0]);
        res.status(201).json({ message: 'Programme linked to intake.' });
    }));

    router.delete('/intakes/:id/programmes/:programmeId', adminOnly, asyncRoute(async (req, res) => {
        await query('DELETE FROM programme_intakes WHERE intake_id = ? AND programme_id = ?', [req.params.id, req.params.programmeId]);
        res.json({ message: 'Programme unlinked from intake.' });
    }));

    router.patch('/intakes/:id/window', adminOnly, asyncRoute(async (req, res) => {
        const entries = Object.entries(req.body || {}).filter(([field]) => WINDOW_FIELDS.has(field) && field.startsWith('admission_') || WINDOW_FIELDS.has(field) && field.startsWith('enrollment_'));
        if (!entries.length) throw fail(400, 'Provide an admission or enrollment window field.');
        const assignments = entries.map(([field]) => `${field} = ?`).join(', ');
        const values = entries.map(([, value]) => normalizeDateTime(value));
        values.push(req.params.id);
        const result = await query(`UPDATE intakes SET ${assignments} WHERE id = ?`, values);
        if (!result.affectedRows) throw fail(404, 'Intake not found.');
        res.json({ message: 'Intake windows updated.' });
    }));

    router.delete('/intakes/:id', adminOnly, asyncRoute(async (req, res) => {
        const result = await query('DELETE FROM intakes WHERE id = ?', [req.params.id]);
        if (!result.affectedRows) throw fail(404, 'Intake not found.');
        res.json({ message: 'Intake deleted.' });
    }));

    router.get('/terms', adminOnly, asyncRoute(async (req, res) => {
        const terms = await query(`
            SELECT t.*, y.name AS academic_year_name
            FROM terms t JOIN academic_years y ON y.id = t.academic_year_id
            ORDER BY t.start_date DESC, t.id DESC
        `);
        res.json({ terms });
    }));

    router.post('/terms', adminOnly, asyncRoute(async (req, res) => {
        const { name, academic_year_id, start_date, end_date, registration_open_at, registration_close_at, late_registration_close_at, min_credits = 9, max_credits = 21 } = req.body || {};
        const minimum = Number(min_credits);
        const maximum = Number(max_credits);
        if (!name?.trim() || !Number(academic_year_id) || !Number.isInteger(minimum) || !Number.isInteger(maximum) || minimum < 0 || maximum < minimum) {
            throw fail(400, 'Provide a term name, academic year, and valid credit limits.');
        }
        const result = await query(`
            INSERT INTO terms (name, academic_year_id, start_date, end_date, registration_open_at,
                               registration_close_at, late_registration_close_at, min_credits, max_credits)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [name.trim(), Number(academic_year_id), start_date || null, end_date || null,
        normalizeDateTime(registration_open_at), normalizeDateTime(registration_close_at),
        normalizeDateTime(late_registration_close_at), minimum, maximum]);
        res.status(201).json({ id: result.insertId, message: 'Term created.' });
    }));

    router.patch('/terms/:id/window', adminOnly, asyncRoute(async (req, res) => {
        const entries = Object.entries(req.body || {}).filter(([field]) => ['registration_open_at', 'registration_close_at', 'late_registration_close_at'].includes(field));
        if (!entries.length) throw fail(400, 'Provide a registration window field.');
        const assignments = entries.map(([field]) => `${field} = ?`).join(', ');
        const values = entries.map(([, value]) => normalizeDateTime(value));
        values.push(req.params.id);
        const result = await query(`UPDATE terms SET ${assignments} WHERE id = ?`, values);
        if (!result.affectedRows) throw fail(404, 'Term not found.');
        res.json({ message: 'Term registration window updated.' });
    }));

    router.patch('/terms/:id/activate', adminOnly, asyncRoute(async (req, res) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            await connection.query('UPDATE terms SET is_active = 0');
            const [result] = await connection.query('UPDATE terms SET is_active = 1 WHERE id = ?', [req.params.id]);
            if (!result.affectedRows) throw fail(404, 'Term not found.');
            await connection.commit();
            res.json({ message: 'Term activated.' });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally { connection.release(); }
    }));

    router.delete('/terms/:id', adminOnly, asyncRoute(async (req, res) => {
        try {
            const result = await query('DELETE FROM terms WHERE id = ?', [req.params.id]);
            if (!result.affectedRows) throw fail(404, 'Term not found.');
            res.json({ message: 'Term deleted.' });
        } catch (error) {
            if (error.code === 'ER_ROW_IS_REFERENCED_2') throw fail(409, 'This term is already used by registrations and cannot be deleted.');
            throw error;
        }
    }));

    router.get('/terms/active', requireStudent, asyncRoute(async (req, res) => {
        res.json({ term: await getActiveTerm() });
    }));

    router.get('/terms/active/units', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const term = await getActiveTerm();
        if (!term) return res.json({ term: null, units: [] });
        const programmeId = await getStudentProgrammeId(userId);
        res.json({ term, units: await getUnitsForTerm(programmeId, term.id) });
    }));

    router.get('/programmes/:id/units', adminOnly, asyncRoute(async (req, res) => {
        const units = await query(`
            SELECT u.id, u.programme_id, u.code, u.name, u.description, u.credit_units, u.is_core,
                   GROUP_CONCAT(DISTINCT t.name ORDER BY t.start_date SEPARATOR ', ') AS terms
            FROM course_units u
            LEFT JOIN unit_terms ut ON ut.unit_id = u.id
            LEFT JOIN terms t ON t.id = ut.term_id
            WHERE u.programme_id = ?
            GROUP BY u.id ORDER BY u.code
        `, [req.params.id]);
        res.json({ units });
    }));

    router.post('/programmes/:id/units', adminOnly, asyncRoute(async (req, res) => {
        const { code, name, description, credit_units = 3, is_core = true } = req.body || {};
        if (!code?.trim() || !name?.trim() || !Number.isInteger(Number(credit_units)) || Number(credit_units) < 1) {
            throw fail(400, 'Unit code, name, and positive credit units are required.');
        }
        const result = await query(`
            INSERT INTO course_units (programme_id, code, name, description, credit_units, is_core)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [req.params.id, code.trim().toUpperCase(), name.trim(), description || null, Number(credit_units), is_core ? 1 : 0]);
        res.status(201).json({ id: result.insertId, message: 'Course unit created.' });
    }));

    router.patch('/units/:id', adminOnly, asyncRoute(async (req, res) => {
        const allowed = ['code', 'name', 'description', 'credit_units', 'is_core'];
        const entries = Object.entries(req.body || {}).filter(([field]) => allowed.includes(field));
        if (!entries.length) throw fail(400, 'Provide at least one valid course-unit field.');
        const assignments = entries.map(([field]) => `${field} = ?`).join(', ');
        const values = entries.map(([field, value]) => field === 'code' ? String(value).trim().toUpperCase() : value);
        values.push(req.params.id);
        const result = await query(`UPDATE course_units SET ${assignments} WHERE id = ?`, values);
        if (!result.affectedRows) throw fail(404, 'Course unit not found.');
        res.json({ message: 'Course unit updated.' });
    }));

    router.delete('/units/:id', adminOnly, asyncRoute(async (req, res) => {
        try {
            const result = await query('DELETE FROM course_units WHERE id = ?', [req.params.id]);
            if (!result.affectedRows) throw fail(404, 'Course unit not found.');
            res.json({ message: 'Course unit deleted.' });
        } catch (error) {
            if (error.code === 'ER_ROW_IS_REFERENCED_2') throw fail(409, 'This unit is already registered and cannot be deleted.');
            throw error;
        }
    }));

    router.get('/units/:id/terms', adminOnly, asyncRoute(async (req, res) => {
        const terms = await query('SELECT t.* FROM unit_terms ut JOIN terms t ON t.id = ut.term_id WHERE ut.unit_id = ? ORDER BY t.start_date', [req.params.id]);
        res.json({ terms });
    }));

    router.post('/units/:id/terms', adminOnly, asyncRoute(async (req, res) => {
        if (!Number(req.body?.term_id)) throw fail(400, 'Term ID is required.');
        await query('INSERT IGNORE INTO unit_terms (unit_id, term_id) VALUES (?, ?)', [req.params.id, Number(req.body.term_id)]);
        res.status(201).json({ message: 'Unit assigned to term.' });
    }));

    router.delete('/units/:id/terms/:termId', adminOnly, asyncRoute(async (req, res) => {
        await query('DELETE FROM unit_terms WHERE unit_id = ? AND term_id = ?', [req.params.id, req.params.termId]);
        res.json({ message: 'Unit unassigned from term.' });
    }));

    router.get('/units/:id/prerequisites', adminOnly, asyncRoute(async (req, res) => {
        const prerequisites = await query(`
            SELECT u.id, u.code, u.name FROM unit_prerequisites p
            JOIN course_units u ON u.id = p.prerequisite_unit_id WHERE p.unit_id = ? ORDER BY u.code
        `, [req.params.id]);
        res.json({ prerequisites });
    }));

    router.post('/units/:id/prerequisites', adminOnly, asyncRoute(async (req, res) => {
        if (!Number(req.body?.prerequisite_unit_id) || Number(req.params.id) === Number(req.body.prerequisite_unit_id)) {
            throw fail(400, 'A different prerequisite unit is required.');
        }
        await query('INSERT IGNORE INTO unit_prerequisites (unit_id, prerequisite_unit_id) VALUES (?, ?)', [req.params.id, Number(req.body.prerequisite_unit_id)]);
        res.status(201).json({ message: 'Prerequisite added.' });
    }));

    router.delete('/units/:id/prerequisites/:prerequisiteId', adminOnly, asyncRoute(async (req, res) => {
        await query('DELETE FROM unit_prerequisites WHERE unit_id = ? AND prerequisite_unit_id = ?', [req.params.id, req.params.prerequisiteId]);
        res.json({ message: 'Prerequisite removed.' });
    }));

    router.get('/programs', asyncRoute(async (req, res) => {
        const intakes = await query(`
            SELECT i.id, i.name, i.admission_open_at, i.admission_close_at,
                   i.enrollment_open_at, i.enrollment_close_at, y.name AS academic_year
            FROM intakes i JOIN academic_years y ON y.id = i.academic_year_id
            WHERE i.is_active = 1 ORDER BY i.created_at DESC, i.id DESC LIMIT 1
        `);
        const intake = intakes[0] || null;
        if (!intake) return res.json({ programs: [], intake: null, registration_open: false, enrollment_message: 'No active intake is configured.' });
        const programs = await query(`
            SELECT p.program_id AS id, p.program_name AS name, p.program_code AS code,
                   p.duration_months AS duration, 'months' AS duration_unit,
                   p.tuition_fee AS fee, p.category, p.description, p.is_active AS is_published,
                   p.application_open_at, p.application_close_at
            FROM vocational_programs p
            JOIN programme_intakes pi ON pi.programme_id = p.program_id
            WHERE pi.intake_id = ? AND pi.is_open = 1 AND p.is_active = 1
            ORDER BY p.display_order, p.program_name
        `, [intake.id]);
        res.json({ programs, intake, registration_open: isWindowOpen(intake.admission_open_at, intake.admission_close_at), academic_year: intake.academic_year });
    }));

    router.post('/apply', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const { program_id: programmeId, entry_qualification: qualification, special_notes: notes } = req.body || {};
        if (!Number(programmeId) || !qualification?.trim()) throw fail(400, 'Programme and entry qualification are required.');
        const intakes = await query(`
            SELECT i.id, i.admission_open_at, i.admission_close_at, pi.capacity
            FROM intakes i JOIN programme_intakes pi ON pi.intake_id = i.id
            JOIN vocational_programs p ON p.program_id = pi.programme_id
            WHERE i.is_active = 1 AND pi.is_open = 1 AND p.is_active = 1
              AND pi.programme_id = ? AND i.admission_open_at <= NOW() AND i.admission_close_at >= NOW()
            ORDER BY i.id DESC LIMIT 1
        `, [programmeId]);
        const intake = intakes[0];
        if (!intake) throw fail(403, 'This programme is not open for applications.');
        if (intake.capacity > 0) {
            const rows = await query("SELECT COUNT(*) AS total FROM applications WHERE intake_id = ? AND program_id = ? AND status IN ('submitted', 'under_review', 'accepted')", [intake.id, programmeId]);
            if (rows[0].total >= intake.capacity) throw fail(409, 'This programme has reached its intake capacity.');
        }
        const existing = await query(`
                        SELECT application_id FROM applications
                        WHERE applicant_id = ? AND program_id = ? AND intake_id = ?
                            AND LOWER(status) NOT IN ('rejected', 'cancelled')
                        LIMIT 1
                `, [userId, programmeId, intake.id]);
        if (existing.length) throw fail(409, 'You already have an active application for this programme and intake.');
        const result = await query(`
            INSERT INTO applications (applicant_id, program_id, intake_id, entry_qualification,
                                      special_notes, status, review_notes, application_date, submitted_at)
            VALUES (?, ?, ?, ?, ?, 'submitted', ?, NOW(), NOW())
        `, [userId, programmeId, intake.id, qualification.trim(), notes?.trim() || null, notes?.trim() || null]);
        res.status(201).json({ application_id: result.insertId, message: 'Application submitted.' });
    }));

    router.get('/applications/my', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const application = await latestApplication(userId);
        const enrollment = await latestEnrollment(userId);
        res.json({ application, enrollment });
    }));

    router.get('/applications/:id', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const rows = await query(`
            SELECT a.application_id AS id, a.applicant_id AS user_id, a.entry_qualification,
                   a.special_notes, a.status, a.reviewed_at, a.remarks, a.submitted_at,
                   p.program_name AS programme_name, i.name AS intake_name
            FROM applications a
            LEFT JOIN vocational_programs p ON p.program_id = a.program_id
            LEFT JOIN intakes i ON i.id = a.intake_id
            WHERE a.application_id = ? AND a.applicant_id = ?
            LIMIT 1
        `, [req.params.id, userId]);
        if (!rows[0]) throw fail(404, 'Application not found.');
        rows[0].status = normalizeApplicationStatus(rows[0].status);
        res.json({ application: rows[0] });
    }));

    router.get('/admin/applications', adminOnly, asyncRoute(async (req, res) => {
        const values = [];
        let filter = '';
        if (req.query.status && req.query.status !== 'all') {
            filter = 'WHERE LOWER(REPLACE(a.status, \' \', \'_\')) = ?';
            values.push(req.query.status);
        }
        const applications = await query(`
            SELECT a.application_id AS id, a.applicant_id AS user_id, u.full_name AS applicant_name,
                   u.email, u.phone_number, a.entry_qualification, a.special_notes,
                   a.status, a.remarks, a.submitted_at, a.reviewed_at,
                   p.program_name AS programme_name, i.name AS intake_name
            FROM applications a JOIN users u ON u.user_id = a.applicant_id
            LEFT JOIN vocational_programs p ON p.program_id = a.program_id
            LEFT JOIN intakes i ON i.id = a.intake_id
            ${filter} ORDER BY a.submitted_at DESC, a.application_id DESC
        `, values);
        applications.forEach((application) => { application.status = normalizeApplicationStatus(application.status); });
        res.json({ applications });
    }));

    router.patch('/admin/applications/:id/decision', adminOnly, asyncRoute(async (req, res) => {
        const { decision, remarks } = req.body || {};
        if (!VALID_DECISIONS.has(decision)) throw fail(400, 'Decision must be accepted, rejected, or waitlisted.');
        const result = await query(`
            UPDATE applications SET status = ?, remarks = ?, review_notes = ?, reviewed_at = NOW()
            WHERE application_id = ? AND LOWER(status) IN ('submitted', 'pending', 'under review', 'under_review')
        `, [decision, remarks || null, remarks || null, req.params.id]);
        if (!result.affectedRows) throw fail(409, 'Application was not found or has already been decided.');
        res.json({ message: `Application ${decision}.` });
    }));

    router.get('/enrollments/my', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const application = await latestApplication(userId);
        const enrollment = await latestEnrollment(userId);
        const userRows = await query('SELECT student_number FROM users WHERE user_id = ?', [userId]);
        const intakeId = enrollment?.intake_id || application?.intake_id;
        const intakeRows = intakeId ? await query('SELECT * FROM intakes WHERE id = ?', [intakeId]) : [];
        const documentRows = enrollment ? await query('SELECT document_type, file_uri FROM enrollment_documents WHERE enrollment_id = ?', [enrollment.id]) : [];
        if (enrollment) enrollment.documents = documentRows;
        res.json({
            application,
            enrollment,
            intake: intakeRows[0] || (application ? {
                id: application.intake_id,
                name: application.intake_name,
                enrollment_open_at: application.enrollment_open_at,
                enrollment_close_at: application.enrollment_close_at,
            } : null),
            programme: application ? { id: application.program_id, name: application.programme_name, code: application.programme_code } : null,
            student_number: userRows[0]?.student_number || null,
        });
    }));

    router.post('/enrollments/documents', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const { enrollment_id: enrollmentId, document_type, file_uri } = req.body || {};
        validateDocument({ document_type, file_uri });
        const enrollmentRows = await query("SELECT enrollment_id FROM enrollments WHERE enrollment_id = ? AND user_id = ? AND status = 'pending'", [enrollmentId, userId]);
        if (!enrollmentRows[0]) throw fail(404, 'Pending enrollment not found.');
        await query(`INSERT INTO enrollment_documents (enrollment_id, document_type, file_uri)
                     VALUES (?, ?, ?)
                     ON DUPLICATE KEY UPDATE file_uri = VALUES(file_uri), uploaded_at = CURRENT_TIMESTAMP`,
            [enrollmentId, document_type, file_uri]);
        res.status(201).json({ message: 'Document uploaded.' });
    }));

    router.post('/enrollments/confirm', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const { documents, terms_accepted: termsAccepted } = req.body || {};
        if (!termsAccepted) throw fail(400, 'You must accept the enrollment terms.');
        if (!Array.isArray(documents) || !['national_id', 'certificate', 'photo'].every((type) => documents.some((document) => document.document_type === type))) {
            throw fail(400, 'Upload all three required enrollment documents.');
        }
        documents.forEach(validateDocument);
        const application = await latestApplication(userId);
        if (!application || application.status !== 'accepted') throw fail(403, 'An accepted application is required.');
        const intakeRows = await query('SELECT * FROM intakes WHERE id = ? AND is_active = 1', [application.intake_id]);
        const intake = intakeRows[0];
        if (!intake || !isWindowOpen(intake.enrollment_open_at, intake.enrollment_close_at)) throw fail(403, 'The enrollment window is not open.');
        const existing = await latestEnrollment(userId);
        if (existing) {
            if (existing.status === 'confirmed') return res.json({ student_number: existing.student_number, message: 'Enrollment is already confirmed.' });
            if (existing.status === 'pending') throw fail(409, 'Your enrollment is awaiting administrator confirmation.');
        }
        const userRows = await query('SELECT student_number FROM users WHERE user_id = ?', [userId]);
        if (!userRows[0]) throw fail(404, 'Student account not found.');
        let studentNumber = userRows[0].student_number;
        if (!studentNumber) {
            for (let attempt = 0; attempt < 5; attempt += 1) {
                studentNumber = generateStudentNumber();
                const duplicate = await query('SELECT user_id FROM users WHERE student_number = ?', [studentNumber]);
                if (!duplicate.length) break;
                studentNumber = null;
            }
            if (!studentNumber) throw fail(503, 'Could not generate a student number. Try again.');
        }
        const settings = await query("SELECT setting_value FROM system_settings WHERE setting_key = 'academic_term' LIMIT 1");
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            if (!userRows[0].student_number) {
                await connection.query('UPDATE users SET student_number = ? WHERE user_id = ?', [studentNumber, userId]);
            }
            const [result] = await connection.query(`
                INSERT INTO enrollments (student_id, user_id, application_id, programme_id, intake_id,
                                         student_number, schedule_id, enrollment_date, academic_term, status)
                VALUES (?, ?, ?, ?, ?, ?, NULL, CURDATE(), ?, 'pending')
            `, [userId, userId, application.id, application.program_id, application.intake_id,
                studentNumber, settings[0]?.setting_value || 'Semester 1']);
            await saveEnrollmentDocuments(connection, result.insertId, documents);
            await connection.commit();
            res.status(201).json({ student_number: studentNumber, message: 'Enrollment submitted for confirmation.' });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally { connection.release(); }
    }));

    router.get('/admin/enrollments', adminOnly, asyncRoute(async (req, res) => {
        const enrollments = await query(`
            SELECT e.enrollment_id AS id, e.student_id AS user_id, e.application_id,
                   e.student_number, e.status, e.confirmed_at, e.payment_status,
                   u.full_name, COALESCE(p.program_name, vp.program_name) AS programme_name,
                   i.name AS intake_name
            FROM enrollments e JOIN users u ON u.user_id = e.student_id
            LEFT JOIN vocational_programs p ON p.program_id = e.programme_id
            LEFT JOIN applications a ON a.application_id = e.application_id
            LEFT JOIN vocational_programs vp ON vp.program_id = a.program_id
            LEFT JOIN intakes i ON i.id = e.intake_id
            ORDER BY e.enrollment_id DESC
        `);
        enrollments.forEach((enrollment) => { enrollment.status = normalizeEnrollmentStatus(enrollment.status); });
        res.json({ enrollments });
    }));

    router.patch('/admin/enrollments/:id/payment', adminOnly, asyncRoute(async (req, res) => {
        const { payment_status: paymentStatus } = req.body || {};
        if (!['unpaid', 'partial', 'cleared'].includes(paymentStatus)) throw fail(400, 'Payment status must be unpaid, partial, or cleared.');
        const result = await query(`
            UPDATE enrollments SET payment_status = ?,
                payment_cleared_at = IF(? = 'cleared', NOW(), NULL), payment_cleared_by = NULL
            WHERE enrollment_id = ?
        `, [paymentStatus, paymentStatus, req.params.id]);
        if (!result.affectedRows) throw fail(404, 'Enrollment not found.');
        res.json({ message: 'Payment status updated.' });
    }));

    router.patch('/admin/enrollments/:id/confirm', adminOnly, asyncRoute(async (req, res) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.query(`
                SELECT e.enrollment_id, e.student_id, e.student_number, u.student_number AS account_student_number
                FROM enrollments e JOIN users u ON u.user_id = e.student_id
                WHERE e.enrollment_id = ? FOR UPDATE
            `, [req.params.id]);
            const enrollment = rows[0];
            if (!enrollment) throw fail(404, 'Enrollment not found.');
            const studentNumber = enrollment.student_number || enrollment.account_student_number || generateStudentNumber();
            await connection.query("UPDATE enrollments SET status = 'confirmed', student_number = ?, confirmed_at = NOW() WHERE enrollment_id = ?", [studentNumber, enrollment.enrollment_id]);
            await connection.query("UPDATE users SET student_number = ?, role = 'Student', must_change_password = 1 WHERE user_id = ?", [studentNumber, enrollment.student_id]);
            await connection.commit();
            res.json({ student_number: studentNumber, message: 'Enrollment confirmed.' });
        } catch (error) {
            await connection.rollback();
            if (error.code === 'ER_DUP_ENTRY') throw fail(409, 'Student number is already assigned to another account.');
            throw error;
        } finally { connection.release(); }
    }));

    router.patch('/admin/enrollments/:id/cancel', adminOnly, asyncRoute(async (req, res) => {
        const result = await query("UPDATE enrollments SET status = 'cancelled' WHERE enrollment_id = ? AND status <> 'cancelled'", [req.params.id]);
        if (!result.affectedRows) throw fail(404, 'Enrollment not found or already cancelled.');
        res.json({ message: 'Enrollment cancelled.' });
    }));

    router.get('/registrations/my', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const term = await getActiveTerm();
        const enrollment = await latestEnrollment(userId);
        const programmeId = enrollment?.programme_id || await getStudentProgrammeId(userId);
        const payment = enrollment ? { status: enrollment.payment_status || 'unpaid' } : null;
        const available_units = term ? await getUnitsForTerm(programmeId, term.id) : [];
        const registrations = term ? await query(`
            SELECT r.id, r.unit_id, r.term_id, r.status, u.code AS unit_code,
                   u.name AS unit_name, u.credit_units, u.is_core
            FROM registrations r JOIN course_units u ON u.id = r.unit_id
            WHERE r.student_id = ? AND r.term_id = ? ORDER BY u.code
        `, [userId, term.id]) : [];
        res.json({ term, enrollment, payment, available_units, registrations });
    }));

    router.post('/registrations', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const termId = Number(req.query.term_id || req.body?.term_id);
        const selectedIds = Array.isArray(req.body?.unit_ids) ? [...new Set(req.body.unit_ids.map(Number))] : [];
        if (!Number.isInteger(termId) || termId < 1 || !selectedIds.length || selectedIds.some((id) => !Number.isInteger(id) || id < 1)) {
            throw fail(400, 'Select a term and at least one valid unit.');
        }
        const termRows = await query('SELECT * FROM terms WHERE id = ? AND is_active = 1', [termId]);
        const term = termRows[0];
        if (!term || !isWindowOpen(term.registration_open_at, term.registration_close_at)) throw fail(403, 'The registration window is not open.');
        const enrollment = await latestEnrollment(userId);
        if (!enrollment || enrollment.status !== 'confirmed') throw fail(403, 'Confirmed enrollment is required.');
        if (enrollment.payment_status === 'unpaid') throw fail(403, 'Payment clearance is required before registration.');
        const programmeId = enrollment.programme_id || await getStudentProgrammeId(userId);
        const units = await query(`
            SELECT u.id, u.code, u.credit_units, u.is_core
            FROM course_units u JOIN unit_terms ut ON ut.unit_id = u.id
            WHERE u.programme_id = ? AND ut.term_id = ? AND u.id IN (?)
        `, [programmeId, termId, selectedIds]);
        if (units.length !== selectedIds.length) throw fail(400, 'One or more selected units are unavailable for your programme and term.');
        const coreIds = await query('SELECT u.id FROM course_units u JOIN unit_terms ut ON ut.unit_id = u.id WHERE u.programme_id = ? AND ut.term_id = ? AND u.is_core = 1', [programmeId, termId]);
        if (coreIds.some((row) => !selectedIds.includes(row.id))) throw fail(400, 'All core units must be included.');
        const credits = units.reduce((sum, unit) => sum + Number(unit.credit_units || 0), 0);
        if (credits < Number(term.min_credits) || credits > Number(term.max_credits)) throw fail(400, `Selected credits must be between ${term.min_credits} and ${term.max_credits}.`);
        const prerequisites = await query(`
            SELECT u.code AS unit_code, pre.code AS prerequisite_code
            FROM unit_prerequisites up
            JOIN course_units u ON u.id = up.unit_id
            JOIN course_units pre ON pre.id = up.prerequisite_unit_id
            WHERE up.unit_id IN (?)
        `, [selectedIds]);
        if (prerequisites.length) {
            const passed = await query(`
                SELECT DISTINCT pc.course_code AS code
                FROM student_grades g
                JOIN enrollments e ON e.enrollment_id = g.enrollment_id
                JOIN course_schedules s ON s.schedule_id = e.schedule_id
                JOIN program_courses pc ON pc.course_id = s.course_id
                WHERE e.student_id = ? AND LOWER(g.final_competency_status) IN ('competent', 'passed', 'pass')
            `, [userId]);
            const passedCodes = new Set(passed.map((row) => row.code));
            const missing = prerequisites.filter((item) => !passedCodes.has(item.prerequisite_code));
            if (missing.length) throw fail(400, `Missing prerequisite: ${missing.map((item) => item.prerequisite_code).join(', ')}`);
        }
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            for (const unitId of selectedIds) {
                await connection.query(`
                    INSERT INTO registrations (student_id, term_id, unit_id, status)
                    VALUES (?, ?, ?, 'registered')
                    ON DUPLICATE KEY UPDATE status = 'registered', registered_at = CURRENT_TIMESTAMP, dropped_at = NULL
                `, [userId, termId, unitId]);
            }
            await connection.commit();
            res.status(201).json({ message: 'Registration saved.', unit_ids: selectedIds, total_credits: credits });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally { connection.release(); }
    }));

    router.delete('/registrations/:unitId', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const termId = Number(req.query.term_id);
        const termRows = await query('SELECT * FROM terms WHERE id = ? AND is_active = 1', [termId]);
        const term = termRows[0];
        if (!term || !isWindowOpen(term.registration_open_at, term.registration_close_at)) throw fail(403, 'The registration window is not open.');
        const rows = await query(`
            SELECT r.id, u.is_core FROM registrations r JOIN course_units u ON u.id = r.unit_id
            WHERE r.student_id = ? AND r.term_id = ? AND r.unit_id = ? AND r.status = 'registered'
        `, [userId, termId, req.params.unitId]);
        if (!rows[0]) throw fail(404, 'Registered unit not found.');
        if (rows[0].is_core) throw fail(403, 'Core units cannot be dropped.');
        await query("UPDATE registrations SET status = 'dropped', dropped_at = NOW() WHERE id = ?", [rows[0].id]);
        res.json({ message: 'Unit dropped.' });
    }));

    router.get('/registrations/slip/:termId', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const terms = await query('SELECT * FROM terms WHERE id = ?', [req.params.termId]);
        if (!terms[0]) throw fail(404, 'Term not found.');
        const students = await query(`
            SELECT u.full_name, u.student_number, p.program_name AS programme_name
            FROM users u LEFT JOIN enrollments e ON e.student_id = u.user_id
            LEFT JOIN vocational_programs p ON p.program_id = e.programme_id
            WHERE u.user_id = ? ORDER BY e.enrollment_id DESC LIMIT 1
        `, [userId]);
        const units = await query(`
            SELECT r.id, u.code, u.name, u.credit_units
            FROM registrations r JOIN course_units u ON u.id = r.unit_id
            WHERE r.student_id = ? AND r.term_id = ? AND r.status = 'registered'
            ORDER BY u.code
        `, [userId, req.params.termId]);
        res.json({ student: students[0] || {}, term: terms[0], units });
    }));

    router.get('/admin/registrations', adminOnly, asyncRoute(async (req, res) => {
        const registrations = await query(`
            SELECT r.id, r.term_id, r.status, u.code AS unit_code, u.name AS unit_name,
                   u.credit_units, s.full_name, s.student_number
            FROM registrations r JOIN course_units u ON u.id = r.unit_id
            JOIN users s ON s.user_id = r.student_id
            ORDER BY r.term_id DESC, s.full_name, u.code
        `);
        res.json({ registrations });
    }));

    router.get('/admin/registrations/term/:termId', adminOnly, asyncRoute(async (req, res) => {
        const registrations = await query(`
            SELECT r.id, r.term_id, r.status, u.code AS unit_code, u.name AS unit_name,
                   u.credit_units, s.full_name, s.student_number
            FROM registrations r JOIN course_units u ON u.id = r.unit_id
            JOIN users s ON s.user_id = r.student_id
            WHERE r.term_id = ? ORDER BY s.full_name, u.code
        `, [req.params.termId]);
        res.json({ registrations });
    }));

    router.get('/announcements', announcementAuth, asyncRoute(async (req, res) => {
        let rows;
        if (req.get('x-admin-key')) {
            if (!requireAdmin(req, res)) return;
            rows = await query('SELECT id, title, body, audience, programme_id, created_at FROM announcements ORDER BY created_at DESC, id DESC');
        } else {
            const programmeId = await getStudentProgrammeId(req.authUserId);
            const userRows = await query('SELECT role FROM users WHERE user_id = ?', [req.authUserId]);
            const audience = String(userRows[0]?.role || '').toLowerCase() === 'applicant' ? 'applicants' : 'students';
            rows = await query(`
                SELECT id, title, body, audience, programme_id, created_at FROM announcements
                WHERE audience = 'all' OR audience = ? OR (audience = 'programme' AND programme_id = ?)
                ORDER BY created_at DESC, id DESC
            `, [audience, programmeId]);
        }
        res.json({ announcements: rows });
    }));

    router.post('/admin/announcements', adminOnly, asyncRoute(async (req, res) => {
        const { title, body, audience = 'all', programme_id = null } = req.body || {};
        if (!title?.trim() || !body?.trim() || !['all', 'applicants', 'students', 'programme'].includes(audience)) {
            throw fail(400, 'Provide a title, body, and valid audience.');
        }
        if (audience === 'programme' && !Number(programme_id)) throw fail(400, 'A programme audience requires a programme.');
        const result = await query('INSERT INTO announcements (title, body, audience, programme_id) VALUES (?, ?, ?, ?)', [title.trim(), body.trim(), audience, programme_id || null]);
        res.status(201).json({ id: result.insertId, message: 'Announcement published.' });
    }));

    router.delete('/admin/announcements/:id', adminOnly, asyncRoute(async (req, res) => {
        const result = await query('DELETE FROM announcements WHERE id = ?', [req.params.id]);
        if (!result.affectedRows) throw fail(404, 'Announcement not found.');
        res.json({ message: 'Announcement deleted.' });
    }));

    router.post('/change-password', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const { old_password: oldPassword, new_password: newPassword } = req.body || {};
        if (!oldPassword || !newPassword || newPassword.length < 8) throw fail(400, 'Provide the current password and a new password of at least 8 characters.');
        const result = await query(`
            UPDATE users SET password_hash = SHA2(CONCAT(?, password_salt), 256), must_change_password = 0
            WHERE user_id = ? AND password_hash = SHA2(CONCAT(?, password_salt), 256)
        `, [newPassword, userId, oldPassword]);
        if (!result.affectedRows) throw fail(400, 'Current password is incorrect.');
        res.json({ message: 'Password updated successfully.' });
    }));

    router.get('/student-dashboard', requireStudent, asyncRoute(async (req, res) => {
        const userId = await studentIdFor(req);
        const users = await query('SELECT * FROM users WHERE user_id = ? LIMIT 1', [userId]);
        const user = users[0];
        if (!user) throw fail(404, 'Student not found.');
        const [application, enrollment, term] = await Promise.all([
            latestApplication(userId), latestEnrollment(userId), getActiveTerm(),
        ]);
        const programmeId = enrollment?.programme_id || application?.program_id;
        const programmes = programmeId ? await query('SELECT program_name AS name, program_code, tuition_fee FROM vocational_programs WHERE program_id = ?', [programmeId]) : [];
        const registrationOpen = Boolean(term && isWindowOpen(term.registration_open_at, term.registration_close_at));
        const enrollmentOpen = Boolean(application?.intake_id && application?.status === 'accepted' && isWindowOpen(application.enrollment_open_at, application.enrollment_close_at));
        const registered = term ? await query("SELECT COUNT(*) AS count FROM registrations WHERE student_id = ? AND term_id = ? AND status = 'registered'", [userId, term.id]) : [{ count: 0 }];
        const student = {
            ...user,
            program_name: programmes[0]?.name || null,
            program_fee: programmes[0]?.tuition_fee || null,
            academic_year: term?.academic_year_name || null,
            current_term: term?.name || null,
            registration_status: application?.status || 'Not submitted',
            enrollment_status: enrollment?.status || (enrollmentOpen ? 'Enrollment open' : 'Not enrolled'),
            enrollment_open: enrollmentOpen,
            registration_open: registrationOpen,
        };
        res.json({
            student,
            application,
            enrollment,
            active_term: term,
            program_name: student.program_name || 'Not assigned',
            program_code: programmes[0]?.program_code || null,
            program_fee: student.program_fee,
            academic_year: term?.academic_year_name || 'Not set',
            current_term: term?.name || 'Not set',
            registration_status: student.registration_status,
            enrollment_status: student.enrollment_status,
            enrollment_open: enrollmentOpen,
            registration_open: registrationOpen,
            credits_registered: Number(registered[0]?.count || 0),
            payment_status: enrollment?.payment_status || 'unpaid',
        });
    }));

    router.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        console.error(`Portal API ${req.method} ${req.path}:`, error.message);
        res.status(error.statusCode || 500).json({ message: error.statusCode ? error.message : 'The request could not be completed.' });
    });

    return router;
};