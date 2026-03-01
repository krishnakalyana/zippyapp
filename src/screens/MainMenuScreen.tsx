import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAuth } from '../context/AuthProvider';
import { Calendar, Shuffle, Trophy } from 'lucide-react-native';

const ZIP_COLOR = '#10B981';
const CHARCOAL = '#1E293B';

interface MainMenuProps {
    onSelectDaily: () => void;
    onSelectRandom: () => void;
    onSelectLeaderboard: () => void;
}

export default function MainMenuScreen({ onSelectDaily, onSelectRandom, onSelectLeaderboard }: MainMenuProps) {
    const { user } = useAuth();

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Zip</Text>
                <Text style={styles.subtitle}>Connect the numbers.</Text>
            </View>

            <View style={styles.menu}>
                <TouchableOpacity style={styles.btn} onPress={onSelectDaily} activeOpacity={0.8}>
                    <Calendar size={24} color="#FFFFFF" />
                    <View style={styles.btnContent}>
                        <Text style={styles.btnTitle}>Daily Puzzle</Text>
                        <Text style={styles.btnSub}>Compete globally</Text>
                    </View>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.btn, styles.randomBtn]} onPress={onSelectRandom} activeOpacity={0.8}>
                    <Shuffle size={24} color={ZIP_COLOR} />
                    <View style={styles.btnContent}>
                        <Text style={[styles.btnTitle, { color: CHARCOAL }]}>Random Level</Text>
                        <Text style={[styles.btnSub, { color: '#64748B' }]}>Infinite practice</Text>
                    </View>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.btn, styles.leaderBtn]} onPress={onSelectLeaderboard} activeOpacity={0.8}>
                    <Trophy size={24} color="#F59E0B" />
                    <View style={styles.btnContent}>
                        <Text style={[styles.btnTitle, { color: CHARCOAL }]}>Leaderboard</Text>
                        <Text style={[styles.btnSub, { color: '#64748B' }]}>Global rankings</Text>
                    </View>
                </TouchableOpacity>
            </View>

            {user && (
                <View style={styles.footer}>
                    <Text style={styles.userText}>Logged in as {user.phoneNumber}</Text>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9F9F9',
        justifyContent: 'center',
        paddingHorizontal: 24,
    },
    header: {
        alignItems: 'center',
        marginBottom: 60,
    },
    title: {
        fontSize: 64,
        fontWeight: '900',
        color: ZIP_COLOR,
        letterSpacing: -2,
    },
    subtitle: {
        fontSize: 18,
        color: CHARCOAL,
        fontWeight: '600',
        marginTop: 8,
    },
    menu: {
        gap: 16,
    },
    btn: {
        backgroundColor: ZIP_COLOR,
        padding: 20,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        shadowColor: ZIP_COLOR,
        shadowOpacity: 0.2,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 5,
    },
    randomBtn: {
        backgroundColor: '#ECFDF5',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        elevation: 2,
    },
    leaderBtn: {
        backgroundColor: '#FFFBEB',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        elevation: 2,
    },
    btnContent: {
        marginLeft: 16,
    },
    btnTitle: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '800',
    },
    btnSub: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 14,
        marginTop: 2,
    },
    footer: {
        position: 'absolute',
        bottom: 40,
        alignSelf: 'center',
    },
    userText: {
        color: '#94A3B8',
        fontSize: 13,
    },
});
