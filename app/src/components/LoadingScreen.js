// src/components/LoadingScreen.js
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

export default function LoadingScreen({ message }) {
    return (
        <View style={styles.container}>
            <ActivityIndicator size="large" color="#B7791F" />
            {message ? <Text style={styles.message}>{message}</Text> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' },
    message: { color: '#61727A', fontSize: 13, marginTop: 12 },
});