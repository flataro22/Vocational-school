// src/screens/student/PaymentsScreen.js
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
import InfoRow from '../../components/InfoRow';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorScreen from '../../components/ErrorScreen';
import Feedback from '../../components/Feedback';

export default function PaymentsScreen({ route, navigation }) {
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
            const result = await api.get(`/student-dashboard?${query}`);
            setData(result);
        } catch (e) { setError(e.message || 'Unable to load fee information.'); }
        finally { setLoading(false); setRefreshing(false); }
    }, [userId, studentNumber]);

    useEffect(() => { load(); }, [load]);

    if (loading) return <LoadingScreen message="Loading fee statement..." />;
    if (error && !data) return <ErrorScreen message={error} onRetry={() => load()} />;

    const fee = data?.fee_structure || {};
    const payment = data?.payment || {};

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
                                <Text style={styles.title}>Fees & payments</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.feePanel}>
                        <View style={styles.feeIcon}><Ionicons name="cash-outline" size={23} color="#FFFFFF" /></View>
                        <Text style={styles.feeLabel}>PROGRAMME FEE</Text>
                        <Text style={styles.feeAmount}>{data?.program_fee || 'Not published'}</Text>
                        <Text style={styles.feeProgram}>{data?.program_name || 'No programme assigned'}</Text>
                        <View style={{ marginTop: 12 }}>
                            <StatusBadge status={payment.status || 'unpaid'} labelOverride={`Payment: ${(payment.status || 'unpaid').toUpperCase()}`} />
                        </View>
                    </View>

                    {fee.breakdown ? (
                        <>
                            <Text style={styles.sectionTitle}>Fee breakdown</Text>
                            <View style={styles.card}>
                                {Object.entries(fee.breakdown).map(([label, amount], i, arr) => (
                                    <InfoRow key={label} icon="pricetag-outline" label={label} value={String(amount)} last={i === arr.length - 1} />
                                ))}
                            </View>
                        </>
                    ) : null}

                    <Text style={styles.sectionTitle}>Payment records</Text>
                    <View style={styles.emptyPanel}>
                        <View style={styles.emptyIcon}><Ionicons name="receipt-outline" size={25} color={theme.colors.primary} /></View>
                        <Text style={styles.emptyTitle}>Records available at finance office</Text>
                        <Text style={styles.emptyText}>This portal enforces payment clearance for registration. Payment processing and receipts are handled by the finance office.</Text>
                    </View>

                    <Feedback tone="info" text="For the amount due, payment instructions, or a receipt, contact the finance office." />
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const makeStyles = (theme) => StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    content: { padding: 20, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 28 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    kicker: { color: theme.colors.accent, fontSize: 10, fontWeight: '800' },
    title: { color: theme.colors.text, fontSize: 21, fontWeight: '800', marginTop: 3 },
    feePanel: { backgroundColor: theme.colors.primary, borderRadius: 14, padding: 21, marginBottom: 28 },
    feeIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
    feeLabel: { color: '#C0D8D9', fontSize: 10, fontWeight: '800' },
    feeAmount: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', marginTop: 7 },
    feeProgram: { color: '#E0ECEC', fontSize: 14, fontWeight: '600', marginTop: 8 },
    sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 10 },
    card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 15, marginBottom: 20 },
    emptyPanel: { alignItems: 'center', backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 22 },
    emptyIcon: { width: 50, height: 50, borderRadius: 15, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
    emptyTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', textAlign: 'center' },
    emptyText: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 7 },
});