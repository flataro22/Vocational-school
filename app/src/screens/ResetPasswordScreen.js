// src/screens/ResetPasswordScreen.js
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
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE_URL } from '../config/api';
import { getPasswordStrength } from '../config/passwordStrength';
import SystemLogo from '../components/SystemLogo';
import { useRoute } from '@react-navigation/native';

export default function ResetPasswordScreen({ navigation }) {
    const route = useRoute();
    const initialStudentNumber = route.params?.student_number || '';
    const [step, setStep] = useState(1); // Step 1: Request OTP/Email, Step 2: Set New Password
    const [studentNumber, setStudentNumber] = useState(initialStudentNumber);
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [deliveryMethod, setDeliveryMethod] = useState('email');
    const [resetCode, setResetCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const passwordStrength = getPasswordStrength(newPassword);

    const handleSendCode = async () => {
        if (!studentNumber) {
            Alert.alert('Required Field', 'Please enter your student number.');
            return;
        }
        setLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/request-password-reset`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ student_number: studentNumber.trim(), delivery_method: deliveryMethod }),
            });
            if (response.ok) {
                Alert.alert('Code Sent', `Check your ${deliveryMethod === 'sms' ? 'phone' : 'email'} for your 6-digit verification code.`);
                setStep(2);
            } else {
                const data = await response.json();
                Alert.alert('Unable to send code', data.message || 'Please try again.');
            }
        } catch (error) {
            Alert.alert('Network Error', 'Unable to reach authentication server.');
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async () => {
        if (!resetCode || !newPassword || !confirmPassword) {
            Alert.alert('Error', 'Please fill in all fields.');
            return;
        }
        if (newPassword !== confirmPassword) {
            Alert.alert('Password Mismatch', 'New password and confirmation do not match.');
            return;
        }
        if (newPassword.length < 8) {
            Alert.alert('Weak Password', 'Password must be at least 8 characters long.');
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ student_number: studentNumber.trim(), resetCode, newPassword }),
            });

            if (response.ok) {
                Alert.alert('Success', 'Your password has been updated successfully!', [
                    { text: 'Open Dashboard', onPress: () => navigation.replace('Dashboard', { student_number: studentNumber.trim() }) },
                ]);
            } else {
                Alert.alert('Reset Failed', 'Invalid reset code or expired session.');
            }
        } catch (error) {
            Alert.alert('Network Error', 'Could not complete password reset.');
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
                    {/* Header Back Button */}
                    <Animated.View entering={FadeInUp.duration(600)}>
                        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
                            <Ionicons name="arrow-back" size={24} color="#2563EB" />
                        </TouchableOpacity>
                    </Animated.View>

                    <View style={styles.contentContainer}>
                        <Animated.View entering={FadeInDown.delay(200).duration(800)}>
                            <SystemLogo size={76} style={styles.authLogo} />
                            <Text style={styles.title}>
                                {step === 1 ? 'Reset Password' : 'Set New Password'}
                            </Text>
                            <Text style={styles.subtitle}>
                                {step === 1
                                    ? 'Enter your account email to receive a 6-digit security code'
                                    : 'Enter the verification code and choose a new password'}
                            </Text>
                        </Animated.View>

                        {step === 1 ? (
                            <Animated.View entering={FadeInDown.delay(400).duration(800)}>
                                <View style={styles.formCard}>
                                    <Text style={styles.sectionLabel}>VERIFY YOUR ACCOUNT</Text>
                                    <Text style={styles.fieldLabel}>Student number</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="id-card-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                                        <TextInput
                                            style={styles.input}
                                            placeholder="e.g. VET-2026-0001"
                                            placeholderTextColor="#64748B"
                                            autoCapitalize="characters"
                                            value={studentNumber}
                                            onChangeText={setStudentNumber}
                                        />
                                    </View>

                                    <Text style={styles.fieldLabel}>Send code by</Text>
                                    <View style={styles.deliveryRow}>
                                        <TouchableOpacity style={[styles.deliveryOption, deliveryMethod === 'email' && styles.deliveryOptionActive]} onPress={() => setDeliveryMethod('email')}>
                                            <Ionicons name="mail-outline" size={18} color={deliveryMethod === 'email' ? '#A16207' : '#64748B'} />
                                            <Text style={styles.deliveryText}>Email</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={[styles.deliveryOption, deliveryMethod === 'sms' && styles.deliveryOptionActive]} onPress={() => setDeliveryMethod('sms')}>
                                            <Ionicons name="phone-portrait-outline" size={18} color={deliveryMethod === 'sms' ? '#A16207' : '#64748B'} />
                                            <Text style={styles.deliveryText}>SMS</Text>
                                        </TouchableOpacity>
                                    </View>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={handleSendCode}
                                        disabled={loading}
                                    >
                                        <LinearGradient
                                            colors={['#D4A72C', '#B7791F']}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 0 }}
                                            style={styles.glowButton}
                                        >
                                            <Text style={styles.buttonText}>
                                                {loading ? 'Sending Code...' : 'Send Recovery Code'}
                                            </Text>
                                        </LinearGradient>
                                    </TouchableOpacity>
                                </View>
                            </Animated.View>
                        ) : (
                            <Animated.View entering={FadeInDown.delay(400).duration(800)}>
                                <View style={styles.formCard}>
                                    <Text style={styles.sectionLabel}>SECURE YOUR ACCOUNT</Text>
                                    <Text style={styles.fieldLabel}>Verification code</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="shield-checkmark-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                                        <TextInput
                                            style={styles.input}
                                            placeholder="6-Digit Verification Code"
                                            placeholderTextColor="#64748B"
                                            keyboardType="number-pad"
                                            value={resetCode}
                                            onChangeText={setResetCode}
                                        />
                                    </View>

                                    <Text style={styles.fieldLabel}>New password</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="lock-closed-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                                        <TextInput
                                            style={styles.input}
                                            placeholder="New Password"
                                            placeholderTextColor="#64748B"
                                            secureTextEntry={!showNewPassword}
                                            value={newPassword}
                                            onChangeText={setNewPassword}
                                        />
                                        <TouchableOpacity
                                            style={styles.passwordToggle}
                                            onPress={() => setShowNewPassword(!showNewPassword)}
                                            accessibilityRole="button"
                                            accessibilityLabel={showNewPassword ? 'Hide new password' : 'Show new password'}
                                            hitSlop={8}
                                        >
                                            <Ionicons name={showNewPassword ? 'eye-off' : 'eye'} size={22} color={showNewPassword ? '#2563EB' : '#64748B'} />
                                        </TouchableOpacity>
                                    </View>
                                    <View style={styles.strengthRow}>
                                        <View style={styles.strengthTrack}>
                                            <View style={[styles.strengthFill, { width: `${passwordStrength.score * 25}%`, backgroundColor: passwordStrength.color }]} />
                                        </View>
                                        <Text style={[styles.strengthText, { color: passwordStrength.color }]}>{passwordStrength.label}</Text>
                                    </View>
                                    <Text style={styles.helperText}>Use 8+ characters with uppercase, numbers, and symbols.</Text>

                                    <Text style={styles.fieldLabel}>Confirm new password</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="checkmark-circle-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Confirm New Password"
                                            placeholderTextColor="#64748B"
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
                                            <Ionicons name={showConfirmPassword ? 'eye-off' : 'eye'} size={22} color={showConfirmPassword ? '#2563EB' : '#64748B'} />
                                        </TouchableOpacity>
                                    </View>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={handleResetPassword}
                                        disabled={loading}
                                    >
                                        <LinearGradient
                                            colors={['#D4A72C', '#B7791F']}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 0 }}
                                            style={styles.glowButton}
                                        >
                                            <Text style={styles.buttonText}>
                                                {loading ? 'Updating Password...' : 'Update Password'}
                                            </Text>
                                        </LinearGradient>
                                    </TouchableOpacity>
                                </View>
                            </Animated.View>
                        )}
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    keyboardView: { flex: 1, paddingHorizontal: 24 },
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
    },
    contentContainer: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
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
        marginBottom: 20,
    },
    authLogo: { marginBottom: 16 },
    title: {
        fontSize: 30,
        fontWeight: '800',
        color: '#0F172A',
        textAlign: 'center',
        letterSpacing: 0.5,
    },
    subtitle: {
        fontSize: 15,
        color: '#64748B',
        textAlign: 'center',
        marginTop: 8,
        marginBottom: 32,
        paddingHorizontal: 16,
        lineHeight: 22,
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
    deliveryRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
    deliveryOption: { flex: 1, height: 44, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
    deliveryOptionActive: { backgroundColor: '#FFF8E1', borderColor: '#D4A72C' },
    deliveryText: { color: '#334155', fontSize: 13, fontWeight: '700' },
    glowButton: {
        height: 58,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 8,
        shadowColor: '#B7791F',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
        elevation: 8,
    },
    buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
});