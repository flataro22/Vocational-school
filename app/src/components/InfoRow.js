// src/components/InfoRow.js
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function InfoRow({ icon, label, value, last, valueStyle }) {
    return (
        <View style={[styles.row, !last && styles.divider]}>
            {icon ? <Ionicons name={icon} size={19} color="#A16207" /> : null}
            <Text style={styles.label}>{label}</Text>
            <Text style={[styles.value, valueStyle]}>{value || 'Not provided'}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 11 },
    divider: { borderBottomWidth: 1, borderBottomColor: '#E7ECEE' },
    label: { flex: 1, color: '#61727A', fontSize: 13, fontWeight: '600' },
    value: { flex: 1.3, color: '#142C39', fontSize: 13, fontWeight: '700', textAlign: 'right' },
});