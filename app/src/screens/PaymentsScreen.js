import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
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
import { API_BASE_URL } from '../config/api';
import SystemLogo from '../components/SystemLogo';

const displayValue = (value) => value || 'Not available';

export default function PaymentsScreen({ route, navigation }) {
    const { user_id: userId, student_number: studentNumber } = route.params || {};
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const loadPayments = async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        try {
            const identity = userId
                ? `user_id=${encodeURIComponent(userId)}`
                : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const response = await fetch(`${API_BASE_URL}/student-dashboard?${identity}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Unable to load fee information.');
            setDashboard(data);
        } catch (error) {
            Alert.alert('Payments unavailable', error.message || 'Could not load fee information.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadPayments();
    }, []);

    if (loading) {
        return <View style={styles.loading}><ActivityIndicator size="large" color="#B7791F" /></View>;
    }

    const hasProgramFee = Boolean(dashboard?.program_fee);

    return (
        <LinearGradient colors={['#F5F8FC', '#FFFFFF', '#F5F8FC']} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadPayments(true)} tintColor="#B7791F" />}
                >
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                            <Ionicons name="arrow-back" size={24} color="#193B4A" />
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
                        <Text style={styles.feeLabel}>PUBLISHED PROGRAMME FEE</Text>
                        <Text style={styles.feeAmount}>{hasProgramFee ? dashboard.program_fee : 'Not published'}</Text>
                        <Text style={styles.feeProgram}>
                            {dashboard?.program_name && dashboard.program_name !== 'Not assigned'
                                ? dashboard.program_name
                                : 'No programme assigned'}
                        </Text>
                        {dashboard?.program_code ? <Text style={styles.feeCode}>{dashboard.program_code}</Text> : null}
                    </View>

                    <Text style={styles.sectionTitle}>Payment records</Text>
                    <View style={styles.emptyPanel}>
                        <View style={styles.emptyIcon}><Ionicons name="receipt-outline" size={25} color="#176B64" /></View>
                        <Text style={styles.emptyTitle}>Records are not available here yet</Text>
                        <Text style={styles.emptyText}>
                            This portal currently shows published programme fees only. It does not yet provide payment balances, transaction history, or downloadable receipts.
                        </Text>
                    </View>

                    <View style={styles.notice}>
                        <Ionicons name="information-circle-outline" size={20} color="#176B64" />
                        <Text style={styles.noticeText}>For the amount due, payment instructions, or a receipt, please contact the finance office. Confirm fees with the institution before making a payment.</Text>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F8FC' },
    content: { padding: 20, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 28 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    kicker: { color: '#A16207', fontSize: 10, fontWeight: '800' },
    title: { color: '#142C39', fontSize: 21, fontWeight: '800', marginTop: 3 },
    feePanel: { backgroundColor: '#174451', borderRadius: 14, padding: 21, marginBottom: 28 },
    feeIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#287269', alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
    feeLabel: { color: '#C0D8D9', fontSize: 10, fontWeight: '800' },
    feeAmount: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', marginTop: 7 },
    feeProgram: { color: '#E0ECEC', fontSize: 14, fontWeight: '600', marginTop: 8 },
    feeCode: { color: '#C0D8D9', fontSize: 12, marginTop: 4 },
    sectionTitle: { color: '#142C39', fontSize: 16, fontWeight: '800', marginBottom: 10 },
    emptyPanel: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 22 },
    emptyIcon: { width: 50, height: 50, borderRadius: 15, backgroundColor: '#EAF4F1', alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
    emptyTitle: { color: '#142C39', fontSize: 16, fontWeight: '800', textAlign: 'center' },
    emptyText: { color: '#61727A', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 7 },
    notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, paddingVertical: 14, paddingHorizontal: 15, backgroundColor: '#EAF4F1', borderRadius: 10, marginTop: 18 },
    noticeText: { flex: 1, color: '#315B56', fontSize: 12, lineHeight: 18 },
});