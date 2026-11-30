// src/components/Field.js
import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

export default function Field({
    label,
    value,
    onChangeText,
    placeholder,
    multiline,
    style: inputStyle,
    labelStyle,
    hint,
    ...inputProps
}) {
    return (
        <View style={styles.field}>
            {label ? <Text style={[styles.label, labelStyle]}>{label}</Text> : null}
            <TextInput
                {...inputProps}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor="#829197"
                style={[styles.input, multiline && styles.multiline, inputStyle]}
                multiline={multiline}
            />
            {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    field: { flex: 1, marginTop: 11 },
    label: { color: '#334B55', fontSize: 12, fontWeight: '700', marginBottom: 6 },
    input: {
        minHeight: 48,
        borderWidth: 1,
        borderColor: '#D3DEE1',
        borderRadius: 9,
        paddingHorizontal: 12,
        color: '#142C39',
        fontSize: 14,
        backgroundColor: '#FFFFFF',
    },
    multiline: { minHeight: 78, textAlignVertical: 'top', paddingTop: 11 },
    hint: { color: '#829197', fontSize: 11, marginTop: 5 },
});