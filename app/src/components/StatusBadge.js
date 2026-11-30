// src/components/StatusBadge.js
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const TONE_MAP = {
    // Application
    submitted: { bg: '#EEF3F8', text: '#1E3A8A', label: 'Submitted' },
    under_review: { bg: '#FFF8E1', text: '#78350F', label: 'Under Review' },
    accepted: { bg: '#EAF4F1', text: '#166534', label: 'Accepted' },
    rejected: { bg: '#FAECEA', text: '#81372E', label: 'Rejected' },
    waitlisted: { bg: '#FEF3C7', text: '#92400E', label: 'Waitlisted' },
    // Enrollment
    pending: { bg: '#FFF8E1', text: '#78350F', label: 'Pending' },
    confirmed: { bg: '#EAF4F1', text: '#166534', label: 'Confirmed' },
    cancelled: { bg: '#FAECEA', text: '#81372E', label: 'Cancelled' },
    // Windows
    open: { bg: '#EAF4F1', text: '#166534', label: 'Open' },
    closed: { bg: '#F1F5F9', text: '#475569', label: 'Closed' },
    not_yet_open: { bg: '#FFF8E1', text: '#78350F', label: 'Opens Soon' },
    not_scheduled: { bg: '#F1F5F9', text: '#475569', label: 'Not Scheduled' },
    // Payment
    unpaid: { bg: '#FAECEA', text: '#81372E', label: 'Unpaid' },
    partial: { bg: '#FFF8E1', text: '#78350F', label: 'Partial' },
    cleared: { bg: '#EAF4F1', text: '#166534', label: 'Cleared' },
    // Registration
    registered: { bg: '#EAF4F1', text: '#166534', label: 'Registered' },
    dropped: { bg: '#F1F5F9', text: '#475569', label: 'Dropped' },
};

export default function StatusBadge({ status, labelOverride }) {
    const key = String(status || '').toLowerCase().replace(/\s+/g, '_');
    const tone = TONE_MAP[key] || { bg: '#F1F5F9', text: '#475569', label: status || 'Unknown' };
    return (
        <View style={[styles.badge, { backgroundColor: tone.bg }]}>
            <Text style={[styles.text, { color: tone.text }]}>{labelOverride || tone.label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-start' },
    text: { fontSize: 11, fontWeight: '800' },
});