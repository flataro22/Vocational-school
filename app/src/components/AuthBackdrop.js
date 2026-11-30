// src/components/AuthBackdrop.js
import React from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width: W, height: H } = Dimensions.get('window');

export default function AuthBackdrop({ colors }) {
    const [c1, c2, c3, c4] = colors || ['#D4A72C', '#B7791F', '#176B64', '#0F4A45'];

    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {/* Bottom arc 4 - deepest */}
            <View style={[styles.arc, styles.arc4, { backgroundColor: c4 }]} />
            {/* Bottom arc 3 */}
            <LinearGradient
                colors={[c3, c4]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.arc, styles.arc3]}
            />
            {/* Bottom arc 2 - gold mid */}
            <LinearGradient
                colors={[c1, c2]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.arc, styles.arc2]}
            />
            {/* Bottom arc 1 - gold light (topmost) */}
            <LinearGradient
                colors={['#E5C46A', c1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.arc, styles.arc1]}
            />
        </View>
    );
}

const BASE = {
    position: 'absolute',
    left: -W * 0.25,
    width: W * 1.5,
    borderRadius: W,
};

const styles = StyleSheet.create({
    arc: BASE,
    arc1: { bottom: -H * 0.10, height: H * 0.30 },
    arc2: { bottom: -H * 0.14, height: H * 0.30, opacity: 0.95 },
    arc3: { bottom: -H * 0.19, height: H * 0.32, opacity: 0.92 },
    arc4: { bottom: -H * 0.24, height: H * 0.32, opacity: 0.85 },
});