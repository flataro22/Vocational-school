// src/screens/student/ProgramCatalogScreen.js
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    FlatList,
    Modal,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../utils/api';
import { useTheme } from '../../theme/ThemeContext';
import SystemLogo from '../../components/SystemLogo';
import WindowBanner from '../../components/WindowBanner';
import EmptyState from '../../components/EmptyState';
import LoadingScreen from '../../components/LoadingScreen';
import { canApply } from '../../utils/rules';
import { formatDate } from '../../utils/dates';

const CATEGORY_PALETTE = ['#1D4ED8', '#B45309', '#047857', '#7C3AED', '#0F766E', '#B91C1C'];

export default function ProgramCatalogScreen({ route, navigation }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);

    const userId = route?.params?.user_id;
    const studentNumber = route?.params?.student_number;

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selectedProgram, setSelectedProgram] = useState(null);
    const [modalVisible, setModalVisible] = useState(false);
    const [qualification, setQualification] = useState('');
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const load = useCallback(async () => {
        try {
            const result = await api.get('/programs');
            setData(result);
        } catch (e) {
            setData({ programs: [], enrollment_message: e.message });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    if (loading) return <LoadingScreen message="Loading programmes..." />;

    const programs = data?.programs || [];
    const intake = data?.intake || null;

    const submitApplication = async () => {
        if (!userId) { Alert.alert('Session required', 'Please sign in again.'); navigation.replace('Login'); return; }
        if (!qualification.trim()) { Alert.alert('Missing field', 'Please enter your highest qualification.'); return; }
        setSubmitting(true);
        try {
            const result = await api.post('/apply', {
                user_id: userId,
                program_id: selectedProgram.id,
                entry_qualification: qualification,
                special_notes: notes,
            });
            setModalVisible(false);
            setQualification('');
            setNotes('');
            Alert.alert(
                'Application submitted',
                `Your application for ${selectedProgram.name} has been received. Application ID: #${result.application_id}`,
                [
                    { text: 'View status', onPress: () => navigation.navigate('ApplicationStatus', { user_id: userId, student_number: studentNumber }) },
                    { text: 'OK' },
                ]
            );
        } catch (e) {
            Alert.alert('Submission error', e.message || 'Failed to submit application.');
        } finally {
            setSubmitting(false);
        }
    };

    const renderCard = ({ item, index }) => {
        const check = canApply(item, intake);
        const tone = CATEGORY_PALETTE[index % CATEGORY_PALETTE.length];
        return (
            <Animated.View entering={FadeInDown.delay(index * 80).duration(500)}>
                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <View style={[styles.categoryBadge, { backgroundColor: `${tone}18` }]}>
                            <Text style={[styles.categoryBadgeText, { color: tone }]}>{item.category}</Text>
                        </View>
                        <Text style={styles.programCode}>{item.code}</Text>
                    </View>
                    <Text style={styles.programName}>{item.name}</Text>
                    <View style={styles.detailsRow}>
                        <View style={styles.detailItem}>
                            <Ionicons name="time-outline" size={16} color={theme.colors.info} />
                            <Text style={styles.detailText}>{item.duration} {item.duration_unit || 'months'}</Text>
                        </View>
                        <View style={styles.detailItem}>
                            <Ionicons name="cash-outline" size={16} color={theme.colors.success} />
                            <Text style={styles.detailText}>{item.fee}</Text>
                        </View>
                    </View>
                    {intake?.admission_close_at ? (
                        <Text style={styles.deadline}>Apply by {formatDate(intake.admission_close_at)}</Text>
                    ) : null}
                    <TouchableOpacity
                        activeOpacity={check.ok ? 0.85 : 1}
                        onPress={() => { setSelectedProgram(item); setModalVisible(true); }}
                        disabled={!check.ok}
                        style={[styles.applyBtn, !check.ok && styles.applyBtnDisabled]}
                    >
                        <Text style={styles.applyBtnText}>{check.ok ? 'Apply now' : check.reason}</Text>
                        {check.ok ? <Ionicons name="arrow-forward" size={18} color="#FFFFFF" /> : null}
                    </TouchableOpacity>
                </View>
            </Animated.View>
        );
    };

    return (
        <LinearGradient colors={[theme.colors.gradientTop, theme.colors.gradientMid, theme.colors.gradientBottom]} style={styles.container}>
            <SafeAreaView style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                        <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
                    </TouchableOpacity>
                    <View style={styles.brandRow}>
                        <SystemLogo size={44} />
                        <View style={styles.brandText}>
                            <Text style={styles.headerKicker}>PROGRAMMES</Text>
                            <Text style={styles.headerTitle}>Catalogue</Text>
                        </View>
                    </View>
                </View>

                {intake ? (
                    <View style={{ paddingHorizontal: 20 }}>
                        <WindowBanner title={`Admissions · ${intake.name}`} opensAt={intake.admission_open_at} closesAt={intake.admission_close_at} />
                    </View>
                ) : null}

                <FlatList
                    data={programs}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={renderCard}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <EmptyState
                            icon="calendar-outline"
                            title="No programmes available"
                            message={data?.enrollment_message || 'The institution has not published an intake yet.'}
                        />
                    }
                />

                <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>Application</Text>
                                <TouchableOpacity onPress={() => setModalVisible(false)} accessibilityRole="button">
                                    <Ionicons name="close" size={24} color={theme.colors.textSoft} />
                                </TouchableOpacity>
                            </View>
                            {selectedProgram ? (
                                <View style={styles.selectedBadge}>
                                    <Text style={styles.selectedBadgeText}>{selectedProgram.name}</Text>
                                    <Text style={styles.selectedBadgeCode}>{selectedProgram.code}</Text>
                                </View>
                            ) : null}

                            <Text style={styles.inputLabel}>Highest entry qualification</Text>
                            <TextInput
                                style={styles.modalInput}
                                placeholder="e.g. UCE, UACE, Certificate"
                                placeholderTextColor={theme.colors.textSoft}
                                value={qualification}
                                onChangeText={setQualification}
                            />

                            <Text style={styles.inputLabel}>Special notes (optional)</Text>
                            <TextInput
                                style={[styles.modalInput, { height: 80, textAlignVertical: 'top' }]}
                                placeholder="Any relevant experience or preferences..."
                                placeholderTextColor={theme.colors.textSoft}
                                multiline
                                value={notes}
                                onChangeText={setNotes}
                            />

                            <TouchableOpacity activeOpacity={0.85} onPress={submitApplication} disabled={submitting}>
                                <LinearGradient colors={['#D4A72C', '#B7791F']} style={styles.submitBtn}>
                                    <Text style={styles.submitBtnText}>{submitting ? 'Submitting...' : 'Submit application'}</Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
            </SafeAreaView>
        </LinearGradient>
    );
}

const makeStyles = (theme) => StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 15, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 14 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    brandText: { flex: 1 },
    headerKicker: { color: theme.colors.accent, fontSize: 10, fontWeight: '800' },
    headerTitle: { color: theme.colors.text, fontSize: 22, fontWeight: '800', marginTop: 2 },
    listContent: { paddingHorizontal: 20, paddingBottom: 30 },
    card: { backgroundColor: theme.colors.surface, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: theme.colors.border, borderLeftWidth: 4, borderLeftColor: theme.colors.accent },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    categoryBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    categoryBadgeText: { fontSize: 11, fontWeight: '800' },
    programCode: { color: theme.colors.textMuted, fontSize: 12, fontWeight: '700' },
    programName: { fontSize: 17, fontWeight: '800', color: theme.colors.text, marginTop: 10, marginBottom: 12 },
    detailsRow: { flexDirection: 'row', gap: 14, marginBottom: 10 },
    detailItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    detailText: { color: theme.colors.textMuted, fontSize: 13, fontWeight: '600' },
    deadline: { color: theme.colors.danger, fontSize: 12, fontWeight: '700', marginBottom: 10 },
    applyBtn: { height: 46, borderRadius: 10, backgroundColor: theme.colors.primary, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 15 },
    applyBtnDisabled: { backgroundColor: theme.colors.textSoft },
    applyBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', flex: 1, textAlign: 'center' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: theme.colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    modalTitle: { fontSize: 20, fontWeight: '800', color: theme.colors.text },
    selectedBadge: { backgroundColor: theme.colors.accentSoft, padding: 12, borderRadius: 12, marginBottom: 18, borderWidth: 1, borderColor: theme.colors.accent },
    selectedBadgeText: { color: theme.colors.accent, fontWeight: '800', fontSize: 14 },
    selectedBadgeCode: { color: theme.colors.textMuted, fontSize: 12, marginTop: 3 },
    inputLabel: { color: theme.colors.text, fontSize: 13, fontWeight: '700', marginBottom: 8 },
    modalInput: { backgroundColor: theme.colors.background, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 14, color: theme.colors.text, marginBottom: 16 },
    submitBtn: { height: 52, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
    submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});