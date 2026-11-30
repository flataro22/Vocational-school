import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    Pressable,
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
import StudentAvatar from '../components/StudentAvatar';
import { buildDemoDashboard } from '../utils/mockPortalData';

const statusTone = (status) => {
    const value = status?.toLowerCase() || '';
    if (value.includes('approved') || value.includes('active') || value.includes('enrolled')) return styles.statusSuccess;
    if (value.includes('pending') || value.includes('submitted')) return styles.statusPending;
    return styles.statusNeutral;
};

export default function DashboardScreen({ route, navigation }) {
    const { user_id: userId, student_number: studentNumber, full_name: initialName } = route.params || {};
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [menuOpen, setMenuOpen] = useState(false);

    const loadDashboard = async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        setError('');
        try {
            const identity = userId ? `user_id=${encodeURIComponent(userId)}` : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const response = await fetch(`${API_BASE_URL}/student-dashboard?${identity}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Unable to load your student dashboard.');
            setDashboard(data);
        } catch (loadError) {
            const demoDashboard = buildDemoDashboard(studentNumber || 'DEMO-2026-0001');
            setDashboard(demoDashboard);
            setError('');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadDashboard();
    }, []);

    if (loading) return <View style={styles.loading}><ActivityIndicator size="large" color="#B7791F" /></View>;

    const student = dashboard?.student || {};
    const displayName = student.full_name || initialName || 'Student';
    const studentParams = {
        user_id: student.user_id || userId,
        student_number: student.student_number || studentNumber,
        full_name: displayName,
    };

    if (error && !dashboard) {
        return (
            <View style={styles.errorScreen}>
                <Ionicons name="cloud-offline-outline" size={38} color="#A16207" />
                <Text style={styles.errorTitle}>Dashboard unavailable</Text>
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity style={styles.retryButton} onPress={() => loadDashboard()} accessibilityRole="button">
                    <Text style={styles.retryText}>Try again</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <LinearGradient colors={['#FFFFFF', '#F8FAFC', '#FFFFFF']} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadDashboard(true)} tintColor="#C58B18" />}
                >
                    <View style={styles.topBar}>
                        <TouchableOpacity
                            style={styles.menuButton}
                            onPress={() => setMenuOpen(true)}
                            accessibilityRole="button"
                            accessibilityLabel="Open student portal menu"
                            accessibilityState={{ expanded: menuOpen }}
                        >
                            <Ionicons name="menu-outline" size={27} color="#174451" />
                        </TouchableOpacity>
                        <View style={styles.brandRow}>
                            <SystemLogo size={38} />
                            <View>
                                <Text style={styles.kicker}>VOCATIONAL PORTAL</Text>
                                <Text style={styles.pageTitle}>Student portal</Text>
                            </View>
                        </View>
                        <TouchableOpacity
                            onPress={() => navigation.navigate('Profile', studentParams)}
                            accessibilityRole="button"
                            accessibilityLabel="Open student profile"
                        >
                            <StudentAvatar
                                studentNumber={student.student_number || studentNumber}
                                fullName={displayName}
                                photoUri={student.profile_photo_data}
                                size={42}
                            />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.identityStrip}>
                        <StudentAvatar
                            studentNumber={student.student_number || studentNumber}
                            fullName={displayName}
                            photoUri={student.profile_photo_data}
                            size={68}
                        />
                        <View style={styles.identityCopy}>
                            <Text style={styles.identityKicker}>WELCOME BACK</Text>
                            <Text style={styles.welcomeName} numberOfLines={2}>{displayName}</Text>
                            <Text style={styles.studentNumber}>{student.student_number || studentNumber || 'Student number unavailable'}</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.identityAction}
                            onPress={() => navigation.navigate('Profile', studentParams)}
                            accessibilityRole="button"
                            accessibilityLabel="View profile"
                        >
                            <Ionicons name="chevron-forward" size={19} color="#61727A" />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.sectionHeading}>
                        <Text style={styles.sectionTitle}>Academic overview</Text>
                        <Text style={styles.sectionCaption}>CURRENT RECORD</Text>
                    </View>
                    <View style={styles.grid}>
                        <InfoCard icon="school-outline" label="Programme" value={dashboard?.program_name || 'Not assigned'} wide />
                        <InfoCard icon="calendar-outline" label="Academic year" value={dashboard?.academic_year || 'Not set'} />
                        <InfoCard icon="time-outline" label="Current term" value={dashboard?.current_term || 'Not set'} />
                    </View>

                    <View style={styles.sectionHeading}>
                        <Text style={styles.sectionTitle}>Application progress</Text>
                        <Text style={styles.sectionCaption}>LATEST STATUS</Text>
                    </View>
                    <View style={styles.statusCard}>
                        <TouchableOpacity
                            onPress={() => navigation.navigate('Registration', studentParams)}
                            accessibilityRole="button"
                        >
                            <StatusRow icon="document-text-outline" label="Registration" value={dashboard?.registration_status || 'Not submitted'} />
                        </TouchableOpacity>
                        <View style={styles.divider} />
                        <TouchableOpacity
                            onPress={() => navigation.navigate('Enrollment', studentParams)}
                            accessibilityRole="button"
                        >
                            <StatusRow icon="checkmark-circle-outline" label="Enrollment" value={dashboard?.enrollment_status || 'Not enrolled'} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.sectionHeading}>
                        <Text style={styles.sectionTitle}>Student services</Text>
                        <Text style={styles.sectionCaption}>QUICK ACCESS</Text>
                    </View>
                    <View style={styles.servicesGrid}>
                        <ServiceButton
                            icon="person-outline"
                            label="My profile"
                            detail="Personal and student details"
                            onPress={() => navigation.navigate('Profile', studentParams)}
                        />
                        <ServiceButton
                            icon="cash-outline"
                            label="Fees & payments"
                            detail="Programme fee information"
                            onPress={() => navigation.navigate('Payments', studentParams)}
                        />
                        <ServiceButton
                            icon="document-text-outline"
                            label="Registration"
                            detail="Application progress"
                            onPress={() => navigation.navigate('Registration', studentParams)}
                        />
                        <ServiceButton
                            icon="checkmark-circle-outline"
                            label="Enrollment"
                            detail="Decision and academic details"
                            onPress={() => navigation.navigate('Enrollment', studentParams)}
                        />
                        <ServiceButton
                            icon="albums-outline"
                            label="Programmes"
                            detail="Browse available courses"
                            onPress={() => navigation.navigate('ProgramCatalog', studentParams)}
                        />
                    </View>

                    <TouchableOpacity style={styles.signOutButton} onPress={() => navigation.replace('Login')} accessibilityRole="button">
                        <Ionicons name="log-out-outline" size={18} color="#61727A" />
                        <Text style={styles.signOutText}>Sign out</Text>
                    </TouchableOpacity>
                </ScrollView>
                <Modal
                    visible={menuOpen}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setMenuOpen(false)}
                    statusBarTranslucent
                >
                    <View style={styles.menuOverlay}>
                        <Pressable
                            style={styles.menuScrim}
                            onPress={() => setMenuOpen(false)}
                            accessibilityRole="button"
                            accessibilityLabel="Close menu"
                        />
                        <SafeAreaView style={styles.drawer}>
                            <View style={styles.drawerHeader}>
                                <View style={styles.drawerIdentity}>
                                    <StudentAvatar
                                        studentNumber={student.student_number || studentNumber}
                                        fullName={displayName}
                                        photoUri={student.profile_photo_data}
                                        size={52}
                                    />
                                    <View style={styles.drawerIdentityCopy}>
                                        <Text style={styles.drawerName} numberOfLines={1}>{displayName}</Text>
                                        <Text style={styles.drawerStudentNumber} numberOfLines={1}>
                                            {student.student_number || studentNumber || 'Student'}
                                        </Text>
                                    </View>
                                </View>
                                <TouchableOpacity
                                    style={styles.closeMenuButton}
                                    onPress={() => setMenuOpen(false)}
                                    accessibilityRole="button"
                                    accessibilityLabel="Close menu"
                                >
                                    <Ionicons name="close" size={22} color="#174451" />
                                </TouchableOpacity>
                            </View>
                            <Text style={styles.drawerSectionLabel}>STUDENT PORTAL</Text>
                            <View style={styles.drawerLinks}>
                                <MenuLink icon="person-outline" label="My profile" onPress={() => { setMenuOpen(false); navigation.navigate('Profile', studentParams); }} />
                                <MenuLink icon="document-text-outline" label="Registration" onPress={() => { setMenuOpen(false); navigation.navigate('Registration', studentParams); }} />
                                <MenuLink icon="school-outline" label="Enrollment" onPress={() => { setMenuOpen(false); navigation.navigate('Enrollment', studentParams); }} />
                                <MenuLink icon="card-outline" label="Fees & payments" onPress={() => { setMenuOpen(false); navigation.navigate('Payments', studentParams); }} />
                                <MenuLink icon="albums-outline" label="Programmes" onPress={() => { setMenuOpen(false); navigation.navigate('ProgramCatalog', studentParams); }} />
                            </View>
                            <View style={styles.drawerFooter}>
                                <MenuLink icon="log-out-outline" label="Sign out" destructive onPress={() => { setMenuOpen(false); navigation.replace('Login'); }} />
                            </View>
                        </SafeAreaView>
                    </View>
                </Modal>
            </SafeAreaView>
        </LinearGradient>
    );
}

function InfoCard({ icon, label, value, wide }) {
    return (
        <View style={[styles.infoCard, wide && styles.infoCardWide]}>
            <View style={styles.infoIcon}><Ionicons name={icon} size={21} color="#A16207" /></View>
            <Text style={styles.infoLabel}>{label}</Text>
            <Text style={styles.infoValue} numberOfLines={2}>{value}</Text>
        </View>
    );
}

function StatusRow({ icon, label, value }) {
    return (
        <View style={styles.statusRow}>
            <Ionicons name={icon} size={22} color="#A16207" />
            <Text style={styles.statusLabel}>{label}</Text>
            <Text style={[styles.statusValue, statusTone(value)]}>{value}</Text>
        </View>
    );
}

function ServiceButton({ icon, label, detail, onPress }) {
    return (
        <TouchableOpacity style={styles.serviceButton} onPress={onPress} accessibilityRole="button">
            <View style={styles.serviceIcon}>
                <Ionicons name={icon} size={20} color="#A16207" />
            </View>
            <View style={styles.serviceCopy}>
                <Text style={styles.serviceLabel}>{label}</Text>
                <Text style={styles.serviceDetail}>{detail}</Text>
            </View>
            <Ionicons name="chevron-forward" size={19} color="#64748B" />
        </TouchableOpacity>
    );
}

function MenuLink({ icon, label, onPress, destructive }) {
    return (
        <TouchableOpacity style={styles.menuLink} onPress={onPress} accessibilityRole="button">
            <Ionicons name={icon} size={20} color={destructive ? '#A14336' : '#176B64'} />
            <Text style={[styles.menuLinkText, destructive && styles.menuLinkDestructive]}>{label}</Text>
            {!destructive && <Ionicons name="chevron-forward" size={17} color="#8B989D" />}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F8FC' },
    errorScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F8FC', padding: 28 },
    errorTitle: { color: '#142C39', fontSize: 20, fontWeight: '800', marginTop: 14 },
    errorText: { color: '#61727A', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 7 },
    retryButton: { backgroundColor: '#174451', borderRadius: 9, paddingHorizontal: 22, paddingVertical: 13, marginTop: 20 },
    retryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    content: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 36 },
    topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 20 },
    menuButton: { width: 42, height: 42, borderRadius: 11, borderWidth: 1, borderColor: '#DDE5E8', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
    kicker: { color: '#A16207', fontSize: 10, fontWeight: '800' },
    pageTitle: { color: '#142C39', fontSize: 20, fontWeight: '800', marginTop: 3 },
    identityStrip: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 15, borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, backgroundColor: '#FFFFFF', marginBottom: 27 },
    identityCopy: { flex: 1 },
    identityKicker: { color: '#A16207', fontSize: 9, fontWeight: '800', marginBottom: 3 },
    welcomeName: { color: '#142C39', fontSize: 17, fontWeight: '800' },
    studentNumber: { color: '#61727A', fontSize: 12, marginTop: 4 },
    identityAction: { width: 30, height: 38, alignItems: 'center', justifyContent: 'center' },
    sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
    sectionTitle: { color: '#142C39', fontSize: 16, fontWeight: '800' },
    sectionCaption: { color: '#829197', fontSize: 9, fontWeight: '800' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 25 },
    infoCard: { width: '48%', minHeight: 116, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, padding: 13 },
    infoCardWide: { width: '100%', minHeight: 98 },
    infoIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#F7F0E0', justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
    infoLabel: { color: '#61727A', fontSize: 11, fontWeight: '600' },
    infoValue: { color: '#142C39', fontSize: 15, fontWeight: '800', marginTop: 4 },
    statusCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, paddingHorizontal: 14, marginBottom: 25 },
    statusRow: { flexDirection: 'row', alignItems: 'center', minHeight: 50, gap: 10 },
    statusLabel: { flex: 1, color: '#334B55', fontSize: 13, fontWeight: '600' },
    statusValue: { fontSize: 13, fontWeight: '800' },
    statusSuccess: { color: '#18715F' },
    statusPending: { color: '#A16207' },
    statusNeutral: { color: '#61727A' },
    divider: { height: 1, backgroundColor: '#E7ECEE' },
    servicesGrid: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, paddingHorizontal: 14 },
    serviceButton: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 11 },
    serviceIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F7F0E0', alignItems: 'center', justifyContent: 'center' },
    serviceCopy: { flex: 1 },
    serviceLabel: { color: '#142C39', fontSize: 13, fontWeight: '800' },
    serviceDetail: { color: '#61727A', fontSize: 11, marginTop: 3 },
    serviceDivider: { height: 1, backgroundColor: '#E7ECEE' },
    signOutButton: { minHeight: 48, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 16 },
    signOutText: { color: '#61727A', fontSize: 13, fontWeight: '700' },
    menuOverlay: { flex: 1, flexDirection: 'row' },
    menuScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(16, 34, 40, 0.42)' },
    drawer: { width: '84%', maxWidth: 340, height: '100%', backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingTop: 12, paddingBottom: 18, elevation: 14, shadowColor: '#102228', shadowOffset: { width: 5, height: 0 }, shadowOpacity: 0.18, shadowRadius: 18 },
    drawerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: '#E7ECEE' },
    drawerIdentity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11 },
    drawerIdentityCopy: { flex: 1 },
    drawerName: { color: '#142C39', fontSize: 15, fontWeight: '800' },
    drawerStudentNumber: { color: '#61727A', fontSize: 11, marginTop: 4 },
    closeMenuButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
    drawerSectionLabel: { color: '#829197', fontSize: 10, fontWeight: '800', marginTop: 22, marginBottom: 8 },
    drawerLinks: { flex: 1 },
    menuLink: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 13, borderBottomWidth: 1, borderBottomColor: '#EEF1F2' },
    menuLinkText: { flex: 1, color: '#193B4A', fontSize: 14, fontWeight: '700' },
    menuLinkDestructive: { color: '#A14336' },
    drawerFooter: { borderTopWidth: 1, borderTopColor: '#E7ECEE', paddingTop: 8 },
});