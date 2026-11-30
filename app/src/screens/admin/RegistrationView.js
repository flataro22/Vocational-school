// src/screens/admin/RegistrationView.js
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Feedback from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';

export default function RegistrationView({ adminFetch }) {
    const [data, setData] = useState(null);
    const [terms, setTerms] = useState([]);
    const [selectedTerm, setSelectedTerm] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const loadTerms = useCallback(async () => {
        try {
            const result = await adminFetch('/terms');
            const list = result.terms || [];
            setTerms(list);
            if (!selectedTerm && list[0]) setSelectedTerm(list[0].id);
        } catch (e) {
            setError(e.message);
        }
    }, [adminFetch, selectedTerm]);

    const loadRegistrations = useCallback(async () => {
        if (!selectedTerm) { setLoading(false); return; }
        setLoading(true);
        setError('');
        try {
            const result = await adminFetch(`/admin/registrations/term/${selectedTerm}`);
            setData(result);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [adminFetch, selectedTerm]);

    useEffect(() => { loadTerms(); }, [loadTerms]);
    useEffect(() => { loadRegistrations(); }, [loadRegistrations]);

    if (loading && !data) return <LoadingScreen message="Loading registrations..." />;

    const registrations = data?.registrations || [];

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}

            <Text style={styles.sectionTitle}>Select term</Text>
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

            <Text style={styles.sectionTitle}>Registrations ({registrations.length})</Text>

            {registrations.length === 0 ? (
                <EmptyState icon="clipboard-outline" title="No registrations" message="Registrations will appear here once students register." />
            ) : registrations.map((r) => (
                <View key={r.id} style={styles.row}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{r.full_name || 'Student'}</Text>
                        <Text style={styles.meta}>{r.student_number} · {r.unit_code} {r.unit_name}</Text>
                        <Text style={styles.meta}>{r.credit_units} credits</Text>
                    </View>
                    <StatusBadge status={r.status} />
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800', marginBottom: 10, marginTop: 8 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
    chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5D8' },
    chipActive: { backgroundColor: '#EAF4F1', borderColor: '#176B64' },
    chipText: { color: '#61727A', fontSize: 11, fontWeight: '700' },
    chipTextActive: { color: '#176B64' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, padding: 12, marginBottom: 8 },
    name: { color: '#142C39', fontSize: 13, fontWeight: '800' },
    meta: { color: '#61727A', fontSize: 11, marginTop: 3 },
});