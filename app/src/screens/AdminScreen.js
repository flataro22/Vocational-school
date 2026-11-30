import React, { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Switch,
    Image,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { API_BASE_URL } from '../config/api';
import SystemLogo from '../components/SystemLogo';

const EMPTY_STUDENT = {
    full_name: '',
    email: '',
    phone: '',
    default_password: '',
    date_of_birth: '',
    gender: '',
    nationality: '',
    national_id: '',
    residential_address: '',
    emergency_contact_name: '',
    emergency_contact_relationship: '',
    emergency_contact_phone: '',
    previous_school: '',
    highest_qualification: '',
    profile_photo_data: '',
};
const EMPTY_PROGRAM = {
    name: '',
    code: '',
    duration: '',
    fee: '',
    category: '',
    application_open_at: '',
    application_close_at: '',
};

export default function AdminScreen({ navigation }) {
    const [adminKey, setAdminKey] = useState('');
    const [authorized, setAuthorized] = useState(false);
    const [activeTab, setActiveTab] = useState('programs');
    const [programs, setPrograms] = useState([]);
    const [students, setStudents] = useState([]);
    const [editingStudentNumber, setEditingStudentNumber] = useState('');
    const [studentForm, setStudentForm] = useState(EMPTY_STUDENT);
    const [programForm, setProgramForm] = useState(EMPTY_PROGRAM);
    const [settings, setSettings] = useState({
        registration_open: false,
        enrollment_open: false,
        academic_year: '2026',
        academic_term: 'Semester 1',
    });
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const chooseStudentPhoto = async () => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.7,
                base64: true,
            });
            const asset = result.assets?.[0];
            if (result.canceled || !asset?.base64) return;
            const mimeType = asset.mimeType || 'image/jpeg';
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
                setError('Choose a JPEG, PNG, or WebP profile photo.');
                return;
            }
            const profilePhotoData = `data:${mimeType};base64,${asset.base64}`;
            const padding = (asset.base64.match(/=*$/) || [''])[0].length;
            const photoBytes = Math.floor(asset.base64.length * 3 / 4) - padding;
            if (photoBytes > 5 * 1024 * 1024) {
                setError('Choose a smaller profile photo (under 5 MB).');
                return;
            }
            setStudentForm((current) => ({ ...current, profile_photo_data: profilePhotoData }));
            setError('');
        } catch {
            Alert.alert('Photo unavailable', 'Could not load the selected profile photo.');
        }
    };

    const adminFetch = async (path, options = {}) => {
        const response = await fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                'x-admin-key': adminKey.trim(),
                ...options.headers,
            },
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Administrator request failed.');
        return data;
    };

    const loadStudents = async () => {
        const data = await adminFetch('/admin/students');
        setStudents(data.students || []);
    };

    const loadPrograms = async (isInitial = false) => {
        if (isInitial) setLoading(true);
        setError('');
        try {
            const data = await adminFetch('/admin/programs');
            setPrograms(data.programs || []);
            await loadStudents();
            await loadInstitutionSettings();
            setAuthorized(true);
            setMessage('Connected to the administrator tools.');
        } catch (requestError) {
            setAuthorized(false);
            setError(requestError.message || 'Could not verify administrator access.');
        } finally {
            if (isInitial) setLoading(false);
        }
    };

    const loadInstitutionSettings = async () => {
        const data = await adminFetch('/admin/settings');
        setSettings({
            registration_open: Boolean(data.registration_open),
            enrollment_open: Boolean(data.enrollment_open),
            academic_year: data.academic_year || '2026',
            academic_term: data.academic_term || 'Semester 1',
        });
    };

    const saveInstitutionSettings = async () => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const data = await adminFetch('/admin/settings', {
                method: 'PUT',
                body: JSON.stringify({
                    registration_open: settings.registration_open,
                    enrollment_open: settings.enrollment_open,
                    academic_year: settings.academic_year,
                    academic_term: settings.academic_term,
                }),
            });
            setSettings({
                registration_open: Boolean(data.registration_open),
                enrollment_open: Boolean(data.enrollment_open),
                academic_year: data.academic_year || settings.academic_year,
                academic_term: data.academic_term || settings.academic_term,
            });
            setMessage(data.message || 'Institution settings saved.');
        } catch (requestError) {
            setError(requestError.message || 'Could not update institution settings.');
        } finally {
            setSaving(false);
        }
    };

    const createStudent = async () => {
        if (!studentForm.full_name.trim() || !studentForm.email.trim() || !studentForm.phone.trim() || !studentForm.default_password) {
            setError('Complete each student field before creating the account.');
            return;
        }
        if (studentForm.default_password.length < 8) {
            setError('The temporary password must be at least 8 characters.');
            return;
        }

        setSaving(true);
        setError('');
        setMessage('');
        try {
            const data = await adminFetch('/admin/students', {
                method: 'POST',
                body: JSON.stringify(studentForm),
            });
            setMessage(`Student created. Student number: ${data.student_number}. Temporary password: ${studentForm.default_password}`);
            setStudentForm(EMPTY_STUDENT);
            await loadStudents();
        } catch (requestError) {
            setError(requestError.message || 'Could not create student account.');
        } finally {
            setSaving(false);
        }
    };

    const saveStudentProfile = async () => {
        if (!studentForm.full_name.trim() || !studentForm.email.trim() || !studentForm.phone.trim()) {
            setError('Full name, email address, and phone number are required.');
            return;
        }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const { default_password, ...profile } = studentForm;
            const data = await adminFetch(`/admin/students/${encodeURIComponent(editingStudentNumber)}/profile`, {
                method: 'PATCH',
                body: JSON.stringify(profile),
            });
            setMessage(data.message || 'Student profile updated.');
            setStudentForm(EMPTY_STUDENT);
            setEditingStudentNumber('');
            setActiveTab('students');
            await loadStudents();
        } catch (requestError) {
            setError(requestError.message || 'Could not update student profile.');
        } finally {
            setSaving(false);
        }
    };

    const editStudent = async (student) => {
        setLoading(true);
        setError('');
        try {
            const data = await adminFetch(`/admin/students/${encodeURIComponent(student.student_number)}/profile`);
            const profile = data.student;
            setEditingStudentNumber(profile.student_number);
            setStudentForm({
                ...EMPTY_STUDENT,
                ...profile,
                phone: profile.phone_number || '',
                date_of_birth: profile.date_of_birth ? String(profile.date_of_birth).slice(0, 10) : '',
            });
            setActiveTab('add-student');
            setMessage('');
        } catch (requestError) {
            setError(requestError.message || 'Could not load student profile.');
        } finally {
            setLoading(false);
        }
    };

    const createProgram = async () => {
        const requiredFields = ['name', 'code', 'duration', 'fee', 'category'];
        if (requiredFields.some((field) => !programForm[field].trim())) {
            setError('Complete programme name, code, duration, fee, and category.');
            return;
        }

        setSaving(true);
        setError('');
        setMessage('');
        try {
            const data = await adminFetch('/admin/programs', {
                method: 'POST',
                body: JSON.stringify({
                    ...programForm,
                    duration: Number.parseInt(programForm.duration, 10),
                    application_open_at: programForm.application_open_at.trim() || null,
                    application_close_at: programForm.application_close_at.trim() || null,
                }),
            });
            setMessage(`${data.message}. Programme ID: ${data.id}.`);
            setProgramForm(EMPTY_PROGRAM);
            await loadPrograms();
        } catch (requestError) {
            setError(requestError.message || 'Could not create programme.');
        } finally {
            setSaving(false);
        }
    };

    const updatePublication = async (program, isPublished) => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const formatDate = (value) => value ? String(value).replace('T', ' ').slice(0, 19) : null;
            await adminFetch(`/admin/programs/${program.id}/publication`, {
                method: 'PATCH',
                body: JSON.stringify({
                    is_published: isPublished,
                    application_open_at: formatDate(program.application_open_at),
                    application_close_at: formatDate(program.application_close_at),
                }),
            });
            setPrograms((current) => current.map((item) => (
                item.id === program.id ? { ...item, is_published: isPublished } : item
            )));
            setMessage(`${program.name} is ${isPublished ? 'published' : 'unpublished'}.`);
        } catch (requestError) {
            setError(requestError.message || 'Could not update programme publication.');
        } finally {
            setSaving(false);
        }
    };

    const disconnect = () => {
        setAdminKey('');
        setAuthorized(false);
        setPrograms([]);
        setStudents([]);
        setEditingStudentNumber('');
        setStudentForm(EMPTY_STUDENT);
        setMessage('');
        setError('');
    };

    return (
        <LinearGradient colors={['#F4F7F8', '#FFFFFF']} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.safeArea}>
                    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                        <View style={styles.header}>
                            <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                                <Ionicons name="arrow-back" size={24} color="#174451" />
                            </TouchableOpacity>
                            <View style={styles.brandRow}>
                                <SystemLogo size={40} />
                                <View>
                                    <Text style={styles.kicker}>RESTRICTED ACCESS</Text>
                                    <Text style={styles.title}>Admin tools</Text>
                                </View>
                            </View>
                        </View>

                        {!authorized ? (
                            <View style={styles.panel}>
                                <View style={styles.panelIcon}><Ionicons name="shield-checkmark-outline" size={23} color="#A16207" /></View>
                                <Text style={styles.panelTitle}>Administrator sign-in</Text>
                                <Text style={styles.bodyText}>Enter the 16-digit administrator key configured on the backend. The key stays in memory and is cleared when you leave this screen.</Text>
                                <Field
                                    label="Administrator key"
                                    value={adminKey}
                                    onChangeText={(value) => setAdminKey(value.replace(/\D/g, '').slice(0, 16))}
                                    placeholder="16-digit key"
                                    keyboardType="number-pad"
                                    maxLength={16}
                                    secureTextEntry
                                />
                                {error ? <Feedback tone="error" text={error} /> : null}
                                <PrimaryButton label={loading ? 'Checking key...' : 'Open admin tools'} onPress={() => loadPrograms(true)} disabled={loading || adminKey.length !== 16} />
                            </View>
                        ) : (
                            <>
                                <View style={styles.connectionBar}>
                                    <View style={styles.connectionCopy}>
                                        <View style={styles.connectedDot} />
                                        <Text style={styles.connectionText}>Administrator tools connected</Text>
                                    </View>
                                    <TouchableOpacity onPress={disconnect} accessibilityRole="button">
                                        <Text style={styles.disconnectText}>Disconnect</Text>
                                    </TouchableOpacity>
                                </View>

                                <View style={styles.tabs}>
                                    <Tab label="Programmes" active={activeTab === 'programs'} onPress={() => { setActiveTab('programs'); setError(''); setMessage(''); }} />
                                    <Tab label="Add programme" active={activeTab === 'add-program'} onPress={() => { setActiveTab('add-program'); setError(''); setMessage(''); }} />
                                    <Tab label="Students" active={activeTab === 'students'} onPress={() => { setActiveTab('students'); setError(''); setMessage(''); }} />
                                    <Tab label="Settings" active={activeTab === 'settings'} onPress={() => { setActiveTab('settings'); setError(''); setMessage(''); }} />
                                </View>

                                {activeTab === 'settings' ? (
                                    <View style={styles.panel}>
                                        <Text style={styles.sectionTitle}>Institution enrollment settings</Text>
                                        <Text style={styles.bodyText}>Control whether students can view program registration and whether enrollment is open for the current intake.</Text>

                                        <View style={styles.settingRow}>
                                            <View style={styles.settingTextWrap}>
                                                <Text style={styles.settingLabel}>Registration open</Text>
                                                <Text style={styles.settingHint}>Students can browse the catalog and submit applications.</Text>
                                            </View>
                                            <Switch
                                                value={settings.registration_open}
                                                onValueChange={(value) => setSettings((current) => ({ ...current, registration_open: value }))}
                                                trackColor={{ false: '#CBD5D8', true: '#87B8A9' }}
                                                thumbColor={settings.registration_open ? '#176B64' : '#FFFFFF'}
                                            />
                                        </View>

                                        <View style={styles.settingRow}>
                                            <View style={styles.settingTextWrap}>
                                                <Text style={styles.settingLabel}>Enrollment open</Text>
                                                <Text style={styles.settingHint}>Students can see enrollment status and the active intake.</Text>
                                            </View>
                                            <Switch
                                                value={settings.enrollment_open}
                                                onValueChange={(value) => setSettings((current) => ({ ...current, enrollment_open: value }))}
                                                trackColor={{ false: '#CBD5D8', true: '#87B8A9' }}
                                                thumbColor={settings.enrollment_open ? '#176B64' : '#FFFFFF'}
                                            />
                                        </View>

                                        <Field label="Academic year" value={settings.academic_year} onChangeText={(value) => setSettings((current) => ({ ...current, academic_year: value }))} placeholder="2026" />
                                        <Field label="Academic term" value={settings.academic_term} onChangeText={(value) => setSettings((current) => ({ ...current, academic_term: value }))} placeholder="Semester 1" />

                                        <PrimaryButton label={saving ? 'Saving settings...' : 'Save institution settings'} onPress={saveInstitutionSettings} disabled={saving} />
                                    </View>
                                ) : null}

                                {activeTab === 'programs' ? (
                                    <View>
                                        <View style={styles.listHeader}>
                                            <View>
                                                <Text style={styles.sectionTitle}>Programme publication</Text>
                                                <Text style={styles.bodyText}>Published programmes appear in the student catalogue.</Text>
                                            </View>
                                            <TouchableOpacity onPress={() => loadPrograms(true)} disabled={loading} accessibilityRole="button" accessibilityLabel="Refresh programme list">
                                                <Ionicons name="refresh-outline" size={21} color="#176B64" />
                                            </TouchableOpacity>
                                        </View>
                                        {programs.length ? programs.map((program) => (
                                            <View style={styles.programRow} key={String(program.id)}>
                                                <View style={styles.programCopy}>
                                                    <Text style={styles.programName}>{program.name}</Text>
                                                    <Text style={styles.programMeta}>{program.code} · {program.category} · {program.duration} months</Text>
                                                    <Text style={styles.programFee}>{program.fee}</Text>
                                                </View>
                                                <View style={styles.publishControl}>
                                                    <Text style={[styles.publishLabel, program.is_published ? styles.published : styles.unpublished]}>
                                                        {program.is_published ? 'Published' : 'Draft'}
                                                    </Text>
                                                    <Switch
                                                        value={Boolean(program.is_published)}
                                                        onValueChange={(value) => updatePublication(program, value)}
                                                        disabled={saving}
                                                        trackColor={{ false: '#CBD5D8', true: '#87B8A9' }}
                                                        thumbColor={program.is_published ? '#176B64' : '#FFFFFF'}
                                                        accessibilityLabel={`${program.is_published ? 'Unpublish' : 'Publish'} ${program.name}`}
                                                    />
                                                </View>
                                            </View>
                                        )) : (
                                            <View style={styles.emptyState}>
                                                <Ionicons name="albums-outline" size={30} color="#A16207" />
                                                <Text style={styles.emptyTitle}>No programmes found</Text>
                                                <Text style={styles.bodyText}>Add a programme to start testing publication settings.</Text>
                                            </View>
                                        )}
                                    </View>
                                ) : null}

                                {activeTab === 'add-program' ? (
                                    <View style={styles.panel}>
                                        <Text style={styles.sectionTitle}>Create a programme</Text>
                                        <Text style={styles.bodyText}>New programmes start as drafts. Publish them from the Programmes tab.</Text>
                                        <Field label="Programme name" value={programForm.name} onChangeText={(value) => setProgramForm({ ...programForm, name: value })} placeholder="Electrical Installation" />
                                        <View style={styles.fieldRow}>
                                            <Field label="Programme code" value={programForm.code} onChangeText={(value) => setProgramForm({ ...programForm, code: value })} placeholder="VET-ELEC" autoCapitalize="characters" />
                                            <Field label="Duration (months)" value={programForm.duration} onChangeText={(value) => setProgramForm({ ...programForm, duration: value.replace(/\D/g, '') })} placeholder="9" keyboardType="number-pad" />
                                        </View>
                                        <View style={styles.fieldRow}>
                                            <Field label="Published tuition fee" value={programForm.fee} onChangeText={(value) => setProgramForm({ ...programForm, fee: value })} placeholder="UGX 950,000" />
                                            <Field label="Category" value={programForm.category} onChangeText={(value) => setProgramForm({ ...programForm, category: value })} placeholder="Engineering" />
                                        </View>
                                        <Field label="Applications open (optional)" value={programForm.application_open_at} onChangeText={(value) => setProgramForm({ ...programForm, application_open_at: value })} placeholder="2026-10-01 08:00:00" />
                                        <Field label="Applications close (optional)" value={programForm.application_close_at} onChangeText={(value) => setProgramForm({ ...programForm, application_close_at: value })} placeholder="2026-12-15 23:59:59" />
                                        <PrimaryButton label={saving ? 'Creating programme...' : 'Create draft'} onPress={createProgram} disabled={saving} />
                                    </View>
                                ) : null}

                                {activeTab === 'students' ? (
                                    <View>
                                        <View style={styles.listHeader}>
                                            <View>
                                                <Text style={styles.sectionTitle}>Student directory</Text>
                                                <Text style={styles.bodyText}>Manage student records and office-assigned profile photos.</Text>
                                            </View>
                                            <TouchableOpacity onPress={() => loadStudents().catch((requestError) => setError(requestError.message))} accessibilityRole="button" accessibilityLabel="Refresh student directory">
                                                <Ionicons name="refresh-outline" size={21} color="#176B64" />
                                            </TouchableOpacity>
                                        </View>
                                        <PrimaryButton
                                            label="Add new student"
                                            onPress={() => { setEditingStudentNumber(''); setStudentForm(EMPTY_STUDENT); setActiveTab('add-student'); setError(''); setMessage(''); }}
                                        />
                                        {students.length ? students.map((student) => (
                                            <TouchableOpacity
                                                key={student.student_number}
                                                style={styles.studentRow}
                                                onPress={() => editStudent(student)}
                                                accessibilityRole="button"
                                                accessibilityLabel={`Edit ${student.full_name}`}
                                            >
                                                <View style={styles.studentRowCopy}>
                                                    <Text style={styles.programName}>{student.full_name}</Text>
                                                    <Text style={styles.programMeta}>{student.student_number} · {student.email}</Text>
                                                    <Text style={styles.programMeta}>{student.phone_number || 'No phone number'}</Text>
                                                </View>
                                                <Ionicons name="chevron-forward" size={20} color="#61727A" />
                                            </TouchableOpacity>
                                        )) : (
                                            <View style={styles.emptyState}>
                                                <Ionicons name="people-outline" size={30} color="#A16207" />
                                                <Text style={styles.emptyTitle}>No students found</Text>
                                                <Text style={styles.bodyText}>Create the first student record for this institution.</Text>
                                            </View>
                                        )}
                                    </View>
                                ) : null}

                                {activeTab === 'add-student' ? (
                                    <View style={styles.panel}>
                                        <TouchableOpacity style={styles.backToDirectory} onPress={() => { setActiveTab('students'); setEditingStudentNumber(''); setStudentForm(EMPTY_STUDENT); }} accessibilityRole="button">
                                            <Ionicons name="arrow-back" size={17} color="#176B64" />
                                            <Text style={styles.backToDirectoryText}>Student directory</Text>
                                        </TouchableOpacity>
                                        <Text style={styles.sectionTitle}>{editingStudentNumber ? 'Edit student record' : 'Create a student account'}</Text>
                                        <Text style={styles.bodyText}>{editingStudentNumber ? `Student number: ${editingStudentNumber}.` : 'A student number is generated automatically. Profile details and the photo are set by the student office.'}</Text>
                                        <Text style={styles.formSection}>PROFILE PHOTO</Text>
                                        <TouchableOpacity style={styles.photoPicker} onPress={chooseStudentPhoto} accessibilityRole="button" accessibilityLabel="Choose student profile photo">
                                            {studentForm.profile_photo_data ? (
                                                <Image source={{ uri: studentForm.profile_photo_data }} style={styles.photoPreview} />
                                            ) : (
                                                <View style={styles.photoPlaceholder}><Ionicons name="person-add-outline" size={24} color="#176B64" /></View>
                                            )}
                                            <View style={styles.photoCopy}>
                                                <Text style={styles.photoTitle}>{studentForm.profile_photo_data ? 'Change photo' : 'Choose photo'}</Text>
                                                <Text style={styles.photoHint}>JPEG, PNG, or WebP, under 5 MB</Text>
                                            </View>
                                            <Ionicons name="image-outline" size={20} color="#61727A" />
                                        </TouchableOpacity>

                                        <Text style={styles.formSection}>PERSONAL DETAILS</Text>
                                        <Field label="Full name" value={studentForm.full_name} onChangeText={(value) => setStudentForm({ ...studentForm, full_name: value })} placeholder="Student full name" />
                                        <View style={styles.fieldRow}>
                                            <Field label="Date of birth" value={studentForm.date_of_birth} onChangeText={(value) => setStudentForm({ ...studentForm, date_of_birth: value })} placeholder="YYYY-MM-DD" />
                                            <Field label="Nationality" value={studentForm.nationality} onChangeText={(value) => setStudentForm({ ...studentForm, nationality: value })} placeholder="Ugandan" />
                                        </View>
                                        <View style={styles.field}>
                                            <Text style={styles.fieldLabel}>Gender</Text>
                                            <View style={styles.optionRow}>
                                                {['Female', 'Male', 'Non-binary', 'Prefer not to say'].map((option) => (
                                                    <TouchableOpacity
                                                        key={option}
                                                        style={[styles.optionButton, studentForm.gender === option && styles.optionButtonActive]}
                                                        onPress={() => setStudentForm({ ...studentForm, gender: studentForm.gender === option ? '' : option })}
                                                        accessibilityRole="button"
                                                        accessibilityState={{ selected: studentForm.gender === option }}
                                                    >
                                                        <Text style={[styles.optionText, studentForm.gender === option && styles.optionTextActive]}>{option}</Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                        </View>
                                        <Field label="National ID (optional)" value={studentForm.national_id} onChangeText={(value) => setStudentForm({ ...studentForm, national_id: value })} placeholder="National identification number" />
                                        <Field label="Residential address" value={studentForm.residential_address} onChangeText={(value) => setStudentForm({ ...studentForm, residential_address: value })} placeholder="District, town, street" multiline numberOfLines={3} />

                                        <Text style={styles.formSection}>CONTACT & EMERGENCY CONTACT</Text>
                                        <Field label="Email address" value={studentForm.email} onChangeText={(value) => setStudentForm({ ...studentForm, email: value })} placeholder="student@example.com" keyboardType="email-address" autoCapitalize="none" />
                                        <Field label="Phone number" value={studentForm.phone} onChangeText={(value) => setStudentForm({ ...studentForm, phone: value })} placeholder="+256..." keyboardType="phone-pad" />
                                        <Field label="Emergency contact name" value={studentForm.emergency_contact_name} onChangeText={(value) => setStudentForm({ ...studentForm, emergency_contact_name: value })} placeholder="Full name" />
                                        <View style={styles.fieldRow}>
                                            <Field label="Relationship" value={studentForm.emergency_contact_relationship} onChangeText={(value) => setStudentForm({ ...studentForm, emergency_contact_relationship: value })} placeholder="Parent, guardian..." />
                                            <Field label="Emergency phone" value={studentForm.emergency_contact_phone} onChangeText={(value) => setStudentForm({ ...studentForm, emergency_contact_phone: value })} placeholder="+256..." keyboardType="phone-pad" />
                                        </View>

                                        <Text style={styles.formSection}>EDUCATION</Text>
                                        <Field label="Previous school" value={studentForm.previous_school} onChangeText={(value) => setStudentForm({ ...studentForm, previous_school: value })} placeholder="School or institution" />
                                        <Field label="Highest qualification" value={studentForm.highest_qualification} onChangeText={(value) => setStudentForm({ ...studentForm, highest_qualification: value })} placeholder="UCE, UACE, certificate..." />

                                        {!editingStudentNumber ? (
                                            <>
                                                <Text style={styles.formSection}>ACCOUNT ACCESS</Text>
                                                <Field label="Temporary password" value={studentForm.default_password} onChangeText={(value) => setStudentForm({ ...studentForm, default_password: value })} placeholder="At least 8 characters" secureTextEntry />
                                                <Text style={styles.bodyText}>Share the generated student number and temporary password with the student. They will be asked to set a new password.</Text>
                                            </>
                                        ) : null}
                                        <PrimaryButton
                                            label={saving ? 'Saving student...' : editingStudentNumber ? 'Save student profile' : 'Create student account'}
                                            onPress={editingStudentNumber ? saveStudentProfile : createStudent}
                                            disabled={saving}
                                        />
                                    </View>
                                ) : null}
                            </>
                        )}

                        {error && authorized ? <Feedback tone="error" text={error} /> : null}
                        {message ? <Feedback tone="success" text={message} /> : null}
                        {saving ? <ActivityIndicator color="#176B64" style={styles.savingIndicator} /> : null}
                        <Text style={styles.securityNote}>Use over a trusted development network only. This admin-key flow is for testing, not production deployment.</Text>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </LinearGradient>
    );
}

function Field({ label, value, onChangeText, placeholder, multiline, style: inputStyle, ...inputProps }) {
    return (
        <View style={styles.field}>
            <Text style={styles.fieldLabel}>{label}</Text>
            <TextInput
                {...inputProps}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor="#829197"
                style={[styles.input, multiline && styles.multilineInput, inputStyle]}
                multiline={multiline}
            />
        </View>
    );
}

function PrimaryButton({ label, onPress, disabled }) {
    return (
        <TouchableOpacity style={[styles.primaryButton, disabled && styles.buttonDisabled]} onPress={onPress} disabled={disabled} accessibilityRole="button">
            <Text style={styles.primaryButtonText}>{label}</Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </TouchableOpacity>
    );
}

function Tab({ label, active, onPress }) {
    return (
        <TouchableOpacity style={[styles.tab, active && styles.activeTab]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }}>
            <Text style={[styles.tabText, active && styles.activeTabText]}>{label}</Text>
        </TouchableOpacity>
    );
}

function Feedback({ tone, text }) {
    const isError = tone === 'error';
    return (
        <View style={[styles.feedback, isError ? styles.errorFeedback : styles.successFeedback]}>
            <Ionicons name={isError ? 'alert-circle-outline' : 'checkmark-circle-outline'} size={19} color={isError ? '#A14336' : '#176B64'} />
            <Text style={[styles.feedbackText, isError ? styles.errorText : styles.successText]}>{text}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 17, marginBottom: 24 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    kicker: { color: '#A16207', fontSize: 10, fontWeight: '800' },
    title: { color: '#142C39', fontSize: 21, fontWeight: '800', marginTop: 3 },
    panel: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 12, padding: 18, marginBottom: 16 },
    panelIcon: { width: 42, height: 42, borderRadius: 11, backgroundColor: '#F7F0E0', alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
    panelTitle: { color: '#142C39', fontSize: 18, fontWeight: '800' },
    sectionTitle: { color: '#142C39', fontSize: 17, fontWeight: '800' },
    bodyText: { color: '#61727A', fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 12 },
    formSection: { color: '#A16207', fontSize: 10, fontWeight: '800', marginTop: 20 },
    field: { flex: 1, marginTop: 11 },
    fieldLabel: { color: '#334B55', fontSize: 12, fontWeight: '700', marginBottom: 6 },
    input: { minHeight: 48, borderWidth: 1, borderColor: '#D3DEE1', borderRadius: 9, paddingHorizontal: 12, color: '#142C39', fontSize: 14, backgroundColor: '#FFFFFF' },
    fieldRow: { flexDirection: 'row', gap: 10 },
    multilineInput: { minHeight: 78, textAlignVertical: 'top', paddingTop: 11 },
    optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    optionButton: { borderWidth: 1, borderColor: '#D3DEE1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, backgroundColor: '#FFFFFF' },
    optionButtonActive: { borderColor: '#176B64', backgroundColor: '#EAF4F1' },
    optionText: { color: '#61727A', fontSize: 11, fontWeight: '700' },
    optionTextActive: { color: '#176B64' },
    photoPicker: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#D3DEE1', borderRadius: 9, padding: 10, marginTop: 10 },
    photoPreview: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#E7ECEE' },
    photoPlaceholder: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#EAF4F1', alignItems: 'center', justifyContent: 'center' },
    photoCopy: { flex: 1 },
    photoTitle: { color: '#174451', fontSize: 13, fontWeight: '800' },
    photoHint: { color: '#61727A', fontSize: 10, marginTop: 3 },
    primaryButton: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: '#176B64', borderRadius: 9, paddingHorizontal: 15, marginTop: 18 },
    buttonDisabled: { opacity: 0.55 },
    primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    tabs: { flexDirection: 'row', backgroundColor: '#E8EFF0', borderRadius: 9, padding: 3, marginBottom: 19 },
    tab: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 7, paddingHorizontal: 3 },
    activeTab: { backgroundColor: '#FFFFFF', elevation: 1 },
    tabText: { color: '#61727A', fontSize: 11, fontWeight: '700', textAlign: 'center' },
    activeTabText: { color: '#174451' },
    connectionBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingHorizontal: 2 },
    connectionCopy: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    connectedDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#24836F' },
    connectionText: { color: '#315B56', fontSize: 12, fontWeight: '700' },
    disconnectText: { color: '#A14336', fontSize: 12, fontWeight: '700' },
    listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 },
    studentRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 9, padding: 13, marginTop: 9 },
    studentRowCopy: { flex: 1 },
    backToDirectory: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, paddingVertical: 5, marginBottom: 12 },
    backToDirectoryText: { color: '#176B64', fontSize: 12, fontWeight: '700' },
    settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EEF2F3' },
    settingTextWrap: { flex: 1 },
    settingLabel: { color: '#142C39', fontSize: 13, fontWeight: '800' },
    settingHint: { color: '#61727A', fontSize: 11, lineHeight: 16, marginTop: 3 },
    programRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 96, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, padding: 13, marginBottom: 9 },
    programCopy: { flex: 1 },
    programName: { color: '#142C39', fontSize: 14, fontWeight: '800' },
    programMeta: { color: '#61727A', fontSize: 11, marginTop: 5 },
    programFee: { color: '#176B64', fontSize: 12, fontWeight: '700', marginTop: 5 },
    publishControl: { alignItems: 'center', minWidth: 78 },
    publishLabel: { fontSize: 10, fontWeight: '800' },
    published: { color: '#176B64' },
    unpublished: { color: '#829197' },
    emptyState: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E8', borderRadius: 10, padding: 24, marginTop: 10 },
    emptyTitle: { color: '#142C39', fontSize: 15, fontWeight: '800', marginTop: 11 },
    feedback: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 12, borderRadius: 9, marginTop: 12 },
    errorFeedback: { backgroundColor: '#FAECEA' },
    successFeedback: { backgroundColor: '#EAF4F1' },
    feedbackText: { flex: 1, fontSize: 12, lineHeight: 18 },
    errorText: { color: '#81372E' },
    successText: { color: '#315B56' },
    savingIndicator: { marginTop: 12 },
    securityNote: { color: '#829197', fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 20 },
});