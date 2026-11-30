// src/screens/ProgramCatalogScreen.js
import React, { useEffect, useState } from 'react';
import {
    StyleSheet,
    Text,
    View,
    FlatList,
    TouchableOpacity,
    Modal,
    TextInput,
    Alert,
    SafeAreaView,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE_URL } from '../config/api';
import SystemLogo from '../components/SystemLogo';
import { buildDemoCatalog } from '../utils/mockPortalData';

const CATEGORY_COLORS = {
    Engineering: { text: '#1D4ED8', background: '#EFF6FF' },
    Construction: { text: '#B45309', background: '#FFF7ED' },
    Hospitality: { text: '#047857', background: '#ECFDF5' },
};

export default function ProgramCatalogScreen({ route, navigation }) {
    const userId = route?.params?.user_id;

    const [selectedProgram, setSelectedProgram] = useState(null);
    const [modalVisible, setModalVisible] = useState(false);
    const [qualification, setQualification] = useState('');
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [programs, setPrograms] = useState([]);
    const [loadingPrograms, setLoadingPrograms] = useState(true);
    const [enrollmentMessage, setEnrollmentMessage] = useState('');
    const [registrationOpen, setRegistrationOpen] = useState(false);
    const [academicYear, setAcademicYear] = useState('');
    const [academicTerm, setAcademicTerm] = useState('');

    useEffect(() => {
        const loadCatalog = async () => {
            try {
                const statusResponse = await fetch(`${API_BASE_URL}/registration-status`);
                const statusData = await statusResponse.json();
                if (statusResponse.ok) {
                    setRegistrationOpen(Boolean(statusData.registration_open));
                    setAcademicYear(statusData.academic_year || '');
                    setAcademicTerm(statusData.academic_term || '');
                }

                const response = await fetch(`${API_BASE_URL}/programs`);
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || 'Unable to load programs.');
                setPrograms(data.programs || []);
                setEnrollmentMessage(data.enrollment_message || '');
                setRegistrationOpen(Boolean(data.registration_open ?? statusData.registration_open));
                if (data.academic_year) setAcademicYear(data.academic_year);
                if (data.academic_term) setAcademicTerm(data.academic_term);
            } catch (error) {
                const demoCatalog = buildDemoCatalog();
                setPrograms(demoCatalog.programs);
                setEnrollmentMessage(demoCatalog.enrollment_message);
                setRegistrationOpen(Boolean(demoCatalog.registration_open));
                setAcademicYear(demoCatalog.academic_year);
                setAcademicTerm(demoCatalog.academic_term);
            } finally {
                setLoadingPrograms(false);
            }
        };

        loadCatalog();
    }, []);

    const handleApplyPress = (program) => {
        setSelectedProgram(program);
        setModalVisible(true);
    };

    const submitApplication = async () => {
        if (!userId) {
            Alert.alert('Session Required', 'Please sign in again before submitting an application.');
            navigation.replace('Login');
            return;
        }

        if (!qualification) {
            Alert.alert('Missing Field', 'Please enter your highest entry qualification.');
            return;
        }

        setSubmitting(true);
        try {
            const response = await fetch(`${API_BASE_URL}/apply`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    program_id: selectedProgram.id,
                    entry_qualification: qualification,
                    special_notes: notes,
                }),
            });

            const data = await response.json();

            if (response.ok) {
                setModalVisible(false);
                setQualification('');
                setNotes('');
                Alert.alert(
                    'Application Submitted!',
                    `Your application for ${selectedProgram.name} has been received. Application ID: #${data.application_id}`,
                    [{ text: 'OK' }]
                );
            } else {
                Alert.alert('Submission Error', data.message || 'Failed to submit application.');
            }
        } catch (error) {
            Alert.alert('Connection Error', 'Could not reach server at ' + API_BASE_URL);
        } finally {
            setSubmitting(false);
        }
    };

    const renderProgramCard = ({ item, index }) => (
        <Animated.View entering={FadeInDown.delay(index * 100).duration(600)}>
            <View style={styles.card}>
                <View style={styles.cardHeader}>
                    <Text style={[styles.categoryBadge, { color: CATEGORY_COLORS[item.category].text, backgroundColor: CATEGORY_COLORS[item.category].background }]}>{item.category}</Text>
                    <Text style={styles.programCode}>{item.code}</Text>
                </View>

                <Text style={styles.programName}>{item.name}</Text>

                <View style={styles.detailsRow}>
                    <View style={styles.detailItem}>
                        <Ionicons name="time-outline" size={16} color="#2563EB" />
                        <Text style={styles.detailText}>{item.duration}</Text>
                    </View>
                    <View style={styles.detailItem}>
                        <Ionicons name="cash-outline" size={16} color="#34D399" />
                        <Text style={styles.detailText}>{item.fee}</Text>
                    </View>
                </View>

                <TouchableOpacity activeOpacity={0.8} onPress={() => handleApplyPress(item)}>
                    <LinearGradient colors={['#D4A72C', '#B7791F']} style={styles.applyButton}>
                        <Text style={styles.applyButtonText}>Apply Now</Text>
                        <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        </Animated.View>
    );

    return (
        <LinearGradient colors={['#FFFFFF', '#F8FAFC', '#FFFFFF']} style={styles.container}>
            <SafeAreaView style={{ flex: 1 }}>
                {/* Screen Header */}
                <View style={styles.header}>
                    <View style={styles.brandRow}>
                        <SystemLogo size={48} />
                        <View style={styles.brandText}>
                            <Text style={styles.headerKicker}>VOCATIONAL PORTAL</Text>
                            <Text style={styles.headerTitle}>Program Catalog</Text>
                        </View>
                    </View>
                    <Text style={styles.headerSubtitle}>Select a practical trade program to start your admission</Text>
                    {academicYear || academicTerm ? (
                        <Text style={styles.intakeTag}>{academicYear ? `${academicYear}` : 'Current intake'} {academicTerm ? `· ${academicTerm}` : ''}</Text>
                    ) : null}
                </View>

                {!registrationOpen && !loadingPrograms ? (
                    <View style={styles.statusBanner}>
                        <Ionicons name="lock-closed-outline" size={18} color="#A16207" />
                        <Text style={styles.statusBannerText}>Registration is currently closed. The administrator must open the intake before students can apply.</Text>
                    </View>
                ) : null}

                {registrationOpen && !loadingPrograms && programs.length > 0 ? (
                    <View style={styles.statusBanner}>
                        <Ionicons name="checkmark-circle-outline" size={18} color="#176B64" />
                        <Text style={styles.statusBannerText}>Registration is open for {academicTerm || 'the current term'}.</Text>
                    </View>
                ) : null}

                {/* Program List */}
                <FlatList
                    data={programs}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={renderProgramCard}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <Ionicons name={loadingPrograms ? 'sync-outline' : 'calendar-outline'} size={34} color="#C58B18" />
                            <Text style={styles.emptyTitle}>{loadingPrograms ? 'Loading programs...' : 'Enrollment is not open'}</Text>
                            <Text style={styles.emptyText}>{enrollmentMessage || 'The administrator has not published an enrollment period yet.'}</Text>
                        </View>
                    }
                />

                {/* Application Modal */}
                <Modal visible={modalVisible} animationType="slide" transparent={true}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>Course Application</Text>
                                <TouchableOpacity onPress={() => setModalVisible(false)}>
                                    <Ionicons name="close" size={24} color="#64748B" />
                                </TouchableOpacity>
                            </View>

                            {selectedProgram && (
                                <View style={styles.selectedBadge}>
                                    <Text style={styles.selectedBadgeText}>{selectedProgram.name}</Text>
                                </View>
                            )}

                            <Text style={styles.inputLabel}>Highest Entry Qualification</Text>
                            <TextInput
                                style={styles.modalInput}
                                placeholder="e.g. High School Diploma, O-Level"
                                placeholderTextColor="#94A3B8"
                                value={qualification}
                                onChangeText={setQualification}
                            />

                            <Text style={styles.inputLabel}>Special Notes / Requests (Optional)</Text>
                            <TextInput
                                style={[styles.modalInput, { height: 80, textAlignVertical: 'top' }]}
                                placeholder="Any relevant workshop experience or scheduling preferences..."
                                placeholderTextColor="#94A3B8"
                                multiline
                                value={notes}
                                onChangeText={setNotes}
                            />

                            <TouchableOpacity activeOpacity={0.8} onPress={submitApplication} disabled={submitting}>
                                <LinearGradient colors={['#D4A72C', '#B7791F']} style={styles.submitModalButton}>
                                    <Text style={styles.submitModalButtonText}>
                                        {submitting ? 'Submitting...' : 'Confirm & Submit Application'}
                                    </Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
            </SafeAreaView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 18 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
    brandText: { flex: 1 },
    headerKicker: { color: '#A16207', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 8 },
    headerTitle: { fontSize: 26, fontWeight: '800', color: '#0F172A' },
    headerSubtitle: { fontSize: 14, color: '#64748B', marginTop: 4 },
    intakeTag: { marginTop: 9, alignSelf: 'flex-start', backgroundColor: '#EAF4F1', color: '#176B64', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, fontSize: 11, fontWeight: '700' },
    statusBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#F7D7A7', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginHorizontal: 20, marginBottom: 8 },
    statusBannerText: { flex: 1, color: '#8A5B17', fontSize: 12, fontWeight: '600', lineHeight: 18 },
    listContent: { paddingHorizontal: 20, paddingBottom: 30 },
    emptyState: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 18, padding: 28, alignItems: 'center', marginTop: 12 },
    emptyTitle: { color: '#0F172A', fontSize: 17, fontWeight: '800', marginTop: 12, textAlign: 'center' },
    emptyText: { color: '#64748B', fontSize: 13, lineHeight: 20, marginTop: 6, textAlign: 'center' },
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 18,
        padding: 18,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderLeftWidth: 4,
        borderLeftColor: '#C58B18',
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.05,
        shadowRadius: 12,
        elevation: 2,
    },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    categoryBadge: {
        color: '#2563EB',
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        fontSize: 12,
        fontWeight: '700',
    },
    programCode: { color: '#64748B', fontSize: 12, fontWeight: '600' },
    programName: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginTop: 10, marginBottom: 12 },
    detailsRow: { flexDirection: 'row', gap: 16, marginBottom: 16 },
    detailItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    detailText: { color: '#475569', fontSize: 13, fontWeight: '500' },
    applyButton: {
        height: 46,
        borderRadius: 12,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
    },
    applyButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
    modalContent: {
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 24,
    },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    modalTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
    selectedBadge: {
        backgroundColor: '#FFF8E1',
        padding: 12,
        borderRadius: 12,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: '#F3D58A',
    },
    selectedBadgeText: { color: '#A16207', fontWeight: '700', fontSize: 14 },
    inputLabel: { color: '#475569', fontSize: 13, fontWeight: '600', marginBottom: 8 },
    modalInput: {
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 12,
        padding: 14,
        color: '#0F172A',
        marginBottom: 16,
    },
    submitModalButton: { height: 52, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
    submitModalButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});