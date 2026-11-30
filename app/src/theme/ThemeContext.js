// src/theme/ThemeContext.js
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const lightTheme = {
    mode: 'light',
    colors: {
        background: '#FFFFFF',
        backgroundAlt: '#F8FAFC',
        surface: '#FFFFFF',
        surfaceAlt: '#F1F5F9',
        border: '#DDE5E8',
        borderSoft: '#E7ECEE',
        text: '#142C39',
        textMuted: '#61727A',
        textSoft: '#829197',
        primary: '#176B64',
        primarySoft: '#EAF4F1',
        accent: '#A16207',
        accentSoft: '#F7F0E0',
        danger: '#A14336',
        dangerSoft: '#FAECEA',
        info: '#2563EB',
        infoSoft: '#EEF3F8',
        success: '#166534',
        successSoft: '#EAF4F1',
        warning: '#78350F',
        warningSoft: '#FFF8E1',
        gradientTop: '#FFFFFF',
        gradientMid: '#F8FAFC',
        gradientBottom: '#FFFFFF',
    },
};

export const darkTheme = {
    mode: 'dark',
    colors: {
        background: '#0B1416',
        backgroundAlt: '#0F1B1E',
        surface: '#132226',
        surfaceAlt: '#1B2C31',
        border: '#223A40',
        borderSoft: '#1E3339',
        text: '#E7F1F2',
        textMuted: '#93A8AE',
        textSoft: '#6E858B',
        primary: '#4FC2B4',
        primarySoft: '#13312E',
        accent: '#E4B95C',
        accentSoft: '#2A2517',
        danger: '#E4796C',
        dangerSoft: '#2E1A17',
        info: '#7BA7F0',
        infoSoft: '#141F33',
        success: '#6BD3A1',
        successSoft: '#12301F',
        warning: '#F0C87A',
        warningSoft: '#2C2415',
        gradientTop: '#0B1416',
        gradientMid: '#0F1B1E',
        gradientBottom: '#0B1416',
    },
};

const ThemeContext = createContext({
    theme: lightTheme,
    toggleTheme: () => { },
    setMode: () => { },
});

const STORAGE_KEY = '@vet_portal_theme';

export function ThemeProvider({ children }) {
    const [mode, setMode] = useState('light');
    const [ready, setReady] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                const saved = await AsyncStorage.getItem(STORAGE_KEY);
                if (saved === 'dark' || saved === 'light') setMode(saved);
            } catch { }
            setReady(true);
        })();
    }, []);

    const toggleTheme = async () => {
        const next = mode === 'light' ? 'dark' : 'light';
        setMode(next);
        try { await AsyncStorage.setItem(STORAGE_KEY, next); } catch { }
    };

    const value = useMemo(() => ({
        theme: mode === 'dark' ? darkTheme : lightTheme,
        mode,
        toggleTheme,
        setMode,
    }), [mode]);

    if (!ready) return null;

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);