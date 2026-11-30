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

const getEnrollmentMessage = (status) => {
    const normalizedStatus = status.toLowerCase();
    if (normalizedStatus === 'enrollment open') {
        return 'Enrollment is open for the current academic intake. Review the registration details before proceeding.';
    }
    if (normalizedStatus === 'enrollment closed') {
        return 'Enrollment is closed for now. Your academic year and term remain visible below.';
    }
    if (normalizedStatus.includes('enrolled') || normalizedStatus.includes('active')) {
        return 'Your enrollment is active. Check your programme and academic term below.';
    }
    if (normalizedStatus.includes('approved')) {
        return 'Your application has been approved. The admissions team will update your enrollment details.';
    }
    if (normalizedStatus.includes('pending') || normalizedStatus.includes('submitted')) {
        return 'Your application is under review. Enrollment details will appear after a decision is made.';
    }
    return 'Submit a programme application first. Enrollment is updated by the admissions team after review.';
};

export default function EnrollmentScreen({ route, navigation }) {
    const { user_id: userId, student_number: studentNumber, full_name: fullName } = route.params || {};
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const loadEnrollment = async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        try {
            const identity = userId
                ? `user_id=${encodeURIComponent(userId)}`
                : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const response = await fetch(`${API_BASE_URL}/student-dashboard?${identity}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Unable to load enrollment details.');
            setDashboard(data);
        } catch (error) {
            Alert.alert('Enrollment unavailable', error.message || 'Could not load enrollment details.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadEnrollment();
    }, []);

    const student = dashboard?.student || {};
    const enrollmentStatus = dashboard?.enrollment_status || 'Not enrolled';
    const isEnrolled = enrollmentStatus.toLowerCase().includes('enrolled')
        || enrollmentStatus.toLowerCase().includes('active');
    const enrollmentOpen = Boolean(dashboard?.enrollment_open);

    if (loading) {
        return <View style={styles.loading}><ActivityIndicator size="large" color="#C58B18" /></View>;
    }

    return (
        <LinearGradient colors={['#FFFFFF', '#F8FAFC', '#FFFFFF']} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadEnrollment(true)} tintColor="#C58B18" />}
                >
                    <View style={styles.topBar}>
                        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                            <Ionicons name="arrow-back" size={24} color="#2563EB" />
                        </TouchableOpacity>
                        <View style={styles.brandRow}>
                            <SystemLogo size={42} />
                            <View>
                                <Text style={styles.kicker}>STUDENT SERVICES</Text>
                                <Text style={styles.title}>Enrollment</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.identityBlock}>
                        <Text style={styles.studentName}>{student.full_name || fullName || 'Student'}</Text>
                        <Text style={styles.studentNumber}>{student.student_number || studentNumber || 'Student number unavailable'}</Text>
                    </View>

                    <View style={styles.statusPanel}>
                        <View style={[styles.statusIcon, isEnrolled && styles.statusIconActive]}>
                            <Ionicons
                                name={isEnrolled ? 'checkmark-circle' : 'time-outline'}
                                size={30}
                                color={isEnrolled ? '#047857' : '#A16207'}
                            />
                        </View>
                        <Text style={styles.statusKicker}>ENROLLMENT STATUS</Text>
                        <Text style={styles.statusValue}>{enrollmentStatus}</Text>
                        <Text style={styles.statusDescription}>{getEnrollmentMessage(enrollmentStatus)}</Text>
                    </View>

                    <Text style={styles.sectionTitle}>Enrollment details</Text>
                    <View style={styles.detailsList}>
                        <DetailRow icon="school-outline" label="Programme" value={dashboard?.program_name || 'Not assigned'} />
                        <DetailRow icon="calendar-outline" label="Academic year" value={dashboard?.academic_year || 'Not set'} />
                        <DetailRow icon="time-outline" label="Current term" value={dashboard?.current_term || 'Not set'} last />
                    </View>

                    {!isEnrolled && enrollmentOpen && dashboard?.registration_open && (
                        <TouchableOpacity
                            style={styles.registrationButton}
                            onPress={() => navigation.navigate('Registration', {
                                user_id: student.user_id || userId,
                                student_number: student.student_number || studentNumber,
                                full_name: student.full_name || fullName,
                            })}
                            accessibilityRole="button"
                        >
                            <Ionicons name="document-text-outline" size={20} color="#FFFFFF" />
                            <Text style={styles.registrationButtonText}>Register for programmes</Text>
                            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                        </TouchableOpacity>
                    )}
                    {!isEnrolled && !enrollmentOpen ? (
                        <View style={styles.closedNotice}>
                            <Ionicons name="lock-closed-outline" size={19} color="#A14336" />
                            <Text style={styles.closedNoticeText}>Enrollment is closed. Check back when the administrator opens the intake.</Text>
                        </View>
                    ) : null}
                    {!isEnrolled && enrollmentOpen && !dashboard?.registration_open ? (
                        <View style={styles.closedNotice}>
                            <Ionicons name="time-outline" size={19} color="#A16207" />
                            <Text style={styles.closedNoticeText}>Enrollment is open, but programme registration has not opened yet.</Text>
                        </View>
                    ) : null}
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

function DetailRow({ icon, label, value, last }) {
    return (
        <View style={[styles.detailRow, !last && styles.detailDivider]}>
            <Ionicons name={icon} size={20} color="#A16207" />
            <Text style={styles.detailLabel}>{label}</Text>
            <Text style={styles.detailValue}>{value}</Text>
        </View>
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
    identityBlock: { borderLeftWidth: 3, borderLeftColor: '#C58B18', paddingLeft: 14, marginBottom: 24 },
    studentName: { color: '#0F172A', fontSize: 22, fontWeight: '800' },
    studentNumber: { color: '#64748B', fontSize: 13, marginTop: 4 },
    statusPanel: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 24, marginBottom: 28 },
    statusIcon: { width: 58, height: 58, borderRadius: 18, backgroundColor: '#FFF8E1', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
    statusIconActive: { backgroundColor: '#ECFDF5' },
    statusKicker: { color: '#64748B', fontSize: 10, fontWeight: '800' },
    statusValue: { color: '#0F172A', fontSize: 23, fontWeight: '800', textAlign: 'center', marginTop: 7 },
    statusDescription: { color: '#64748B', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 9 },
    sectionTitle: { color: '#0F172A', fontSize: 16, fontWeight: '800', marginBottom: 10 },
    detailsList: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, paddingHorizontal: 16, marginBottom: 24 },
    detailRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 11 },
    detailDivider: { borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
    detailLabel: { flex: 1, color: '#64748B', fontSize: 13, fontWeight: '600' },
    detailValue: { flex: 1, color: '#0F172A', fontSize: 13, fontWeight: '700', textAlign: 'right' },
    registrationButton: { minHeight: 54, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#B7791F', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
    registrationButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
    closedNotice: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FAECEA', borderRadius: 10, padding: 13 },
    closedNoticeText: { flex: 1, color: '#7D3A32', fontSize: 12, lineHeight: 18, fontWeight: '600' },
});