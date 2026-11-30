// src/components/UnitCard.js
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function UnitCard({ unit, selected, selectable = true, onToggle, warning, locked }) {
    return (
        <TouchableOpacity
            style={[
                styles.card,
                selected && styles.cardSelected,
                !selectable && styles.cardDisabled,
            ]}
            onPress={selectable ? onToggle : undefined}
            disabled={!selectable}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled: !selectable }}
        >
            <View style={styles.checkbox}>
                {locked ? (
                    <Ionicons name="lock-closed" size={16} color="#64748B" />
                ) : selected ? (
                    <Ionicons name="checkmark-circle" size={20} color="#176B64" />
                ) : (
                    <Ionicons name="ellipse-outline" size={20} color="#94A3B8" />
                )}
            </View>
            <View style={{ flex: 1 }}>
                <View style={styles.headerRow}>
                    <Text style={styles.code}>{unit.code}</Text>
                    {unit.is_core ? (
                        <View style={styles.coreBadge}>
                            <Text style={styles.coreBadgeText}>CORE</Text>
                        </View>
                    ) : (
                        <View style={styles.electiveBadge}>
                            <Text style={styles.electiveBadgeText}>ELECTIVE</Text>
                        </View>
                    )}
                </View>
                <Text style={styles.name}>{unit.name}</Text>
                <Text style={styles.meta}>
                    {unit.credit_units} credit{unit.credit_units === 1 ? '' : 's'}
                </Text>
                {warning ? (
                    <View style={styles.warning}>
                        <Ionicons name="warning-outline" size={13} color="#78350F" />
                        <Text style={styles.warningText}>{warning}</Text>
                    </View>
                ) : null}
            </View>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    card: {
        flexDirection: 'row',
        gap: 11,
        padding: 13,
        borderWidth: 1,
        borderColor: '#DDE5E8',
        borderRadius: 10,
        backgroundColor: '#FFFFFF',
        marginBottom: 9,
    },
    cardSelected: { borderColor: '#176B64', backgroundColor: '#EAF4F1' },
    cardDisabled: { opacity: 0.6 },
    checkbox: { paddingTop: 2 },
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
    code: { color: '#174451', fontSize: 12, fontWeight: '800' },
    coreBadge: { backgroundColor: '#EAF4F1', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    coreBadgeText: { color: '#176B64', fontSize: 9, fontWeight: '800' },
    electiveBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    electiveBadgeText: { color: '#475569', fontSize: 9, fontWeight: '800' },
    name: { color: '#142C39', fontSize: 14, fontWeight: '700' },
    meta: { color: '#61727A', fontSize: 12, marginTop: 4 },
    warning: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 7 },
    warningText: { color: '#78350F', fontSize: 11, fontWeight: '600', flex: 1 },
});