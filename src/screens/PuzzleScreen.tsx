import React, { useCallback, useMemo, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Dimensions,
    PanResponder,
    TouchableOpacity,
    GestureResponderEvent,
    ActivityIndicator,
    Linking,
    Share,
} from 'react-native';
import Svg, { Rect, Text as SvgText, Path as SvgPath, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    withTiming,
    withRepeat,
    FadeIn,
    SlideInDown,
    Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { RotateCcw, ChevronRight, Trophy, Lightbulb, Share2, Shuffle, ArrowLeft, Clock } from 'lucide-react-native';

import { Cell } from '../engine/ZipEngine';
import { useZipEngine } from '../engine/useZipEngine';
import { useLevelContext } from '../context/LevelProvider';
import { useAuth } from '../context/AuthProvider';
import { saveDailyScore } from '../data/firebase';

// ─── Constants ───────────────────────────────────────────────────────────────

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
const MAX_GRID_WIDTH = 500;
const GRID_PADDING = 24;
const CELL_GAP = 6;
const ZIP_COLOR = '#10B981';
const ZIP_LINE_WIDTH = 8;
const BG_COLOR = '#F9F9F9';
const CHARCOAL = '#1E293B';
const CELL_BG = '#FFFFFF';
const VISITED_BG = '#D1FAE5';
const HINT_BG = '#FEF3C7';
const HINT_STROKE = '#F59E0B';
const CELL_RADIUS = 12;

// ─── Pulse animation for active cell ────────────────────────────────────────

interface PulseIndicatorProps {
    x: number;
    y: number;
    size: number;
    visible: boolean;
}

const PulseIndicator = React.memo(({ x, y, size, visible }: PulseIndicatorProps) => {
    const pulseScale = useSharedValue(1);
    const pulseOpacity = useSharedValue(0.6);

    useEffect(() => {
        if (visible) {
            pulseScale.value = withRepeat(
                withSequence(
                    withTiming(1.35, { duration: 800, easing: Easing.out(Easing.ease) }),
                    withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) }),
                ),
                -1, // infinite repeat
                false,
            );
            pulseOpacity.value = withRepeat(
                withSequence(
                    withTiming(0.15, { duration: 800, easing: Easing.out(Easing.ease) }),
                    withTiming(0.5, { duration: 800, easing: Easing.inOut(Easing.ease) }),
                ),
                -1,
                false,
            );
        } else {
            pulseScale.value = 1;
            pulseOpacity.value = 0;
        }
    }, [visible]);

    const animStyle = useAnimatedStyle(() => ({
        position: 'absolute' as const,
        left: x - size * 0.175,
        top: y - size * 0.175,
        width: size * 1.35,
        height: size * 1.35,
        borderRadius: CELL_RADIUS + 4,
        backgroundColor: ZIP_COLOR,
        opacity: pulseOpacity.value,
        transform: [{ scale: pulseScale.value }],
    }));

    if (!visible) return null;

    return <Animated.View style={animStyle} pointerEvents="none" />;
});

// ─── Main Screen ─────────────────────────────────────────────────────────────

interface PuzzleScreenProps {
    onBack?: () => void;
    mode?: 'random' | 'daily';
}

export default function PuzzleScreen({ onBack, mode = 'random' }: PuzzleScreenProps) {
    const { user } = useAuth();
    const {
        currentLevel: level,
        levelIndex,
        nextLevel: goToNextLevel,
        allLevels,
        generateNewLevel,
        isGenerating,
    } = useLevelContext();

    const { grid } = level;
    const rows = grid.length;
    const cols = grid[0].length;

    const engine = useZipEngine(level);
    const {
        path,
        won,
        hintCell,
        hintDiverged,
        startTime,
        timeInSeconds,
        timerActive,
        handleTouch,
        resetLevel,
        showHint,
        nextTarget,
        maxTarget,
        totalCells,
    } = engine;

    const [currentTime, setCurrentTime] = React.useState(0);

    // Update timer display
    React.useEffect(() => {
        let interval: NodeJS.Timeout;
        if (timerActive && startTime) {
            interval = setInterval(() => {
                setCurrentTime(Math.floor((Date.now() - startTime) / 1000));
            }, 1000);
        } else if (won) {
            setCurrentTime(timeInSeconds);
        } else {
            setCurrentTime(0);
        }
        return () => clearInterval(interval);
    }, [timerActive, startTime, won, timeInSeconds]);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    // Save daily score when won
    const scoreSaved = React.useRef(false);
    React.useEffect(() => {
        if (won && mode === 'daily' && user && timeInSeconds > 0 && !scoreSaved.current) {
            scoreSaved.current = true;
            const today = new Date().toISOString().split('T')[0];
            saveDailyScore(user.uid, user.phoneNumber || 'Anonymous', timeInSeconds, today)
                .catch(() => { });
        }
    }, [won, timeInSeconds, mode, user]);

    // ── Layout ────────────────────────────────────────────────────────────────

    const rawGridWidth = Math.min(SCREEN_WIDTH - GRID_PADDING * 2, MAX_GRID_WIDTH);
    const cellSizeByWidth = (rawGridWidth - CELL_GAP * (cols - 1)) / cols;
    const availableHeight = SCREEN_HEIGHT - 260; // reserve for header + footer
    const cellSizeByHeight = (availableHeight - CELL_GAP * (rows - 1)) / rows;
    const cellSize = Math.min(cellSizeByWidth, cellSizeByHeight);
    const gridWidth = cellSize * cols + CELL_GAP * (cols - 1);
    const gridHeight = cellSize * rows + CELL_GAP * (rows - 1);

    // ── Hit Test ──────────────────────────────────────────────────────────────

    const hitTest = useCallback(
        (px: number, py: number): Cell | null => {
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const cx = c * (cellSize + CELL_GAP);
                    const cy = r * (cellSize + CELL_GAP);
                    if (px >= cx && px <= cx + cellSize && py >= cy && py <= cy + cellSize) {
                        return { row: r, col: c };
                    }
                }
            }
            return null;
        },
        [rows, cols, cellSize],
    );

    const cellCenter = useCallback(
        (cell: Cell) => ({
            x: cell.col * (cellSize + CELL_GAP) + cellSize / 2,
            y: cell.row * (cellSize + CELL_GAP) + cellSize / 2,
        }),
        [cellSize],
    );

    // ── Touch handling ────────────────────────────────────────────────────────

    const onTouch = useCallback(
        (px: number, py: number) => {
            const cell = hitTest(px, py);
            handleTouch(cell);
        },
        [hitTest, handleTouch],
    );

    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => true,
                onMoveShouldSetPanResponder: () => true,
                onPanResponderGrant: (evt: GestureResponderEvent) => {
                    const { locationX, locationY } = evt.nativeEvent;
                    onTouch(locationX, locationY);
                },
                onPanResponderMove: (evt: GestureResponderEvent) => {
                    const { locationX, locationY } = evt.nativeEvent;
                    onTouch(locationX, locationY);
                },
            }),
        [onTouch],
    );

    // ── Actions ───────────────────────────────────────────────────────────────

    const nextLevel = useCallback(() => {
        goToNextLevel();
        resetLevel();
    }, [goToNextLevel, resetLevel]);

    const handleGenerateRandom = useCallback(async () => {
        const sizes = [
            [3, 3], [4, 4], [5, 5], [5, 6], [6, 6], [7, 7],
        ];
        const [w, h] = sizes[Math.floor(Math.random() * sizes.length)];
        await generateNewLevel(w, h);
    }, [generateNewLevel]);

    const handleShareWhatsApp = useCallback(async () => {
        const message = `I zipped today's puzzle in ${formatTime(currentTime)}! Can you beat me? 🧩`;
        const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(message)}`;
        try {
            const canOpen = await Linking.canOpenURL(whatsappUrl);
            if (canOpen) {
                await Linking.openURL(whatsappUrl);
            } else {
                // Fallback to native share sheet if WhatsApp isn't installed
                await Share.share({ message });
            }
        } catch {
            // Final fallback to native share sheet
            await Share.share({ message });
        }
    }, [currentTime]);

    // ── Build SVG path ────────────────────────────────────────────────────────

    const zipD = useMemo(() => {
        if (path.length === 0) return '';
        const pts = path.map(cellCenter);
        if (pts.length === 1) {
            return `M ${pts[0].x} ${pts[0].y}`;
        }
        let d = `M ${pts[0].x} ${pts[0].y}`;
        for (let i = 1; i < pts.length; i++) {
            d += ` L ${pts[i].x} ${pts[i].y}`;
        }
        return d;
    }, [path, cellCenter]);

    // ── Visited set ───────────────────────────────────────────────────────────

    const visitedSet = useMemo(() => {
        const s = new Set<string>();
        path.forEach((c) => s.add(`${c.row},${c.col}`));
        return s;
    }, [path]);

    const lastCell = path.length > 0 ? path[path.length - 1] : null;

    // ── Active cell position for pulse ────────────────────────────────────────

    const activePulsePos = useMemo(() => {
        if (!lastCell) return null;
        return {
            x: lastCell.col * (cellSize + CELL_GAP),
            y: lastCell.row * (cellSize + CELL_GAP),
        };
    }, [lastCell, cellSize]);

    // ── Render ────────────────────────────────────────────────────────────────

    return (
        <View style={styles.root}>
            {/* Header */}
            <View style={[styles.header, { width: gridWidth }]}>
                <View style={styles.headerLeft}>
                    {onBack && (
                        <TouchableOpacity onPress={onBack} style={{ marginRight: 12 }}>
                            <ArrowLeft size={24} color={CHARCOAL} />
                        </TouchableOpacity>
                    )}
                    <View>
                        <Text style={styles.levelLabel}>{mode === 'daily' ? 'DAILY MODE' : `LEVEL ${level.id}`}</Text>
                        <Text style={styles.levelName}>{level.name}</Text>
                    </View>
                </View>
                <View style={styles.headerRight}>
                    <View style={styles.timerBadge}>
                        <Clock size={16} color={ZIP_COLOR} />
                        <Text style={styles.timerText}>{formatTime(currentTime)}</Text>
                    </View>
                    {mode !== 'daily' && (
                        <TouchableOpacity
                            onPress={handleGenerateRandom}
                            style={styles.randomBtn}
                            activeOpacity={0.7}
                            disabled={isGenerating}
                        >
                            {isGenerating ? (
                                <ActivityIndicator size="small" color={ZIP_COLOR} />
                            ) : (
                                <Shuffle size={20} color={ZIP_COLOR} />
                            )}
                        </TouchableOpacity>
                    )}
                    {!won && (
                        <TouchableOpacity onPress={showHint} style={styles.hintBtn} activeOpacity={0.7}>
                            <Lightbulb size={20} color="#F59E0B" />
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity onPress={resetLevel} style={styles.resetBtn} activeOpacity={0.7}>
                        <RotateCcw size={22} color={CHARCOAL} />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Progress indicator */}
            <View style={[styles.progressRow, { width: gridWidth }]}>
                <Text style={styles.progressText}>
                    {path.length} / {totalCells} cells
                </Text>
                <View style={styles.progressBarBg}>
                    <View
                        style={[
                            styles.progressBarFill,
                            { width: `${(path.length / totalCells) * 100}%` },
                        ]}
                    />
                </View>
            </View>

            {/* Grid */}
            <View style={[styles.gridContainer, { width: gridWidth, height: gridHeight }]} {...panResponder.panHandlers}>
                {/* Pulse animation behind the active cell */}
                {activePulsePos && (
                    <PulseIndicator
                        x={activePulsePos.x}
                        y={activePulsePos.y}
                        size={cellSize}
                        visible={!won}
                    />
                )}

                {/* SVG layer */}
                <Svg width={gridWidth} height={gridHeight} style={StyleSheet.absoluteFill}>
                    <Defs>
                        <LinearGradient id="zipGrad" x1="0" y1="0" x2="1" y2="1">
                            <Stop offset="0" stopColor="#10B981" />
                            <Stop offset="1" stopColor="#059669" />
                        </LinearGradient>
                    </Defs>

                    {/* Cell backgrounds */}
                    {Array.from({ length: rows }).map((_, r) =>
                        Array.from({ length: cols }).map((_, c) => {
                            const key = `${r},${c}`;
                            const vst = visitedSet.has(key);
                            const isLast = lastCell?.row === r && lastCell?.col === c;
                            const isHint = hintCell?.row === r && hintCell?.col === c;
                            const x = c * (cellSize + CELL_GAP);
                            const y = r * (cellSize + CELL_GAP);

                            let fillColor = CELL_BG;
                            let strokeColor = '#E2E8F0';
                            let sw = 1;
                            if (isLast) {
                                fillColor = ZIP_COLOR;
                                strokeColor = ZIP_COLOR;
                                sw = 2;
                            } else if (vst) {
                                fillColor = VISITED_BG;
                                strokeColor = ZIP_COLOR;
                                sw = 2;
                            } else if (isHint) {
                                fillColor = HINT_BG;
                                strokeColor = HINT_STROKE;
                                sw = 3;
                            }

                            return (
                                <Rect
                                    key={key}
                                    x={x}
                                    y={y}
                                    width={cellSize}
                                    height={cellSize}
                                    rx={CELL_RADIUS}
                                    ry={CELL_RADIUS}
                                    fill={fillColor}
                                    stroke={strokeColor}
                                    strokeWidth={sw}
                                />
                            );
                        }),
                    )}

                    {/* Numbers */}
                    {Array.from({ length: rows }).map((_, r) =>
                        Array.from({ length: cols }).map((_, c) => {
                            const val = grid[r][c];
                            if (val === 0) return null;
                            const vst = visitedSet.has(`${r},${c}`);
                            const isLast = lastCell?.row === r && lastCell?.col === c;
                            const x = c * (cellSize + CELL_GAP) + cellSize / 2;
                            const y = r * (cellSize + CELL_GAP) + cellSize / 2;
                            return (
                                <SvgText
                                    key={`t-${r}-${c}`}
                                    x={x}
                                    y={y}
                                    textAnchor="middle"
                                    alignmentBaseline="central"
                                    fontSize={cellSize * 0.42}
                                    fontWeight="800"
                                    fill={vst || isLast ? '#FFFFFF' : CHARCOAL}
                                >
                                    {val}
                                </SvgText>
                            );
                        }),
                    )}

                    {/* Zip line */}
                    {zipD.length > 0 && (
                        <SvgPath
                            d={zipD}
                            stroke="url(#zipGrad)"
                            strokeWidth={ZIP_LINE_WIDTH}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                        />
                    )}

                    {/* Dot on the tip */}
                    {lastCell && (() => {
                        const center = cellCenter(lastCell);
                        return (
                            <Rect
                                x={center.x - ZIP_LINE_WIDTH * 0.75}
                                y={center.y - ZIP_LINE_WIDTH * 0.75}
                                width={ZIP_LINE_WIDTH * 1.5}
                                height={ZIP_LINE_WIDTH * 1.5}
                                rx={ZIP_LINE_WIDTH}
                                fill="#FFFFFF"
                                stroke={ZIP_COLOR}
                                strokeWidth={2}
                            />
                        );
                    })()}
                </Svg>
            </View>

            {/* Next target + hint feedback */}
            {!won && (
                <View style={styles.hintRow}>
                    <Text style={styles.hintText}>
                        Next target:{' '}
                        <Text style={styles.hintNumber}>{nextTarget}</Text>
                        {' '}of{' '}
                        <Text style={styles.hintNumber}>{maxTarget}</Text>
                    </Text>
                    {hintDiverged && (
                        <Text style={styles.divergedText}>
                            Wrong path — undo moves and try the hint again
                        </Text>
                    )}
                </View>
            )}

            {/* Bottom: Share to WhatsApp */}
            <View style={styles.bottomBar}>
                <TouchableOpacity
                    style={styles.shareBtn}
                    onPress={handleShareWhatsApp}
                    activeOpacity={0.8}
                >
                    <Share2 size={18} color="#FFFFFF" />
                    <Text style={styles.shareBtnText}>Share to WhatsApp</Text>
                </TouchableOpacity>
            </View>

            {/* Win overlay */}
            {won && (
                <Animated.View entering={FadeIn.duration(300)} style={styles.winOverlay}>
                    <Animated.View entering={SlideInDown.springify().damping(12)} style={styles.winCard}>
                        <View style={styles.trophyCircle}>
                            <Trophy size={40} color="#F59E0B" />
                        </View>
                        <Text style={styles.winTitle}>Level Complete!</Text>
                        <Text style={styles.winSub}>You cleared "{level.name}" in {formatTime(currentTime)} 🎉</Text>
                        <TouchableOpacity style={styles.shareBtn} onPress={handleShareWhatsApp} activeOpacity={0.85}>
                            <Share2 size={18} color="#FFFFFF" />
                            <Text style={styles.shareBtnText}>Share Result</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.nextBtn} onPress={nextLevel} activeOpacity={0.85}>
                            <Text style={styles.nextBtnText}>Next Level</Text>
                            <ChevronRight size={20} color="#FFFFFF" />
                        </TouchableOpacity>
                    </Animated.View>
                </Animated.View>
            )}
        </View>
    );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: BG_COLOR,
        alignItems: 'center',
        paddingTop: 60,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    timerBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        gap: 6,
    },
    timerText: {
        color: ZIP_COLOR,
        fontWeight: '700',
        fontSize: 14,
    },
    levelLabel: {
        fontSize: 13,
        fontWeight: '700',
        letterSpacing: 1.5,
        color: ZIP_COLOR,
        marginBottom: 2,
    },
    levelName: {
        fontSize: 26,
        fontWeight: '800',
        color: CHARCOAL,
    },
    randomBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#ECFDF5',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
        borderWidth: 1,
        borderColor: '#A7F3D0',
    },
    hintBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#FFFBEB',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
        borderWidth: 1,
        borderColor: '#FDE68A',
    },
    resetBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
    },
    progressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
        gap: 10,
    },
    progressText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#94A3B8',
        width: 80,
    },
    progressBarBg: {
        flex: 1,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#E2E8F0',
        overflow: 'hidden',
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 3,
        backgroundColor: ZIP_COLOR,
    },
    gridContainer: {
        alignSelf: 'center',
    },
    hintRow: {
        marginTop: 24,
    },
    hintText: {
        fontSize: 15,
        color: '#94A3B8',
        fontWeight: '500',
    },
    hintNumber: {
        fontWeight: '800',
        color: ZIP_COLOR,
    },
    divergedText: {
        fontSize: 13,
        color: '#EF4444',
        fontWeight: '600',
        marginTop: 6,
    },
    bottomBar: {
        position: 'absolute',
        bottom: 40,
        alignSelf: 'center',
    },
    shareBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#25D366',
        paddingVertical: 14,
        paddingHorizontal: 24,
        borderRadius: 16,
        gap: 8,
        shadowColor: '#25D366',
        shadowOpacity: 0.3,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
    },
    shareBtnText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '700',
    },
    winOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.45)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 100,
    },
    winCard: {
        width: SCREEN_WIDTH - 64,
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        paddingVertical: 36,
        paddingHorizontal: 28,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 8 },
        elevation: 10,
    },
    trophyCircle: {
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: '#FEF3C7',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    winTitle: {
        fontSize: 24,
        fontWeight: '800',
        color: CHARCOAL,
        marginBottom: 6,
    },
    winSub: {
        fontSize: 15,
        color: '#64748B',
        marginBottom: 28,
    },
    nextBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: ZIP_COLOR,
        paddingVertical: 14,
        paddingHorizontal: 28,
        borderRadius: 16,
        gap: 6,
    },
    nextBtnText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
});
