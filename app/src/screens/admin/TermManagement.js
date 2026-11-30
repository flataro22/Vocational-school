// src/screens/admin/TermManagement.js
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Field from '../../components/Field';
import PrimaryButton from '../../components/PrimaryButton';
import Feedback from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import { windowStatus } from '../../utils/rules';
import { formatWindow } from '../../utils/dates';

const EMPTY = {
    name: '',
    academic_year_id: '',
    start_date: '',
    end_date: '',
    registration_open_at: '',
    registration_close_at: '',
    min_credits: '9',
    max_credits: '21',
};

export default function TermManagement({ adminFetch }) {
    const [terms, setTerms] = useState([]);
    const [years, setYears] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [form, setForm] = useState(EMPTY);
    const [showForm, setShowForm] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [termData, yearData] = await Promise.all([
                adminFetch('/terms'),
                adminFetch('/academic-years'),
            ]);
            setTerms(termData.terms || []);
            setYears(yearData.academic_years || []);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [adminFetch]);

    useEffect(() => { load(); }, [load]);

    const createTerm = async () => {
        if (!form.name.trim() || !form.academic_year_id) { setError('Name and academic year are required.'); return; }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch('/terms', {
                method: 'POST',
                body: JSON.stringify({
                    name: form.name.trim(),
                    academic_year_id: Number(form.academic_year_id),
                    start_date: form.start_date || null,
                    end_date: form.end_date || null,
                    registration_open_at: form.registration_open_at || null,
                    registration_close_at: form.registration_close_at || null,
                    min_credits: Number(form.min_credits) || 9,
                    max_credits: Number(form.max_credits) || 21,
                }),
            });
            setMessage('Term created.');
            setForm(EMPTY);
            setShowForm(false);
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const updateWindow = async (term, field, value) => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch(`/terms/${term.id}/window`, {
                method: 'PATCH',
                body: JSON.stringify({ [field]: value }),
            });
            setMessage(`${term.name} updated.`);
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const activateTerm = async (term) => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch(`/terms/${term.id}/activate`, { method: 'PATCH' });
            setMessage(`${term.name} is now active.`);
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const removeTerm = async (term) => {
        Alert.alert('Delete term', `Delete ${term.name}?`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive',
                onPress: async () => {
                    try { await adminFetch(`/terms/${term.id}`, { method: 'DELETE' }); await load(); }
                    catch (e) { setError(e.message); }
                },
            },
        ]);
    };

    if (loading) return <LoadingScreen message="Loading terms..." />;

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}
            {message ? <Feedback tone="success" text={message} /> : null}

            <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>Terms ({terms.length})</Text>
                <TouchableOpacity onPress={() => setShowForm(!showForm)} accessibilityRole="button">
                    <Ionicons name={showForm ? 'close' : 'add-circle'} size={24} color="#176B64" />
                </TouchableOpacity>
            </View>

            {showForm ? (
                <View style={styles.formCard}>
                    <Field label="Term name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Semester 1" />
                    <Field label="Academic year ID" value={form.academic_year_id} onChangeText={(v) => setForm({ ...form, academic_year_id: v.replace(/\D/g, '') })} placeholder={years[0] ? `e.g. ${years[0].id}` : 'e.g. 1'} keyboardType="number-pad" />
                    <Field label="Start date" value={form.start_date} onChangeText={(v) => setForm({ ...form, start_date: v })} placeholder="2026-01-10" />
                    <Field label="End date" value={form.end_date} onChangeText={(v) => setForm({ ...form, end_date: v })} placeholder="2026-05-30" />
                    <Field label="Registration opens" value={form.registration_open_at} onChangeText={(v) => setForm({ ...form, registration_open_at: v })} placeholder="2026-01-02 08:00:00" />
                    <Field label="Registration closes" value={form.registration_close_at} onChangeText={(v) => setForm({ ...form, registration_close_at: v })} placeholder="2026-01-15 23:59:59" />
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Field label="Min credits" value={form.min_credits} onChangeText={(v) => setForm({ ...form, min_credits: v.replace(/\D/g, '') })} placeholder="9" keyboardType="number-pad" />
                        <Field label="Max credits" value={form.max_credits} onChangeText={(v) => setForm({ ...form, max_credits: v.replace(/\D/g, '') })} placeholder="21" keyboardType="number-pad" />
                    </View>
                    <PrimaryButton label={saving ? 'Creating...' : 'Create term'} onPress={createTerm} loading={saving} disabled={saving} />
                </View>
            ) : null}

            {terms.length === 0 ? (
                <EmptyState icon="time-outline" title="No terms" message="Create the first term to open registration." />
            ) : terms.map((term) => {
                const state = windowStatus(term.registration_open_at, term.registration_close_at);
                return (
                    <View key={term.id} style={styles.card}>
                        <View style={styles.cardHeader}>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    <Text style={styles.termName}>{term.name}</Text>
                                    {term.is_active ? <StatusBadge status="open" labelOverride="ACTIVE" /> : null}
                                </View>
                                <Text style={styles.meta}>{term.academic_year_name || `Year ID ${term.academic_year_id}`}</Text>
                                <Text style={styles.meta}>Credits: {term.min_credits}–{term.max_credits}</Text>
                            </View>
                            <TouchableOpacity onPress={() => removeTerm(term)} accessibilityRole="button">
                                <Ionicons name="trash-outline" size={19} color="#A14336" />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.windowBlock}>
                            <View style={styles.windowRow}>
                                <Text style={styles.windowLabel}>Registration</Text>
                                <StatusBadge status={state} />
                            </View>
                            <Text style={styles.windowDates}>{formatWindow(term.registration_open_at, term.registration_close_at)}</Text>
                        </View>

                        <View style={styles.actionsRow}>
                            {!term.is_active ? (
                                <ActionChip label="Set active" onPress={() => activateTerm(term)} primary />
                            ) : null}
                            <ActionChip label="Open" disabled={state === 'open'} onPress={() => updateWindow(term, 'registration_open_at', new Date().toISOString())} />
                            <ActionChip label="Close" disabled={state === 'closed'} onPress={() => updateWindow(term, 'registration_close_at', new Date().toISOString())} />
                        </View>
                    </View>
                );
            })}
        </View>
    );
}

function ActionChip({ label, onPress, disabled, primary }) {
    return (
        <TouchableOpacity
            style={[styles.chip, primary && styles.chipPrimary, disabled && styles.chipDisabled]}
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
        >
            <Text style={[styles.chipText, primary && styles.chipTextPrimary, disabled && styles.chipTextDisabled]}>{label}</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800' },
    formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 15, marginBottom: 14 },
    card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 15, marginBottom: 12 },
    cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
    termName: { color: '#142C39', fontSize: 15, fontWeight: '800' },
    meta: { color: '#61727A', fontSize: 12, marginTop: 4 },
    windowBlock: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#E7ECEE' },
    windowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    windowLabel: { color: '#334155', fontSize: 13, fontWeight: '700' },
    windowDates: { color: '#61727A', fontSize: 11, marginTop: 4 },
    actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, backgroundColor: '#EAF4F1', borderWidth: 1, borderColor: '#87B8A9' },
    chipPrimary: { backgroundColor: '#176B64', borderColor: '#176B64' },
    chipDisabled: { backgroundColor: '#F1F5F9', borderColor: '#CBD5D8' },
    chipText: { color: '#176B64', fontSize: 11, fontWeight: '700' },
    chipTextPrimary: { color: '#FFFFFF' },
    chipTextDisabled: { color: '#94A3B8' },
});