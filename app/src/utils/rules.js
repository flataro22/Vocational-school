// src/utils/rules.js
import { parseDate } from './dates';

export const WINDOW_STATES = {
    OPEN: 'open',
    NOT_YET_OPEN: 'not_yet_open',
    CLOSED: 'closed',
    NOT_SCHEDULED: 'not_scheduled',
};

export const windowStatus = (openAt, closeAt) => {
    const open = parseDate(openAt);
    const close = parseDate(closeAt);
    if (!open || !close) return WINDOW_STATES.NOT_SCHEDULED;
    const now = Date.now();
    if (now < open.getTime()) return WINDOW_STATES.NOT_YET_OPEN;
    if (now > close.getTime()) return WINDOW_STATES.CLOSED;
    return WINDOW_STATES.OPEN;
};

export const windowLabel = (state) => {
    switch (state) {
        case WINDOW_STATES.OPEN: return 'Open';
        case WINDOW_STATES.NOT_YET_OPEN: return 'Opens soon';
        case WINDOW_STATES.CLOSED: return 'Closed';
        default: return 'Not scheduled';
    }
};

export const canApply = (programme, intake) => {
    if (!programme) return { ok: false, reason: 'Programme unavailable' };
    if (!programme.is_published) return { ok: false, reason: 'Programme is not published' };
    if (!intake) return { ok: false, reason: 'No active intake' };
    const state = windowStatus(intake.admission_open_at, intake.admission_close_at);
    if (state !== WINDOW_STATES.OPEN) return { ok: false, reason: `Admission window is ${windowLabel(state).toLowerCase()}` };
    return { ok: true };
};

export const canEnroll = (application, intake) => {
    if (!application) return { ok: false, reason: 'No application found' };
    if (application.status !== 'accepted') return { ok: false, reason: 'Application is not accepted' };
    if (!intake) return { ok: false, reason: 'Intake unavailable' };
    const state = windowStatus(intake.enrollment_open_at, intake.enrollment_close_at);
    if (state !== WINDOW_STATES.OPEN) return { ok: false, reason: `Enrollment window is ${windowLabel(state).toLowerCase()}` };
    return { ok: true };
};

export const canRegister = (enrollment, term, payment) => {
    if (!enrollment) return { ok: false, reason: 'No enrollment on file' };
    if (enrollment.status !== 'confirmed') return { ok: false, reason: 'Enrollment not confirmed' };
    if (!term) return { ok: false, reason: 'No active term' };
    const state = windowStatus(term.registration_open_at, term.registration_close_at);
    if (state !== WINDOW_STATES.OPEN) return { ok: false, reason: `Registration window is ${windowLabel(state).toLowerCase()}` };
    if (payment && payment.status === 'unpaid') return { ok: false, reason: 'Fees must be cleared before registration' };
    return { ok: true };
};

export const totalCredits = (units = []) =>
    units.reduce((sum, u) => sum + (Number(u.credit_units) || 0), 0);

export const meetsCreditLimits = (units, term) => {
    const total = totalCredits(units);
    const min = Number(term?.min_credits) || 0;
    const max = Number(term?.max_credits) || Number.MAX_SAFE_INTEGER;
    if (total < min) return { ok: false, reason: `Minimum ${min} credits required` };
    if (total > max) return { ok: false, reason: `Maximum ${max} credits allowed` };
    return { ok: true };
};

export const meetsPrerequisites = (unit, passedUnitIds = []) => {
    const prereqs = unit?.prerequisites || [];
    const missing = prereqs.filter((p) => !passedUnitIds.includes(p.id));
    if (missing.length) {
        return {
            ok: false,
            reason: `Prerequisite missing: ${missing.map((m) => m.code || m.name).join(', ')}`,
            missing,
        };
    }
    return { ok: true };
};

export const hasDuplicate = (unitId, selected = []) =>
    selected.some((u) => u.id === unitId);

export const isDeadlineSoon = (value, hours = 48) => {
    const d = parseDate(value);
    if (!d) return false;
    const diff = d.getTime() - Date.now();
    return diff > 0 && diff <= hours * 60 * 60 * 1000;
};

export const generateStudentNumber = (programmeCode, year, sequence) => {
    const cleanCode = (programmeCode || 'GEN').replace(/[^A-Z0-9]/gi, '').toUpperCase();
    const seq = String(sequence || 1).padStart(4, '0');
    return `VET-${year}-${cleanCode}-${seq}`;
};