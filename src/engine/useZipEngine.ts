import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import {
    Cell,
    Grid,
    Level,
    canAddCell,
    isWin,
    getNextTarget,
    getMaxTarget,
    getHint,
} from './ZipEngine';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ZipEngineState {
    /** Current path of visited cells */
    path: Cell[];
    /** Whether the player has won this level */
    won: boolean;
    /** Hint cell to highlight (or null) */
    hintCell: Cell | null;
    /** True if the player diverged from the solution and hint is unavailable */
    hintDiverged: boolean;
    /** Index up to which the path is "locked" (segment auto-complete) */
    segmentLockedAt: number;
    /** Timestamp when the current level started playing */
    startTime: number | null;
    /** Final completion time in seconds, set when won */
    timeInSeconds: number;
    /** Whether the timer is actively running */
    timerActive: boolean;
}

export interface ZipEngine extends ZipEngineState {
    /** Handle a touch/drag at pixel coordinates; requires a hitTest function */
    handleTouch: (cell: Cell | null) => void;
    /** Reset the current level */
    resetLevel: () => void;
    /** Show a hint for the next move */
    showHint: () => void;
    /** Next target number the player needs to reach */
    nextTarget: number;
    /** Maximum target number on the grid */
    maxTarget: number;
    /** Total cells on the grid */
    totalCells: number;
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useZipEngine(level: Level): ZipEngine {
    const { grid, solution } = level;
    const rows = grid.length;
    const cols = grid[0].length;
    const total = rows * cols;

    // ── State ───────────────────────────────────────────────────────────────

    const [path, setPath] = useState<Cell[]>([]);
    const pathRef = useRef<Cell[]>([]);
    const [won, setWon] = useState(false);
    const [hintCell, setHintCell] = useState<Cell | null>(null);
    const [hintDiverged, setHintDiverged] = useState(false);
    const [segmentLockedAt, setSegmentLockedAt] = useState(0);

    const [startTime, setStartTime] = useState<number | null>(null);
    const [timeInSeconds, setTimeInSeconds] = useState(0);
    const [timerActive, setTimerActive] = useState(false);
    const timerActiveRef = useRef(false);

    // ── Reset when level changes ────────────────────────────────────────────

    useEffect(() => {
        pathRef.current = [];
        setPath([]);
        setWon(false);
        setHintCell(null);
        setHintDiverged(false);
        setSegmentLockedAt(0);
        setStartTime(null);
        setTimeInSeconds(0);
        setTimerActive(false);
        timerActiveRef.current = false;
    }, [level.id]);

    // ── Clear hint when path changes ────────────────────────────────────────

    useEffect(() => {
        setHintCell(null);
        setHintDiverged(false);
    }, [path]);

    // ── Core: handle a cell touch ───────────────────────────────────────────

    const handleTouch = useCallback(
        (cell: Cell | null) => {
            if (won || !cell) return;

            const currentPath = pathRef.current;

            // Auto-undo: if finger goes back to the second-to-last cell, pop
            if (currentPath.length >= 2) {
                const prev = currentPath[currentPath.length - 2];
                if (prev.row === cell.row && prev.col === cell.col) {
                    // Don't undo past a locked segment
                    if (currentPath.length - 1 < segmentLockedAt) return;

                    const newPath = currentPath.slice(0, -1);
                    pathRef.current = newPath;
                    setPath(newPath);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    return;
                }
            }

            // Already on the same cell — ignore
            if (currentPath.length > 0) {
                const last = currentPath[currentPath.length - 1];
                if (last.row === cell.row && last.col === cell.col) return;
            }

            // Validate & add
            if (canAddCell(currentPath, cell, grid)) {
                const newPath = [...currentPath, cell];
                pathRef.current = newPath;
                setPath(newPath);

                // Start timer on first move
                if (newPath.length === 1 && !timerActiveRef.current && !won) {
                    setStartTime(Date.now());
                    setTimerActive(true);
                    timerActiveRef.current = true;
                }

                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

                // ── Auto-complete check ───────────────────────────────────────
                // If the newly added cell is a numbered checkpoint and the path
                // length matches the expected position, lock this segment.
                const cellValue = grid[cell.row][cell.col];
                if (cellValue > 0 && cellValue > 1) {
                    // This is a checkpoint; the path length should match
                    // the position of this number in the solution sequence.
                    // Find where this checkpoint sits in the solution path.
                    const expectedPathLength = solution.findIndex(
                        ([r, c]) => grid[r][c] === cellValue,
                    ) + 1; // +1 because findIndex is 0-based

                    if (expectedPathLength > 0 && newPath.length === expectedPathLength) {
                        setSegmentLockedAt(newPath.length);
                        Haptics.notificationAsync(
                            Haptics.NotificationFeedbackType.Success,
                        );
                    }
                }

                // ── Win check ─────────────────────────────────────────────────
                if (isWin(newPath, grid)) {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    setWon(true);
                    setTimerActive(false);
                    timerActiveRef.current = false;
                    // Timer calculate
                    setStartTime(prevStartTime => {
                        if (prevStartTime) {
                            setTimeInSeconds(Math.floor((Date.now() - prevStartTime) / 1000));
                        }
                        return prevStartTime;
                    });
                }
            }
        },
        [grid, solution, won, segmentLockedAt],
    );

    // ── Reset ───────────────────────────────────────────────────────────────

    const resetLevel = useCallback(() => {
        pathRef.current = [];
        setPath([]);
        setWon(false);
        setHintCell(null);
        setHintDiverged(false);
        setSegmentLockedAt(0);
        setStartTime(null);
        setTimeInSeconds(0);
        setTimerActive(false);
        timerActiveRef.current = false;
    }, []);

    // ── Hint ────────────────────────────────────────────────────────────────

    const showHint = useCallback(() => {
        const hint = getHint(pathRef.current, solution);
        if (hint) {
            setHintCell(hint);
            setHintDiverged(false);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } else {
            setHintCell(null);
            setHintDiverged(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
    }, [solution]);

    // ── Derived values ──────────────────────────────────────────────────────

    const nextTarget = useMemo(() => getNextTarget(path, grid), [path, grid]);
    const maxTarget = useMemo(() => getMaxTarget(grid), [grid]);

    return {
        path,
        won,
        hintCell,
        hintDiverged,
        segmentLockedAt,
        startTime,
        timeInSeconds,
        timerActive,
        handleTouch,
        resetLevel,
        showHint,
        nextTarget,
        maxTarget,
        totalCells: total,
    };
}
