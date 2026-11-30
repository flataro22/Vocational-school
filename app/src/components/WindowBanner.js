// src/components/WindowBanner.js
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { windowStatus, WINDOW_STATES, windowLabel } from '../utils/rules';
import { countdownLabel, formatDate } from '../utils/dates';

export default function WindowBanner({ title, opensAt, closesAt, compact }) {
    const state = windowStatus(opensAt, closesAt);
    const config = {
        [WINDOW_STATES.OPEN]: { bg: '#EAF4F1', border: '#87B8A9', icon: 'checkmark-circle', color: '#166534' },
        [WINDOW_STATES.NOT_YET_OPEN]: { bg: '#FFF8E1', border: '#F3D58A', icon: 'time-outline', color: '#78350F' },
        [WINDOW_STATES.CLOSED]: { bg: '#F1F5F9', border: '#CBD5D8', icon: 'lock-closed-outline', color: '#475569' },
        [WINDOW_STATES.NOT_SCHEDULED]: { bg: '#F1F5F9', border: '#CBD5D8', icon: 'help-circle-outline', color: '#475569' },
    }[state];

    const countdown = state === WINDOW_STATES.OPEN
        ? `Closes in ${countdownLabel(closesAt) || 'soon'}`
        : state === WINDOW_STATES.NOT_YET_OPEN
            ? `Opens in ${countdownLabel(opensAt) || 'soon'}`
            : `Closed on ${formatDate(closesAt)}`;

    return (
        <View style={[styles.banner, { backgroundColor: config.bg, borderColor: config.border }]}>
            <Ionicons name={config.icon} size={compact ? 18 : 22} color={config.color} />
            <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: config.color }]}>
                    {title} · {windowLabel(state)}
                </Text>
                {!compact ? <Text style={styles.subtitle}>{countdown}</Text> : null}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    banner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        marginBottom: 14,
    },
    title: { fontSize: 13, fontWeight: '800' },
    subtitle: { fontSize: 11, color: '#61727A', marginTop: 3 },
});