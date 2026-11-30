// src/components/EmptyState.js
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function EmptyState({ icon = 'albums-outline', title, message }) {
    return (
        <View style={styles.container}>
            <Ionicons name={icon} size={32} color="#A16207" />
            <Text style={styles.title}>{title}</Text>
            {message ? <Text style={styles.message}>{message}</Text> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#DDE5E8',
        borderRadius: 10,
        padding: 24,
        marginTop: 10,
    },
    title: { color: '#142C39', fontSize: 15, fontWeight: '800', marginTop: 11, textAlign: 'center' },
    message: { color: '#61727A', fontSize: 12, lineHeight: 18, marginTop: 6, textAlign: 'center' },
});