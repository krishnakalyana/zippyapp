import firestore from '@react-native-firebase/firestore';

// Disable Firestore disk persistence to avoid SQLite crashes on emulators
// with limited/corrupted storage. Data will still sync to/from the server.
let _firestoreReady = false;
async function getFirestore() {
    if (!_firestoreReady) {
        try {
            await firestore().settings({
                persistence: false,
            });
        } catch (e) {
            // Settings may have already been applied
        }
        _firestoreReady = true;
    }
    return firestore();
}

export interface ScoreData {
    userId: string;
    phoneNumber: string;
    timeInSeconds: number;
    date: string;
    timestamp: number;
}

/**
 * Saves a daily score to Firestore.
 * Overwrites if the user already played today and achieved a better score.
 */
export async function saveDailyScore(userId: string, phoneNumber: string, timeInSeconds: number, dateStr: string) {
    try {
        const db = await getFirestore();
        const docId = `${dateStr}_${userId}`;
        const docRef = db.collection('daily_scores').doc(docId);

        // Keep the best score if they already have one for today
        const docSnap = await docRef.get();
        const existingData = docSnap.data() as ScoreData | undefined;
        if (existingData) {
            if (existingData.timeInSeconds <= timeInSeconds) {
                // Existing score is better or same, don't overwrite
                return;
            }
        }

        await docRef.set({
            userId,
            phoneNumber,
            timeInSeconds,
            date: dateStr,
            timestamp: firestore.FieldValue.serverTimestamp(),
        });
    } catch (err) {
        console.warn('saveDailyScore failed:', err);
    }
}

/**
 * Fetches the top 50 scores for a specific date.
 */
export async function fetchDailyLeaderboard(dateStr: string): Promise<ScoreData[]> {
    try {
        const db = await getFirestore();
        const snapshot = await db
            .collection('daily_scores')
            .where('date', '==', dateStr)
            .limit(50)
            .get();

        const scores = snapshot.docs.map(doc => doc.data() as ScoreData);
        // Sort client-side to avoid needing a composite Firestore index
        scores.sort((a, b) => a.timeInSeconds - b.timeInSeconds);
        return scores;
    } catch (err) {
        console.warn('fetchDailyLeaderboard failed:', err);
        return [];
    }
}
