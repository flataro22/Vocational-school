// src/screens/student/ResetPasswordScreen.js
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
import { api } from '../../utils/api';
import SystemLogo from '../../components/SystemLogo';

export default function ResetPasswordScreen({ navigation }) {
    const [studentNumber, setStudentNumber] = useState('');
    const [deliveryMethod, setDeliveryMethod] = useState('email');
    const [loading, setLoading] = useState(false);

    const handleSendCode = async () => {
        if (!studentNumber) {
            Alert.alert('Required', 'Enter your student number.');
            return;
        }
        setLoading(true);
        try {
            await api.post('/request-password-reset', {
                student_number: studentNumber.trim(),
                delivery_method: deliveryMethod,
            });
            navigation.navigate('ResetCode', {
                student_number: studentNumber.trim(),
                delivery_method: deliveryMethod,
            });
        } catch (e) {
            Alert.alert('Unable to send code', e.message || 'Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <LinearGradient colors={['#FFFFFF', '#F8FAFC', '#FFFFFF']} style={styles.container}>
            <SafeAreaView style={{ flex: 1 }}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
                    <Animated.View entering={FadeInUp.duration(600)}>
                        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
                            <Ionicons name="arrow-back" size={24} color="#2563EB" />
                        </TouchableOpacity>
                    </Animated.View>

                    <View style={styles.contentContainer}>
                        <Animated.View entering={FadeInDown.delay(200).duration(800)}>
                            <SystemLogo size={76} style={styles.authLogo} />
                            <Text style={styles.title}>Reset password</Text>
                            <Text style={styles.subtitle}>
                                Enter your student number to receive a 6-digit code.
                            </Text>
                        </Animated.View>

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
                                    <TouchableOpacity
                                        style={[styles.deliveryOption, deliveryMethod === 'email' && styles.deliveryOptionActive]}
                                        onPress={() => setDeliveryMethod('email')}
                                    >
                                        <Ionicons name="mail-outline" size={18} color={deliveryMethod === 'email' ? '#A16207' : '#64748B'} />
                                        <Text style={styles.deliveryText}>Email</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.deliveryOption, deliveryMethod === 'sms' && styles.deliveryOptionActive]}
                                        onPress={() => setDeliveryMethod('sms')}
                                    >
                                        <Ionicons name="phone-portrait-outline" size={18} color={deliveryMethod === 'sms' ? '#A16207' : '#64748B'} />
                                        <Text style={styles.deliveryText}>SMS</Text>
                                    </TouchableOpacity>
                                </View>

                                <TouchableOpacity activeOpacity={0.85} onPress={handleSendCode} disabled={loading}>
                                    <LinearGradient colors={['#D4A72C', '#B7791F']} style={styles.glowButton}>
                                        <Text style={styles.buttonText}>{loading ? 'Sending...' : 'Send recovery code'}</Text>
                                    </LinearGradient>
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
    backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center', marginTop: 12 },
    contentContainer: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
    authLogo: { marginBottom: 14 },
    title: { fontSize: 28, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
    subtitle: { fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 8, marginBottom: 26, lineHeight: 21 },
    formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderTopWidth: 4, borderTopColor: '#C58B18', borderRadius: 18, padding: 20 },
    sectionLabel: { color: '#A16207', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 14 },
    fieldLabel: { color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 7, marginTop: 4 },
    inputContainer: { height: 54, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 13, paddingHorizontal: 14, marginBottom: 12 },
    inputIcon: { marginRight: 10 },
    input: { flex: 1, color: '#0F172A', fontSize: 16 },
    deliveryRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
    deliveryOption: { flex: 1, height: 44, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
    deliveryOptionActive: { backgroundColor: '#FFF8E1', borderColor: '#D4A72C' },
    deliveryText: { color: '#334155', fontSize: 13, fontWeight: '700' },
    glowButton: { height: 54, borderRadius: 13, justifyContent: 'center', alignItems: 'center', marginTop: 6 },
    buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});