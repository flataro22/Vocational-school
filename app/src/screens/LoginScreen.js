// src/screens/LoginScreen.js
import React, { useEffect, useState } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    Alert,
    SafeAreaView,
    KeyboardAvoidingView,
    Platform,
    Switch,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE_URL } from '../config/api';
import SystemLogo from '../components/SystemLogo';
import { buildDemoDashboard } from '../utils/mockPortalData';

const SAVED_LOGIN_KEY = 'vocational.portal.savedLogin';

export default function LoginScreen({ navigation }) {
    const [studentNumber, setStudentNumber] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(true);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const loadSavedLogin = async () => {
            try {
                const stored = await AsyncStorage.getItem(SAVED_LOGIN_KEY);
                if (!stored) return;
                const parsed = JSON.parse(stored);
                if (parsed?.studentNumber) {
                    setStudentNumber(parsed.studentNumber);
                    setPassword(parsed.password || '');
                    setRememberMe(true);
                }
            } catch (error) {
                console.log('Could not restore saved login.', error);
            }
        };

        loadSavedLogin();
    }, []);

    const persistLogin = async (shouldRemember) => {
        try {
            if (!shouldRemember || !studentNumber.trim()) {
                await AsyncStorage.removeItem(SAVED_LOGIN_KEY);
                return;
            }
            await AsyncStorage.setItem(
                SAVED_LOGIN_KEY,
                JSON.stringify({ studentNumber: studentNumber.trim(), password })
            );
        } catch (error) {
            console.log('Could not save login.', error);
        }
    };

    const handleLogin = async () => {
        if (!studentNumber || !password) {
            Alert.alert('Missing Fields', 'Please enter your student number and password.');
            return;
        }

        const normalizedStudentNumber = studentNumber.trim();
        const isDemoLogin = normalizedStudentNumber.toLowerCase() === 'demo' && password === 'demo123';

        if (isDemoLogin) {
            await persistLogin(rememberMe);
            const dashboardData = buildDemoDashboard();
            navigation.replace('Dashboard', {
                user_id: dashboardData.student.user_id,
                full_name: dashboardData.student.full_name,
                student_number: dashboardData.student.student_number,
            });
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ student_number: normalizedStudentNumber, password }),
            });

            const data = await response.json();

            if (response.ok && data.is_authenticated) {
                await persistLogin(rememberMe);
                navigation.replace('Dashboard', {
                    user_id: data.user_id,
                    full_name: data.full_name,
                    student_number: normalizedStudentNumber,
                });
            } else {
                Alert.alert('Login Failed', 'Invalid credentials provided.');
            }
        } catch (error) {
            Alert.alert(
                'Demo mode active',
                'The backend is offline. Use student number "demo" and password "demo123" to continue in the built-in demo system.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <LinearGradient colors={['#FFFFFF', '#F8FAFC', '#FFFFFF']} style={styles.container}>
            <SafeAreaView style={{ flex: 1 }}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.keyboardView}
                >
                    <View style={styles.contentContainer}>
                        {/* Header / Branding Animation */}
                        <Animated.View entering={FadeInUp.delay(100).duration(800)}>
                            <SystemLogo size={88} style={styles.authLogo} />
                            <Text style={styles.title}>Vocational Portal</Text>
                            <Text style={styles.subtitle}>Admission & Training System</Text>
                        </Animated.View>

                        {/* Inputs Container */}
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
                                        autoComplete="username"
                                        importantForAutofill="yes"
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
                                        autoComplete="current-password"
                                        importantForAutofill="yes"
                                        value={password}
                                        onChangeText={setPassword}
                                    />
                                    <TouchableOpacity
                                        style={styles.passwordToggle}
                                        onPress={() => setShowPassword(!showPassword)}
                                        accessibilityRole="button"
                                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                                        hitSlop={8}
                                    >
                                        <Ionicons
                                            name={showPassword ? 'eye-off' : 'eye'}
                                            size={22}
                                            color={showPassword ? '#2563EB' : '#64748B'}
                                        />
                                    </TouchableOpacity>
                                </View>

                                <View style={styles.optionsRow}>
                                    <View style={styles.rememberRow}>
                                        <Switch
                                            value={rememberMe}
                                            onValueChange={setRememberMe}
                                            trackColor={{ false: '#CBD5E1', true: '#B7791F' }}
                                            thumbColor="#FFFFFF"
                                        />
                                        <Text style={styles.rememberText}>Remember me</Text>
                                    </View>
                                    <TouchableOpacity
                                        style={styles.forgotBtn}
                                        onPress={() => navigation.navigate('ResetPassword')}
                                    >
                                        <Text style={styles.forgotText}>Forgot Password?</Text>
                                    </TouchableOpacity>
                                </View>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={handleLogin}
                                    disabled={loading}
                                >
                                    <LinearGradient
                                        colors={['#D4A72C', '#B7791F']}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 0 }}
                                        style={styles.glowButton}
                                    >
                                        <Text style={styles.buttonText}>
                                            {loading ? 'Authenticating...' : 'Sign In'}
                                        </Text>
                                    </LinearGradient>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.registerLink}
                                    onPress={() => navigation.navigate('Register')}
                                    accessibilityRole="button"
                                >
                                    <Text style={styles.registerText}>
                                        Need an account? <Text style={styles.highlightText}>Create one</Text>
                                    </Text>
                                </TouchableOpacity>

                                <Text style={styles.loginNote}>Your student number and initial password are provided by the administrator.</Text>
                                <TouchableOpacity
                                    style={styles.adminLink}
                                    onPress={() => navigation.navigate('Admin')}
                                    accessibilityRole="button"
                                >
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
    formCard: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderTopWidth: 4,
        borderTopColor: '#C58B18',
        borderRadius: 20,
        padding: 20,
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.06,
        shadowRadius: 20,
        elevation: 3,
    },
    sectionLabel: { color: '#A16207', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 16 },
    fieldLabel: { color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, marginTop: 4 },
    logoBadge: {
        width: 80,
        height: 80,
        borderRadius: 28,
        backgroundColor: '#EFF6FF',
        borderWidth: 1,
        borderColor: '#BFDBFE',
        justifyContent: 'center',
        alignItems: 'center',
        alignSelf: 'center',
        marginBottom: 20,
    },
    authLogo: { marginBottom: 16 },
    title: {
        fontSize: 32,
        fontWeight: '800',
        color: '#0F172A',
        textAlign: 'center',
        letterSpacing: 0.5,
    },
    subtitle: {
        fontSize: 15,
        color: '#64748B',
        textAlign: 'center',
        marginTop: 6,
        marginBottom: 40,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 16,
        paddingHorizontal: 16,
        marginBottom: 12,
        height: 58,
    },
    inputIcon: { marginRight: 12 },
    input: { flex: 1, color: '#0F172A', fontSize: 16 },
    passwordToggle: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
    optionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 24,
    },
    rememberRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    rememberText: { color: '#475569', fontSize: 13, fontWeight: '600' },
    forgotBtn: { alignSelf: 'flex-end' },
    forgotText: { color: '#2563EB', fontSize: 14, fontWeight: '600' },
    glowButton: {
        height: 58,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#B7791F',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
        elevation: 8,
    },
    buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
    registerLink: { marginTop: 24, alignItems: 'center' },
    registerText: { color: '#64748B', fontSize: 14 },
    highlightText: { color: '#2563EB', fontWeight: '700' },
    loginNote: { color: '#64748B', fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 16 },
    adminLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 15, paddingVertical: 8 },
    adminLinkText: { color: '#176B64', fontSize: 13, fontWeight: '700' },
});