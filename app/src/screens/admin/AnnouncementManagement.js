// src/screens/admin/AnnouncementManagement.js
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Field from '../../components/Field';
import PrimaryButton from '../../components/PrimaryButton';
import Feedback from '../../components/Feedback';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import { formatDateTime } from '../../utils/dates';
import { useTheme } from '../../theme/ThemeContext';

const AUDIENCES = ['all', 'applicants', 'students'];

export default function AnnouncementManagement({ adminFetch }) {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [form, setForm] = useState({ title: '', body: '', audience: 'all' });
    const [showForm, setShowForm] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await adminFetch('/announcements');
            setItems(result.announcements || []);
        } catch (e) { setError(e.message); }
        finally { setLoading(false); }
    }, [adminFetch]);

    useEffect(() => { load(); }, [load]);

    const create = async () => {
        if (!form.title.trim() || !form.body.trim()) { setError('Title and body required.'); return; }
        setSaving(true); setError(''); setMessage('');
        try {
            await adminFetch('/admin/announcements', {
                method: 'POST',
                body: JSON.stringify(form),
            });
            setMessage('Announcement published.');
            setForm({ title: '', body: '', audience: 'all' });
            setShowForm(false);
            await load();
        } catch (e) { setError(e.message); }
        finally { setSaving(false); }
    };

    const remove = async (item) => {
        Alert.alert('Delete', `Delete "${item.title}"?`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    try { await adminFetch(`/admin/announcements/${item.id}`, { method: 'DELETE' }); await load(); }
                    catch (e) { setError(e.message); }
                }
            },
        ]);
    };

    if (loading) return <LoadingScreen message="Loading announcements..." />;

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}
            {message ? <Feedback tone="success" text={message} /> : null}

            <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>Announcements ({items.length})</Text>
                <TouchableOpacity onPress={() => setShowForm(!showForm)} accessibilityRole="button">
                    <Ionicons name={showForm ? 'close' : 'add-circle'} size={24} color="#176B64" />
                </TouchableOpacity>
            </View>

            {showForm ? (
                <View style={styles.formCard}>
                    <Field label="Title" value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Registration opens Monday" />
                    <Field label="Body" value={form.body} onChangeText={(v) => setForm({ ...form, body: v })} placeholder="Full announcement text" multiline numberOfLines={5} />

                    <Text style={styles.audienceLabel}>Audience</Text>
                    <View style={styles.chipRow}>
                        {AUDIENCES.map((a) => (
                            <TouchableOpacity
                                key={a}
                                style={[styles.chip, form.audience === a && styles.chipActive]}
                                onPress={() => setForm({ ...form, audience: a })}
                                accessibilityRole="button"
                            >
                                <Text style={[styles.chipText, form.audience === a && styles.chipTextActive]}>{a}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <PrimaryButton label={saving ? 'Publishing...' : 'Publish'} onPress={create} loading={saving} disabled={saving} />
                </View>
            ) : null}

            {items.length === 0 ? (
                <EmptyState icon="megaphone-outline" title="No announcements" message="Publish your first announcement." />
            ) : items.map((item) => (
                <View key={item.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                        <Ionicons name="megaphone-outline" size={19} color="#A16207" />
                        <Text style={styles.title}>{item.title}</Text>
                        <TouchableOpacity onPress={() => remove(item)} accessibilityRole="button">
                            <Ionicons name="trash-outline" size={19} color="#A14336" />
                        </TouchableOpacity>
                    </View>
                    <Text style={styles.body}>{item.body}</Text>
                    <Text style={styles.date}>{formatDateTime(item.created_at)} · {item.audience}</Text>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800' },
    formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 15, marginBottom: 14 },
    audienceLabel: { color: '#334B55', fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 8 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5D8' },
    chipActive: { backgroundColor: '#EAF4F1', borderColor: '#176B64' },
    chipText: { color: '#61727A', fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
    chipTextActive: { color: '#176B64' },
    card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, padding: 14, marginBottom: 10 },
    cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
    title: { flex: 1, color: '#142C39', fontSize: 14, fontWeight: '800' },
    body: { color: '#334B55', fontSize: 13, lineHeight: 19 },
    date: { color: '#829197', fontSize: 11, marginTop: 10 },
});