// src/screens/student/EnrollmentScreen.js
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    Image,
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
import * as ImagePicker from 'expo-image-picker';
import { api } from '../../utils/api';
import { useTheme } from '../../theme/ThemeContext';
import SystemLogo from '../../components/SystemLogo';
import PrimaryButton from '../../components/PrimaryButton';
import Feedback from '../../components/Feedback';
import WindowBanner from '../../components/WindowBanner';
import StatusBadge from '../../components/StatusBadge';
import InfoRow from '../../components/InfoRow';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorScreen from '../../components/ErrorScreen';
import EmptyState from '../../components/EmptyState';
import { canEnroll } from '../../utils/rules';
import { formatDate } from '../../utils/dates';

const DOC_TYPES = [
    { key: 'national_id', label: 'National ID or Passport', icon: 'card-outline' },
    { key: 'certificate', label: 'Highest Certificate', icon: 'ribbon-outline' },
    { key: 'photo', label: 'Passport Photo', icon: 'person-circle-outline' },
];

export default function EnrollmentScreen({ route, navigation }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);

    const { user_id: userId, student_number: studentNumber } = route.params || {};
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [documents, setDocuments] = useState({});
    const [termsAccepted, setTermsAccepted] = useState(false);

    const load = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        setError('');
        try {
            const query = userId ? `user_id=${userId}` : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const result = await api.get(`/enrollments/my?${query}`);
            setData(result);
            if (result?.enrollment?.documents) {
                const map = {};
                result.enrollment.documents.forEach((d) => { map[d.document_type] = d.file_uri; });
                setDocuments(map);
            }
        } catch (e) {
            setError(e.message || 'Unable to load enrollment.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [userId, studentNumber]);

    useEffect(() => { load(); }, [load]);

    const pickDocument = async (key) => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: key === 'photo' ? [1, 1] : [4, 3],
                quality: 0.7,
                base64: true,
            });
            const asset = result.assets?.[0];
            if (result.canceled || !asset?.base64) return;
            const mime = asset.mimeType || 'image/jpeg';
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) { setError('Choose JPEG, PNG, or WebP only.'); return; }
            const uri = `data:${mime};base64,${asset.base64}`;
            const padding = (asset.base64.match(/=*$/) || [''])[0].length;
            const bytes = Math.floor(asset.base64.length * 3 / 4) - padding;
            if (bytes > 5 * 1024 * 1024) { setError('File too large. Choose under 5 MB.'); return; }
            setDocuments((c) => ({ ...c, [key]: uri }));
            setError('');
        } catch {
            Alert.alert('Upload failed', 'Could not load the selected file.');
        }
    };

    const allDocsUploaded = DOC_TYPES.every((d) => documents[d.key]);

    const handleConfirm = async () => {
        if (!allDocsUploaded) { setError('Upload all required documents first.'); return; }
        if (!termsAccepted) { setError('You must accept the terms and conditions.'); return; }
        const check = canEnroll(data?.application, data?.intake);
        if (!check.ok) { setError(check.reason); return; }

        setSubmitting(true);
        setError('');
        setMessage('');
        try {
            const query = userId ? `user_id=${userId}` : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const result = await api.post(`/enrollments/confirm?${query}`, {
                documents: DOC_TYPES.map((d) => ({ document_type: d.key, file_uri: documents[d.key] })),
                terms_accepted: true,
            });
            setMessage(`Enrollment confirmed. Student number: ${result.student_number}`);
            await load();
        } catch (e) {
            setError(e.message || 'Could not confirm enrollment.');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <LoadingScreen message="Loading enrollment..." />;
    if (error && !data) return <ErrorScreen message={error} onRetry={() => load()} />;

    const application = data?.application;
    const enrollment = data?.enrollment;
    const intake = data?.intake;
    const programName = data?.programme?.name || application?.programme_name;

    return (
        <LinearGradient colors={[theme.colors.gradientTop, theme.colors.gradientMid, theme.colors.gradientBottom]} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.colors.accent} />}
                >
                    <Header navigation={navigation} theme={theme} styles={styles} />

                    {!application ? (
                        <EmptyState icon="document-text-outline" title="No application found" message="You need an accepted application before you can enroll." />
                    ) : enrollment?.status === 'confirmed' ? (
                        <>
                            <View style={styles.successPanel}>
                                <Ionicons name="checkmark-circle" size={44} color={theme.colors.success} />
                                <Text style={styles.successTitle}>You are enrolled</Text>
                                <Text style={styles.successNumber}>{enrollment.student_number}</Text>
                                <Text style={styles.successSub}>Keep this number safe. Use it to sign in and register for units.</Text>
                            </View>

                            <Text style={styles.sectionTitle}>Enrollment details</Text>
                            <View style={styles.card}>
                                <InfoRow icon="school-outline" label="Programme" value={programName} />
                                <InfoRow icon="calendar-outline" label="Intake" value={intake?.name} />
                                <InfoRow icon="checkmark-done-outline" label="Confirmed on" value={formatDate(enrollment.confirmed_at)} />
                                <InfoRow icon="cash-outline" label="Payment status" value={enrollment.payment_status} last />
                            </View>

                            <PrimaryButton
                                label="Register for units"
                                icon="clipboard-outline"
                                onPress={() => navigation.navigate('Registration', { user_id: userId, student_number: studentNumber })}
                            />
                        </>
                    ) : application.status !== 'accepted' ? (
                        <>
                            <View style={styles.statusPanel}>
                                <Text style={styles.statusLabel}>APPLICATION STATUS</Text>
                                <StatusBadge status={application.status} />
                                <Text style={styles.statusMessage}>
                                    {application.status === 'rejected'
                                        ? 'Your application was not successful. Contact the admissions office.'
                                        : application.status === 'waitlisted'
                                            ? 'You are on the waiting list. You will be notified if a spot opens.'
                                            : 'Your application is under review. Check back soon.'}
                                </Text>
                            </View>
                            <PrimaryButton
                                label="View application status"
                                icon="document-text-outline"
                                variant="ghost"
                                onPress={() => navigation.navigate('ApplicationStatus', { user_id: userId, student_number: studentNumber })}
                            />
                        </>
                    ) : (
                        <>
                            <View style={styles.statusPanel}>
                                <Text style={styles.statusLabel}>CONGRATULATIONS</Text>
                                <Text style={styles.congratsTitle}>You have been accepted</Text>
                                <Text style={styles.congratsProgram}>{programName}</Text>
                            </View>

                            <WindowBanner title="Enrollment window" opensAt={intake?.enrollment_open_at} closesAt={intake?.enrollment_close_at} />

                            <Text style={styles.sectionTitle}>Upload required documents</Text>
                            <View style={styles.card}>
                                {DOC_TYPES.map((doc) => (
                                    <TouchableOpacity
                                        key={doc.key}
                                        style={styles.docRow}
                                        onPress={() => pickDocument(doc.key)}
                                        accessibilityRole="button"
                                    >
                                        <View style={styles.docIcon}>
                                            <Ionicons name={doc.icon} size={22} color={theme.colors.primary} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.docLabel}>{doc.label}</Text>
                                            <Text style={[styles.docStatus, documents[doc.key] && styles.docStatusOk]}>
                                                {documents[doc.key] ? 'Uploaded' : 'Tap to upload'}
                                            </Text>
                                        </View>
                                        {documents[doc.key] ? (
                                            <Image source={{ uri: documents[doc.key] }} style={styles.docPreview} />
                                        ) : (
                                            <Ionicons name="cloud-upload-outline" size={22} color={theme.colors.textSoft} />
                                        )}
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <TouchableOpacity
                                style={styles.termsRow}
                                onPress={() => setTermsAccepted(!termsAccepted)}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: termsAccepted }}
                            >
                                <Ionicons
                                    name={termsAccepted ? 'checkbox' : 'square-outline'}
                                    size={24}
                                    color={termsAccepted ? theme.colors.primary : theme.colors.textSoft}
                                />
                                <Text style={styles.termsText}>
                                    I confirm the information provided is accurate and I accept the institution's terms and conditions.
                                </Text>
                            </TouchableOpacity>

                            {error ? <Feedback tone="error" text={error} /> : null}
                            {message ? <Feedback tone="success" text={message} /> : null}

                            <PrimaryButton
                                label={submitting ? 'Confirming...' : 'Confirm enrollment'}
                                icon="checkmark-circle-outline"
                                onPress={handleConfirm}
                                disabled={submitting || !allDocsUploaded || !termsAccepted}
                                loading={submitting}
                            />
                        </>
                    )}

                    {error && data ? <Feedback tone="error" text={error} /> : null}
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
                    <Text style={styles.title}>Enrollment</Text>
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
    statusPanel: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 18, marginBottom: 20, gap: 10 },
    statusLabel: { color: theme.colors.accent, fontSize: 10, fontWeight: '800' },
    statusMessage: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 },
    congratsTitle: { color: theme.colors.text, fontSize: 22, fontWeight: '800' },
    congratsProgram: { color: theme.colors.primary, fontSize: 15, fontWeight: '700' },
    successPanel: { alignItems: 'center', backgroundColor: theme.colors.successSoft, borderWidth: 1, borderColor: theme.colors.success, borderRadius: 14, padding: 24, marginBottom: 20 },
    successTitle: { color: theme.colors.success, fontSize: 20, fontWeight: '800', marginTop: 12 },
    successNumber: { color: theme.colors.text, fontSize: 17, fontWeight: '800', marginTop: 8, letterSpacing: 1 },
    successSub: { color: theme.colors.textMuted, fontSize: 12, textAlign: 'center', marginTop: 8, lineHeight: 18 },
    sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 10 },
    card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 15, marginBottom: 20 },
    docRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.colors.borderSoft },
    docIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
    docLabel: { color: theme.colors.text, fontSize: 13, fontWeight: '700' },
    docStatus: { color: theme.colors.accent, fontSize: 11, marginTop: 3, fontWeight: '600' },
    docStatusOk: { color: theme.colors.success },
    docPreview: { width: 36, height: 36, borderRadius: 8, backgroundColor: theme.colors.surfaceAlt },
    termsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, padding: 14, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 10, marginBottom: 6 },
    termsText: { flex: 1, color: theme.colors.text, fontSize: 12, lineHeight: 18 },
});