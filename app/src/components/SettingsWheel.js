// src/components/SettingsWheel.js
import React, { useCallback, useRef, useState } from 'react';
import {
    Animated,
    Dimensions,
    Easing,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

const RADIUS = 105;

export default function SettingsWheel({ items = [] }) {
    const { theme } = useTheme();
    const [open, setOpen] = useState(false);
    const rotation = useRef(new Animated.Value(0)).current;
    const opacity = useRef(new Animated.Value(0)).current;
    const spokes = useRef(items.map(() => new Animated.Value(0))).current;

    const toggle = useCallback(() => {
        const next = !open;
        setOpen(next);

        Animated.parallel([
            Animated.timing(rotation, {
                toValue: next ? 1 : 0,
                duration: 420,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(opacity, {
                toValue: next ? 1 : 0,
                duration: next ? 260 : 180,
                easing: Easing.out(Easing.quad),
                useNativeDriver: true,
            }),
            ...spokes.map((v, i) =>
                Animated.timing(v, {
                    toValue: next ? 1 : 0,
                    duration: 340,
                    delay: next ? i * 40 : (items.length - i) * 25,
                    easing: Easing.out(Easing.back(1.4)),
                    useNativeDriver: true,
                })
            ),
        ]).start();
    }, [open, items.length, rotation, opacity, spokes]);

    const rotationInterpolate = rotation.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '135deg'],
    });

    return (
        <>
            {open ? (
                <Pressable
                    style={styles.scrim}
                    onPress={toggle}
                    accessibilityLabel="Close settings"
                />
            ) : null}

            <View pointerEvents="box-none" style={styles.container}>
                {items.map((item, index) => {
                    const angle = (Math.PI * 2 * index) / items.length - Math.PI / 2;
                    const x = Math.cos(angle) * RADIUS;
                    const y = Math.sin(angle) * RADIUS;
                    const anim = spokes[index];
                    return (
                        <Animated.View
                            key={item.key}
                            style={[
                                styles.spoke,
                                {
                                    backgroundColor: theme.colors.surface,
                                    borderColor: theme.colors.border,
                                    opacity: anim,
                                    transform: [
                                        { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
                                        { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
                                        { scale: anim.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.4, 1.08, 1] }) },
                                    ],
                                },
                            ]}
                        >
                            <Pressable
                                onPress={() => { toggle(); item.onPress?.(); }}
                                style={styles.spokeButton}
                                accessibilityRole="button"
                                accessibilityLabel={item.label}
                            >
                                <Ionicons name={item.icon} size={20} color={theme.colors.primary} />
                                <Text style={[styles.spokeLabel, { color: theme.colors.text }]} numberOfLines={2}>
                                    {item.label}
                                </Text>
                            </Pressable>
                        </Animated.View>
                    );
                })}

                <Animated.View
                    style={[
                        styles.fab,
                        {
                            backgroundColor: theme.colors.primary,
                            transform: [{ rotate: rotationInterpolate }],
                        },
                    ]}
                >
                    <Pressable
                        onPress={toggle}
                        style={styles.fabInner}
                        accessibilityRole="button"
                        accessibilityLabel={open ? 'Close settings wheel' : 'Open settings wheel'}
                        accessibilityState={{ expanded: open }}
                    >
                        <Ionicons name="settings" size={24} color="#FFFFFF" />
                    </Pressable>
                </Animated.View>
            </View>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        right: 22,
        bottom: 26,
        width: 60,
        height: 60,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
    },
    scrim: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.25)',
        zIndex: 40,
    },
    fab: {
        width: 60,
        height: 60,
        borderRadius: 30,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 8,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowOffset: { width: 0, height: 4 },
        shadowRadius: 8,
    },
    fabInner: { width: 60, height: 60, alignItems: 'center', justifyContent: 'center' },
    spoke: {
        position: 'absolute',
        width: 82,
        height: 82,
        borderRadius: 41,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 5,
        shadowColor: '#000',
        shadowOpacity: 0.14,
        shadowOffset: { width: 0, height: 3 },
        shadowRadius: 6,
    },
    spokeButton: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
    spokeLabel: { fontSize: 10, fontWeight: '700', marginTop: 4, textAlign: 'center' },
});