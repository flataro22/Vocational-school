// src/screens/student/RegistrationScreen.js
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
import { api } from '../../utils/api';
import { useTheme } from '../../theme/ThemeContext';
import SystemLogo from '../../components/SystemLogo';
import PrimaryButton from '../../components/PrimaryButton';
import Feedback from '../../components/Feedback';
import WindowBanner from '../../components/WindowBanner';
import UnitCard from '../../components/UnitCard';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorScreen from '../../components/ErrorScreen';
import EmptyState from '../../components/EmptyState';
import {
    windowStatus,
    WINDOW_STATES,
    canRegister,
    totalCredits,
    meetsCreditLimits,
    meetsPrerequisites,
} from '../../utils/rules';

export default function RegistrationScreen({ route, navigation }) {
    const { theme } = useTheme();
    const styles = makeStyles(theme);

    const { user_id: userId, student_number: studentNumber } = route.params || {};
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [selected, setSelected] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [passedUnits] = useState([]);

    const load = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        setError('');
        try {
            const query = userId ? `user_id=${userId}` : `student_number=${encodeURIComponent(studentNumber || '')}`;
            const result = await api.get(`/registrations/my?${query}`);
            setData(result);
            const registeredIds = (result.registrations || [])
                .filter((r) => r.status === 'registered')
                .map((r) => r.unit_id);
            const preselected = (result.available_units || [])
                .filter((u) => u.is_core || registeredIds.includes(u.id))
                .map((u) => u.id);
            setSelected(preselected);
        } catch (e) {
            setError(e.message || 'Unable to load registration.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [userId, studentNumber]);

    useEffect(() => { load(); }, [load]);

    const term = data?.term;
    const enrollment = data?.enrollment;
    const payment = data?.payment;
    const allUnits = data?.available_units || [];
    const registeredUnits = data?.registrations || [];

    const gate = canRegister(enrollment, term, payment);
    const windowState = term ? windowStatus(term.registration_open_at, term.registration_close_at) : WINDOW_STATES.NOT_SCHEDULED;

    const selectedUnits = useMemo(() => allUnits.filter((u) => selected.includes(u.id)), [allUnits, selected]);
    const selectedCredits = totalCredits(selectedUnits);
    const creditCheck = term ? meetsCreditLimits(selectedUnits, term) : { ok: true };

    const toggleUnit = (unit) => {
        if (unit.is_core) return;
        setSelected((c) => c.includes(unit.id) ? c.filter((id) => id !== unit.id) : [...c, unit.id]);
        setError('');
    };

    const handleRegister = async () => {
        if (!gate.ok) { setError(gate.reason); return; }
        if (!creditCheck.ok) { setError(creditCheck.reason); return; }
        for (const unit of selectedUnits) {
            const prereq = meetsPrerequisites(unit, passedUnits);
            if (!prereq.ok) { setError(`${unit.code}: ${prereq.reason}`); return; }
        }
        setSubmitting(true); setError(''); setMessage('');
        try {
            const query = userId ? `user_id=${userId}` : `student_number=${encodeURIComponent(studentNumber || '')}`;
            await api.post(`/registrations?${query}`, { term_id: term.id, unit_ids: selected });
            setMessage(`Registered for ${selected.length} unit${selected.length === 1 ? '' : 's'}.`);
            await load();
        } catch (e) { setError(e.message || 'Could not complete registration.'); }
        finally { setSubmitting(false); }
    };

    const handleDrop = async (unitId) => {
        setSubmitting(true); setError(''); setMessage('');
        try {
            const query = userId ? `user_id=${userId}` : `student_number=${encodeURIComponent(studentNumber || '')}`;
            await api.del(`/registrations/${unitId}?${query}&term_id=${term.id}`);
            setMessage('Unit dropped.');
            await load();
        } catch (e) { setError(e.message || 'Could not drop unit.'); }
        finally { setSubmitting(false); }
    };

    if (loading) return <LoadingScreen message="Loading registration..." />;
    if (error && !data) return <ErrorScreen message={error} onRetry={() => load()} />;

    return (
        <LinearGradient colors={[theme.colors.gradientTop, theme.colors.gradientMid, theme.colors.gradientBottom]} style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.colors.accent} />}
                >
                    <Header navigation={navigation} theme={theme} styles={styles} />

                    {!enrollment || enrollment.status !== 'confirmed' ? (
                        <>
                            <EmptyState icon="lock-closed-outline" title="You must be enrolled first" message="Confirm your enrollment to unlock registration." />
                            <PrimaryButton label="Go to enrollment" icon="checkmark-circle-outline" onPress={() => navigation.navigate('Enrollment', { user_id: userId, student_number: studentNumber })} />
                        </>
                    ) : payment?.status === 'unpaid' ? (
                        <>
                            <View style={styles.blockPanel}>
                                <Ionicons name="cash-outline" size={40} color={theme.colors.danger} />
                                <Text style={styles.blockTitle}>Payment required</Text>
                                <Text style={styles.blockText}>Your fees are not yet cleared. Registration is blocked until the finance office confirms payment.</Text>
                            </View>
                            <PrimaryButton label="View fee statement" icon="cash-outline" variant="ghost" onPress={() => navigation.navigate('Payments', { user_id: userId, student_number: studentNumber })} />
                        </>
                    ) : !term ? (
                        <EmptyState icon="time-outline" title="No active term" message="The institution has not opened a term yet." />
                    ) : (
                        <>
                            <WindowBanner title={`Registration · ${term.name}`} opensAt={term.registration_open_at} closesAt={term.registration_close_at} />

                            {!gate.ok && windowState === WINDOW_STATES.OPEN ? <Feedback tone="warning" text={gate.reason} /> : null}

                            {registeredUnits.filter((u) => u.status === 'registered').length > 0 ? (
                                <>
                                    <Text style={styles.sectionTitle}>Registered units</Text>
                                    <View style={styles.card}>
                                        {registeredUnits.filter((u) => u.status === 'registered').map((r, i, arr) => (
                                            <View key={r.id} style={[styles.registeredRow, i < arr.length - 1 && styles.divider]}>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={styles.regCode}>{r.unit_code}</Text>
                                                    <Text style={styles.regName}>{r.unit_name}</Text>
                                                    <Text style={styles.regMeta}>{r.credit_units} credits</Text>
                                                </View>
                                                {windowState === WINDOW_STATES.OPEN ? (
                                                    <TouchableOpacity onPress={() => handleDrop(r.unit_id)} disabled={submitting} accessibilityRole="button">
                                                        <Text style={styles.dropText}>Drop</Text>
                                                    </TouchableOpacity>
                                                ) : null}
                                            </View>
                                        ))}
                                    </View>
                                    <PrimaryButton label="View registration slip" icon="document-text-outline" variant="ghost" onPress={() => navigation.navigate('RegistrationSlip', { user_id: userId, student_number: studentNumber, term_id: term.id })} />
                                </>
                            ) : null}

                            {windowState === WINDOW_STATES.OPEN ? (
                                <>
                                    <Text style={styles.sectionTitle}>Available units · {term.name}</Text>
                                    <Text style={styles.helperText}>Core units are locked. Select electives to add them.</Text>

                                    {allUnits.length === 0 ? (
                                        <EmptyState icon="albums-outline" title="No units available" message="The institution has not published units for this term yet." />
                                    ) : allUnits.map((unit) => {
                                        const prereq = meetsPrerequisites(unit, passedUnits);
                                        return (
                                            <UnitCard
                                                key={unit.id}
                                                unit={unit}
                                                selected={selected.includes(unit.id) || unit.is_core}
                                                selectable={!unit.is_core}
                                                locked={unit.is_core}
                                                onToggle={() => toggleUnit(unit)}
                                                warning={!prereq.ok ? prereq.reason : null}
                                            />
                                        );
                                    })}

                                    {allUnits.length > 0 ? (
                                        <View style={styles.summaryCard}>
                                            <View style={styles.summaryRow}>
                                                <Text style={styles.summaryLabel}>Selected credits</Text>
                                                <Text style={styles.summaryValue}>{selectedCredits}</Text>
                                            </View>
                                            <Text style={styles.summaryHint}>Range: {term.min_credits}–{term.max_credits} credits</Text>
                                            {!creditCheck.ok ? <Text style={styles.summaryWarning}>{creditCheck.reason}</Text> : null}
                                        </View>
                                    ) : null}

                                    {error ? <Feedback tone="error" text={error} /> : null}
                                    {message ? <Feedback tone="success" text={message} /> : null}

                                    {allUnits.length > 0 ? (
                                        <PrimaryButton
                                            label={submitting ? 'Registering...' : 'Register selected units'}
                                            icon="checkmark-done-outline"
                                            onPress={handleRegister}
                                            disabled={submitting || !creditCheck.ok || selected.length === 0}
                                            loading={submitting}
                                        />
                                    ) : null}
                                </>
                            ) : (
                                <View style={styles.closedPanel}>
                                    <Ionicons name="lock-closed-outline" size={36} color={theme.colors.textSoft} />
                                    <Text style={styles.closedTitle}>Registration is closed</Text>
                                    <Text style={styles.closedText}>
                                        {windowState === WINDOW_STATES.NOT_YET_OPEN
                                            ? `Registration opens on ${term.registration_open_at}.`
                                            : `Registration closed on ${term.registration_close_at}. Contact the registrar.`}
                                    </Text>
                                </View>
                            )}
                        </>
                    )}

                    {error && data ? <Feedback tone="error" text={error} /> : null}
                </ScrollView>
            </SafeAreaView>
        </LinearGradient>
    );
}

function Header({ navigation, theme, styles }) {
    return (
        <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
                <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
            </TouchableOpacity>
            <View style={styles.brandRow}>
                <SystemLogo size={40} />
                <View>
                    <Text style={styles.kicker}>STUDENT SERVICES</Text>
                    <Text style={styles.title}>Unit registration</Text>
                </View>
            </View>
        </View>
    );
}

const makeStyles = (theme) => StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1 },
    content: { padding: 20, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 17, marginBottom: 20 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    kicker: { color: theme.colors.accent, fontSize: 10, fontWeight: '800' },
    title: { color: theme.colors.text, fontSize: 21, fontWeight: '800', marginTop: 3 },
    sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 10, marginTop: 6 },
    helperText: { color: theme.colors.textMuted, fontSize: 12, marginBottom: 12, lineHeight: 18 },
    card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 15, marginBottom: 14 },
    registeredRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: 10 },
    divider: { borderBottomWidth: 1, borderBottomColor: theme.colors.borderSoft },
    regCode: { color: theme.colors.primary, fontSize: 12, fontWeight: '800' },
    regName: { color: theme.colors.text, fontSize: 13, fontWeight: '700', marginTop: 3 },
    regMeta: { color: theme.colors.textMuted, fontSize: 11, marginTop: 3 },
    dropText: { color: theme.colors.danger, fontSize: 12, fontWeight: '800' },
    summaryCard: { backgroundColor: theme.colors.primary, borderRadius: 12, padding: 15, marginTop: 6, marginBottom: 6 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    summaryLabel: { color: '#C0D8D9', fontSize: 12, fontWeight: '700' },
    summaryValue: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
    summaryHint: { color: '#C0D8D9', fontSize: 11, marginTop: 4 },
    summaryWarning: { color: '#FCA5A5', fontSize: 12, marginTop: 8, fontWeight: '700' },
    blockPanel: { alignItems: 'center', backgroundColor: theme.colors.dangerSoft, borderWidth: 1, borderColor: theme.colors.danger, borderRadius: 14, padding: 24, marginBottom: 12 },
    blockTitle: { color: theme.colors.danger, fontSize: 18, fontWeight: '800', marginTop: 12 },
    blockText: { color: theme.colors.danger, fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 19 },
    closedPanel: { alignItems: 'center', backgroundColor: theme.colors.surfaceAlt, borderRadius: 14, padding: 28, marginTop: 6 },
    closedTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginTop: 12 },
    closedText: { color: theme.colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 19 },
});