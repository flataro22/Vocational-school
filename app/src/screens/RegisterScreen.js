// src/screens/RegisterScreen.js
import React, { useState } from 'react';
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
    ScrollView,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE_URL } from '../config/api';
import { getPasswordStrength } from '../config/passwordStrength';
import SystemLogo from '../components/SystemLogo';

export default function RegisterScreen({ navigation }) {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const passwordStrength = getPasswordStrength(password);

    const handleRegister = async () => {
        // Basic Client-Side Validations
        if (!fullName || !email || !phone || !password || !confirmPassword) {
            Alert.alert('Missing Fields', 'Please fill in all required registration fields.');
            return;
        }

        if (password !== confirmPassword) {
            Alert.alert('Password Mismatch', 'Your password and confirmation password do not match.');
            return;
        }

        if (password.length < 8) {
            Alert.alert('Weak Password', 'Password must be at least 8 characters long.');
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    full_name: fullName.trim(),
                    email: email.trim().toLowerCase(),
                    phone: phone.trim(),
                    password: password,
                    role: 'Applicant', // Default role for portal signups
                }),
            });

            const data = await response.json();

            if (response.ok) {
                Alert.alert(
                    'Account Created!',
                    'Your registration was successful. You can now log in to complete your admission application.',
                    [{ text: 'Proceed to Login', onPress: () => navigation.navigate('Login') }]
                );
            } else {
                Alert.alert('Registration Failed', data.message || 'An error occurred during account creation.');
            }
        } catch (error) {
            Alert.alert(
                'Connection Error',
                'Unable to connect to the backend server. Make sure your server is running and IP address is correct.'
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
                    style={{ flex: 1 }}
                >
                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Header / Back Button */}
                        <Animated.View entering={FadeInUp.duration(600)}>
                            <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
                                <Ionicons name="arrow-back" size={24} color="#2563EB" />
                            </TouchableOpacity>
                        </Animated.View>

                        {/* Title Section */}
                        <Animated.View entering={FadeInDown.delay(100).duration(800)}>
                            <SystemLogo size={76} style={styles.authLogo} />
                            <Text style={styles.title}>Join Vocational Portal</Text>
                            <Text style={styles.subtitle}>
                                Create an applicant account to start your enrollment process
                            </Text>
                        </Animated.View>

                        {/* Form Inputs Container */}
                        <Animated.View entering={FadeInDown.delay(300).duration(800)}>
                            <View style={styles.formCard}>
                                <Text style={styles.sectionLabel}>CREATE YOUR PROFILE</Text>
                                {/* Full Name */}
                                <Text style={styles.fieldLabel}>Full name</Text>
                                <View style={styles.inputContainer}>
                                    <Ionicons name="person-outline" size={20} color="#64748B" style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Full Name"
                                        placeholderTextColor="#94A3B8"
                                        value={fullName}
                                        onChangeText={setFullName}
                                    />
                                </View>

                                {/* Email Address */}
                                <Text style={styles.fieldLabel}>Email address</Text>
                                <View style={styles.inputContainer}>
                                    <Ionicons name="mail-outline" size={20} color="#64748B" style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Email Address"
                                        placeholderTextColor="#94A3B8"
                                        keyboardType="email-address"
                                        autoCapitalize="none"
                                        value={email}
                                        onChangeText={setEmail}
                                    />
                                </View>

                                {/* Phone Number */}
                                <Text style={styles.fieldLabel}>Phone number</Text>
                                <View style={styles.inputContainer}>
                                    <Ionicons name="call-outline" size={20} color="#64748B" style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Phone Number (e.g. +256700...)"
                                        placeholderTextColor="#94A3B8"
                                        keyboardType="phone-pad"
                                        value={phone}
                                        onChangeText={setPhone}
                                    />
                                </View>

                                {/* Password */}
                                <Text style={styles.fieldLabel}>Create password</Text>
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
                                <View style={styles.strengthRow}>
                                    <View style={styles.strengthTrack}>
                                        <View style={[styles.strengthFill, { width: `${passwordStrength.score * 25}%`, backgroundColor: passwordStrength.color }]} />
                                    </View>
                                    <Text style={[styles.strengthText, { color: passwordStrength.color }]}>{passwordStrength.label}</Text>
                                </View>
                                <Text style={styles.helperText}>Use 8+ characters with uppercase, numbers, and symbols.</Text>

                                {/* Confirm Password */}
                                <Text style={styles.fieldLabel}>Confirm password</Text>
                                <View style={styles.inputContainer}>
                                    <Ionicons name="checkmark-done-outline" size={20} color="#64748B" style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Confirm Password"
                                        placeholderTextColor="#94A3B8"
                                        secureTextEntry={!showConfirmPassword}
                                        value={confirmPassword}
                                        onChangeText={setConfirmPassword}
                                    />
                                    <TouchableOpacity
                                        style={styles.passwordToggle}
                                        onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                                        accessibilityRole="button"
                                        accessibilityLabel={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                                        hitSlop={8}
                                    >
                                        <Ionicons
                                            name={showConfirmPassword ? 'eye-off' : 'eye'}
                                            size={22}
                                            color={showConfirmPassword ? '#2563EB' : '#64748B'}
                                        />
                                    </TouchableOpacity>
                                </View>

                                {/* Register Button */}
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={handleRegister}
                                    disabled={loading}
                                >
                                    <LinearGradient
                                        colors={['#D4A72C', '#B7791F']}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 0 }}
                                        style={styles.glowButton}
                                    >
                                        <Text style={styles.buttonText}>
                                            {loading ? 'Creating Account...' : 'Create Account'}
                                        </Text>
                                    </LinearGradient>
                                </TouchableOpacity>

                                {/* Already Have Account Link */}
                                <TouchableOpacity
                                    style={styles.loginLink}
                                    onPress={() => navigation.navigate('Login')}
                                >
                                    <Text style={styles.loginText}>
                                        Already have an account? <Text style={styles.highlightText}>Sign In</Text>
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </Animated.View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingHorizontal: 24, paddingBottom: 40, flexGrow: 1, justifyContent: 'center' },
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
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#EFF6FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 12,
        marginBottom: 16,
    },
    iconBadge: {
        width: 72,
        height: 72,
        borderRadius: 24,
        backgroundColor: '#EFF6FF',
        borderWidth: 1,
        borderColor: '#BFDBFE',
        justifyContent: 'center',
        alignItems: 'center',
        alignSelf: 'center',
        marginBottom: 16,
    },
    authLogo: { marginBottom: 16 },
    title: {
        fontSize: 28,
        fontWeight: '800',
        color: '#0F172A',
        textAlign: 'center',
        letterSpacing: 0.5,
    },
    subtitle: {
        fontSize: 14,
        color: '#64748B',
        textAlign: 'center',
        marginTop: 6,
        marginBottom: 32,
        paddingHorizontal: 16,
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
    fieldLabel: { color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, marginTop: 4 },
    sectionLabel: { color: '#A16207', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 16 },
    inputIcon: { marginRight: 12 },
    input: { flex: 1, color: '#0F172A', fontSize: 16 },
    passwordToggle: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
    strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -3, marginBottom: 4 },
    strengthTrack: { flex: 1, height: 5, backgroundColor: '#E2E8F0', borderRadius: 3, overflow: 'hidden' },
    strengthFill: { height: 5, borderRadius: 3 },
    strengthText: { width: 48, fontSize: 12, fontWeight: '700', textAlign: 'right' },
    helperText: { color: '#64748B', fontSize: 12, lineHeight: 18, marginBottom: 8 },
    glowButton: {
        height: 58,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 12,
        shadowColor: '#B7791F',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
        elevation: 8,
    },
    buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
    loginLink: { marginTop: 24, alignItems: 'center' },
    loginText: { color: '#64748B', fontSize: 14 },
    highlightText: { color: '#2563EB', fontWeight: '700' },
});