// src/screens/admin/AdminDashboard.js
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import StatusBadge from '../../components/StatusBadge';
import LoadingScreen from '../../components/LoadingScreen';
import Feedback from '../../components/Feedback';

export default function AdminDashboard({ adminFetch }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await adminFetch('/admin/dashboard');
            setData(result);
        } catch (e) {
            setError(e.message || 'Could not load dashboard.');
        } finally {
            setLoading(false);
        }
    }, [adminFetch]);

    useEffect(() => { load(); }, [load]);

    if (loading) return <LoadingScreen message="Loading dashboard..." />;

    const stats = data?.stats || {};
    const windows = data?.windows || [];

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}

            <Text style={styles.sectionTitle}>Overview</Text>
            <View style={styles.grid}>
                <StatCard icon="document-text-outline" label="Applications" value={stats.applications ?? 0} tone="#2563EB" />
                <StatCard icon="hourglass-outline" label="Pending review" value={stats.pending ?? 0} tone="#A16207" />
                <StatCard icon="checkmark-circle-outline" label="Accepted" value={stats.accepted ?? 0} tone="#176B64" />
                <StatCard icon="close-circle-outline" label="Rejected" value={stats.rejected ?? 0} tone="#A14336" />
                <StatCard icon="people-outline" label="Enrolled" value={stats.enrolled ?? 0} tone="#174451" />
                <StatCard icon="clipboard-outline" label="Registrations" value={stats.registrations ?? 0} tone="#7C3AED" />
                <StatCard icon="cash-outline" label="Unpaid" value={stats.unpaid ?? 0} tone="#A14336" />
                <StatCard icon="calendar-outline" label="Active intakes" value={stats.active_intakes ?? 0} tone="#0F766E" />
            </View>

            <Text style={styles.sectionTitle}>Active windows</Text>
            {windows.length === 0 ? (
                <Text style={styles.emptyText}>No active windows. Set up an intake or term to begin.</Text>
            ) : (
                <View style={styles.card}>
                    {windows.map((w, i, arr) => (
                        <View key={w.key} style={[styles.windowRow, i < arr.length - 1 && styles.divider]}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.windowLabel}>{w.label}</Text>
                                <Text style={styles.windowMeta}>{w.subtitle || ''}</Text>
                            </View>
                            <StatusBadge status={w.state} />
                        </View>
                    ))}
                </View>
            )}
        </View>
    );
}

function StatCard({ icon, label, value, tone }) {
    return (
        <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: `${tone}18` }]}>
                <Ionicons name={icon} size={18} color={tone} />
            </View>
            <Text style={styles.statValue}>{value}</Text>
            <Text style={styles.statLabel}>{label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800', marginBottom: 10, marginTop: 8 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
    statCard: { width: '48%', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, padding: 13 },
    statIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginBottom: 9 },
    statValue: { color: '#142C39', fontSize: 22, fontWeight: '800' },
    statLabel: { color: '#61727A', fontSize: 11, fontWeight: '600', marginTop: 3 },
    card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, paddingHorizontal: 15 },
    windowRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: 10 },
    divider: { borderBottomWidth: 1, borderBottomColor: '#E7ECEE' },
    windowLabel: { color: '#142C39', fontSize: 13, fontWeight: '700' },
    windowMeta: { color: '#61727A', fontSize: 11, marginTop: 3 },
    emptyText: { color: '#61727A', fontSize: 12, lineHeight: 18 },
});