// src/components/ErrorScreen.js
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function ErrorScreen({ title = 'Something went wrong', message, onRetry }) {
    return (
        <View style={styles.container}>
            <Ionicons name="cloud-offline-outline" size={38} color="#A16207" />
            <Text style={styles.title}>{title}</Text>
            {message ? <Text style={styles.message}>{message}</Text> : null}
            {onRetry ? (
                <TouchableOpacity style={styles.button} onPress={onRetry} accessibilityRole="button">
                    <Text style={styles.buttonText}>Try again</Text>
                </TouchableOpacity>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC', padding: 28 },
    title: { color: '#142C39', fontSize: 20, fontWeight: '800', marginTop: 14, textAlign: 'center' },
    message: { color: '#61727A', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 7 },
    button: { backgroundColor: '#174451', borderRadius: 9, paddingHorizontal: 22, paddingVertical: 13, marginTop: 20 },
    buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});