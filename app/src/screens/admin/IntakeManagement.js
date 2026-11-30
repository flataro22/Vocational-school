// src/screens/admin/IntakeManagement.js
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
    admission_open_at: '',
    admission_close_at: '',
    enrollment_open_at: '',
    enrollment_close_at: '',
};
const EMPTY_YEAR = { name: '', start_date: '', end_date: '' };

export default function IntakeManagement({ adminFetch }) {
    const [intakes, setIntakes] = useState([]);
    const [years, setYears] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [form, setForm] = useState(EMPTY);
    const [yearForm, setYearForm] = useState(EMPTY_YEAR);
    const [showForm, setShowForm] = useState(false);
    const [showYearForm, setShowYearForm] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [intakeData, yearData] = await Promise.all([
                adminFetch('/intakes'),
                adminFetch('/academic-years'),
            ]);
            setIntakes(intakeData.intakes || []);
            const academicYears = yearData.academic_years || [];
            setYears(academicYears);
            setForm((current) => ({
                ...current,
                academic_year_id: current.academic_year_id || String(academicYears[0]?.id || ''),
            }));
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [adminFetch]);

    useEffect(() => { load(); }, [load]);

    const createAcademicYear = async () => {
        if (!yearForm.name.trim() || !yearForm.start_date || !yearForm.end_date) {
            setError('Academic year name and dates are required.');
            return;
        }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const result = await adminFetch('/academic-years', {
                method: 'POST',
                body: JSON.stringify({
                    name: yearForm.name.trim(),
                    start_date: yearForm.start_date,
                    end_date: yearForm.end_date,
                }),
            });
            setForm((current) => ({ ...current, academic_year_id: String(result.id) }));
            setYearForm(EMPTY_YEAR);
            setShowYearForm(false);
            setMessage('Academic year created.');
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const createIntake = async () => {
        if (!form.name.trim() || !form.academic_year_id) { setError('Name and academic year are required.'); return; }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch('/intakes', {
                method: 'POST',
                body: JSON.stringify({
                    name: form.name.trim(),
                    academic_year_id: Number(form.academic_year_id),
                    admission_open_at: form.admission_open_at || null,
                    admission_close_at: form.admission_close_at || null,
                    enrollment_open_at: form.enrollment_open_at || null,
                    enrollment_close_at: form.enrollment_close_at || null,
                }),
            });
            setMessage('Intake created.');
            setForm({ ...EMPTY, academic_year_id: String(years[0]?.id || '') });
            setShowForm(false);
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const updateWindow = async (intake, field, value) => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch(`/intakes/${intake.id}/window`, {
                method: 'PATCH',
                body: JSON.stringify({ [field]: value }),
            });
            setMessage(`${intake.name} window updated.`);
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const removeIntake = async (intake) => {
        Alert.alert('Delete intake', `Delete ${intake.name}?`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await adminFetch(`/intakes/${intake.id}`, { method: 'DELETE' });
                        await load();
                    } catch (e) { setError(e.message); }
                },
            },
        ]);
    };

    if (loading) return <LoadingScreen message="Loading intakes..." />;

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}
            {message ? <Feedback tone="success" text={message} /> : null}

            <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>Academic years ({years.length})</Text>
                <TouchableOpacity onPress={() => setShowYearForm(!showYearForm)} accessibilityRole="button">
                    <Ionicons name={showYearForm ? 'close' : 'add-circle'} size={24} color="#176B64" />
                </TouchableOpacity>
            </View>

            {years.length > 0 ? (
                <View style={styles.yearChips}>
                    {years.map((year) => (
                        <TouchableOpacity
                            key={year.id}
                            style={[styles.yearChip, form.academic_year_id === String(year.id) && styles.yearChipActive]}
                            onPress={() => setForm((current) => ({ ...current, academic_year_id: String(year.id) }))}
                            accessibilityRole="button"
                            accessibilityState={{ selected: form.academic_year_id === String(year.id) }}
                        >
                            <Text style={[styles.yearChipText, form.academic_year_id === String(year.id) && styles.yearChipTextActive]}>
                                {year.name}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            ) : null}

            {showYearForm || years.length === 0 ? (
                <View style={styles.formCard}>
                    <Field label="Academic year name" value={yearForm.name} onChangeText={(v) => setYearForm({ ...yearForm, name: v })} placeholder="2026/2027" />
                    <Field label="Start date (YYYY-MM-DD)" value={yearForm.start_date} onChangeText={(v) => setYearForm({ ...yearForm, start_date: v })} placeholder="2026-08-01" />
                    <Field label="End date (YYYY-MM-DD)" value={yearForm.end_date} onChangeText={(v) => setYearForm({ ...yearForm, end_date: v })} placeholder="2027-07-31" />
                    <PrimaryButton label={saving ? 'Creating...' : 'Create academic year'} onPress={createAcademicYear} loading={saving} disabled={saving} />
                </View>
            ) : null}

            <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>Intakes ({intakes.length})</Text>
                <TouchableOpacity onPress={() => setShowForm(!showForm)} accessibilityRole="button">
                    <Ionicons name={showForm ? 'close' : 'add-circle'} size={24} color="#176B64" />
                </TouchableOpacity>
            </View>

            {showForm ? (
                <View style={styles.formCard}>
                    <Field label="Intake name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="January 2026 Intake" />
                    <Text style={styles.yearPickerLabel}>Selected academic year: {years.find((year) => String(year.id) === form.academic_year_id)?.name || 'Choose above'}</Text>
                    <Field label="Admission opens (YYYY-MM-DD HH:MM:SS)" value={form.admission_open_at} onChangeText={(v) => setForm({ ...form, admission_open_at: v })} placeholder="2025-10-01 08:00:00" />
                    <Field label="Admission closes" value={form.admission_close_at} onChangeText={(v) => setForm({ ...form, admission_close_at: v })} placeholder="2025-12-15 23:59:59" />
                    <Field label="Enrollment opens" value={form.enrollment_open_at} onChangeText={(v) => setForm({ ...form, enrollment_open_at: v })} placeholder="2026-01-05 08:00:00" />
                    <Field label="Enrollment closes" value={form.enrollment_close_at} onChangeText={(v) => setForm({ ...form, enrollment_close_at: v })} placeholder="2026-01-20 23:59:59" />
                    <PrimaryButton label={saving ? 'Creating...' : 'Create intake'} onPress={createIntake} loading={saving} disabled={saving} />
                </View>
            ) : null}

            {intakes.length === 0 ? (
                <EmptyState icon="calendar-outline" title="No intakes" message="Create the first intake to begin admissions." />
            ) : intakes.map((intake) => {
                const admState = windowStatus(intake.admission_open_at, intake.admission_close_at);
                const enrState = windowStatus(intake.enrollment_open_at, intake.enrollment_close_at);
                return (
                    <View key={intake.id} style={styles.card}>
                        <View style={styles.cardHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.intakeName}>{intake.name}</Text>
                                <Text style={styles.meta}>{intake.academic_year_name || `Year ID ${intake.academic_year_id}`}</Text>
                            </View>
                            <TouchableOpacity onPress={() => removeIntake(intake)} accessibilityRole="button">
                                <Ionicons name="trash-outline" size={19} color="#A14336" />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.windowBlock}>
                            <View style={styles.windowRow}>
                                <Text style={styles.windowLabel}>Admission</Text>
                                <StatusBadge status={admState} />
                            </View>
                            <Text style={styles.windowDates}>{formatWindow(intake.admission_open_at, intake.admission_close_at)}</Text>
                        </View>

                        <View style={styles.windowBlock}>
                            <View style={styles.windowRow}>
                                <Text style={styles.windowLabel}>Enrollment</Text>
                                <StatusBadge status={enrState} />
                            </View>
                            <Text style={styles.windowDates}>{formatWindow(intake.enrollment_open_at, intake.enrollment_close_at)}</Text>
                        </View>

                        <View style={styles.actionsRow}>
                            <ActionChip
                                label="Close admission"
                                disabled={admState === 'closed'}
                                onPress={() => updateWindow(intake, 'admission_close_at', new Date().toISOString())}
                            />
                            <ActionChip
                                label="Close enrollment"
                                disabled={enrState === 'closed'}
                                onPress={() => updateWindow(intake, 'enrollment_close_at', new Date().toISOString())}
                            />
                            <ActionChip
                                label="Open enrollment"
                                disabled={enrState === 'open'}
                                onPress={() => updateWindow(intake, 'enrollment_open_at', new Date().toISOString())}
                            />
                        </View>
                    </View>
                );
            })}
        </View>
    );
}

function ActionChip({ label, onPress, disabled }) {
    return (
        <TouchableOpacity
            style={[styles.chip, disabled && styles.chipDisabled]}
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
        >
            <Text style={[styles.chipText, disabled && styles.chipTextDisabled]}>{label}</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800' },
    formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 15, marginBottom: 14 },
    card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 15, marginBottom: 12 },
    cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
    intakeName: { color: '#142C39', fontSize: 15, fontWeight: '800' },
    meta: { color: '#61727A', fontSize: 12, marginTop: 4 },
    windowBlock: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#E7ECEE' },
    windowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    windowLabel: { color: '#334155', fontSize: 13, fontWeight: '700' },
    windowDates: { color: '#61727A', fontSize: 11, marginTop: 4 },
    actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    yearChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 12 },
    yearChip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5D8' },
    yearChipActive: { backgroundColor: '#EAF4F1', borderColor: '#176B64' },
    yearChipText: { color: '#61727A', fontSize: 12, fontWeight: '700' },
    yearChipTextActive: { color: '#176B64' },
    yearPickerLabel: { color: '#176B64', fontSize: 12, fontWeight: '700', marginTop: 12 },
    chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, backgroundColor: '#EAF4F1', borderWidth: 1, borderColor: '#87B8A9' },
    chipDisabled: { backgroundColor: '#F1F5F9', borderColor: '#CBD5D8' },
    chipText: { color: '#176B64', fontSize: 11, fontWeight: '700' },
    chipTextDisabled: { color: '#94A3B8' },
});