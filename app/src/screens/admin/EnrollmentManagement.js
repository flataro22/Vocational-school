// src/screens/admin/EnrollmentManagement.js
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Feedback from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import { formatDate } from '../../utils/dates';

const PAYMENT_STATUSES = ['unpaid', 'partial', 'cleared'];

export default function EnrollmentManagement({ adminFetch }) {
    const [enrollments, setEnrollments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await adminFetch('/admin/enrollments');
            setEnrollments(result.enrollments || []);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [adminFetch]);

    useEffect(() => { load(); }, [load]);

    const updatePayment = async (enrollment, status) => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch(`/admin/enrollments/${enrollment.id}/payment`, {
                method: 'PATCH',
                body: JSON.stringify({ payment_status: status }),
            });
            setMessage(`${enrollment.full_name}'s payment marked as ${status}.`);
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const confirmEnrollment = async (enrollment) => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch(`/admin/enrollments/${enrollment.id}/confirm`, { method: 'PATCH' });
            setMessage('Enrollment confirmed.');
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <LoadingScreen message="Loading enrollments..." />;

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}
            {message ? <Feedback tone="success" text={message} /> : null}

            <Text style={styles.sectionTitle}>Enrollments ({enrollments.length})</Text>

            {enrollments.length === 0 ? (
                <EmptyState icon="people-outline" title="No enrollments yet" message="Enrollments appear once applicants are accepted and confirm." />
            ) : enrollments.map((e) => (
                <View key={e.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.name}>{e.full_name}</Text>
                            <Text style={styles.meta}>{e.student_number || 'Pending number'} · {e.programme_name}</Text>
                            <Text style={styles.meta}>{e.intake_name || 'No intake'} · Confirmed {formatDate(e.confirmed_at) || 'not yet'}</Text>
                        </View>
                    </View>

                    <View style={styles.statusRow}>
                        <StatusBadge status={e.status} />
                        <StatusBadge status={e.payment_status || 'unpaid'} />
                    </View>

                    <Text style={styles.sectionLabel}>Payment clearance</Text>
                    <View style={styles.paymentRow}>
                        {PAYMENT_STATUSES.map((status) => (
                            <TouchableOpacity
                                key={status}
                                style={[styles.payChip, e.payment_status === status && styles.payChipActive]}
                                onPress={() => updatePayment(e, status)}
                                disabled={saving || e.payment_status === status}
                                accessibilityRole="button"
                            >
                                <Text style={[styles.payText, e.payment_status === status && styles.payTextActive]}>
                                    {status}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {e.status === 'pending' ? (
                        <TouchableOpacity
                            style={styles.confirmBtn}
                            onPress={() => confirmEnrollment(e)}
                            disabled={saving}
                            accessibilityRole="button"
                        >
                            <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                            <Text style={styles.confirmText}>Confirm enrollment</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800', marginBottom: 10 },
    card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 14, marginBottom: 10 },
    cardHeader: { flexDirection: 'row', gap: 10, marginBottom: 10 },
    name: { color: '#142C39', fontSize: 14, fontWeight: '800' },
    meta: { color: '#61727A', fontSize: 11, marginTop: 3 },
    statusRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
    sectionLabel: { color: '#829197', fontSize: 10, fontWeight: '800', marginBottom: 6 },
    paymentRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
    payChip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5D8' },
    payChipActive: { backgroundColor: '#EAF4F1', borderColor: '#176B64' },
    payText: { color: '#61727A', fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
    payTextActive: { color: '#176B64' },
    confirmBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#176B64', paddingVertical: 10, borderRadius: 9 },
    confirmText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});