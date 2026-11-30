// src/screens/student/LoginScreen.js
import React, { useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { api, setAuthToken } from '../../utils/api';
import SystemLogo from '../../components/SystemLogo';

export default function LoginScreen({ navigation }) {
    const [studentNumber, setStudentNumber] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleLogin = async () => {
        if (!studentNumber || !password) {
            Alert.alert('Missing fields', 'Enter your student number and password.');
            return;
        }
        setLoading(true);
        try {
            const data = await api.post('/login', {
                student_number: studentNumber.trim(),
                password,
            });
            if (data.is_authenticated) {
                setAuthToken(data.token || null);
                navigation.replace('Dashboard', {
                    user_id: data.user_id,
                    full_name: data.full_name,
                    student_number: studentNumber.trim(),
                });
            } else {
                Alert.alert('Login failed', 'Invalid credentials.');
            }
        } catch (e) {
            Alert.alert('Login failed', e.message || 'Could not sign in.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <LinearGradient colors={['#FFFFFF', '#F8FAFC', '#FFFFFF']} style={styles.container}>
            <SafeAreaView style={{ flex: 1 }}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
                    <View style={styles.contentContainer}>
                        <Animated.View entering={FadeInUp.delay(100).duration(800)}>
                            <SystemLogo size={88} style={styles.authLogo} />
                            <Text style={styles.title}>Vocational Portal</Text>
                            <Text style={styles.subtitle}>Registration & Enrollment System</Text>
                        </Animated.View>

                        <Animated.View entering={FadeInDown.delay(300).duration(800)}>
                            <View style={styles.formCard}>
                                <Text style={styles.sectionLabel}>SIGN IN TO YOUR ACCOUNT</Text>
                                <Text style={styles.fieldLabel}>Student number</Text>
                                <View style={styles.inputContainer}>
                                    <Ionicons name="id-card-outline" size={20} color="#64748B" style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="e.g. VET-2026-0001"
                                        placeholderTextColor="#94A3B8"
                                        autoCapitalize="characters"
                                        autoCorrect={false}
                                        value={studentNumber}
                                        onChangeText={setStudentNumber}
                                    />
                                </View>

                                <Text style={styles.fieldLabel}>Password</Text>
                                <View style={styles.inputContainer}>
                                    <Ionicons name="lock-closed-outline" size={20} color="#64748B" style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Password"
                                        placeholderTextColor="#94A3B8"
                                        secureTextEntry={!showPassword}
                                        value={password}
                                        onChangeText={setPassword}
                                    />
                                    <TouchableOpacity style={styles.passwordToggle} onPress={() => setShowPassword(!showPassword)} hitSlop={8}>
                                        <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={22} color={showPassword ? '#2563EB' : '#64748B'} />
                                    </TouchableOpacity>
                                </View>

                                <TouchableOpacity style={styles.forgotBtn} onPress={() => navigation.navigate('ResetPassword')}>
                                    <Text style={styles.forgotText}>Forgot password?</Text>
                                </TouchableOpacity>

                                <TouchableOpacity activeOpacity={0.85} onPress={handleLogin} disabled={loading}>
                                    <LinearGradient colors={['#D4A72C', '#B7791F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.glowButton}>
                                        <Text style={styles.buttonText}>{loading ? 'Authenticating...' : 'Sign in'}</Text>
                                    </LinearGradient>
                                </TouchableOpacity>

                                <Text style={styles.loginNote}>
                                    Your student number and initial password are provided by the administrator after enrollment.
                                </Text>
                                <TouchableOpacity style={styles.adminLink} onPress={() => navigation.navigate('Admin')}>
                                    <Ionicons name="shield-checkmark-outline" size={16} color="#176B64" />
                                    <Text style={styles.adminLinkText}>Administrator tools</Text>
                                </TouchableOpacity>
                            </View>
                        </Animated.View>
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    keyboardView: { flex: 1, paddingHorizontal: 24 },
    contentContainer: { flex: 1, justifyContent: 'center' },
    formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderTopWidth: 4, borderTopColor: '#C58B18', borderRadius: 20, padding: 20 },
    sectionLabel: { color: '#A16207', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 16 },
    fieldLabel: { color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, marginTop: 4 },
    authLogo: { marginBottom: 16 },
    title: { fontSize: 30, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
    subtitle: { fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 6, marginBottom: 32 },
    inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16, paddingHorizontal: 16, marginBottom: 12, height: 58 },
    inputIcon: { marginRight: 12 },
    input: { flex: 1, color: '#0F172A', fontSize: 16 },
    passwordToggle: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
    forgotBtn: { alignSelf: 'flex-end', marginBottom: 22 },
    forgotText: { color: '#2563EB', fontSize: 14, fontWeight: '600' },
    glowButton: { height: 58, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
    loginNote: { color: '#64748B', fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 16 },
    adminLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 15, paddingVertical: 8 },
    adminLinkText: { color: '#176B64', fontSize: 13, fontWeight: '700' },
});