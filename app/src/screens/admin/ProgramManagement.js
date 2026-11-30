// src/screens/admin/ProgramManagement.js
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Field from '../../components/Field';
import PrimaryButton from '../../components/PrimaryButton';
import Feedback from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';

const EMPTY = { name: '', code: '', duration: '', fee: '', category: '' };

export default function ProgramManagement({ adminFetch }) {
    const [programmes, setProgrammes] = useState([]);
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
            const result = await adminFetch('/admin/programs');
            setProgrammes(result.programs || []);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [adminFetch]);

    useEffect(() => { load(); }, [load]);

    const create = async () => {
        if (!form.name.trim() || !form.code.trim() || !form.duration.trim() || !form.fee.trim() || !form.category.trim()) {
            setError('All fields required.');
            return;
        }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch('/admin/programs', {
                method: 'POST',
                body: JSON.stringify({
                    name: form.name.trim(),
                    code: form.code.trim().toUpperCase(),
                    duration: Number(form.duration),
                    fee: form.fee.trim(),
                    category: form.category.trim(),
                }),
            });
            setMessage('Programme created.');
            setForm(EMPTY);
            setShowForm(false);
            await load();
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    const togglePublish = async (programme, value) => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await adminFetch(`/admin/programs/${programme.id}/publication`, {
                method: 'PATCH',
                body: JSON.stringify({ is_published: value }),
            });
            setProgrammes((cur) => cur.map((p) => p.id === programme.id ? { ...p, is_published: value } : p));
            setMessage(`${programme.name} is ${value ? 'published' : 'unpublished'}.`);
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <LoadingScreen message="Loading programmes..." />;

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}
            {message ? <Feedback tone="success" text={message} /> : null}

            <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>Programmes ({programmes.length})</Text>
                <TouchableOpacity onPress={() => setShowForm(!showForm)} accessibilityRole="button">
                    <Ionicons name={showForm ? 'close' : 'add-circle'} size={24} color="#176B64" />
                </TouchableOpacity>
            </View>

            {showForm ? (
                <View style={styles.formCard}>
                    <Field label="Name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Electrical Installation" />
                    <Field label="Code" value={form.code} onChangeText={(v) => setForm({ ...form, code: v })} placeholder="VET-ELEC" autoCapitalize="characters" />
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Field label="Duration (months)" value={form.duration} onChangeText={(v) => setForm({ ...form, duration: v.replace(/\D/g, '') })} placeholder="9" keyboardType="number-pad" />
                        <Field label="Fee" value={form.fee} onChangeText={(v) => setForm({ ...form, fee: v })} placeholder="UGX 950,000" />
                    </View>
                    <Field label="Category" value={form.category} onChangeText={(v) => setForm({ ...form, category: v })} placeholder="Engineering" />
                    <PrimaryButton label={saving ? 'Creating...' : 'Create programme'} onPress={create} loading={saving} disabled={saving} />
                </View>
            ) : null}

            {programmes.length === 0 ? (
                <EmptyState icon="school-outline" title="No programmes" message="Create your first programme to start." />
            ) : programmes.map((p) => (
                <View key={p.id} style={styles.card}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{p.name}</Text>
                        <Text style={styles.meta}>{p.code} · {p.category} · {p.duration} months</Text>
                        <Text style={styles.fee}>{p.fee}</Text>
                        <View style={{ marginTop: 6 }}>
                            <StatusBadge status={p.is_published ? 'open' : 'closed'} labelOverride={p.is_published ? 'Published' : 'Draft'} />
                        </View>
                    </View>
                    <Switch
                        value={Boolean(p.is_published)}
                        onValueChange={(v) => togglePublish(p, v)}
                        disabled={saving}
                        trackColor={{ false: '#CBD5D8', true: '#87B8A9' }}
                        thumbColor={p.is_published ? '#176B64' : '#FFFFFF'}
                    />
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800' },
    formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 15, marginBottom: 14 },
    card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, padding: 13, marginBottom: 9 },
    name: { color: '#142C39', fontSize: 14, fontWeight: '800' },
    meta: { color: '#61727A', fontSize: 11, marginTop: 4 },
    fee: { color: '#176B64', fontSize: 12, fontWeight: '700', marginTop: 4 },
});