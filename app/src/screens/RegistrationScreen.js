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

export default function RegistrationScreen({ route, navigation }) {
    const { user_id: userId, student_number: studentNumber, full_name: fullName } = route.params || {};
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const loadRegistration = async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        try {
            const identity = userId
                ? `user_id=${encodeURIComponent(userId)}`
                : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const response = await fetch(`${API_BASE_URL}/student-dashboard?${identity}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Unable to load registration details.');
            setDashboard(data);
        } catch (error) {
            Alert.alert('Registration unavailable', error.message || 'Could not load registration details.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadRegistration();
    }, []);

    const student = dashboard?.student || {};
    const registrationStatus = dashboard?.registration_status || 'Not submitted';
    const hasApplication = registrationStatus.toLowerCase() !== 'not submitted';
    const registrationOpen = Boolean(dashboard?.registration_open);

    if (loading) {
        return <View style={styles.loading}><ActivityIndicator size="large" color="#C58B18" /></View>;
    }

    return (
        <LinearGradient colors={['#FFFFFF', '#F8FAFC', '#FFFFFF']} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadRegistration(true)} tintColor="#C58B18" />}
                >
                    <View style={styles.topBar}>
                        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                            <Ionicons name="arrow-back" size={24} color="#2563EB" />
                        </TouchableOpacity>
                        <View style={styles.brandRow}>
                            <SystemLogo size={42} />
                            <View>
                                <Text style={styles.kicker}>STUDENT SERVICES</Text>
                                <Text style={styles.title}>Registration</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.identityBlock}>
                        <Text style={styles.studentName}>{student.full_name || fullName || 'Student'}</Text>
                        <Text style={styles.studentNumber}>{student.student_number || studentNumber || 'Student number unavailable'}</Text>
                    </View>

                    <Text style={styles.sectionTitle}>Application status</Text>
                    <View style={styles.statusCard}>
                        <View style={styles.statusIcon}>
                            <Ionicons name={hasApplication ? 'document-text' : 'document-text-outline'} size={24} color="#A16207" />
                        </View>
                        <View style={styles.statusCopy}>
                            <Text style={styles.statusLabel}>{registrationStatus}</Text>
                            <Text style={styles.statusDescription}>
                                {hasApplication
                                    ? 'Your programme application is on file. Check back here for updates.'
                                    : 'Choose a published programme and submit your application to begin registration.'}
                            </Text>
                        </View>
                    </View>

                    <Text style={styles.sectionTitle}>Current intake</Text>
                    <View style={styles.detailRow}>
                        <Ionicons name="calendar-outline" size={21} color="#A16207" />
                        <Text style={styles.detailText}>
                            {dashboard?.academic_year || 'Year not set'} · {dashboard?.academic_term || dashboard?.current_term || 'Term not set'}
                        </Text>
                    </View>
                    <View style={[styles.intakeStatus, registrationOpen ? styles.intakeOpen : styles.intakeClosed]}>
                        <Ionicons
                            name={registrationOpen ? 'lock-open-outline' : 'lock-closed-outline'}
                            size={18}
                            color={registrationOpen ? '#176B64' : '#A14336'}
                        />
                        <Text style={[styles.intakeStatusText, registrationOpen ? styles.intakeOpenText : styles.intakeClosedText]}>
                            {registrationOpen ? 'Programme registration is open' : 'Programme registration is closed'}
                        </Text>
                    </View>

                    <Text style={styles.sectionTitle}>Selected programme</Text>
                    <View style={styles.detailRow}>
                        <Ionicons name="school-outline" size={21} color="#A16207" />
                        <Text style={styles.detailText}>{dashboard?.program_name || 'No programme selected'}</Text>
                    </View>

                    <TouchableOpacity
                        style={[styles.primaryButton, !registrationOpen && styles.primaryButtonDisabled]}
                        disabled={!registrationOpen}
                        onPress={() => navigation.navigate('ProgramCatalog', {
                            user_id: student.user_id || userId,
                            student_number: student.student_number || studentNumber,
                            full_name: student.full_name || fullName,
                        })}
                        accessibilityRole="button"
                    >
                        <Ionicons name="albums-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.primaryButtonText}>{hasApplication ? 'View programmes' : 'Browse programmes'}</Text>
                        <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                    </TouchableOpacity>

                    <View style={styles.noteRow}>
                        <Ionicons name="information-circle-outline" size={19} color="#2563EB" />
                        <Text style={styles.noteText}>Applications are reviewed by the admissions team. Approved applicants can follow enrollment progress from the dashboard.</Text>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' },
    content: { padding: 20, paddingBottom: 36 },
    topBar: { flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 28 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    kicker: { color: '#A16207', fontSize: 10, fontWeight: '800' },
    title: { color: '#0F172A', fontSize: 21, fontWeight: '800', marginTop: 3 },
    identityBlock: { borderLeftWidth: 3, borderLeftColor: '#C58B18', paddingLeft: 14, marginBottom: 28 },
    studentName: { color: '#0F172A', fontSize: 22, fontWeight: '800' },
    studentNumber: { color: '#64748B', fontSize: 13, marginTop: 4 },
    sectionTitle: { color: '#0F172A', fontSize: 16, fontWeight: '800', marginBottom: 12 },
    statusCard: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderTopWidth: 4, borderTopColor: '#C58B18', borderRadius: 14, padding: 17, marginBottom: 26 },
    statusIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#FFF8E1', alignItems: 'center', justifyContent: 'center' },
    statusCopy: { flex: 1 },
    statusLabel: { color: '#0F172A', fontSize: 16, fontWeight: '800' },
    statusDescription: { color: '#64748B', fontSize: 13, lineHeight: 19, marginTop: 5 },
    detailRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', marginBottom: 24 },
    detailText: { flex: 1, color: '#334155', fontSize: 15, fontWeight: '600' },
    intakeStatus: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, paddingHorizontal: 12, marginTop: -15, marginBottom: 24 },
    intakeOpen: { backgroundColor: '#EAF4F1' },
    intakeClosed: { backgroundColor: '#FAECEA' },
    intakeStatusText: { fontSize: 12, fontWeight: '700' },
    intakeOpenText: { color: '#176B64' },
    intakeClosedText: { color: '#A14336' },
    primaryButton: { minHeight: 54, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#B7791F', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
    primaryButtonDisabled: { opacity: 0.45 },
    primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
    noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginTop: 22 },
    noteText: { flex: 1, color: '#64748B', fontSize: 12, lineHeight: 18 },
});