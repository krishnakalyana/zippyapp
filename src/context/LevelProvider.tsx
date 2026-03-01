import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Level } from '../engine/ZipEngine';
import { generateLevel } from '../engine/LevelGenerator';
import LEVELS from '../data/levels';

// ─── Context Type ────────────────────────────────────────────────────────────

interface LevelContextValue {
    /** All available levels (curated + generated) */
    allLevels: Level[];
    /** Current level index */
    levelIndex: number;
    /** Current level object */
    currentLevel: Level;
    /** Navigate to a specific level index */
    setLevelIndex: (idx: number) => void;
    /** Advance to the next level */
    nextLevel: () => void;
    /** Generate a new random level and append it to the pool */
    generateNewLevel: (width: number, height: number) => Promise<void>;
    /** Whether a level is currently being generated */
    isGenerating: boolean;
}

const LevelContext = createContext<LevelContextValue | null>(null);

// ─── Provider ────────────────────────────────────────────────────────────────

interface LevelProviderProps {
    children: ReactNode;
    mode?: 'random' | 'daily';
}

export function LevelProvider({ children, mode = 'random' }: LevelProviderProps) {
    const [curatedLevels] = useState<Level[]>(LEVELS);
    const [generatedLevels, setGeneratedLevels] = useState<Level[]>([]);
    const [dailyLevel, setDailyLevel] = useState<Level | null>(null);
    const [levelIndex, setLevelIndex] = useState(0);
    const [isGenerating, setIsGenerating] = useState(false);

    React.useEffect(() => {
        if (mode === 'daily') {
            const loadDaily = async () => {
                setIsGenerating(true);
                const { getDailySeed, mulberry32 } = require('../engine/random');
                const { generateLevel } = require('../engine/LevelGenerator');
                const seed = getDailySeed();
                const rng = mulberry32(seed);

                // Pick a consistent size, e.g. 5x5
                const level = await generateLevel(5, 5, rng);
                level.name = `Daily ${new Date().toISOString().split('T')[0]}`;
                setDailyLevel(level);
                setIsGenerating(false);
            };
            loadDaily();
        }
    }, [mode]);

    const allLevels = mode === 'daily' ? (dailyLevel ? [dailyLevel] : []) : [...curatedLevels, ...generatedLevels];
    const currentLevel = allLevels[levelIndex] ?? allLevels[0];

    const nextLevel = useCallback(() => {
        setLevelIndex((prev) => (prev + 1) % allLevels.length);
    }, [allLevels.length]);

    const generateNewLevel = useCallback(
        async (width: number, height: number) => {
            setIsGenerating(true);
            try {
                const newLevel = await generateLevel(width, height);
                setGeneratedLevels((prev) => [...prev, newLevel]);
                // Automatically switch to the newly generated level
                setLevelIndex(allLevels.length); // will point to the new level after state update
            } catch (err) {
                console.error('Level generation failed:', err);
            } finally {
                setIsGenerating(false);
            }
        },
        [allLevels.length],
    );

    if (mode === 'daily' && !dailyLevel) {
        return null; // Or a loading spinner
    }

    return (
        <LevelContext.Provider
            value={{
                allLevels,
                levelIndex,
                currentLevel,
                setLevelIndex,
                nextLevel,
                generateNewLevel,
                isGenerating,
            }}
        >
            {children}
        </LevelContext.Provider>
    );
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useLevelContext(): LevelContextValue {
    const ctx = useContext(LevelContext);
    if (!ctx) {
        throw new Error('useLevelContext must be used within a <LevelProvider>');
    }
    return ctx;
}
