// src/utils/dates.js

export const parseDate = (value) => {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
};

export const formatDate = (value, fallback = 'Not set') => {
    const d = parseDate(value);
    if (!d) return fallback;
    return d.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
};

export const formatDateTime = (value, fallback = 'Not set') => {
    const d = parseDate(value);
    if (!d) return fallback;
    return d.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export const formatWindow = (openAt, closeAt) => {
    if (!openAt && !closeAt) return 'Not scheduled';
    return `${formatDate(openAt)} → ${formatDate(closeAt)}`;
};

export const daysUntil = (value) => {
    const d = parseDate(value);
    if (!d) return null;
    const diff = d.getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

export const countdownLabel = (value) => {
    const days = daysUntil(value);
    if (days === null) return null;
    if (days > 1) return `${days} days`;
    if (days === 1) return '1 day';
    if (days === 0) return 'Today';
    return 'Past';
};

export const toDateTimeInput = (value) => {
    const d = parseDate(value);
    if (!d) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
};

export const nowIso = () => new Date().toISOString();