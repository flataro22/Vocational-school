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
import StudentAvatar from '../components/StudentAvatar';

const displayValue = (value) => value || 'Not provided';

export default function ProfileScreen({ route, navigation }) {
    const { user_id: userId, student_number: studentNumber } = route.params || {};
    const [student, setStudent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const loadProfile = async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        try {
            const identity = userId
                ? `user_id=${encodeURIComponent(userId)}`
                : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const response = await fetch(`${API_BASE_URL}/student-dashboard?${identity}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Unable to load profile.');
            setStudent(data.student || {});
        } catch (error) {
            Alert.alert('Profile unavailable', error.message || 'Could not load your profile.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadProfile();
    }, []);

    if (loading) {
        return <View style={styles.loading}><ActivityIndicator size="large" color="#B7791F" /></View>;
    }

    return (
        <LinearGradient colors={['#F5F8FC', '#FFFFFF', '#F5F8FC']} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadProfile(true)} tintColor="#B7791F" />}
                >
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                            <Ionicons name="arrow-back" size={24} color="#193B4A" />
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
                        <StudentAvatar
                            studentNumber={student?.student_number || studentNumber}
                            fullName={student?.full_name}
                            photoUri={student?.profile_photo_data}
                            size={58}
                        />
                        <View style={styles.identityCopy}>
                            <Text style={styles.name}>{displayValue(student?.full_name)}</Text>
                            <Text style={styles.studentNumber}>{displayValue(student?.student_number)}</Text>
                        </View>
                    </View>

                    <Text style={styles.sectionTitle}>Personal information</Text>
                    <View style={styles.detailsList}>
                        <DetailRow icon="person-outline" label="Full name" value={displayValue(student?.full_name)} />
                        <DetailRow icon="calendar-outline" label="Date of birth" value={displayValue(student?.date_of_birth)} />
                        <DetailRow icon="transgender-outline" label="Gender" value={displayValue(student?.gender)} />
                        <DetailRow icon="globe-outline" label="Nationality" value={displayValue(student?.nationality)} />
                        <DetailRow icon="card-outline" label="National ID" value={displayValue(student?.national_id)} />
                        <DetailRow icon="mail-outline" label="Email address" value={displayValue(student?.email)} />
                        <DetailRow icon="call-outline" label="Phone number" value={displayValue(student?.phone_number)} />
                        <DetailRow icon="location-outline" label="Address" value={displayValue(student?.residential_address)} last />
                    </View>

                    <Text style={styles.sectionTitle}>Student record</Text>
                    <View style={styles.detailsList}>
                        <DetailRow icon="id-card-outline" label="Student number" value={displayValue(student?.student_number)} />
                        <DetailRow icon="school-outline" label="Programme" value={displayValue(student?.program_name)} />
                        <DetailRow icon="book-outline" label="Previous school" value={displayValue(student?.previous_school)} />
                        <DetailRow icon="ribbon-outline" label="Highest qualification" value={displayValue(student?.highest_qualification)} />
                        <DetailRow icon="ribbon-outline" label="Account type" value={displayValue(student?.role)} last />
                    </View>

                    <Text style={styles.sectionTitle}>Emergency contact</Text>
                    <View style={styles.detailsList}>
                        <DetailRow icon="person-outline" label="Name" value={displayValue(student?.emergency_contact_name)} />
                        <DetailRow icon="people-outline" label="Relationship" value={displayValue(student?.emergency_contact_relationship)} />
                        <DetailRow icon="call-outline" label="Phone number" value={displayValue(student?.emergency_contact_phone)} last />
                    </View>

                    <View style={styles.notice}>
                        <Ionicons name="information-circle-outline" size={20} color="#176B64" />
                        <Text style={styles.noticeText}>For changes to your contact details, please contact the student office.</Text>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

function DetailRow({ icon, label, value, last }) {
    return (
        <View style={[styles.detailRow, !last && styles.divider]}>
            <Ionicons name={icon} size={20} color="#A16207" />
            <Text style={styles.detailLabel}>{label}</Text>
            <Text style={styles.detailValue}>{value}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F8FC' },
    content: { padding: 20, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 28 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    kicker: { color: '#A16207', fontSize: 10, fontWeight: '800' },
    title: { color: '#142C39', fontSize: 21, fontWeight: '800', marginTop: 3 },
    identityPanel: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#174451', borderRadius: 14, padding: 18, marginBottom: 28 },
    identityCopy: { flex: 1 },
    name: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
    studentNumber: { color: '#D6E6E8', fontSize: 13, marginTop: 5 },
    sectionTitle: { color: '#142C39', fontSize: 16, fontWeight: '800', marginBottom: 10 },
    detailsList: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, paddingHorizontal: 15, marginBottom: 24 },
    detailRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 11 },
    divider: { borderBottomWidth: 1, borderBottomColor: '#E7ECEE' },
    detailLabel: { flex: 1, color: '#61727A', fontSize: 13, fontWeight: '600' },
    detailValue: { flex: 1.3, color: '#142C39', fontSize: 13, fontWeight: '700', textAlign: 'right' },
    notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, paddingVertical: 14, paddingHorizontal: 15, backgroundColor: '#EAF4F1', borderRadius: 10 },
    noticeText: { flex: 1, color: '#315B56', fontSize: 12, lineHeight: 18 },
});