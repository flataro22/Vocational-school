// src/screens/student/MyUnitsScreen.js
import React, { useCallback, useEffect, useState } from 'react';
import {
    RefreshControl,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../utils/api';
import { useTheme } from '../../theme/ThemeContext';
import SystemLogo from '../../components/SystemLogo';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorScreen from '../../components/ErrorScreen';
import PrimaryButton from '../../components/PrimaryButton';

export default function MyUnitsScreen({ route, navigation }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);

    const { user_id: userId, student_number: studentNumber } = route.params || {};
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const load = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        setError('');
        try {
            const query = userId ? `user_id=${userId}` : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const result = await api.get(`/registrations/my?${query}`);
            setData(result);
        } catch (e) {
            setError(e.message || 'Unable to load registered units.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [userId, studentNumber]);

    useEffect(() => { load(); }, [load]);

    if (loading) return <LoadingScreen message="Loading units..." />;
    if (error && !data) return <ErrorScreen message={error} onRetry={() => load()} />;

    const term = data?.term;
    const registrations = (data?.registrations || []).filter((r) => r.status === 'registered');

    return (
        <LinearGradient colors={[theme.colors.gradientTop, theme.colors.gradientMid, theme.colors.gradientBottom]} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.colors.accent} />}
                >
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                            <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
                        </TouchableOpacity>
                        <View style={styles.brandRow}>
                            <SystemLogo size={40} />
                            <View>
                                <Text style={styles.kicker}>STUDENT SERVICES</Text>
                                <Text style={styles.title}>My units</Text>
                            </View>
                        </View>
                    </View>

                    {term ? (
                        <View style={styles.termStrip}>
                            <Text style={styles.termLabel}>ACTIVE TERM</Text>
                            <Text style={styles.termName}>{term.name}</Text>
                        </View>
                    ) : null}

                    {registrations.length === 0 ? (
                        <>
                            <EmptyState icon="albums-outline" title="No registered units" message="You have not registered for units in this term yet." />
                            <PrimaryButton label="Register now" icon="clipboard-outline" onPress={() => navigation.navigate('Registration', { user_id: userId, student_number: studentNumber })} />
                        </>
                    ) : (
                        <>
                            <Text style={styles.sectionTitle}>Registered units ({registrations.length})</Text>
                            <View style={styles.card}>
                                {registrations.map((r, i, arr) => (
                                    <View key={r.id} style={[styles.unitRow, i < arr.length - 1 && styles.divider]}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.unitCode}>{r.unit_code}</Text>
                                            <Text style={styles.unitName}>{r.unit_name}</Text>
                                            <Text style={styles.unitMeta}>{r.credit_units} credits · {r.is_core ? 'Core' : 'Elective'}</Text>
                                        </View>
                                        <StatusBadge status={r.status} />
                                    </View>
                                ))}
                            </View>
                            <View style={styles.totalRow}>
                                <Text style={styles.totalLabel}>Total credits</Text>
                                <Text style={styles.totalValue}>
                                    {registrations.reduce((sum, r) => sum + (r.credit_units || 0), 0)}
                                </Text>
                            </View>
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const makeStyles = (theme) => StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    content: { padding: 20, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 17, marginBottom: 24 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    kicker: { color: theme.colors.accent, fontSize: 10, fontWeight: '800' },
    title: { color: theme.colors.text, fontSize: 21, fontWeight: '800', marginTop: 3 },
    termStrip: { backgroundColor: theme.colors.primary, borderRadius: 12, padding: 15, marginBottom: 20 },
    termLabel: { color: '#C0D8D9', fontSize: 10, fontWeight: '800' },
    termName: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginTop: 5 },
    sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 10 },
    card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 15, marginBottom: 16 },
    unitRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 10 },
    divider: { borderBottomWidth: 1, borderBottomColor: theme.colors.borderSoft },
    unitCode: { color: theme.colors.primary, fontSize: 12, fontWeight: '800' },
    unitName: { color: theme.colors.text, fontSize: 13, fontWeight: '700', marginTop: 3 },
    unitMeta: { color: theme.colors.textMuted, fontSize: 11, marginTop: 3 },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 },
    totalLabel: { color: theme.colors.textMuted, fontSize: 13, fontWeight: '700' },
    totalValue: { color: theme.colors.text, fontSize: 20, fontWeight: '800' },
});