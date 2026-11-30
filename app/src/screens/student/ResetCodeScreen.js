// src/screens/student/ResetCodeScreen.js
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
import { api } from '../../utils/api';
import { getPasswordStrength } from '../../config/passwordStrength';
import { useTheme } from '../../theme/ThemeContext';
import SystemLogo from '../../components/SystemLogo';
import AuthBackdrop from '../../components/AuthBackdrop';

export default function ResetCodeScreen({ navigation, route }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);

    const studentNumber = route.params?.student_number || '';
    const deliveryMethod = route.params?.delivery_method || 'email';
    const [resetCode, setResetCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
    const strength = getPasswordStrength(newPassword);

    const handleReset = async () => {
        if (!/^\d{6}$/.test(resetCode)) { Alert.alert('Invalid code', 'Enter the 6-digit code.'); return; }
        if (newPassword.length < 8) { Alert.alert('Weak password', 'Password must be at least 8 characters.'); return; }
        if (newPassword !== confirmPassword) { Alert.alert('Mismatch', 'Passwords do not match.'); return; }
        setLoading(true);
        try {
            await api.post('/reset-password', {
                student_number: studentNumber.trim(),
                resetCode,
                newPassword,
            });
            Alert.alert('Password updated', 'You can now sign in.', [
                { text: 'Back to sign in', onPress: () => navigation.popToTop() },
            ]);
        } catch (e) {
            Alert.alert('Reset failed', e.message || 'The code is invalid or expired.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.root}>
            <AuthBackdrop colors={['#6BD3A1', '#176B64', '#0F4A45', '#0B2A26']} />
            <SafeAreaView style={styles.safeArea}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
                    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                        <Animated.View entering={FadeInUp.duration(600)}>
                            <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()} accessibilityRole="button">
                                <Ionicons name="arrow-back" size={22} color={theme.colors.primary} />
                            </TouchableOpacity>
                        </Animated.View>

                        <Animated.View entering={FadeInDown.delay(120).duration(700)} style={styles.headerBlock}>
                            <SystemLogo size={72} style={styles.authLogo} />
                            <Text style={styles.title}>Check your {deliveryMethod === 'sms' ? 'phone' : 'email'}</Text>
                            <Text style={styles.subtitle}>
                                Enter the 6-digit code we sent you, then choose a new password.
                            </Text>
                        </Animated.View>

                        <Animated.View entering={FadeInDown.delay(280).duration(700)} style={styles.card}>
                            <View style={styles.cardAccent} />
                            <Text style={styles.cardLabel}>VERIFY AND RESET</Text>

                            <Text style={styles.fieldLabel}>Verification code</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="shield-checkmark-outline" size={20} color={theme.colors.textSoft} style={styles.inputIcon} />
                                <TextInput
                                    style={[styles.input, { letterSpacing: 5, fontWeight: '800' }]}
                                    placeholder="000000"
                                    placeholderTextColor={theme.colors.textSoft}
                                    keyboardType="number-pad"
                                    maxLength={6}
                                    value={resetCode}
                                    onChangeText={(v) => setResetCode(v.replace(/\D/g, ''))}
                                />
                            </View>

                            <Text style={styles.fieldLabel}>New password</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="lock-closed-outline" size={20} color={theme.colors.textSoft} style={styles.inputIcon} />
                                <TextInput style={styles.input} placeholder="New password" placeholderTextColor={theme.colors.textSoft} secureTextEntry={!showNew} value={newPassword} onChangeText={setNewPassword} autoCapitalize="none" />
                                <TouchableOpacity style={styles.passwordToggle} onPress={() => setShowNew(!showNew)} hitSlop={8}>
                                    <Ionicons name={showNew ? 'eye-off' : 'eye'} size={21} color={theme.colors.textSoft} />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.strengthRow}>
                                <View style={styles.strengthTrack}>
                                    <View style={[styles.strengthFill, { width: `${strength.score * 25}%`, backgroundColor: strength.color }]} />
                                </View>
                                <Text style={[styles.strengthText, { color: strength.color }]}>{strength.label}</Text>
                            </View>

                            <Text style={styles.fieldLabel}>Confirm new password</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="checkmark-circle-outline" size={20} color={theme.colors.textSoft} style={styles.inputIcon} />
                                <TextInput style={styles.input} placeholder="Confirm password" placeholderTextColor={theme.colors.textSoft} secureTextEntry={!showConfirm} value={confirmPassword} onChangeText={setConfirmPassword} autoCapitalize="none" />
                                <TouchableOpacity style={styles.passwordToggle} onPress={() => setShowConfirm(!showConfirm)} hitSlop={8}>
                                    <Ionicons name={showConfirm ? 'eye-off' : 'eye'} size={21} color={theme.colors.textSoft} />
                                </TouchableOpacity>
                            </View>

                            <TouchableOpacity onPress={handleReset} disabled={loading} activeOpacity={0.85}>
                                <LinearGradient colors={['#D4A72C', '#B7791F']} style={styles.primaryButton}>
                                    <Text style={styles.primaryButtonText}>{loading ? 'Updating...' : 'Update password'}</Text>
                                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                                </LinearGradient>
                            </TouchableOpacity>
                        </Animated.View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </View>
    );
}

const makeStyles = (theme) => StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    safeArea: { flex: 1 },
    keyboardView: { flex: 1 },
    scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 22, paddingBottom: 40 },
    backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 8, marginBottom: 14 },
    headerBlock: { alignItems: 'center', marginBottom: 22 },
    authLogo: { marginBottom: 12 },
    title: { color: theme.colors.text, fontSize: 24, fontWeight: '800', textAlign: 'center' },
    subtitle: { color: theme.colors.textMuted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 8 },
    card: { backgroundColor: theme.colors.surface, borderRadius: 22, padding: 22, borderWidth: 1, borderColor: theme.colors.border, overflow: 'hidden' },
    cardAccent: { position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: '#C58B18' },
    cardLabel: { color: theme.colors.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginBottom: 14 },
    fieldLabel: { color: theme.colors.text, fontSize: 13, fontWeight: '700', marginBottom: 7, marginTop: 4 },
    inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.background, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 14, paddingHorizontal: 14, height: 56, marginBottom: 12 },
    inputIcon: { marginRight: 11 },
    input: { flex: 1, color: theme.colors.text, fontSize: 15 },
    passwordToggle: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
    strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -3, marginBottom: 10 },
    strengthTrack: { flex: 1, height: 5, backgroundColor: theme.colors.surfaceAlt, borderRadius: 3, overflow: 'hidden' },
    strengthFill: { height: 5, borderRadius: 3 },
    strengthText: { width: 48, fontSize: 12, fontWeight: '700', textAlign: 'right' },
    primaryButton: { height: 56, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 8 },
    primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});