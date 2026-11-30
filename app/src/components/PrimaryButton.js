// src/components/PrimaryButton.js
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function PrimaryButton({
    label,
    onPress,
    disabled,
    loading,
    icon = 'arrow-forward',
    variant = 'primary',
    style,
}) {
    const isDisabled = disabled || loading;
    const isDanger = variant === 'danger';
    const isGhost = variant === 'ghost';

    return (
        <TouchableOpacity
            style={[
                styles.button,
                isDanger && styles.danger,
                isGhost && styles.ghost,
                isDisabled && styles.disabled,
                style,
            ]}
            onPress={onPress}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: isDisabled }}
        >
            {loading ? (
                <ActivityIndicator color={isGhost ? '#176B64' : '#FFFFFF'} />
            ) : (
                <>
                    <Text style={[styles.text, isGhost && styles.ghostText]}>{label}</Text>
                    {icon ? (
                        <Ionicons
                            name={icon}
                            size={18}
                            color={isGhost ? '#176B64' : '#FFFFFF'}
                        />
                    ) : null}
                </>
            )}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    button: {
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        backgroundColor: '#176B64',
        borderRadius: 9,
        paddingHorizontal: 15,
        marginTop: 18,
    },
    danger: { backgroundColor: '#A14336' },
    ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#176B64' },
    disabled: { opacity: 0.55 },
    text: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    ghostText: { color: '#176B64' },
});