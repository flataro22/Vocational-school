// src/screens/admin/AdminScreen.js
import React, { useCallback, useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE_URL } from '../../config/api';
import { useTheme } from '../../theme/ThemeContext';
import SystemLogo from '../../components/SystemLogo';
import Field from '../../components/Field';
import PrimaryButton from '../../components/PrimaryButton';
import Feedback from '../../components/Feedback';

import AdminDashboard from './AdminDashboard';
import IntakeManagement from './IntakeManagement';
import ApplicationReview from './ApplicationReview';
import EnrollmentManagement from './EnrollmentManagement';
import TermManagement from './TermManagement';
import CourseUnitManagement from './CourseUnitManagement';
import RegistrationView from './RegistrationView';
import ProgramManagement from './ProgramManagement';
import StudentManagement from './StudentManagement';
import AnnouncementManagement from './AnnouncementManagement';

const TABS = [
    { key: 'dashboard', label: 'Dashboard', icon: 'speedometer-outline' },
    { key: 'intakes', label: 'Intakes', icon: 'calendar-outline' },
    { key: 'applications', label: 'Applications', icon: 'document-text-outline' },
    { key: 'enrollments', label: 'Enrollments', icon: 'checkmark-circle-outline' },
    { key: 'terms', label: 'Terms', icon: 'time-outline' },
    { key: 'units', label: 'Units', icon: 'albums-outline' },
    { key: 'programmes', label: 'Programmes', icon: 'school-outline' },
    { key: 'students', label: 'Students', icon: 'people-outline' },
    { key: 'registrations', label: 'Registrations', icon: 'clipboard-outline' },
    { key: 'announcements', label: 'Announcements', icon: 'megaphone-outline' },
];

export default function AdminScreen({ navigation }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);

    const [adminKey, setAdminKey] = useState('');
    const [authorized, setAuthorized] = useState(false);
    const [activeTab, setActiveTab] = useState('dashboard');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    const adminFetch = useCallback(async (path, options = {}) => {
        const response = await fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                'x-admin-key': adminKey.trim(),
                ...(options.headers || {}),
            },
        });
        const text = await response.text();
        const data = text ? JSON.parse(text) : {};
        if (!response.ok) throw new Error(data.message || 'Administrator request failed.');
        return data;
    }, [adminKey]);

    const verifyKey = async () => {
        setLoading(true); setError(''); setMessage('');
        try {
            await adminFetch('/admin/dashboard');
            setAuthorized(true);
            setMessage('Connected to administrator tools.');
        } catch (e) { setAuthorized(false); setError(e.message || 'Could not verify administrator access.'); }
        finally { setLoading(false); }
    };

    const disconnect = () => {
        setAdminKey(''); setAuthorized(false); setActiveTab('dashboard'); setError(''); setMessage('');
    };

    if (!authorized) {
        return (
            <LinearGradient colors={[theme.colors.gradientTop, theme.colors.gradientMid, theme.colors.gradientBottom]} style={styles.container}>
                <SafeAreaView style={styles.safeArea}>
                    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.safeArea}>
                        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                            <View style={styles.header}>
                                <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                                    <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
                                </TouchableOpacity>
                                <View style={styles.brandRow}>
                                    <SystemLogo size={40} />
                                    <View>
                                        <Text style={styles.kicker}>RESTRICTED ACCESS</Text>
                                        <Text style={styles.title}>Admin tools</Text>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.panel}>
                                <View style={styles.panelIcon}><Ionicons name="shield-checkmark-outline" size={23} color={theme.colors.accent} /></View>
                                <Text style={styles.panelTitle}>Administrator sign-in</Text>
                                <Text style={styles.bodyText}>Enter the administrator key configured on the backend.</Text>
                                <Field label="Administrator key" value={adminKey} onChangeText={setAdminKey} placeholder="Administrator key" autoCapitalize="none" autoCorrect={false} maxLength={128} secureTextEntry />
                                {error ? <Feedback tone="error" text={error} /> : null}
                                <PrimaryButton label={loading ? 'Checking key...' : 'Open admin tools'} onPress={verifyKey} disabled={loading || adminKey.trim().length < 16} loading={loading} />
                            </View>
                        </ScrollView>
                    </KeyboardAvoidingView>
                </SafeAreaView>
            </LinearGradient>
        );
    }

    return (
        <LinearGradient colors={[theme.colors.gradientTop, theme.colors.gradientMid, theme.colors.gradientBottom]} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                        <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
                    </TouchableOpacity>
                    <View style={styles.brandRow}>
                        <SystemLogo size={40} />
                        <View>
                            <Text style={styles.kicker}>ADMINISTRATOR</Text>
                            <Text style={styles.title}>Admin tools</Text>
                        </View>
                    </View>
                    <TouchableOpacity onPress={disconnect} accessibilityRole="button">
                        <Text style={styles.disconnectText}>Disconnect</Text>
                    </TouchableOpacity>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll} style={styles.tabsContainer}>
                    {TABS.map((tab) => (
                        <TouchableOpacity
                            key={tab.key}
                            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
                            onPress={() => { setActiveTab(tab.key); setError(''); setMessage(''); }}
                            accessibilityRole="button"
                            accessibilityState={{ selected: activeTab === tab.key }}
                        >
                            <Ionicons name={tab.icon} size={16} color={activeTab === tab.key ? theme.colors.primary : theme.colors.textMuted} />
                            <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>{tab.label}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                <ScrollView contentContainerStyle={styles.tabContent} keyboardShouldPersistTaps="handled">
                    {error ? <Feedback tone="error" text={error} /> : null}
                    {message ? <Feedback tone="success" text={message} /> : null}

                    {activeTab === 'dashboard' ? <AdminDashboard adminFetch={adminFetch} /> : null}
                    {activeTab === 'intakes' ? <IntakeManagement adminFetch={adminFetch} /> : null}
                    {activeTab === 'applications' ? <ApplicationReview adminFetch={adminFetch} /> : null}
                    {activeTab === 'enrollments' ? <EnrollmentManagement adminFetch={adminFetch} /> : null}
                    {activeTab === 'terms' ? <TermManagement adminFetch={adminFetch} /> : null}
                    {activeTab === 'units' ? <CourseUnitManagement adminFetch={adminFetch} /> : null}
                    {activeTab === 'programmes' ? <ProgramManagement adminFetch={adminFetch} /> : null}
                    {activeTab === 'students' ? <StudentManagement adminFetch={adminFetch} /> : null}
                    {activeTab === 'registrations' ? <RegistrationView adminFetch={adminFetch} /> : null}
                    {activeTab === 'announcements' ? <AnnouncementManagement adminFetch={adminFetch} /> : null}
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const makeStyles = (theme) => StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
    brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    kicker: { color: theme.colors.accent, fontSize: 10, fontWeight: '800' },
    title: { color: theme.colors.text, fontSize: 20, fontWeight: '800', marginTop: 3 },
    disconnectText: { color: theme.colors.danger, fontSize: 12, fontWeight: '800' },
    tabsContainer: { maxHeight: 52, borderBottomWidth: 1, borderBottomColor: theme.colors.borderSoft },
    tabsScroll: { paddingHorizontal: 12, gap: 8, alignItems: 'center', paddingVertical: 8 },
    tab: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: theme.colors.surfaceAlt },
    tabActive: { backgroundColor: theme.colors.primarySoft, borderWidth: 1, borderColor: theme.colors.primary },
    tabText: { color: theme.colors.textMuted, fontSize: 12, fontWeight: '700' },
    tabTextActive: { color: theme.colors.primary },
    tabContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
    panel: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 18, marginBottom: 16 },
    panelIcon: { width: 42, height: 42, borderRadius: 11, backgroundColor: theme.colors.accentSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
    panelTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '800' },
    bodyText: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 12 },
});