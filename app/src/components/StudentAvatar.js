import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

export default function StudentAvatar({ fullName, photoUri, size = 64 }) {
    const initials = (fullName || 'Student')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('');
    const avatarContent = photoUri
        ? <Image source={{ uri: photoUri }} style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]} />
        : <View style={[styles.initialsCircle, { width: size, height: size, borderRadius: size / 2 }]}><Text style={[styles.initials, { fontSize: Math.max(16, size * 0.31) }]}>{initials}</Text></View>;

    return <View style={styles.avatarWrap}>{avatarContent}</View>;
}

const styles = StyleSheet.create({
    avatarWrap: { position: 'relative', alignSelf: 'flex-start' },
    initialsCircle: { backgroundColor: '#C58B18', alignItems: 'center', justifyContent: 'center' },
    initials: { color: '#FFFFFF', fontWeight: '800' },
    image: { backgroundColor: '#E7ECEE' },
});