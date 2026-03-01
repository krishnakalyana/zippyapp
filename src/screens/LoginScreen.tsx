import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useAuth } from '../context/AuthProvider';
import { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { ArrowLeft } from 'lucide-react-native';

const ZIP_COLOR = '#10B981';
const CHARCOAL = '#1E293B';

interface LoginScreenProps {
    onBack: () => void;
    onSuccess: () => void;
}

export default function LoginScreen({ onBack, onSuccess }: LoginScreenProps) {
    const { signInWithPhone } = useAuth();

    const [phoneNumber, setPhoneNumber] = useState('');
    const [confirm, setConfirm] = useState<FirebaseAuthTypes.ConfirmationResult | null>(null);
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSendCode = async () => {
        if (!phoneNumber) return;
        setLoading(true);
        setError('');
        try {
            const confirmation = await signInWithPhone(phoneNumber);
            setConfirm(confirmation);
        } catch (err: any) {
            setError(err.message || 'Failed to send verification code.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyCode = async () => {
        if (!code || !confirm) return;
        setLoading(true);
        setError('');
        try {
            await confirm.confirm(code);
            onSuccess(); // Navigation handled entirely by parent component
        } catch (err: any) {
            setError(err.message || 'Invalid code.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            <TouchableOpacity style={styles.backBtn} onPress={onBack}>
                <ArrowLeft size={24} color={CHARCOAL} />
            </TouchableOpacity>

            <View style={styles.content}>
                <Text style={styles.title}>Welcome to Zip</Text>
                <Text style={styles.subtitle}>Enter your phone number to play Daily Mode and join the global leaderboard.</Text>

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                {!confirm ? (
                    <>
                        <TextInput
                            style={styles.input}
                            placeholder="+1 234 567 8900"
                            placeholderTextColor="#94A3B8"
                            keyboardType="phone-pad"
                            value={phoneNumber}
                            onChangeText={setPhoneNumber}
                            autoFocus
                        />
                        <TouchableOpacity
                            style={[styles.btn, !phoneNumber && styles.btnDisabled]}
                            onPress={handleSendCode}
                            disabled={!phoneNumber || loading}
                        >
                            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Send Code</Text>}
                        </TouchableOpacity>
                    </>
                ) : (
                    <>
                        <TextInput
                            style={styles.input}
                            placeholder="Enter 6-digit code"
                            placeholderTextColor="#94A3B8"
                            keyboardType="number-pad"
                            value={code}
                            onChangeText={setCode}
                            autoFocus
                        />
                        <TouchableOpacity
                            style={[styles.btn, !code && styles.btnDisabled]}
                            onPress={handleVerifyCode}
                            disabled={!code || loading}
                        >
                            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Verify & Login</Text>}
                        </TouchableOpacity>
                    </>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9F9F9',
        paddingTop: 60,
    },
    backBtn: {
        position: 'absolute',
        top: 60,
        left: 20,
        zIndex: 10,
        padding: 10,
    },
    content: {
        flex: 1,
        paddingHorizontal: 24,
        justifyContent: 'center',
    },
    title: {
        fontSize: 32,
        fontWeight: '800',
        color: CHARCOAL,
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: '#64748B',
        marginBottom: 32,
        lineHeight: 24,
    },
    input: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        padding: 16,
        fontSize: 18,
        color: CHARCOAL,
        marginBottom: 16,
    },
    btn: {
        backgroundColor: ZIP_COLOR,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    btnDisabled: {
        backgroundColor: '#A7F3D0',
    },
    btnText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    errorText: {
        color: '#EF4444',
        marginBottom: 16,
    },
});
