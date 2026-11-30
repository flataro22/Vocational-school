// src/screens/student/ApplicationStatusScreen.js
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
import StatusTimeline from '../../components/StatusTimeline';
import StatusBadge from '../../components/StatusBadge';
import InfoRow from '../../components/InfoRow';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorScreen from '../../components/ErrorScreen';
import EmptyState from '../../components/EmptyState';
import PrimaryButton from '../../components/PrimaryButton';

export default function ApplicationStatusScreen({ route, navigation }) {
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
            const result = await api.get(`/applications/my?${query}`);
            setData(result);
        } catch (e) {
            setError(e.message || 'Unable to load application.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [userId, studentNumber]);

    useEffect(() => { load(); }, [load]);

    if (loading) return <LoadingScreen message="Loading application..." />;
    if (error && !data) return <ErrorScreen message={error} onRetry={() => load()} />;

    const application = data?.application;
    if (!application) {
        return (
            <LinearGradient colors={[theme.colors.gradientTop, theme.colors.gradientMid, theme.colors.gradientBottom]} style={styles.container}>
                <SafeAreaView style={styles.safeArea}>
                    <ScrollView contentContainerStyle={styles.content}>
                        <Header navigation={navigation} theme={theme} styles={styles} />
                        <EmptyState icon="document-text-outline" title="No application yet" message="Browse the programme catalogue to start your application." />
                        <PrimaryButton label="Browse programmes" icon="albums-outline" onPress={() => navigation.navigate('ProgramCatalog', { user_id: userId, student_number: studentNumber })} />
                    </ScrollView>
                </SafeAreaView>
            </LinearGradient>
        );
    }

    const steps = [
        { label: 'Application submitted', date: application.submitted_at, done: true },
        { label: 'Under review', date: application.reviewed_at, done: ['under_review', 'accepted', 'rejected', 'waitlisted'].includes(application.status) },
        {
            label: application.status === 'rejected' ? 'Rejected' : application.status === 'waitlisted' ? 'Waitlisted' : 'Accepted',
            date: application.reviewed_at,
            done: ['accepted', 'rejected', 'waitlisted'].includes(application.status),
            failed: application.status === 'rejected',
        },
        { label: 'Enrollment confirmed', date: data?.enrollment?.confirmed_at, done: data?.enrollment?.status === 'confirmed' },
    ];

    return (
        <LinearGradient colors={[theme.colors.gradientTop, theme.colors.gradientMid, theme.colors.gradientBottom]} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.colors.accent} />}
                >
                    <Header navigation={navigation} theme={theme} styles={styles} />

                    <View style={styles.statusPanel}>
                        <Text style={styles.panelLabel}>CURRENT STATUS</Text>
                        <StatusBadge status={application.status} />
                    </View>

                    <Text style={styles.sectionTitle}>Progress timeline</Text>
                    <View style={styles.card}>
                        <StatusTimeline steps={steps} />
                    </View>

                    <Text style={styles.sectionTitle}>Application details</Text>
                    <View style={styles.card}>
                        <InfoRow icon="school-outline" label="Programme" value={application.programme_name} />
                        <InfoRow icon="calendar-outline" label="Intake" value={application.intake_name || 'Not assigned'} />
                        <InfoRow icon="ribbon-outline" label="Entry qualification" value={application.entry_qualification} />
                        <InfoRow icon="chatbox-ellipses-outline" label="Notes" value={application.special_notes || 'None'} last />
                    </View>

                    {application.remarks ? (
                        <>
                            <Text style={styles.sectionTitle}>Admissions remarks</Text>
                            <View style={styles.card}>
                                <Text style={styles.remarks}>{application.remarks}</Text>
                            </View>
                        </>
                    ) : null}

                    {application.status === 'accepted' && data?.enrollment?.status !== 'confirmed' ? (
                        <PrimaryButton
                            label="Confirm enrollment"
                            icon="checkmark-circle-outline"
                            onPress={() => navigation.navigate('Enrollment', { user_id: userId, student_number: studentNumber })}
                        />
                    ) : null}

                    {data?.enrollment?.status === 'confirmed' ? (
                        <PrimaryButton
                            label="Go to registration"
                            icon="clipboard-outline"
                            onPress={() => navigation.navigate('Registration', { user_id: userId, student_number: studentNumber })}
                        />
                    ) : null}
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

function Header({ navigation, theme, styles }) {
    return (
        <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
            </TouchableOpacity>
            <View style={styles.brandRow}>
                <SystemLogo size={40} />
                <View>
                    <Text style={styles.kicker}>STUDENT SERVICES</Text>
                    <Text style={styles.title}>Application status</Text>
                </View>
            </View>
        </View>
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
    statusPanel: { backgroundColor: theme.colors.primary, borderRadius: 12, padding: 18, marginBottom: 20, alignItems: 'flex-start', gap: 10 },
    panelLabel: { color: '#C0D8D9', fontSize: 10, fontWeight: '800' },
    sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 10 },
    card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 15, paddingVertical: 8, marginBottom: 20 },
    remarks: { color: theme.colors.text, fontSize: 13, lineHeight: 20, paddingVertical: 12 },
});