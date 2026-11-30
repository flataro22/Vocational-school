// src/screens/admin/CourseUnitManagement.js
import { useTheme } from '../../theme/ThemeContext';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Field from '../../components/Field';
import PrimaryButton from '../../components/PrimaryButton';
import Feedback from '../../components/Feedback';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';

const EMPTY_UNIT = { code: '', name: '', credit_units: '3', is_core: true };

export default function CourseUnitManagement({ adminFetch }) {
    const [programmes, setProgrammes] = useState([]);
    const [terms, setTerms] = useState([]);
    const [units, setUnits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [selectedProgramme, setSelectedProgramme] = useState(null);
    const [selectedTerm, setSelectedTerm] = useState(null);
    const [unitForm, setUnitForm] = useState(EMPTY_UNIT);
    const [showUnitForm, setShowUnitForm] = useState(false);
    const [showAssign, setShowAssign] = useState(false);

    const loadMeta = useCallback(async () => {
        try {
            const [progData, termData] = await Promise.all([
                adminFetch('/admin/programs'),
                adminFetch('/terms'),
            ]);
            const progs = progData.programs || [];
            const trms = termData.terms || [];
            setProgrammes(progs);
            setTerms(trms);
            if (!selectedProgramme && progs[0]) setSelectedProgramme(progs[0].id);
            if (!selectedTerm && trms[0]) setSelectedTerm(trms[0].id);
        } catch (e) {
            setError(e.message);
        }
    }, [adminFetch, selectedProgramme, selectedTerm]);

    const loadUnits = useCallback(async () => {
        if (!selectedProgramme) { setLoading(false); return; }
        setLoading(true);
        setError('');
        try {
            const result = await adminFetch(`/programmes/${selectedProgramme}/units`);
            setUnits(result.units || []);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [adminFetch, selectedProgramme]);

    useEffect(() => { loadMeta(); }, [loadMeta]);
    useEffect(() => { loadUnits(); }, [loadUnits]);

    const createUnit = async () => {
        if (!unitForm.code.trim() || !unitForm.name.trim()) { setError('Code and name required.'); return; }
        if (!selectedProgramme) { setError('Select a programme first.'); return; }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch(`/programmes/${selectedProgramme}/units`, {
                method: 'POST',
                body: JSON.stringify({
                    code: unitForm.code.trim().toUpperCase(),
                    name: unitForm.name.trim(),
                    credit_units: Number(unitForm.credit_units) || 3,
                    is_core: unitForm.is_core,
                }),
            });
            setMessage('Unit created.');
            setUnitForm(EMPTY_UNIT);
            setShowUnitForm(false);
            await loadUnits();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const assignUnitToTerm = async (unitId) => {
        if (!selectedTerm) { setError('Select a term first.'); return; }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch(`/units/${unitId}/terms`, {
                method: 'POST',
                body: JSON.stringify({ term_id: selectedTerm }),
            });
            setMessage('Unit assigned to term.');
            await loadUnits();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const removeUnit = async (unit) => {
        Alert.alert('Delete unit', `Delete ${unit.code}?`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive',
                onPress: async () => {
                    try { await adminFetch(`/units/${unit.id}`, { method: 'DELETE' }); await loadUnits(); }
                    catch (e) { setError(e.message); }
                },
            },
        ]);
    };

    if (loading && programmes.length === 0) return <LoadingScreen message="Loading..." />;

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}
            {message ? <Feedback tone="success" text={message} /> : null}

            <Text style={styles.sectionTitle}>Select programme</Text>
            <View style={styles.chipRow}>
                {programmes.map((p) => (
                    <TouchableOpacity
                        key={p.id}
                        style={[styles.chip, selectedProgramme === p.id && styles.chipActive]}
                        onPress={() => setSelectedProgramme(p.id)}
                        accessibilityRole="button"
                    >
                        <Text style={[styles.chipText, selectedProgramme === p.id && styles.chipTextActive]}>{p.code}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            <Text style={styles.sectionTitle}>Select term to assign</Text>
            <View style={styles.chipRow}>
                {terms.map((t) => (
                    <TouchableOpacity
                        key={t.id}
                        style={[styles.chip, selectedTerm === t.id && styles.chipActive]}
                        onPress={() => setSelectedTerm(t.id)}
                        accessibilityRole="button"
                    >
                        <Text style={[styles.chipText, selectedTerm === t.id && styles.chipTextActive]}>{t.name}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>Units ({units.length})</Text>
                <TouchableOpacity onPress={() => setShowUnitForm(!showUnitForm)} accessibilityRole="button">
                    <Ionicons name={showUnitForm ? 'close' : 'add-circle'} size={24} color="#176B64" />
                </TouchableOpacity>
            </View>

            {showUnitForm ? (
                <View style={styles.formCard}>
                    <Field label="Unit code" value={unitForm.code} onChangeText={(v) => setUnitForm({ ...unitForm, code: v })} placeholder="ELEC-101" autoCapitalize="characters" />
                    <Field label="Unit name" value={unitForm.name} onChangeText={(v) => setUnitForm({ ...unitForm, name: v })} placeholder="Electrical Fundamentals" />
                    <Field label="Credit units" value={unitForm.credit_units} onChangeText={(v) => setUnitForm({ ...unitForm, credit_units: v.replace(/\D/g, '') })} placeholder="3" keyboardType="number-pad" />
                    <TouchableOpacity style={styles.checkRow} onPress={() => setUnitForm({ ...unitForm, is_core: !unitForm.is_core })} accessibilityRole="checkbox">
                        <Ionicons name={unitForm.is_core ? 'checkbox' : 'square-outline'} size={22} color={unitForm.is_core ? '#176B64' : '#94A3B8'} />
                        <Text style={styles.checkLabel}>Core unit (auto-registered)</Text>
                    </TouchableOpacity>
                    <PrimaryButton label={saving ? 'Creating...' : 'Create unit'} onPress={createUnit} loading={saving} disabled={saving} />
                </View>
            ) : null}

            {units.length === 0 ? (
                <EmptyState icon="albums-outline" title="No units" message="Create course units for the selected programme." />
            ) : units.map((unit) => (
                <View key={unit.id} style={styles.unitCard}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.unitCode}>{unit.code} · {unit.is_core ? 'Core' : 'Elective'}</Text>
                        <Text style={styles.unitName}>{unit.name}</Text>
                        <Text style={styles.unitMeta}>{unit.credit_units} credits</Text>
                    </View>
                    <View style={styles.unitActions}>
                        <TouchableOpacity style={styles.smallBtn} onPress={() => assignUnitToTerm(unit.id)} disabled={saving} accessibilityRole="button">
                            <Text style={styles.smallBtnText}>Assign</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => removeUnit(unit)} accessibilityRole="button">
                            <Ionicons name="trash-outline" size={19} color="#A14336" />
                        </TouchableOpacity>
                    </View>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800', marginBottom: 10, marginTop: 8 },
    listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 12 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
    chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5D8' },
    chipActive: { backgroundColor: '#EAF4F1', borderColor: '#176B64' },
    chipText: { color: '#61727A', fontSize: 11, fontWeight: '700' },
    chipTextActive: { color: '#176B64' },
    formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 15, marginBottom: 14 },
    checkRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 12 },
    checkLabel: { color: '#334B55', fontSize: 13, fontWeight: '600' },
    unitCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, padding: 12, marginBottom: 8 },
    unitCode: { color: '#174451', fontSize: 12, fontWeight: '800' },
    unitName: { color: '#142C39', fontSize: 13, fontWeight: '700', marginTop: 3 },
    unitMeta: { color: '#61727A', fontSize: 11, marginTop: 3 },
    unitActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    smallBtn: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#EAF4F1', borderRadius: 7 },
    smallBtnText: { color: '#176B64', fontSize: 11, fontWeight: '700' },
});