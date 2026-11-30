// src/screens/student/DashboardScreen.js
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
import { api, clearAuthToken } from '../../utils/api';
import { useTheme } from '../../theme/ThemeContext';
import SystemLogo from '../../components/SystemLogo';
import StudentAvatar from '../../components/StudentAvatar';
import StatusBadge from '../../components/StatusBadge';
import WindowBanner from '../../components/WindowBanner';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorScreen from '../../components/ErrorScreen';
import SettingsWheel from '../../components/SettingsWheel';
import { windowStatus, WINDOW_STATES } from '../../utils/rules';

export default function DashboardScreen({ route, navigation }) {
    const { theme, toggleTheme, mode } = useTheme();
    const styles = makeStyles(theme);

    const { user_id: userId, student_number: studentNumber, full_name: initialName } = route.params || {};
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
        } catch (e) {
            setError(e.message || 'Unable to load dashboard.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [userId, studentNumber]);

    useEffect(() => { load(); }, [load]);

    if (loading) return <LoadingScreen message="Loading dashboard..." />;
    if (error && !data) return <ErrorScreen message={error} onRetry={() => load()} />;

    const student = data?.student || {};
    const application = data?.application || null;
    const enrollment = data?.enrollment || null;
    const term = data?.active_term || null;
    const intake = data?.active_intake || null;
    const payment = data?.payment || null;
    const displayName = student.full_name || initialName || 'Student';

    const studentParams = {
        user_id: student.user_id || userId,
        student_number: student.student_number || studentNumber,
        full_name: displayName,
    };

    const alerts = buildAlerts({ application, enrollment, term, intake, payment });

    const settingsItems = [
        { key: 'theme', label: mode === 'dark' ? 'Light' : 'Dark', icon: mode === 'dark' ? 'sunny-outline' : 'moon-outline', onPress: toggleTheme },
        { key: 'profile', label: 'Profile', icon: 'person-outline', onPress: () => navigation.navigate('Profile', studentParams) },
        { key: 'units', label: 'My units', icon: 'list-outline', onPress: () => navigation.navigate('MyUnits', studentParams) },
        { key: 'fees', label: 'Fees', icon: 'cash-outline', onPress: () => navigation.navigate('Payments', studentParams) },
        { key: 'notices', label: 'Notices', icon: 'megaphone-outline', onPress: () => navigation.navigate('Announcements', studentParams) },
        { key: 'signout', label: 'Sign out', icon: 'log-out-outline', onPress: () => { clearAuthToken(); navigation.replace('Login'); } },
    ];

    return (
        <LinearGradient
            colors={[theme.colors.gradientTop, theme.colors.gradientMid, theme.colors.gradientBottom]}
            style={styles.container}
        >
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.colors.accent} />}
                >
                    <View style={styles.topBar}>
                        <View style={styles.brandRow}>
                            <SystemLogo size={38} />
                            <View>
                                <Text style={styles.kicker}>VOCATIONAL PORTAL</Text>
                                <Text style={styles.pageTitle}>Student portal</Text>
                            </View>
                        </View>
                        <TouchableOpacity onPress={() => navigation.navigate('Profile', studentParams)}>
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
                            size={64}
                        />
                        <View style={styles.identityCopy}>
                            <Text style={styles.identityKicker}>WELCOME BACK</Text>
                            <Text style={styles.welcomeName} numberOfLines={2}>{displayName}</Text>
                            <Text style={styles.studentNumber}>
                                {student.student_number || studentNumber || 'Student number pending'}
                            </Text>
                        </View>
                    </View>

                    {term ? (
                        <WindowBanner
                            title={`Registration · ${term.name}`}
                            opensAt={term.registration_open_at}
                            closesAt={term.registration_close_at}
                        />
                    ) : null}

                    {alerts.map((a) => (
                        <TouchableOpacity
                            key={a.key}
                            style={[styles.alertCard, { borderLeftColor: a.color }]}
                            onPress={() => navigation.navigate(a.screen, studentParams)}
                            accessibilityRole="button"
                        >
                            <Ionicons name={a.icon} size={22} color={a.color} />
                            <View style={{ flex: 1 }}>
                                <Text style={styles.alertTitle}>{a.title}</Text>
                                <Text style={styles.alertBody}>{a.body}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={19} color={theme.colors.textSoft} />
                        </TouchableOpacity>
                    ))}

                    <View style={styles.sectionHeading}>
                        <Text style={styles.sectionTitle}>Academic overview</Text>
                    </View>
                    <View style={styles.grid}>
                        <InfoCard icon="school-outline" label="Programme" value={data?.program_name || 'Not assigned'} wide />
                        <InfoCard icon="calendar-outline" label="Academic year" value={data?.academic_year || 'Not set'} />
                        <InfoCard icon="time-outline" label="Current term" value={term?.name || 'Not set'} />
                    </View>

                    <View style={styles.sectionHeading}>
                        <Text style={styles.sectionTitle}>Portal status</Text>
                    </View>
                    <View style={styles.statusCard}>
                        <StatusRow icon="document-text-outline" label="Application" status={application?.status || 'submitted'} onPress={() => navigation.navigate('ApplicationStatus', studentParams)} />
                        <View style={styles.divider} />
                        <StatusRow icon="checkmark-circle-outline" label="Enrollment" status={enrollment?.status || 'pending'} onPress={() => navigation.navigate('Enrollment', studentParams)} />
                        <View style={styles.divider} />
                        <StatusRow icon="clipboard-outline" label="Registration" status={data?.registration_status || 'not_registered'} onPress={() => navigation.navigate('Registration', studentParams)} />
                    </View>

                    <View style={styles.sectionHeading}>
                        <Text style={styles.sectionTitle}>Student services</Text>
                    </View>
                    <View style={styles.servicesGrid}>
                        <ServiceButton icon="person-outline" label="My profile" detail="Personal details" onPress={() => navigation.navigate('Profile', studentParams)} />
                        <ServiceButton icon="document-text-outline" label="Application" detail="Progress and status" onPress={() => navigation.navigate('ApplicationStatus', studentParams)} />
                        <ServiceButton icon="checkmark-circle-outline" label="Enrollment" detail="Confirm enrollment" onPress={() => navigation.navigate('Enrollment', studentParams)} />
                        <ServiceButton icon="clipboard-outline" label="Registration" detail="Register units" onPress={() => navigation.navigate('Registration', studentParams)} />
                        <ServiceButton icon="list-outline" label="My units" detail="Units this term" onPress={() => navigation.navigate('MyUnits', studentParams)} />
                        <ServiceButton icon="albums-outline" label="Programmes" detail="Browse courses" onPress={() => navigation.navigate('ProgramCatalog', studentParams)} />
                        <ServiceButton icon="cash-outline" label="Fees" detail="Fee statement" onPress={() => navigation.navigate('Payments', studentParams)} />
                        <ServiceButton icon="megaphone-outline" label="Announcements" detail="Notices" onPress={() => navigation.navigate('Announcements', studentParams)} />
                    </View>
                </ScrollView>

                <SettingsWheel items={settingsItems} />
            </SafeAreaView>
        </LinearGradient>
    );
}

function buildAlerts({ application, enrollment, term, intake, payment }) {
    const alerts = [];
    if (!application) {
        alerts.push({ key: 'no_app', icon: 'albums-outline', color: '#A16207', title: 'Apply for a programme', body: 'Browse published programmes to start your application.', screen: 'ProgramCatalog' });
        return alerts;
    }
    if (application.status === 'accepted' && (!enrollment || enrollment.status !== 'confirmed')) {
        const state = windowStatus(intake?.enrollment_open_at, intake?.enrollment_close_at);
        if (state === WINDOW_STATES.OPEN) {
            alerts.push({ key: 'enroll_now', icon: 'checkmark-circle-outline', color: '#176B64', title: 'Confirm your enrollment', body: 'Enrollment window is open. Confirm now to become a student.', screen: 'Enrollment' });
        } else if (state === WINDOW_STATES.NOT_YET_OPEN) {
            alerts.push({ key: 'enroll_soon', icon: 'time-outline', color: '#A16207', title: 'Enrollment opens soon', body: 'Watch for the enrollment window to open.', screen: 'Enrollment' });
        }
    }
    if (application.status === 'rejected') {
        alerts.push({ key: 'rejected', icon: 'close-circle-outline', color: '#A14336', title: 'Application not successful', body: 'Contact the admissions office for guidance.', screen: 'ApplicationStatus' });
    }
    if (enrollment?.status === 'confirmed' && term) {
        const state = windowStatus(term.registration_open_at, term.registration_close_at);
        if (state === WINDOW_STATES.OPEN && payment?.status !== 'unpaid') {
            alerts.push({ key: 'reg_now', icon: 'clipboard-outline', color: '#176B64', title: 'Register for units', body: `Registration for ${term.name} is open.`, screen: 'Registration' });
        }
        if (payment?.status === 'unpaid') {
            alerts.push({ key: 'pay', icon: 'cash-outline', color: '#A14336', title: 'Fees not cleared', body: 'Clear fees with the finance office to register.', screen: 'Payments' });
        }
    }
    return alerts;
}

function InfoCard({ icon, label, value, wide }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);
    return (
        <View style={[styles.infoCard, wide && styles.infoCardWide]}>
            <View style={styles.infoIcon}><Ionicons name={icon} size={21} color={theme.colors.accent} /></View>
            <Text style={styles.infoLabel}>{label}</Text>
            <Text style={styles.infoValue} numberOfLines={2}>{value}</Text>
        </View>
    );
}

function StatusRow({ icon, label, status, onPress }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);
    return (
        <TouchableOpacity style={styles.statusRow} onPress={onPress} accessibilityRole="button">
            <Ionicons name={icon} size={22} color={theme.colors.accent} />
            <Text style={styles.statusLabel}>{label}</Text>
            <StatusBadge status={status} />
        </TouchableOpacity>
    );
}

function ServiceButton({ icon, label, detail, onPress }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);
    return (
        <TouchableOpacity style={styles.serviceButton} onPress={onPress} accessibilityRole="button">
            <View style={styles.serviceIcon}>
                <Ionicons name={icon} size={20} color={theme.colors.accent} />
            </View>
            <View style={styles.serviceCopy}>
                <Text style={styles.serviceLabel}>{label}</Text>
                <Text style={styles.serviceDetail}>{detail}</Text>
            </View>
            <Ionicons name="chevron-forward" size={19} color={theme.colors.textSoft} />
        </TouchableOpacity>
    );
}

const makeStyles = (theme) => StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    content: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 120 },
    topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 20 },
    brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
    kicker: { color: theme.colors.accent, fontSize: 10, fontWeight: '800' },
    pageTitle: { color: theme.colors.text, fontSize: 20, fontWeight: '800', marginTop: 3 },
    identityStrip: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 15, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, backgroundColor: theme.colors.surface, marginBottom: 20 },
    identityCopy: { flex: 1 },
    identityKicker: { color: theme.colors.accent, fontSize: 9, fontWeight: '800', marginBottom: 3 },
    welcomeName: { color: theme.colors.text, fontSize: 17, fontWeight: '800' },
    studentNumber: { color: theme.colors.textMuted, fontSize: 12, marginTop: 4 },
    alertCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderLeftWidth: 4, borderRadius: 10, padding: 13, marginBottom: 10 },
    alertTitle: { color: theme.colors.text, fontSize: 13, fontWeight: '800' },
    alertBody: { color: theme.colors.textMuted, fontSize: 11, marginTop: 3 },
    sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 15, marginBottom: 10 },
    sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
    infoCard: { width: '48%', minHeight: 116, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 10, padding: 13 },
    infoCardWide: { width: '100%', minHeight: 98 },
    infoIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: theme.colors.accentSoft, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
    infoLabel: { color: theme.colors.textMuted, fontSize: 11, fontWeight: '600' },
    infoValue: { color: theme.colors.text, fontSize: 15, fontWeight: '800', marginTop: 4 },
    statusCard: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 10, paddingHorizontal: 14 },
    statusRow: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 10 },
    statusLabel: { flex: 1, color: theme.colors.text, fontSize: 13, fontWeight: '600' },
    divider: { height: 1, backgroundColor: theme.colors.borderSoft },
    servicesGrid: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 10, paddingHorizontal: 14, marginBottom: 20 },
    serviceButton: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 11 },
    serviceIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: theme.colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    serviceCopy: { flex: 1 },
    serviceLabel: { color: theme.colors.text, fontSize: 13, fontWeight: '800' },
    serviceDetail: { color: theme.colors.textMuted, fontSize: 11, marginTop: 3 },
});