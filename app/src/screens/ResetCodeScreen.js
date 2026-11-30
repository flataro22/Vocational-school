import React, { useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';
import { API_BASE_URL } from '../config/api';
import { getPasswordStrength } from '../config/passwordStrength';
import SystemLogo from '../components/SystemLogo';

export default function ResetCodeScreen({ navigation }) {
    const route = useRoute();
    const studentNumber = route.params?.student_number || '';
    const deliveryMethod = route.params?.delivery_method || 'sms';
    const [resetCode, setResetCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const passwordStrength = getPasswordStrength(newPassword);
    const deliveryLabel = deliveryMethod === 'sms' ? 'text message' : 'email';

    const handleResetPassword = async () => {
        if (!/^\d{6}$/.test(resetCode)) {
            Alert.alert('Invalid code', 'Enter the 6-digit code we sent you.');
            return;
        }
        if (newPassword.length < 8) {
            Alert.alert('Weak password', 'Your password must be at least 8 characters long.');
            return;
        }
        if (newPassword !== confirmPassword) {
            Alert.alert('Password mismatch', 'Your new passwords do not match.');
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    student_number: studentNumber.trim(),
                    resetCode,
                    newPassword,
                }),
            });
            const data = await response.json();

            if (!response.ok) {
                Alert.alert('Reset failed', data.message || 'The code is invalid or has expired.');
                return;
            }

            Alert.alert('Password updated', 'You can now sign in with your new password.', [
                { text: 'Back to sign in', onPress: () => navigation.popToTop() },
            ]);
        } catch (error) {
            Alert.alert('Network error', 'Could not complete password reset.');
        } finally {
            setLoading(false);
        }
    };

    const handleResendCode = async () => {
        setLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/request-password-reset`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    student_number: studentNumber.trim(),
                    delivery_method: deliveryMethod,
                }),
            });
            const data = await response.json();
            Alert.alert(
                response.ok ? 'Code sent' : 'Unable to resend code',
                response.ok ? `Check your ${deliveryLabel} for a new code.` : data.message || 'Please try again.'
            );
        } catch (error) {
            Alert.alert('Network error', 'Could not request a new code.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <LinearGradient colors={['#FFFFFF', '#F8FAFC', '#FFFFFF']} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.keyboardView}
                >
                    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                        <Animated.View entering={FadeInUp.duration(600)}>
                            <TouchableOpacity
                                style={styles.backButton}
                                onPress={() => navigation.goBack()}
                                accessibilityRole="button"
                                accessibilityLabel="Back to password recovery"
                            >
                                <Ionicons name="arrow-back" size={22} color="#2563EB" />
                            </TouchableOpacity>
                        </Animated.View>

                        <Animated.View entering={FadeInDown.delay(150).duration(700)}>
                            <SystemLogo size={76} style={styles.authLogo} />
                            <Text style={styles.title}>Check your {deliveryMethod === 'sms' ? 'phone' : 'email'}</Text>
                            <Text style={styles.subtitle}>
                                Enter the 6-digit code sent by {deliveryLabel}, then choose a new password.
                            </Text>
                        </Animated.View>

                        <Animated.View entering={FadeInDown.delay(300).duration(700)}>
                            <View style={styles.formCard}>
                                <Text style={styles.sectionLabel}>VERIFY AND RESET</Text>
                                <Text style={styles.fieldLabel}>6-digit verification code</Text>
                                <View style={styles.inputContainer}>
                                    <Ionicons name="shield-checkmark-outline" size={20} color="#64748B" style={styles.inputIcon} />
                                    <TextInput
                                        style={[styles.input, styles.codeInput]}
                                        placeholder="000000"
                                        placeholderTextColor="#94A3B8"
                                        keyboardType="number-pad"
                                        maxLength={6}
                                        value={resetCode}
                                        onChangeText={(value) => setResetCode(value.replace(/\D/g, ''))}
                                        accessibilityLabel="6-digit verification code"
                                    />
                                </View>

                                <Text style={styles.fieldLabel}>New password</Text>
                                <View style={styles.inputContainer}>
                                    <Ionicons name="lock-closed-outline" size={20} color="#64748B" style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="New password"
                                        placeholderTextColor="#94A3B8"
                                        secureTextEntry={!showNewPassword}
                                        value={newPassword}
                                        onChangeText={setNewPassword}
                                        autoCapitalize="none"
                                    />
                                    <TouchableOpacity
                                        style={styles.passwordToggle}
                                        onPress={() => setShowNewPassword(!showNewPassword)}
                                        accessibilityRole="button"
                                        accessibilityLabel={showNewPassword ? 'Hide new password' : 'Show new password'}
                                        hitSlop={8}
                                    >
                                        <Ionicons name={showNewPassword ? 'eye-off' : 'eye'} size={21} color="#64748B" />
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
                                    <Ionicons name="checkmark-circle-outline" size={20} color="#64748B" style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Confirm new password"
                                        placeholderTextColor="#94A3B8"
                                        secureTextEntry={!showConfirmPassword}
                                        value={confirmPassword}
                                        onChangeText={setConfirmPassword}
                                        autoCapitalize="none"
                                    />
                                    <TouchableOpacity
                                        style={styles.passwordToggle}
                                        onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                                        accessibilityRole="button"
                                        accessibilityLabel={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                                        hitSlop={8}
                                    >
                                        <Ionicons name={showConfirmPassword ? 'eye-off' : 'eye'} size={21} color="#64748B" />
                                    </TouchableOpacity>
                                </View>

                                <TouchableOpacity onPress={handleResetPassword} disabled={loading} activeOpacity={0.8}>
                                    <LinearGradient colors={['#D4A72C', '#B7791F']} style={styles.primaryButton}>
                                        <Text style={styles.buttonText}>{loading ? 'Updating password...' : 'Update password'}</Text>
                                    </LinearGradient>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.resendButton}
                                    onPress={handleResendCode}
                                    disabled={loading}
                                    accessibilityRole="button"
                                >
                                    <Text style={styles.resendText}>Resend code</Text>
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
    safeArea: { flex: 1 },
    keyboardView: { flex: 1, paddingHorizontal: 24 },
    scrollContent: { flexGrow: 1, justifyContent: 'center', paddingBottom: 32 },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#EFF6FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 12,
        marginBottom: 12,
    },
    authLogo: { marginBottom: 14 },
    title: { color: '#0F172A', fontSize: 28, fontWeight: '800', textAlign: 'center' },
    subtitle: { color: '#64748B', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8, marginBottom: 24 },
    formCard: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderTopWidth: 4,
        borderTopColor: '#C58B18',
        borderRadius: 18,
        padding: 20,
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.06,
        shadowRadius: 20,
        elevation: 3,
    },
    sectionLabel: { color: '#A16207', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 14 },
    fieldLabel: { color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, marginTop: 4 },
    inputContainer: {
        height: 54,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 13,
        paddingHorizontal: 14,
        marginBottom: 12,
    },
    inputIcon: { marginRight: 10 },
    input: { flex: 1, color: '#0F172A', fontSize: 16 },
    codeInput: { letterSpacing: 5, fontWeight: '800' },
    passwordToggle: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
    strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -3, marginBottom: 4 },
    strengthTrack: { flex: 1, height: 5, backgroundColor: '#E2E8F0', borderRadius: 3, overflow: 'hidden' },
    strengthFill: { height: 5, borderRadius: 3 },
    strengthText: { width: 48, fontSize: 12, fontWeight: '700', textAlign: 'right' },
    helperText: { color: '#64748B', fontSize: 12, lineHeight: 18, marginBottom: 8 },
    primaryButton: { height: 54, borderRadius: 13, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
    buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
    resendButton: { alignItems: 'center', paddingTop: 18, paddingBottom: 2 },
    resendText: { color: '#2563EB', fontSize: 14, fontWeight: '700' },
});