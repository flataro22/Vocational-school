// src/components/Feedback.js
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function Feedback({ tone = 'info', text }) {
    if (!text) return null;
    const config = {
        error: { bg: '#FAECEA', icon: 'alert-circle-outline', color: '#A14336', textColor: '#81372E' },
        success: { bg: '#EAF4F1', icon: 'checkmark-circle-outline', color: '#176B64', textColor: '#315B56' },
        info: { bg: '#EEF3F8', icon: 'information-circle-outline', color: '#2563EB', textColor: '#1E3A8A' },
        warning: { bg: '#FFF8E1', icon: 'warning-outline', color: '#A16207', textColor: '#78350F' },
    };
    const c = config[tone] || config.info;
    return (
        <View style={[styles.container, { backgroundColor: c.bg }]}>
            <Ionicons name={c.icon} size={19} color={c.color} />
            <Text style={[styles.text, { color: c.textColor }]}>{text}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 9,
        padding: 12,
        borderRadius: 9,
        marginTop: 12,
    },
    text: { flex: 1, fontSize: 12, lineHeight: 18 },
});