// src/config/passwordStrength.js
export const getPasswordStrength = (password) => {
    if (!password) return { score: 0, label: 'Empty', color: '#CBD5D8' };
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    score = Math.min(score, 4);

    const map = [
        { label: 'Weak', color: '#A14336' },
        { label: 'Weak', color: '#A14336' },
        { label: 'Fair', color: '#A16207' },
        { label: 'Good', color: '#0F766E' },
        { label: 'Strong', color: '#166534' },
    ];
    return { score, ...map[score] };
};