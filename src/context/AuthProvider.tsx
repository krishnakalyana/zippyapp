import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth';

interface AuthContextValue {
    user: FirebaseAuthTypes.User | null;
    isLoading: boolean;
    signInWithPhone: (phoneNumber: string) => Promise<FirebaseAuthTypes.ConfirmationResult>;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const subscriber = auth().onAuthStateChanged((userState) => {
            setUser(userState);
            setIsLoading(false);
        });
        return subscriber; // unsubscribe on unmount
    }, []);

    const signInWithPhone = async (phoneNumber: string) => {
        return await auth().signInWithPhoneNumber(phoneNumber);
    };

    const signOut = async () => {
        await auth().signOut();
    };

    return (
        <AuthContext.Provider value={{ user, isLoading, signInWithPhone, signOut }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
