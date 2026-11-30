// src/screens/student/ProfileScreen.js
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
import StudentAvatar from '../../components/StudentAvatar';
import InfoRow from '../../components/InfoRow';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorScreen from '../../components/ErrorScreen';
import Feedback from '../../components/Feedback';
import Field from '../../components/Field';
import PrimaryButton from '../../components/PrimaryButton';

export default function ProfileScreen({ route, navigation }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);

    const { user_id: userId, student_number: studentNumber } = route.params || {};
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');

    const load = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        setError('');
        try {
            const query = userId ? `user_id=${userId}` : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const result = await api.get(`/student-dashboard?${query}`);
            setData(result);
        } catch (e) { setError(e.message || 'Unable to load profile.'); }
        finally { setLoading(false); setRefreshing(false); }
    }, [userId, studentNumber]);

    useEffect(() => { load(); }, [load]);

    const changePassword = async () => {
        if (!oldPassword || !newPassword) { setError('Enter old and new password.'); return; }
        if (newPassword.length < 8) { setError('New password must be at least 8 characters.'); return; }
        setSaving(true); setError(''); setMessage('');
        try {
            await api.post('/change-password', {
                user_id: userId,
                student_number: studentNumber,
                old_password: oldPassword,
                new_password: newPassword,
            });
            setMessage('Password updated successfully.');
            setOldPassword(''); setNewPassword(''); setShowPassword(false);
        } catch (e) { setError(e.message || 'Could not change password.'); }
        finally { setSaving(false); }
    };

    if (loading) return <LoadingScreen message="Loading profile..." />;
    if (error && !data) return <ErrorScreen message={error} onRetry={() => load()} />;

    const student = data?.student || {};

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
                                <Text style={styles.kicker}>STUDENT ACCOUNT</Text>
                                <Text style={styles.title}>My profile</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.identityPanel}>
                        <StudentAvatar studentNumber={student.student_number || studentNumber} fullName={student.full_name} photoUri={student.profile_photo_data} size={58} />
                        <View style={styles.identityCopy}>
                            <Text style={styles.name}>{student.full_name || 'Student'}</Text>
                            <Text style={styles.studentNumber}>{student.student_number || studentNumber}</Text>
                        </View>
                    </View>

                    <Text style={styles.sectionTitle}>Personal information</Text>
                    <View style={styles.card}>
                        <InfoRow icon="person-outline" label="Full name" value={student.full_name} />
                        <InfoRow icon="calendar-outline" label="Date of birth" value={student.date_of_birth} />
                        <InfoRow icon="transgender-outline" label="Gender" value={student.gender} />
                        <InfoRow icon="globe-outline" label="Nationality" value={student.nationality} />
                        <InfoRow icon="card-outline" label="National ID" value={student.national_id} />
                        <InfoRow icon="mail-outline" label="Email" value={student.email} />
                        <InfoRow icon="call-outline" label="Phone" value={student.phone_number} />
                        <InfoRow icon="location-outline" label="Address" value={student.residential_address} last />
                    </View>

                    <Text style={styles.sectionTitle}>Student record</Text>
                    <View style={styles.card}>
                        <InfoRow icon="id-card-outline" label="Student number" value={student.student_number} />
                        <InfoRow icon="school-outline" label="Programme" value={student.program_name} />
                        <InfoRow icon="book-outline" label="Previous school" value={student.previous_school} />
                        <InfoRow icon="ribbon-outline" label="Qualification" value={student.highest_qualification} />
                        <InfoRow icon="ribbon-outline" label="Role" value={student.role} last />
                    </View>

                    <Text style={styles.sectionTitle}>Emergency contact</Text>
                    <View style={styles.card}>
                        <InfoRow icon="person-outline" label="Name" value={student.emergency_contact_name} />
                        <InfoRow icon="people-outline" label="Relationship" value={student.emergency_contact_relationship} />
                        <InfoRow icon="call-outline" label="Phone" value={student.emergency_contact_phone} last />
                    </View>

                    <Text style={styles.sectionTitle}>Change password</Text>
                    {!showPassword ? (
                        <PrimaryButton label="Change password" icon="lock-closed-outline" variant="ghost" onPress={() => setShowPassword(true)} />
                    ) : (
                        <View style={styles.card}>
                            <Field label="Current password" value={oldPassword} onChangeText={setOldPassword} placeholder="Current password" secureTextEntry />
                            <Field label="New password" value={newPassword} onChangeText={setNewPassword} placeholder="At least 8 characters" secureTextEntry />
                            {error ? <Feedback tone="error" text={error} /> : null}
                            {message ? <Feedback tone="success" text={message} /> : null}
                            <PrimaryButton label={saving ? 'Saving...' : 'Save new password'} icon="checkmark-outline" onPress={changePassword} loading={saving} disabled={saving} />
                        </View>
                    )}

                    <Feedback tone="info" text="For changes to your contact details, please contact the student office." />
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
    identityPanel: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: theme.colors.primary, borderRadius: 14, padding: 18, marginBottom: 24 },
    identityCopy: { flex: 1 },
    name: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
    studentNumber: { color: '#D6E6E8', fontSize: 13, marginTop: 5 },
    sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 10 },
    card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 15, marginBottom: 20 },
});