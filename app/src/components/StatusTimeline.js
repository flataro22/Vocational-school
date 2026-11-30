// src/components/StatusTimeline.js
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDate } from '../utils/dates';

export default function StatusTimeline({ steps = [] }) {
    return (
        <View style={styles.container}>
            {steps.map((step, index) => {
                const isLast = index === steps.length - 1;
                const tone = step.failed
                    ? { bg: '#FAECEA', border: '#A14336', icon: 'close', color: '#81372E' }
                    : step.done
                        ? { bg: '#EAF4F1', border: '#176B64', icon: 'checkmark', color: '#166534' }
                        : { bg: '#F1F5F9', border: '#CBD5D8', icon: 'ellipse-outline', color: '#64748B' };
                return (
                    <View key={step.label} style={styles.row}>
                        <View style={styles.left}>
                            <View style={[styles.dot, { backgroundColor: tone.bg, borderColor: tone.border }]}>
                                <Ionicons name={tone.icon} size={14} color={tone.color} />
                            </View>
                            {!isLast ? <View style={[styles.line, { backgroundColor: tone.border }]} /> : null}
                        </View>
                        <View style={styles.right}>
                            <Text style={styles.label}>{step.label}</Text>
                            {step.date ? <Text style={styles.date}>{formatDate(step.date)}</Text> : null}
                            {step.note ? <Text style={styles.note}>{step.note}</Text> : null}
                        </View>
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { paddingVertical: 4 },
    row: { flexDirection: 'row', gap: 12 },
    left: { alignItems: 'center', width: 30 },
    dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    line: { width: 2, flex: 1, minHeight: 24 },
    right: { flex: 1, paddingBottom: 20, paddingTop: 3 },
    label: { color: '#142C39', fontSize: 14, fontWeight: '700' },
    date: { color: '#61727A', fontSize: 12, marginTop: 3 },
    note: { color: '#61727A', fontSize: 12, marginTop: 3, fontStyle: 'italic' },
});