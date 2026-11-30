import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function SystemLogo({ size = 80, style }) {
    const scale = size / 80;

    return (
        <View
            style={[styles.frame, { width: size, height: size, borderRadius: size * 0.28 }, style]}
            accessible
            accessibilityRole="image"
            accessibilityLabel="Vocational Portal original logo"
        >
            <View style={[styles.innerFrame, { borderRadius: size * 0.22 }]}>
                <View style={[styles.shield, { transform: [{ scale }] }]}>
                    <View style={styles.shieldTop} />
                    <View style={styles.shieldPoint} />
                </View>

                <View style={[styles.building, { transform: [{ scale }] }]}>
                    <View style={styles.roof} />
                    <View style={styles.buildingBody}>
                        <View style={styles.door} />
                        <View style={styles.windowLeft} />
                        <View style={styles.windowRight} />
                    </View>
                    <View style={styles.baseLine} />
                </View>

                <View style={[styles.path, { transform: [{ scale }] }]}>
                    <View style={styles.pathLine} />
                    <View style={styles.pathArrow} />
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    frame: {
        justifyContent: 'center',
        alignItems: 'center',
        alignSelf: 'center',
        backgroundColor: '#FFFFFF',
        borderWidth: 1.5,
        borderColor: '#BFDBFE',
        shadowColor: '#2563EB',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.18,
        shadowRadius: 12,
        elevation: 4,
    },
    innerFrame: {
        width: '84%',
        height: '84%',
        overflow: 'hidden',
        backgroundColor: '#EAF4FF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    shield: {
        position: 'absolute',
        width: 50,
        height: 58,
        top: 11,
        alignItems: 'center',
    },
    shieldTop: {
        width: 50,
        height: 43,
        borderRadius: 12,
        backgroundColor: '#3B82F6',
        borderBottomLeftRadius: 18,
        borderBottomRightRadius: 18,
    },
    shieldPoint: {
        position: 'absolute',
        bottom: 0,
        width: 22,
        height: 22,
        backgroundColor: '#3B82F6',
        transform: [{ rotate: '45deg' }],
    },
    building: {
        position: 'absolute',
        top: 26,
        width: 34,
        height: 33,
        alignItems: 'center',
    },
    roof: {
        width: 0,
        height: 0,
        borderLeftWidth: 18,
        borderRightWidth: 18,
        borderBottomWidth: 12,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderBottomColor: '#FFFFFF',
    },
    buildingBody: {
        width: 29,
        height: 20,
        backgroundColor: '#FFFFFF',
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: 4,
    },
    door: { width: 7, height: 13, backgroundColor: '#2563EB' },
    windowLeft: { width: 5, height: 7, backgroundColor: '#7DD3FC' },
    windowRight: { width: 5, height: 7, backgroundColor: '#7DD3FC' },
    baseLine: { width: 38, height: 3, borderRadius: 2, backgroundColor: '#FFFFFF' },
    path: {
        position: 'absolute',
        right: 12,
        bottom: 10,
        width: 25,
        height: 27,
        alignItems: 'center',
    },
    pathLine: {
        width: 7,
        height: 24,
        borderRadius: 5,
        backgroundColor: '#D4A72C',
        transform: [{ rotate: '35deg' }],
    },
    pathArrow: {
        position: 'absolute',
        top: 0,
        width: 11,
        height: 11,
        borderTopWidth: 4,
        borderRightWidth: 4,
        borderColor: '#FDE68A',
        transform: [{ rotate: '-10deg' }],
    },
});