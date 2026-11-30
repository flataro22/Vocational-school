// src/screens/admin/StudentManagement.js
import React, { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import Field from '../../components/Field';
import PrimaryButton from '../../components/PrimaryButton';
import Feedback from '../../components/Feedback';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';

const EMPTY = {
    full_name: '', email: '', phone: '', default_password: '',
    date_of_birth: '', gender: '', nationality: '', national_id: '',
    residential_address: '', emergency_contact_name: '',
    emergency_contact_relationship: '', emergency_contact_phone: '',
    previous_school: '', highest_qualification: '', profile_photo_data: '',
};

export default function StudentManagement({ adminFetch }) {
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [form, setForm] = useState(EMPTY);
    const [editingNumber, setEditingNumber] = useState('');
    const [showForm, setShowForm] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await adminFetch('/admin/students');
            setStudents(result.students || []);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [adminFetch]);

    useEffect(() => { load(); }, [load]);

    const pickPhoto = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true,
        });
        const asset = result.assets?.[0];
        if (result.canceled || !asset?.base64) return;
        const mime = asset.mimeType || 'image/jpeg';
        setForm((c) => ({ ...c, profile_photo_data: `data:${mime};base64,${asset.base64}` }));
    };

    const save = async () => {
        if (!form.full_name.trim() || !form.email.trim() || !form.phone.trim()) {
            setError('Name, email, and phone required.'); return;
        }
        if (!editingNumber && form.default_password.length < 8) {
            setError('Temporary password must be at least 8 characters.'); return;
        }
        setSaving(true); setError(''); setMessage('');
        try {
            if (editingNumber) {
                const { default_password, ...profile } = form;
                await adminFetch(`/admin/students/${encodeURIComponent(editingNumber)}/profile`, {
                    method: 'PATCH',
                    body: JSON.stringify(profile),
                });
                setMessage('Student profile updated.');
            } else {
                const result = await adminFetch('/admin/students', {
                    method: 'POST',
                    body: JSON.stringify(form),
                });
                setMessage(`Student created. Number: ${result.student_number}`);
            }
            setForm(EMPTY); setEditingNumber(''); setShowForm(false);
            await load();
        } catch (e) { setError(e.message); }
        finally { setSaving(false); }
    };

    const editStudent = async (student) => {
        setLoading(true);
        try {
            const result = await adminFetch(`/admin/students/${encodeURIComponent(student.student_number)}/profile`);
            const p = result.student || {};
            setForm({
                ...EMPTY,
                ...p,
                phone: p.phone_number || '',
                date_of_birth: p.date_of_birth ? String(p.date_of_birth).slice(0, 10) : '',
            });
            setEditingNumber(student.student_number);
            setShowForm(true);
            setError(''); setMessage('');
        } catch (e) { setError(e.message); }
        finally { setLoading(false); }
    };

    if (loading) return <LoadingScreen message="Loading students..." />;

    return (
        <View>
            {error ? <Feedback tone="error" text={error} /> : null}
            {message ? <Feedback tone="success" text={message} /> : null}

            <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>Students ({students.length})</Text>
                <TouchableOpacity onPress={() => { setShowForm(!showForm); setEditingNumber(''); setForm(EMPTY); }} accessibilityRole="button">
                    <Ionicons name={showForm ? 'close' : 'add-circle'} size={24} color="#176B64" />
                </TouchableOpacity>
            </View>

            {showForm ? (
                <View style={styles.formCard}>
                    <TouchableOpacity style={styles.photoPicker} onPress={pickPhoto} accessibilityRole="button">
                        {form.profile_photo_data ? (
                            <Image source={{ uri: form.profile_photo_data }} style={styles.photoPreview} />
                        ) : (
                            <View style={styles.photoPlaceholder}><Ionicons name="person-add-outline" size={22} color="#176B64" /></View>
                        )}
                        <Text style={styles.photoLabel}>{form.profile_photo_data ? 'Change photo' : 'Choose photo'}</Text>
                    </TouchableOpacity>

                    <Field label="Full name" value={form.full_name} onChangeText={(v) => setForm({ ...form, full_name: v })} placeholder="Student full name" />
                    <Field label="Email" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} placeholder="student@example.com" keyboardType="email-address" autoCapitalize="none" />
                    <Field label="Phone" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} placeholder="+256..." keyboardType="phone-pad" />
                    {!editingNumber ? (
                        <Field label="Temporary password" value={form.default_password} onChangeText={(v) => setForm({ ...form, default_password: v })} placeholder="At least 8 characters" secureTextEntry />
                    ) : null}
                    <Field label="Date of birth" value={form.date_of_birth} onChangeText={(v) => setForm({ ...form, date_of_birth: v })} placeholder="YYYY-MM-DD" />
                    <Field label="Nationality" value={form.nationality} onChangeText={(v) => setForm({ ...form, nationality: v })} placeholder="Ugandan" />
                    <Field label="National ID" value={form.national_id} onChangeText={(v) => setForm({ ...form, national_id: v })} placeholder="Optional" />
                    <Field label="Address" value={form.residential_address} onChangeText={(v) => setForm({ ...form, residential_address: v })} placeholder="District, town" multiline numberOfLines={2} />
                    <PrimaryButton label={saving ? 'Saving...' : editingNumber ? 'Save profile' : 'Create student'} onPress={save} loading={saving} disabled={saving} />
                </View>
            ) : null}

            {students.length === 0 ? (
                <EmptyState icon="people-outline" title="No students" message="Create the first student record." />
            ) : students.map((s) => (
                <TouchableOpacity key={s.student_number} style={styles.row} onPress={() => editStudent(s)} accessibilityRole="button">
                    <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{s.full_name}</Text>
                        <Text style={styles.meta}>{s.student_number} · {s.email}</Text>
                        <Text style={styles.meta}>{s.phone_number || 'No phone'}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={19} color="#64748B" />
                </TouchableOpacity>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sectionTitle: { color: '#142C39', fontSize: 15, fontWeight: '800' },
    formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 15, marginBottom: 14 },
    photoPicker: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderWidth: 1, borderColor: '#D3DEE1', borderRadius: 9, marginTop: 6, marginBottom: 6 },
    photoPreview: { width: 50, height: 50, borderRadius: 25 },
    photoPlaceholder: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#EAF4F1', alignItems: 'center', justifyContent: 'center' },
    photoLabel: { color: '#174451', fontSize: 13, fontWeight: '800' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, padding: 13, marginBottom: 8 },
    name: { color: '#142C39', fontSize: 14, fontWeight: '800' },
    meta: { color: '#61727A', fontSize: 11, marginTop: 4 },
});