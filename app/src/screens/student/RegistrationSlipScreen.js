// src/screens/student/RegistrationSlipScreen.js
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
import LoadingScreen from '../../components/LoadingScreen';
import ErrorScreen from '../../components/ErrorScreen';
import { formatDate, formatDateTime } from '../../utils/dates';

export default function RegistrationSlipScreen({ route, navigation }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);

    const { user_id: userId, student_number: studentNumber, term_id: termId } = route.params || {};
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const load = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        setError('');
        try {
            const query = userId ? `user_id=${userId}` : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const result = await api.get(`/registrations/slip/${termId}?${query}`);
            setData(result);
        } catch (e) {
            setError(e.message || 'Unable to load slip.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [userId, studentNumber, termId]);

    useEffect(() => { load(); }, [load]);

    if (loading) return <LoadingScreen message="Loading slip..." />;
    if (error && !data) return <ErrorScreen message={error} onRetry={() => load()} />;

    const student = data?.student || {};
    const term = data?.term || {};
    const units = data?.units || [];
    const totalCredits = units.reduce((s, u) => s + (u.credit_units || 0), 0);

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
                                <Text style={styles.title}>Registration slip</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.slip}>
                        <View style={styles.slipHeader}>
                            <SystemLogo size={52} />
                            <Text style={styles.institution}>Vocational Training Institute</Text>
                            <Text style={styles.slipTitle}>REGISTRATION SLIP</Text>
                        </View>

                        <View style={styles.slipSection}>
                            <Text style={styles.slipLabel}>STUDENT</Text>
                            <Text style={styles.slipValue}>{student.full_name || 'N/A'}</Text>
                            <Text style={styles.slipSub}>{student.student_number || studentNumber}</Text>
                        </View>

                        <View style={styles.slipSection}>
                            <Text style={styles.slipLabel}>TERM</Text>
                            <Text style={styles.slipValue}>{term.name || 'N/A'}</Text>
                            <Text style={styles.slipSub}>{student.programme_name || ''}</Text>
                        </View>

                        <View style={styles.table}>
                            <View style={[styles.tableRow, styles.tableHeader]}>
                                <Text style={[styles.th, { flex: 1.2 }]}>Code</Text>
                                <Text style={[styles.th, { flex: 2.5 }]}>Unit</Text>
                                <Text style={[styles.th, { flex: 0.7, textAlign: 'right' }]}>CU</Text>
                            </View>
                            {units.map((u) => (
                                <View key={u.id} style={styles.tableRow}>
                                    <Text style={[styles.td, { flex: 1.2 }]}>{u.code}</Text>
                                    <Text style={[styles.td, { flex: 2.5 }]} numberOfLines={2}>{u.name}</Text>
                                    <Text style={[styles.td, { flex: 0.7, textAlign: 'right' }]}>{u.credit_units}</Text>
                                </View>
                            ))}
                            <View style={[styles.tableRow, styles.totalRow]}>
                                <Text style={[styles.td, { flex: 3.7, fontWeight: '800' }]}>Total credits</Text>
                                <Text style={[styles.td, { flex: 0.7, textAlign: 'right', fontWeight: '800' }]}>{totalCredits}</Text>
                            </View>
                        </View>

                        <View style={styles.footerRow}>
                            <Text style={styles.footerText}>Registered on: {formatDate(new Date())}</Text>
                            <Text style={styles.footerText}>Verified: {formatDateTime(new Date())}</Text>
                        </View>

                        <View style={styles.signature}>
                            <View style={styles.signatureLine} />
                            <Text style={styles.signatureText}>Registrar signature</Text>
                        </View>
                    </View>

                    <View style={styles.note}>
                        <Ionicons name="information-circle-outline" size={18} color={theme.colors.primary} />
                        <Text style={styles.noteText}>This slip is your official registration record for the term. Keep a copy.</Text>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const makeStyles = (theme) => StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    content: { padding: 20, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 17, marginBottom: 20 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    kicker: { color: theme.colors.accent, fontSize: 10, fontWeight: '800' },
    title: { color: theme.colors.text, fontSize: 21, fontWeight: '800', marginTop: 3 },
    slip: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 20 },
    slipHeader: { alignItems: 'center', paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.borderSoft },
    institution: { color: theme.colors.text, fontSize: 15, fontWeight: '800', marginTop: 10 },
    slipTitle: { color: theme.colors.accent, fontSize: 12, fontWeight: '800', marginTop: 5, letterSpacing: 1 },
    slipSection: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.colors.borderSoft },
    slipLabel: { color: theme.colors.textSoft, fontSize: 10, fontWeight: '800' },
    slipValue: { color: theme.colors.text, fontSize: 15, fontWeight: '800', marginTop: 5 },
    slipSub: { color: theme.colors.textMuted, fontSize: 12, marginTop: 3 },
    table: { marginTop: 15, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 8, overflow: 'hidden' },
    tableRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.borderSoft },
    tableHeader: { backgroundColor: theme.colors.surfaceAlt },
    th: { color: theme.colors.text, fontSize: 11, fontWeight: '800' },
    td: { color: theme.colors.text, fontSize: 12 },
    totalRow: { backgroundColor: theme.colors.surfaceAlt, borderBottomWidth: 0 },
    footerRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 15 },
    footerText: { color: theme.colors.textMuted, fontSize: 10 },
    signature: { marginTop: 30, alignItems: 'flex-start' },
    signatureLine: { width: 160, borderTopWidth: 1, borderTopColor: theme.colors.text },
    signatureText: { color: theme.colors.textMuted, fontSize: 10, marginTop: 5 },
    note: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 14, backgroundColor: theme.colors.primarySoft, borderRadius: 10, marginTop: 16 },
    noteText: { flex: 1, color: theme.colors.primary, fontSize: 12, lineHeight: 18 },
});