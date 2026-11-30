// src/screens/admin/ApplicationReview.js
import { useTheme } from '../../theme/ThemeContext';
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '../../components/PrimaryButton';
import Feedback from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import Field from '../../components/Field';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import { formatDate } from '../../utils/dates';

const FILTERS = ['all', 'submitted', 'under_review', 'accepted', 'rejected', 'waitlisted'];

export default function ApplicationReview({ adminFetch }) {
    const [applications, setApplications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [filter, setFilter] = useState('all');
    const [expandedId, setExpandedId] = useState(null);
    const [remarks, setRemarks] = useState('');
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await adminFetch('/admin/applications');
            setApplications(result.applications || []);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [adminFetch]);

    useEffect(() => { load(); }, [load]);

    const decide = async (application, decision) => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch(`/admin/applications/${application.id}/decision`, {
                method: 'PATCH',
                body: JSON.stringify({ decision, remarks: remarks.trim() || null }),
            });
            setMessage(`Application ${decision}.`);
            setExpandedId(null);
            setRemarks('');
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <LoadingScreen message="Loading applications..." />;

    const filtered = filter === 'all' ? applications : applications.filter((a) => a.status === filter);

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}
            {message ? <Feedback tone="success" text={message} /> : null}

            <Text style={styles.sectionTitle}>Applications ({filtered.length})</Text>

            <View style={styles.filterRow}>
                {FILTERS.map((f) => (
                    <TouchableOpacity
                        key={f}
                        style={[styles.filterChip, filter === f && styles.filterChipActive]}
                        onPress={() => setFilter(f)}
                        accessibilityRole="button"
                    >
                        <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                            {f.replace('_', ' ')}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {filtered.length === 0 ? (
                <EmptyState icon="document-text-outline" title="No applications" message="Applications will appear here as applicants apply." />
            ) : filtered.map((app) => {
                const isOpen = expandedId === app.id;
                return (
                    <View key={app.id} style={styles.card}>
                        <TouchableOpacity
                            style={styles.cardHeader}
                            onPress={() => setExpandedId(isOpen ? null : app.id)}
                            accessibilityRole="button"
                        >
                            <View style={{ flex: 1 }}>
                                <Text style={styles.appName}>{app.applicant_name || 'Applicant'}</Text>
                                <Text style={styles.meta}>{app.programme_name} · {app.intake_name || 'No intake'}</Text>
                                <Text style={styles.meta}>Submitted {formatDate(app.submitted_at)}</Text>
                            </View>
                            <StatusBadge status={app.status} />
                        </TouchableOpacity>

                        {isOpen ? (
                            <View style={styles.detail}>
                                <DetailLine label="Email" value={app.email} />
                                <DetailLine label="Phone" value={app.phone_number} />
                                <DetailLine label="Qualification" value={app.entry_qualification} />
                                <DetailLine label="Notes" value={app.special_notes} />

                                {app.status === 'submitted' || app.status === 'under_review' ? (
                                    <>
                                        <Field
                                            label="Remarks (optional)"
                                            value={remarks}
                                            onChangeText={setRemarks}
                                            placeholder="Add a note for the applicant"
                                            multiline
                                            numberOfLines={3}
                                        />
                                        <View style={styles.actionRow}>
                                            <PrimaryButton
                                                label="Accept"
                                                icon="checkmark-outline"
                                                onPress={() => decide(app, 'accepted')}
                                                disabled={saving}
                                                style={{ flex: 1 }}
                                            />
                                            <PrimaryButton
                                                label="Waitlist"
                                                icon="time-outline"
                                                variant="ghost"
                                                onPress={() => decide(app, 'waitlisted')}
                                                disabled={saving}
                                                style={{ flex: 1 }}
                                            />
                                            <PrimaryButton
                                                label="Reject"
                                                icon="close-outline"
                                                variant="danger"
                                                onPress={() => decide(app, 'rejected')}
                                                disabled={saving}
                                                style={{ flex: 1 }}
                                            />
                                        </View>
                                    </>
                                ) : (
                                    <Text style={styles.decidedText}>
                                        Decision: {app.status} {app.remarks ? `— ${app.remarks}` : ''}
                                    </Text>
                                )}
                            </View>
                        ) : null}
                    </View>
                );
            })}
        </View>
    );
}

function DetailLine({ label, value }) {
    return (
        <View style={styles.detailLine}>
            <Text style={styles.detailLabel}>{label}</Text>
            <Text style={styles.detailValue}>{value || '—'}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800', marginBottom: 10 },
    filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
    filterChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: '#F1F5F9' },
    filterChipActive: { backgroundColor: '#176B64' },
    filterText: { color: '#61727A', fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
    filterTextActive: { color: '#FFFFFF' },
    card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, marginBottom: 10 },
    cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
    appName: { color: '#142C39', fontSize: 14, fontWeight: '800' },
    meta: { color: '#61727A', fontSize: 11, marginTop: 3 },
    detail: { paddingHorizontal: 14, paddingBottom: 14, borderTopWidth: 1, borderTopColor: '#E7ECEE' },
    detailLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, gap: 12 },
    detailLabel: { color: '#61727A', fontSize: 12, fontWeight: '600' },
    detailValue: { color: '#142C39', fontSize: 12, fontWeight: '700', flex: 1, textAlign: 'right' },
    actionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
    decidedText: { color: '#334155', fontSize: 12, marginTop: 10, fontStyle: 'italic' },
});