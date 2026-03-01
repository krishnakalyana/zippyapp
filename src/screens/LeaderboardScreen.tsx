import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { fetchDailyLeaderboard, ScoreData } from '../data/firebase';
import { useAuth } from '../context/AuthProvider';
import { ArrowLeft, Trophy } from 'lucide-react-native';

const ZIP_COLOR = '#10B981';
const CHARCOAL = '#1E293B';

interface LeaderboardScreenProps {
    onBack: () => void;
}

export default function LeaderboardScreen({ onBack }: LeaderboardScreenProps) {
    const { user } = useAuth();
    const [scores, setScores] = useState<ScoreData[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadScores = async () => {
            try {
                const today = new Date().toISOString().split('T')[0];
                const data = await fetchDailyLeaderboard(today);
                setScores(data);
            } catch (err) {
                console.error('Leaderboard error:', err);
            } finally {
                setLoading(false);
            }
        };
        loadScores();
    }, []);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const maskPhone = (phone: string) => {
        if (!phone) return 'Anonymous';
        return phone.slice(0, 4) + '***' + phone.slice(-4);
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={onBack}>
                    <ArrowLeft size={24} color={CHARCOAL} />
                </TouchableOpacity>
                <Text style={styles.title}>Daily Leaderboard</Text>
            </View>

            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={ZIP_COLOR} />
                </View>
            ) : scores.length === 0 ? (
                <View style={styles.center}>
                    <Trophy size={48} color="#E2E8F0" style={{ marginBottom: 16 }} />
                    <Text style={styles.emptyText}>No scores yet today.</Text>
                    <Text style={styles.emptySub}>Be the first to complete the Daily Puzzle!</Text>
                </View>
            ) : (
                <FlatList
                    data={scores}
                    keyExtractor={(item) => item.userId}
                    contentContainerStyle={styles.list}
                    renderItem={({ item, index }) => {
                        const isMe = user?.uid === item.userId;
                        return (
                            <View style={[styles.row, isMe && styles.rowMe]}>
                                <View style={styles.rankContainer}>
                                    <Text style={[styles.rankText, isMe && styles.textMe]}>#{index + 1}</Text>
                                </View>
                                <Text style={[styles.phoneText, isMe && styles.textMe]}>
                                    {isMe ? 'You' : maskPhone(item.phoneNumber)}
                                </Text>
                                <Text style={[styles.timeText, isMe && styles.textMe]}>
                                    {formatTime(item.timeInSeconds)}
                                </Text>
                            </View>
                        );
                    }}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9F9F9',
        paddingTop: 60,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        marginBottom: 20,
    },
    backBtn: {
        padding: 8,
        marginRight: 8,
    },
    title: {
        fontSize: 24,
        fontWeight: '800',
        color: CHARCOAL,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    emptyText: {
        fontSize: 18,
        fontWeight: '700',
        color: CHARCOAL,
        marginBottom: 8,
    },
    emptySub: {
        fontSize: 15,
        color: '#64748B',
        textAlign: 'center',
    },
    list: {
        paddingHorizontal: 24,
        paddingBottom: 40,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        paddingVertical: 16,
        paddingHorizontal: 16,
        borderRadius: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
    rowMe: {
        backgroundColor: ZIP_COLOR,
    },
    rankContainer: {
        width: 40,
    },
    rankText: {
        fontSize: 16,
        fontWeight: '800',
        color: '#94A3B8',
    },
    phoneText: {
        flex: 1,
        fontSize: 16,
        fontWeight: '600',
        color: CHARCOAL,
    },
    timeText: {
        fontSize: 16,
        fontWeight: '800',
        color: CHARCOAL,
    },
    textMe: {
        color: '#FFFFFF',
    },
});
