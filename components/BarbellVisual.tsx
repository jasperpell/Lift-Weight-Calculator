import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { View, StyleSheet, Text, Pressable, Platform } from "react-native";
import { BlurView } from "expo-blur";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
  FadeIn,
  FadeOut,
  runOnJS,
  LinearTransition,
} from "react-native-reanimated";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { PlateResult } from "@/lib/calculator";
import { ColorPalette } from "@/constants/colors";
import { useTheme } from "@/hooks/useTheme";
import {
  plateRowLayoutTransition,
  calculationEntering,
  calculationExiting,
  clearButtonEntering,
  clearButtonExiting,
  clearButtonLayoutTransition,
} from "@/components/plateRowAnimation";

interface BarbellVisualProps {
  plates: PlateResult[];
  unit: "kg" | "lb";
  perSideWeight?: number;
  totalWeight?: number;
  barWeight?: number;
  errorMessage?: string;
  infoMessage?: string;
  /** When false, all animations and haptics are suppressed (e.g. when the screen is not focused). */
  isFocused?: boolean;
  onAddPlatePress?: () => void;
  canAddPlate?: boolean;
  onClearPlatePress?: () => void;
}

const PLATE_SPACING = 2;
const PLATES_BUTTON_ROW_GAP = 8;

const BAR_THICKNESS_RATIO = 0.05;
const PLATE_HEIGHT_RATIO = 0.40;
const PLATE_WIDTH_RATIO = 0.05;

const PLATE_STAGGER_MS = 55;
const PLATE_EXIT_DURATION_MS = 160;
const PLATE_ENTER_DURATION_MS = 180;
const OFF_SCREEN_DIST = 500;
const ANIMATION_BUFFER_MS = 80;
const COLOR_FADE_MS = 200;
/** Duration (ms) for an element to fade out */
const FADE_OUT_MS = 140;
const FADE_IN_MS = 260;
const calculationTextTransition = LinearTransition.springify();
const delayedCalculationTextTransition = LinearTransition.delay(160).springify();

function calculationUnitStyle(value: number | undefined, size = 17) {
  const digitCount = Math.max(1, Math.abs(value ?? 0).toLocaleString("en-US").length);
  const estimatedNumberWidth = digitCount * size * 0.6;
  return { marginLeft: estimatedNumberWidth + 3 - size * 3 };
}

const SUMMARY_ROW_ENTER_MS = 200;
const SUMMARY_ROW_EXIT_MS = 160;
const SUMMARY_ROW_RELAYOUT_MS = 200;

function plateDimensionFromWeight(weight: number, maxDimension: number, weightToRankMap: Map<number, number>, n: number) {
  if (n === 0) return maxDimension;
  const rank = weightToRankMap.get(weight);
  if (rank !== undefined) {
    return Math.max(1, Math.round(((n - rank) / n) * maxDimension));
  }
  // Fallback if the weight is not in our precomputed map
  return 1;
}

function expandPlates(plates: PlateResult[]) {
  const expanded: PlateResult[] = [];
  const sorted = [...plates].sort((a, b) => b.weight - a.weight);
  for (const plate of sorted) {
    for (let i = 0; i < plate.count; i += 1) {
      expanded.push({ ...plate, count: 1 });
    }
  }
  return expanded;
}

interface ExpandedPlateWithKey {
  plate: PlateResult;
  key: string;
}

function expandedPlatesWithKeys(plates: PlateResult[]): ExpandedPlateWithKey[] {
  const expanded = expandPlates(plates);
  const seen = new Map<number, number>();
  return expanded.map((plate) => {
    const occurrence = seen.get(plate.weight) ?? 0;
    seen.set(plate.weight, occurrence + 1);
    return { plate, key: `${plate.weight}-${occurrence}` };
  });
}

function sortExpandedPlates(items: ExpandedPlateWithKey[]): ExpandedPlateWithKey[] {
  return [...items].sort((a, b) => {
    if (b.plate.weight !== a.plate.weight) return b.plate.weight - a.plate.weight;
    const aOcc = Number.parseInt(a.key.split("-")[1] ?? "0", 10);
    const bOcc = Number.parseInt(b.key.split("-")[1] ?? "0", 10);
    return aOcc - bOcc;
  });
}

function mergeExpandedWithExiting(
  current: ExpandedPlateWithKey[],
  exiting: ExpandedPlateWithKey[],
): ExpandedPlateWithKey[] {
  if (exiting.length === 0) return current;
  const currentKeys = new Set(current.map((p) => p.key));
  const extra = exiting.filter((p) => !currentKeys.has(p.key));
  if (extra.length === 0) return current;
  return sortExpandedPlates([...current, ...extra]);
}

function platesKey(plates: PlateResult[]): string {
  return plates.map((p) => `${p.weight}:${p.count}`).join(",");
}

function platesFullKey(plates: PlateResult[]): string {
  return plates.map((p) => `${p.weight}:${p.count}:${p.color}`).join(",");
}

interface PlateDiff {
  removed: ExpandedPlateWithKey[];
  added: ExpandedPlateWithKey[];
}

function diffExpandedPlates(oldPlates: PlateResult[], newPlates: PlateResult[]): PlateDiff | null {
  const oldExpanded = expandedPlatesWithKeys(oldPlates);
  const newExpanded = expandedPlatesWithKeys(newPlates);
  const newKeySet = new Set(newExpanded.map((p) => p.key));
  const oldKeySet = new Set(oldExpanded.map((p) => p.key));

  const removed = oldExpanded.filter((p) => !newKeySet.has(p.key));
  const added = newExpanded.filter((p) => !oldKeySet.has(p.key));

  if (removed.length === 0 && added.length === 0) return null;

  return { removed, added };
}

interface SummaryPosition {
  top: number;
  left: number;
}

const EMPTY_SUMMARY_POSITIONS: Map<string, SummaryPosition> = new Map();

function gridSlotFromPosition(
  pos: SummaryPosition,
  rowStride: number,
  columnStride: number,
  rowsPerCol: number,
): number {
  const col = Math.round(pos.left / columnStride);
  const row = Math.round(pos.top / rowStride);
  return col * rowsPerCol + row;
}

function exitStaggerIndexByPosition(
  items: ExpandedPlateWithKey[],
  positions: Map<string, SummaryPosition>,
): Map<string, number> {
  const sorted = [...items].sort((a, b) => {
    const posA = positions.get(a.key);
    const posB = positions.get(b.key);
    const topA = posA?.top ?? 0;
    const topB = posB?.top ?? 0;
    if (topB !== topA) return topB - topA;
    return (posA?.left ?? 0) - (posB?.left ?? 0);
  });
  const result = new Map<string, number>();
  sorted.forEach((item, index) => result.set(item.key, index));
  return result;
}

function computeSummaryPositions(
  items: ExpandedPlateWithKey[],
  rowsPerCol: number,
  rowStride: number,
  columnStride: number,
  frozen: Map<string, SummaryPosition>,
): Map<string, SummaryPosition> {
  const positions = new Map<string, SummaryPosition>();

  // Slots occupied by frozen items can't be reused by reflowing items.
  const frozenSlots = new Set<number>();
  for (const item of items) {
    const pos = frozen.get(item.key);
    if (pos) frozenSlots.add(gridSlotFromPosition(pos, rowStride, columnStride, rowsPerCol));
  }

  let slot = 0;
  for (const item of items) {
    if (frozen.has(item.key)) {
      positions.set(item.key, frozen.get(item.key)!);
      continue;
    }
    while (frozenSlots.has(slot)) slot += 1;
    const col = Math.floor(slot / rowsPerCol);
    const row = slot % rowsPerCol;
    positions.set(item.key, {
      top: row * rowStride,
      left: col * columnStride,
    });
    slot += 1;
  }

  return positions;
}

function hapticStyleForPlate(weight: number, weightToRankMap: Map<number, number>, n: number): Haptics.ImpactFeedbackStyle {
  if (n === 0) return Haptics.ImpactFeedbackStyle.Heavy;
  const rank = weightToRankMap.get(weight);
  if (rank !== undefined) {
    const ratio = n <= 1 ? 0 : rank / (n - 1);
    if (ratio <= 0.33) return Haptics.ImpactFeedbackStyle.Heavy;
    if (ratio <= 0.66) return Haptics.ImpactFeedbackStyle.Medium;
    return Haptics.ImpactFeedbackStyle.Light;
  }
  return Haptics.ImpactFeedbackStyle.Heavy;
}

type PlateAnimPhase = "idle" | "exiting" | "entering";
type AnimPhase = "idle" | "exiting" | "entering";

interface AnimatedPlateProps {
  plate: PlateResult;
  side: "left" | "right";
  index: number;
  total: number;
  phase: AnimPhase;
  maxPlateHeight: number;
  plateWidth: number;
  marginRight: number;
  weightToRankMap: Map<number, number>;
  distinctWeightsCount: number;
}

function AnimatedPlate({ plate, side, index, total, phase, maxPlateHeight, plateWidth, marginRight, weightToRankMap, distinctWeightsCount }: AnimatedPlateProps) {
  const initialX = phase === "entering" ? (side === "left" ? -OFF_SCREEN_DIST : OFF_SCREEN_DIST) : 0;
  const tx = useSharedValue(initialX);

  const hapticStyle = hapticStyleForPlate(plate.weight, weightToRankMap, distinctWeightsCount);
  const triggerHaptic = useCallback(() => {
    Haptics.impactAsync(hapticStyle);
  }, [hapticStyle]);

  useEffect(() => {
    if (phase === "exiting") {
      const delay =
        side === "left"
          ? index * PLATE_STAGGER_MS
          : (total - 1 - index) * PLATE_STAGGER_MS;
      const dest = side === "left" ? -OFF_SCREEN_DIST : OFF_SCREEN_DIST;
      tx.value = withDelay(
        delay,
        withTiming(dest, { duration: PLATE_EXIT_DURATION_MS, easing: Easing.in(Easing.quad) })
      );
    } else if (phase === "entering") {
      const delay =
        side === "left"
          ? (total - 1 - index) * PLATE_STAGGER_MS
          : index * PLATE_STAGGER_MS;
      const src = side === "left" ? -OFF_SCREEN_DIST : OFF_SCREEN_DIST;
      tx.value = src;
      tx.value = withDelay(
        delay,
        withTiming(0, { duration: PLATE_ENTER_DURATION_MS, easing: Easing.out(Easing.quad) },
          (finished) => {
            if (finished && side === "left") runOnJS(triggerHaptic)();
          }
        )
      );
    } else {
      tx.value = 0;
    }
  }, [tx, phase, side, index, total, triggerHaptic]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
  }));

  const height = plateDimensionFromWeight(plate.weight, maxPlateHeight, weightToRankMap, distinctWeightsCount);
  const width = plateDimensionFromWeight(plate.weight, plateWidth, weightToRankMap, distinctWeightsCount);
  return (
    <Animated.View style={[animStyle, { marginRight }]}>
      <View
        style={[
          staticStyles.plate,
          {
            width,
            height,
            backgroundColor: plate.color,
          },
        ]}
      />
    </Animated.View>
  );
}

function AnimatedPlateStack({
  plates,
  align,
  maxPlateHeight,
  plateWidth,
  phase,
  weightToRankMap,
  distinctWeightsCount,
}: {
  plates: PlateResult[];
  align: "left" | "right";
  maxPlateHeight: number;
  plateWidth: number;
  phase: AnimPhase;
  weightToRankMap: Map<number, number>;
  distinctWeightsCount: number;
}) {
  return (
    <View
      style={[
        staticStyles.plateStack,
        align === "right" ? staticStyles.plateStackRight : staticStyles.plateStackLeft,
      ]}
    >
      {plates.map((plate, index) => (
        <AnimatedPlate
          key={`${plate.weight}-${index}`}
          plate={plate}
          side={align}
          index={index}
          total={plates.length}
          phase={phase}
          maxPlateHeight={maxPlateHeight}
          plateWidth={plateWidth}
          weightToRankMap={weightToRankMap}
          distinctWeightsCount={distinctWeightsCount}
          marginRight={index === plates.length - 1 ? 0 : PLATE_SPACING}
        />
      ))}
    </View>
  );
}

const SUMMARY_MARGIN_TOP = 14;
const SUMMARY_WRAP_GAP = 0;
const SUMMARY_SECTION_GAP = 6;
const DIVIDER_SPACING = 10;
const SUMMARY_LABEL_MARGIN_BOTTOM = 6;
const SUMMARY_COLUMN_GAP = 6;
const SUMMARY_COL_WIDTH = 72;

function AnimatedPlateSummaryRow({
  phase,
  isFirstColumn,
  top,
  left,
  isFocused,
  exitDelayMs = 0,
  onMeasure,
  onExitComplete,
  children,
}: {
  phase: PlateAnimPhase;
  isFirstColumn: boolean;
  top: number;
  left: number;
  isFocused: boolean;
  exitDelayMs?: number;
  onMeasure?: (height: number) => void;
  onExitComplete?: () => void;
  children: React.ReactNode;
}) {
  const translateX = useSharedValue(
    phase === "entering" && isFocused && isFirstColumn ? -OFF_SCREEN_DIST : 0,
  );
  const opacity = useSharedValue(
    phase === "entering" && isFocused && !isFirstColumn ? 0 : 1,
  );
  const topSv = useSharedValue(top);
  const leftSv = useSharedValue(left);
  const exitStarted = useRef(false);

  const triggerExitComplete = useCallback(() => {
    onExitComplete?.();
  }, [onExitComplete]);

  useEffect(() => {
    if (!isFocused) {
      exitStarted.current = false;
      translateX.value = 0;
      opacity.value = 1;
      topSv.value = top;
      leftSv.value = left;
      return;
    }

    if (phase === "exiting") {
      if (!exitStarted.current) {
        exitStarted.current = true;
        topSv.value = top;
        leftSv.value = left;
        translateX.value = 0;
        opacity.value = 1;
        translateX.value = withDelay(
          exitDelayMs,
          withTiming(
            -OFF_SCREEN_DIST,
            { duration: SUMMARY_ROW_EXIT_MS, easing: Easing.in(Easing.cubic) },
            (finished) => {
              if (finished) runOnJS(triggerExitComplete)();
            },
          ),
        );
      }
      return;
    }

    exitStarted.current = false;

    if (phase === "entering") {
      if (isFirstColumn) {
        translateX.value = -OFF_SCREEN_DIST;
        translateX.value = withTiming(0, {
          duration: SUMMARY_ROW_ENTER_MS,
          easing: Easing.out(Easing.quad),
        });
      } else {
        opacity.value = 0;
        opacity.value = withTiming(1, {
          duration: SUMMARY_ROW_ENTER_MS,
          easing: Easing.out(Easing.quad),
        });
      }
    } else {
      translateX.value = 0;
      opacity.value = 1;
      if (topSv.value !== top) {
        topSv.value = withTiming(top, { duration: SUMMARY_ROW_RELAYOUT_MS });
      }
      if (leftSv.value !== left) {
        leftSv.value = withTiming(left, { duration: SUMMARY_ROW_RELAYOUT_MS });
      }
    }
  }, [phase, isFirstColumn, isFocused, top, left, exitDelayMs, translateX, opacity, topSv, leftSv, triggerExitComplete]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    opacity: opacity.value,
    top: topSv.value,
    left: leftSv.value,
  }));

  return (
    <Animated.View
      style={[staticStyles.summaryRow, staticStyles.summaryRowAbsolute, animStyle]}
      onLayout={onMeasure ? (e) => onMeasure(e.nativeEvent.layout.height) : undefined}
    >
      {children}
    </Animated.View>
  );
}

function AnimatedSummaryDot({ color, styles }: { color: string; styles: ReturnType<typeof makeStyles> }) {
  const [colorPair, setColorPair] = useState({ from: color, to: color });
  const fade = useSharedValue(1);

  useEffect(() => {
    setColorPair((prev) => {
      if (prev.to === color) return prev;
      return { from: prev.to, to: color };
    });
  }, [color]);

  useEffect(() => {
    if (colorPair.from === colorPair.to) return;
    fade.value = 0;
    fade.value = withTiming(1, { duration: COLOR_FADE_MS });
  }, [colorPair.from, colorPair.to, fade]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  return (
    <View style={[styles.summaryDot, { backgroundColor: colorPair.from }]}>
      <Animated.View style={[StyleSheet.absoluteFill, fadeStyle, { backgroundColor: colorPair.to }]} />
    </View>
  );
}

/** Fallback label text height used before the first onLayout measurement fires */
const FALLBACK_LABEL_HEIGHT = 14;
const FALLBACK_ROW_HEIGHT = 22;
const FALLBACK_FOOTER_HEIGHT = 48;
const FALLBACK_ERROR_BOX_HEIGHT = 44;

export function BarbellVisual({ plates, unit, perSideWeight, totalWeight, barWeight, errorMessage, infoMessage, isFocused = true, onAddPlatePress, canAddPlate = true, onClearPlatePress }: BarbellVisualProps) {
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);

  const [rowWidth, setRowWidth] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const [measuredLabelHeight, setMeasuredLabelHeight] = useState(0);
  const [platesButtonWidth, setPlatesButtonWidth] = useState(0);
  const [measuredRowHeight, setMeasuredRowHeight] = useState(0);
  const [measuredFooterHeight, setMeasuredFooterHeight] = useState(0);
  const [measuredErrorBoxHeight, setMeasuredErrorBoxHeight] = useState(0);
  const previousPerSideWeight = useRef(perSideWeight ?? 0);
  const previousTotalWeight = useRef(totalWeight ?? 0);
  const perSideWeightDecreased = (perSideWeight ?? 0) < previousPerSideWeight.current;
  const totalWeightDecreased = (totalWeight ?? 0) < previousTotalWeight.current;
  const calculationTextTransitionFor = (decreased: boolean) =>
    decreased ? delayedCalculationTextTransition : calculationTextTransition;

  useEffect(() => {
    previousPerSideWeight.current = perSideWeight ?? 0;
    previousTotalWeight.current = totalWeight ?? 0;
  }, [perSideWeight, totalWeight]);

  const [displayedPlates, setDisplayedPlates] = useState<PlateResult[]>(plates);
  const displayedPlatesRef = useRef<PlateResult[]>(plates);
  const [barbellDisplayedPlates, setBarbellDisplayedPlates] = useState<PlateResult[]>(plates);
  const barbellDisplayedPlatesRef = useRef<PlateResult[]>(plates);
  const [barbellAnimPhase, setBarbellAnimPhase] = useState<AnimPhase>("idle");

  const [exitingPlates, setExitingPlates] = useState<ExpandedPlateWithKey[]>([]);
  const [platePhases, setPlatePhases] = useState<Map<string, PlateAnimPhase>>(new Map());
  const [exitingSummaryPositions, setExitingSummaryPositions] = useState<Map<string, SummaryPosition>>(new Map());

  const pendingRef = useRef<PlateResult[]>(plates);
  const barbellPendingRef = useRef<PlateResult[]>(plates);
  const isAnimatingRef = useRef(false);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const barbellAnimatingRef = useRef(false);
  const barbellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const rowsPerColRef = useRef(1);
  const rowStrideRef = useRef(FALLBACK_ROW_HEIGHT + SUMMARY_COLUMN_GAP);
  const columnStrideRef = useRef(SUMMARY_COL_WIDTH + 12);
  const applyPlatesChangeRef = useRef<(() => void) | null>(null);

  const infoVisibleRef = useRef(false);

  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;

  const snapSummaryRef = useRef<(() => void) | null>(null);

  const updateDisplayedPlates = useCallback((p: PlateResult[]) => {
    displayedPlatesRef.current = p;
    setDisplayedPlates(p);
  }, []);
  const updateBarbellDisplayedPlates = useCallback((p: PlateResult[]) => {
    barbellDisplayedPlatesRef.current = p;
    setBarbellDisplayedPlates(p);
  }, []);

  const runBarbellTransitionRef = useRef<(() => void) | null>(null);
  const runBarbellTransition = useCallback(() => {
    if (!isFocusedRef.current) {
      updateBarbellDisplayedPlates(barbellPendingRef.current);
      setBarbellAnimPhase("idle");
      barbellAnimatingRef.current = false;
      return;
    }

    if (barbellAnimatingRef.current) return;

    const current = barbellDisplayedPlatesRef.current;
    const next = barbellPendingRef.current;
    if (platesFullKey(current) === platesFullKey(next)) return;

    const currentExpanded = expandPlates(current);
    const nextExpanded = expandPlates(next);
    const finishAndMaybeReplay = () => {
      setBarbellAnimPhase("idle");
      barbellAnimatingRef.current = false;
      if (platesFullKey(barbellDisplayedPlatesRef.current) !== platesFullKey(barbellPendingRef.current)) {
        runBarbellTransitionRef.current?.();
      }
    };

    const startEnter = (target: PlateResult[], expandedTarget: PlateResult[]) => {
      updateBarbellDisplayedPlates(target);
      if (expandedTarget.length === 0) {
        finishAndMaybeReplay();
        return;
      }
      setBarbellAnimPhase("entering");
      const enterMs =
        (expandedTarget.length - 1) * PLATE_STAGGER_MS +
        PLATE_ENTER_DURATION_MS +
        ANIMATION_BUFFER_MS;
      barbellTimerRef.current = setTimeout(() => {
        barbellTimerRef.current = null;
        finishAndMaybeReplay();
      }, enterMs);
    };

    barbellAnimatingRef.current = true;
    if (currentExpanded.length === 0) {
      startEnter(next, nextExpanded);
      return;
    }

    setBarbellAnimPhase("exiting");
    const exitMs =
      (currentExpanded.length - 1) * PLATE_STAGGER_MS +
      PLATE_EXIT_DURATION_MS +
      ANIMATION_BUFFER_MS;
    barbellTimerRef.current = setTimeout(() => {
      barbellTimerRef.current = null;
      const pendingNow = barbellPendingRef.current;
      startEnter(pendingNow, expandPlates(pendingNow));
    }, exitMs);
  }, [updateBarbellDisplayedPlates]);

  const clearPlateAnimation = useCallback(() => {
    setExitingPlates([]);
    setPlatePhases(new Map());
    setExitingSummaryPositions(new Map());
    isAnimatingRef.current = false;
  }, []);

  const handleSummaryExitComplete = useCallback((key: string) => {
    setExitingPlates((prev) => prev.filter((p) => p.key !== key));
    setPlatePhases((prev) => {
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
    setExitingSummaryPositions((prev) => {
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const applyPlatesChange = useCallback(() => {
    if (!isFocusedRef.current) {
      updateDisplayedPlates(pendingRef.current);
      clearPlateAnimation();
      return;
    }

    if (isAnimatingRef.current) return;

    const current = displayedPlatesRef.current;
    const next = pendingRef.current;

    if (platesFullKey(current) === platesFullKey(next)) return;

    if (platesKey(current) === platesKey(next)) {
      updateDisplayedPlates(next);
      return;
    }

    const diff = diffExpandedPlates(current, next);
    if (!diff) return;

    const currentExpanded = expandedPlatesWithKeys(current);
    const beforePositions = computeSummaryPositions(
      currentExpanded,
      rowsPerColRef.current,
      rowStrideRef.current,
      columnStrideRef.current,
      new Map(),
    );

    // Removed rows hold their original slot while sliding out.
    const exitPosSnapshot = new Map<string, SummaryPosition>();
    for (const { key } of diff.removed) {
      const pos = beforePositions.get(key);
      if (pos) exitPosSnapshot.set(key, pos);
    }

    const phases = new Map<string, PlateAnimPhase>();
    for (const { key } of diff.added) phases.set(key, "entering");
    for (const { key } of diff.removed) phases.set(key, "exiting");

    setExitingSummaryPositions(exitPosSnapshot);
    setExitingPlates(diff.removed);
    setPlatePhases(phases);
    updateDisplayedPlates(next);

    const animCount = Math.max(diff.added.length, diff.removed.length);
    if (animCount === 0) return;

    isAnimatingRef.current = true;
    const exitAnimMs =
      diff.removed.length > 0
        ? (diff.removed.length - 1) * PLATE_STAGGER_MS +
          Math.max(SUMMARY_ROW_EXIT_MS, PLATE_ENTER_DURATION_MS, PLATE_EXIT_DURATION_MS)
        : 0;
    const enterAnimMs =
      diff.added.length > 0
        ? (diff.added.length - 1) * PLATE_STAGGER_MS +
          Math.max(SUMMARY_ROW_ENTER_MS, PLATE_ENTER_DURATION_MS, PLATE_EXIT_DURATION_MS)
        : 0;
    const animMs = Math.max(exitAnimMs, enterAnimMs);

    if (animTimerRef.current !== null) clearTimeout(animTimerRef.current);
    animTimerRef.current = setTimeout(() => {
      animTimerRef.current = null;
      clearPlateAnimation();
      if (platesFullKey(displayedPlatesRef.current) !== platesFullKey(pendingRef.current)) {
        applyPlatesChangeRef.current?.();
      }
    }, animMs);
  }, [clearPlateAnimation, updateDisplayedPlates]);

  useEffect(() => {
    applyPlatesChangeRef.current = applyPlatesChange;
  }, [applyPlatesChange]);
  useEffect(() => {
    runBarbellTransitionRef.current = runBarbellTransition;
  }, [runBarbellTransition]);

  useEffect(() => {
    pendingRef.current = plates;
    barbellPendingRef.current = plates;

    if (platesFullKey(displayedPlatesRef.current) === platesFullKey(plates)) {
      return;
    }

    if (!isFocusedRef.current && platesKey(displayedPlatesRef.current) === platesKey(plates)) {
      updateDisplayedPlates(plates);
      return;
    }

    applyPlatesChange();
    runBarbellTransition();
  }, [plates, applyPlatesChange, runBarbellTransition, updateDisplayedPlates]);

  useEffect(() => {
    if (!isFocused) {
      if (animTimerRef.current !== null) {
        clearTimeout(animTimerRef.current);
        animTimerRef.current = null;
      }
      if (fadeTimerRef.current !== null) {
        clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      if (barbellTimerRef.current !== null) {
        clearTimeout(barbellTimerRef.current);
        barbellTimerRef.current = null;
      }
      barbellAnimatingRef.current = false;
      setBarbellAnimPhase("idle");
      updateBarbellDisplayedPlates(barbellPendingRef.current);
      clearPlateAnimation();
      updateDisplayedPlates(pendingRef.current);
      snapSummaryRef.current?.();
    } else {
      applyPlatesChange();
      runBarbellTransition();
    }
  }, [isFocused, updateDisplayedPlates, updateBarbellDisplayedPlates, clearPlateAnimation, applyPlatesChange, runBarbellTransition]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) clearTimeout(animTimerRef.current);
      if (fadeTimerRef.current !== null) clearTimeout(fadeTimerRef.current);
      if (barbellTimerRef.current !== null) clearTimeout(barbellTimerRef.current);
    };
  }, []);

  const { weightToRankMap, distinctWeightsCount } = useMemo(() => {
    const sorted = Array.from(new Set(barbellDisplayedPlates.map((p) => p.weight))).sort((a, b) => b - a);
    const map = new Map<number, number>();
    sorted.forEach((w, i) => map.set(w, i));
    return {
      weightToRankMap: map,
      distinctWeightsCount: sorted.length,
    };
  }, [barbellDisplayedPlates]);

  const barThickness = rowWidth > 0 ? rowWidth * BAR_THICKNESS_RATIO : 16;
  const plateMaxHeight = rowWidth > 0 ? rowWidth * PLATE_HEIGHT_RATIO : 80;
  const plateWidth = rowWidth > 0 ? rowWidth * PLATE_WIDTH_RATIO : 16;

  const barbellExpanded = expandPlates(barbellDisplayedPlates);
  const leftPlates = [...barbellExpanded].reverse();
  const rightPlates = barbellExpanded;

  const totalPlateCount = expandPlates(plates).length;
  const hasSummaryPlates = totalPlateCount > 0;
  const showTotals =
    hasSummaryPlates &&
    perSideWeight !== undefined &&
    totalWeight !== undefined;
  const showTotalsForLayout = showTotals || exitingPlates.length > 0;
  const layoutPlateCount = Math.max(
    expandPlates(displayedPlates).length,
    exitingPlates.length,
  );
  const hasLayoutPlates = layoutPlateCount > 0;

  snapSummaryRef.current = () => {};

  const effectiveLabelHeight = measuredLabelHeight > 0 ? measuredLabelHeight : FALLBACK_LABEL_HEIGHT;
  const effectiveRowHeight = measuredRowHeight > 0 ? measuredRowHeight : FALLBACK_ROW_HEIGHT;
  const effectiveFooterHeight = measuredFooterHeight > 0 ? measuredFooterHeight : FALLBACK_FOOTER_HEIGHT;
  const effectiveErrorBoxHeight = measuredErrorBoxHeight > 0 ? measuredErrorBoxHeight : FALLBACK_ERROR_BOX_HEIGHT;

  const summaryHeaderOverhead = effectiveLabelHeight + SUMMARY_LABEL_MARGIN_BOTTOM + SUMMARY_WRAP_GAP;
  const summaryFooterOverhead = showTotalsForLayout ? SUMMARY_WRAP_GAP + effectiveFooterHeight : 0;
  const errorOverhead = errorMessage ? effectiveErrorBoxHeight + SUMMARY_WRAP_GAP : 0;
  const plateRowsAvailable =
    containerHeight > 0
      ? containerHeight - plateMaxHeight - SUMMARY_MARGIN_TOP - summaryHeaderOverhead - summaryFooterOverhead - errorOverhead
      : 0;

  const summaryRenderPlates = useMemo(() => {
    const current = expandedPlatesWithKeys(displayedPlates);
    const currentKeys = new Set(current.map((p) => p.key));
    const exiting = exitingPlates.filter((p) => !currentKeys.has(p.key));
    return mergeExpandedWithExiting(current, exiting);
  }, [displayedPlates, exitingPlates]);

  const hasAnyPlates = hasSummaryPlates;

  const clearSlideDistance = useMemo(
    () => (platesButtonWidth > 0 ? -(platesButtonWidth + PLATES_BUTTON_ROW_GAP) : -72),
    [platesButtonWidth],
  );
  const clearEntering = useMemo(
    () => (isFocused ? clearButtonEntering(clearSlideDistance) : undefined),
    [isFocused, clearSlideDistance],
  );
  const clearExiting = useMemo(
    () => (isFocused ? clearButtonExiting(clearSlideDistance) : undefined),
    [isFocused, clearSlideDistance],
  );

  const infoIsVisible = !!(infoMessage && !hasAnyPlates);
  const wasInfoVisible = infoVisibleRef.current;
  useEffect(() => {
    infoVisibleRef.current = infoIsVisible;
  }, [infoIsVisible]);

  const rowsPerCol =
    hasLayoutPlates && plateRowsAvailable > 0
      ? Math.max(1, Math.floor((plateRowsAvailable + SUMMARY_COLUMN_GAP) / (effectiveRowHeight + SUMMARY_COLUMN_GAP)))
      : hasLayoutPlates
      ? layoutPlateCount
      : 1;

  const rowStride = effectiveRowHeight + SUMMARY_COLUMN_GAP;
  const columnStride = SUMMARY_COL_WIDTH + 12;

  rowsPerColRef.current = rowsPerCol;
  rowStrideRef.current = rowStride;
  columnStrideRef.current = columnStride;

  const summaryPositions = useMemo(() => {
    const current = expandedPlatesWithKeys(displayedPlates);
    const currentKeys = new Set(current.map((p) => p.key));
    const positions = computeSummaryPositions(
      current,
      rowsPerCol,
      rowStride,
      columnStride,
      EMPTY_SUMMARY_POSITIONS,
    );
    for (const { key } of exitingPlates) {
      if (!currentKeys.has(key)) {
        const exitPos = exitingSummaryPositions.get(key);
        if (exitPos) positions.set(key, exitPos);
      }
    }
    return positions;
  }, [displayedPlates, exitingPlates, exitingSummaryPositions, rowsPerCol, rowStride, columnStride]);

  const exitStaggerByKey = useMemo(() => {
    const exiting = summaryRenderPlates.filter(
      ({ key }) => (platePhases.get(key) ?? "idle") === "exiting",
    );
    return exitStaggerIndexByPosition(exiting, summaryPositions);
  }, [summaryRenderPlates, platePhases, summaryPositions]);

  const summaryGridHeight = useMemo(() => {
    let height = 0;
    for (const { key } of summaryRenderPlates) {
      const pos = summaryPositions.get(key);
      if (!pos) continue;
      height = Math.max(height, pos.top + effectiveRowHeight);
    }
    return height;
  }, [summaryRenderPlates, summaryPositions, effectiveRowHeight]);

  return (
    <View
      style={staticStyles.container}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (Math.abs(h - containerHeight) > 1) setContainerHeight(h);
      }}
    >
      <View
        style={[staticStyles.barbellRow, { height: plateMaxHeight }]}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (Math.abs(w - rowWidth) > 1) setRowWidth(w);
        }}
      >
        <View style={[styles.barShaft, {
          height: barThickness,
          marginTop: -barThickness / 2,
          borderRadius: barThickness / 2,
        }]} />
        <View style={[staticStyles.sideWrap, staticStyles.sideWrapLeft]}>
          <AnimatedPlateStack
            plates={leftPlates}
            align="left"
            maxPlateHeight={plateMaxHeight}
            plateWidth={plateWidth}
            phase={barbellAnimPhase}
            weightToRankMap={weightToRankMap}
            distinctWeightsCount={distinctWeightsCount}
          />
        </View>
        <View style={[staticStyles.sideWrap, staticStyles.sideWrapRight]}>
          <AnimatedPlateStack
            plates={rightPlates}
            align="right"
            maxPlateHeight={plateMaxHeight}
            plateWidth={plateWidth}
            phase={barbellAnimPhase}
            weightToRankMap={weightToRankMap}
            distinctWeightsCount={distinctWeightsCount}
          />
        </View>
      </View>

      <View style={staticStyles.bottomSection}>
      {(hasAnyPlates || onAddPlatePress) && (
        <>
          <Animated.View
            entering={FadeIn.duration(FADE_IN_MS).delay(wasInfoVisible ? FADE_OUT_MS : 0)}
            layout={plateRowLayoutTransition}
            style={staticStyles.summaryWrap}
          >
            {errorMessage && (
              <View
                style={styles.errorBox}
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  if (Math.abs(h - measuredErrorBoxHeight) > 1) setMeasuredErrorBoxHeight(h);
                }}
              >
                <View style={styles.errorBoxOverlay} />
                <Ionicons name="alert-circle" size={16} color={C.error} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}
            <View style={staticStyles.plateListForeground}>
              <View style={staticStyles.plateListContent}>
                {(onAddPlatePress || onClearPlatePress) && (
                  <Animated.View
                    layout={isFocused ? clearButtonLayoutTransition : undefined}
                    style={staticStyles.platesButtonRow}
                  >
                    {onAddPlatePress && (
                      <Pressable
                        style={({ pressed }) => [
                          styles.platesButton,
                          staticStyles.platesButtonAnchor,
                          pressed && canAddPlate && styles.platesButtonPressed,
                          !canAddPlate && styles.platesButtonDisabled,
                        ]}
                        onPress={() => {
                          Haptics.selectionAsync();
                          onAddPlatePress();
                        }}
                        disabled={!canAddPlate}
                        onLayout={(e) => {
                          const { width, height } = e.nativeEvent.layout;
                          if (Math.abs(height - measuredLabelHeight) > 1) setMeasuredLabelHeight(height);
                          if (Math.abs(width - platesButtonWidth) > 1) setPlatesButtonWidth(width);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Add plate"
                        accessibilityHint="Open the list of available unused plates"
                        accessibilityState={{ disabled: !canAddPlate }}
                      >
                        {Platform.OS === "ios" && (
                          <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                        )}
                        <View style={[StyleSheet.absoluteFill, styles.platesButtonOverlay]} />
                        <Text style={styles.platesButtonText}>Plates</Text>
                        <Ionicons name="add" size={14} color={C.text} />
                      </Pressable>
                    )}
                    {onClearPlatePress && hasAnyPlates && (
                      <Animated.View
                        entering={clearEntering}
                        exiting={clearExiting}
                        style={[
                          staticStyles.clearButtonWrap,
                          {
                            left: onAddPlatePress
                              ? platesButtonWidth + PLATES_BUTTON_ROW_GAP
                              : 0,
                          },
                        ]}
                      >
                        <Pressable
                          style={({ pressed }) => [
                            styles.platesButton,
                            pressed && styles.platesButtonPressed,
                          ]}
                          onPress={() => {
                            Haptics.selectionAsync();
                            onClearPlatePress();
                          }}
                          accessibilityRole="button"
                          accessibilityLabel="Clear plates"
                          accessibilityHint="Remove all plates from the barbell"
                        >
                          {Platform.OS === "ios" && (
                            <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                          )}
                          <View style={[StyleSheet.absoluteFill, styles.platesButtonOverlay]} />
                          <Text style={styles.platesButtonText}>Clear</Text>
                          <Ionicons name="trash-outline" size={12} color={C.text} />
                        </Pressable>
                      </Animated.View>
                    )}
                  </Animated.View>
                )}
                <View style={staticStyles.summaryGridStage}>
                <View
                  style={[
                    staticStyles.summaryGrid,
                    { height: summaryGridHeight },
                  ]}
                >
                  {summaryRenderPlates.map(({ plate, key }) => {
                    const phase = platePhases.get(key) ?? "idle";
                    const pos = summaryPositions.get(key);
                    const isFirstColumn = (pos?.left ?? 0) === 0;

                    return (
                      <AnimatedPlateSummaryRow
                        key={`summary-${key}`}
                        phase={phase}
                        isFirstColumn={isFirstColumn}
                        top={pos?.top ?? 0}
                        left={pos?.left ?? 0}
                        isFocused={isFocused}
                        exitDelayMs={(exitStaggerByKey.get(key) ?? 0) * PLATE_STAGGER_MS}
                        onExitComplete={
                          phase === "exiting" ? () => handleSummaryExitComplete(key) : undefined
                        }
                        onMeasure={
                          (pos?.top ?? 0) === 0 && (pos?.left ?? 0) === 0
                            ? (h) => {
                                if (Math.abs(h - measuredRowHeight) > 1) setMeasuredRowHeight(h);
                              }
                            : undefined
                        }
                      >
                        <AnimatedSummaryDot color={plate.color} styles={styles} />
                        <Text style={styles.summaryText}>{plate.weight} {unit}</Text>
                      </AnimatedPlateSummaryRow>
                    );
                  })}
                </View>
                </View>
              </View>
            </View>
          </Animated.View>
          {showTotals && (
            <View style={staticStyles.calculationClip}>
              <Animated.View
                entering={isFocused ? calculationEntering : undefined}
                exiting={isFocused ? calculationExiting : undefined}
                style={[
                  staticStyles.calculationLayer,
                  {
                    gap: DIVIDER_SPACING,
                    paddingTop: hasAnyPlates ? DIVIDER_SPACING : 0,
                    paddingBottom: 12,
                  },
                ]}
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  if (Math.abs(h - measuredFooterHeight) > 1) setMeasuredFooterHeight(h);
                }}
              >
                {hasAnyPlates && <View style={styles.divider} />}
                <Animated.View style={staticStyles.summaryRow}>
                  <View style={{ width: 10, alignItems: "center" }}>
                    <Ionicons
                      name={errorMessage ? "close-circle" : "checkmark"}
                      size={14}
                      color={errorMessage ? C.error : C.success}
                    />
                  </View>
                  {Platform.OS !== "web" ? (
                    <Animated.View
                      layout={LinearTransition.springify()}
                      style={staticStyles.calculationRow}
                    >
                      <View>
                        <AnimatedNumber
                          value={perSideWeight ?? 0}
                          size={17}
                          color={errorMessage ? C.error : C.text}
                          frameAlignment="leading"
                        />
                      </View>
                      <Animated.Text
                        layout={calculationTextTransitionFor(perSideWeightDecreased)}
                        style={[
                          styles.summaryText,
                          calculationUnitStyle(perSideWeight),
                          errorMessage ? styles.summaryTextError : undefined,
                        ]}
                      >
                        {unit}
                      </Animated.Text>
                      <Animated.Text
                        layout={calculationTextTransitionFor(perSideWeightDecreased || totalWeightDecreased)}
                        style={errorMessage ? styles.summaryTextError : styles.totalMath}
                      >
                        × 2{barWeight ? ` + ${barWeight} ${unit}` : ""} =
                      </Animated.Text>
                      <Animated.View layout={calculationTextTransitionFor(totalWeightDecreased)}>
                        <AnimatedNumber
                          value={totalWeight ?? 0}
                          size={17}
                          color={errorMessage ? C.error : C.text}
                          frameAlignment="leading"
                        />
                      </Animated.View>
                      <Animated.Text
                        layout={calculationTextTransitionFor(totalWeightDecreased)}
                        style={[
                          styles.summaryText,
                          calculationUnitStyle(totalWeight),
                          errorMessage ? styles.summaryTextError : undefined,
                        ]}
                      >
                        {unit}
                      </Animated.Text>
                    </Animated.View>
                  ) : (
                    <Text style={[styles.summaryText, errorMessage ? styles.summaryTextError : undefined]}>
                      {perSideWeight} {unit}{" "}
                      <Text style={errorMessage ? styles.summaryTextError : styles.totalMath}>
                        × 2{barWeight ? ` + ${barWeight} ${unit}` : ""} ={" "}
                      </Text>
                      {totalWeight} {unit}
                    </Text>
                  )}
                </Animated.View>
              </Animated.View>
            </View>
          )}
        </>
      )}

      {infoMessage && !hasAnyPlates && (
        <Animated.View
          entering={FadeIn.duration(FADE_IN_MS)}
          exiting={FadeOut.duration(FADE_OUT_MS)}
          style={styles.infoBox}
        >
          <View style={styles.infoBoxOverlay} />
          <Ionicons name="information-circle" size={16} color={C.textSecondary} />
          <Text style={styles.infoText}>{infoMessage}</Text>
        </Animated.View>
      )}
      </View>
    </View>
  );
}

const staticStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-start",
    overflow: "visible",
  },
  bottomSection: {
    marginTop: "auto",
    width: "100%",
    overflow: "visible",
  },
  plateListForeground: {
    zIndex: 2,
    gap: 6,
    overflow: "visible",
  },
  calculationClip: {
    overflow: "hidden",
    zIndex: 1,
  },
  calculationLayer: {
    zIndex: 1,
  },
  barbellRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
  },
  sideWrap: {
    flex: 1,
    justifyContent: "center",
    overflow: "hidden",
  },
  sideWrapLeft: {
    alignItems: "flex-start",
  },
  sideWrapRight: {
    alignItems: "flex-end",
  },
  plateStack: {
    flexDirection: "row",
    alignItems: "center",
  },
  plate: {
    borderRadius: 3,
  },
  plateStackLeft: {
    justifyContent: "flex-start",
  },
  plateStackRight: {
    justifyContent: "flex-end",
  },
  summaryWrap: {
    marginTop: 14,
    gap: SUMMARY_SECTION_GAP,
    overflow: "visible",
  },
  plateListContent: {
    gap: 6,
    overflow: "visible",
  },
  platesButtonRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    overflow: "visible",
    position: "relative",
    alignSelf: "flex-start",
  },
  platesButtonAnchor: {
    zIndex: 1,
  },
  clearButtonWrap: {
    position: "absolute",
    top: 0,
    zIndex: 0,
  },
  summaryGridStage: {
    width: "100%",
    overflow: "visible",
  },
  summaryGrid: {
    position: "relative",
    width: "100%",
    overflow: "visible",
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  calculationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  summaryRowAbsolute: {
    position: "absolute",
  },
});

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    barShaft: {
      position: "absolute",
      left: 0,
      right: 0,
      top: "50%",
      backgroundColor: C.isDark ? "#8E8E93" : "#C7C7CC",
    },
    errorBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: "rgba(255,69,58,0.35)",
      overflow: "hidden",
      padding: 12,
    },
    errorBoxOverlay: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor: C.errorGlass,
    },
    errorText: {
      flex: 1,
      fontSize: 14,
      fontFamily: "Inter_500Medium",
      color: C.error,
    },
    platesButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
      minHeight: 28,
      paddingLeft: 10,
      paddingRight: 7,
      borderRadius: 999,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
      marginBottom: 0,
    },
    platesButtonOverlay: {
      backgroundColor: C.glassHighlight,
      borderRadius: 999,
    },
    platesButtonPressed: {
      opacity: 0.8,
    },
    platesButtonDisabled: {
      opacity: 0.5,
    },
    platesButtonText: {
      fontSize: 12,
      lineHeight: 14,
      fontFamily: "Inter_600SemiBold",
      color: C.text,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      ...(Platform.OS === "android" ? { includeFontPadding: false, textAlignVertical: "center" } : {}),
    },
    summaryDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      overflow: "hidden",
    },
    summaryText: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: C.text,
    },
    summaryTextError: {
      color: C.error,
    },
    totalMath: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.glassSeparator,
    },
    infoBox: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      overflow: "hidden",
      padding: 12,
      marginBottom: 6,
    },
    infoBoxOverlay: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor: C.glassBg,
    },
    infoText: {
      flex: 1,
      fontSize: 15,
      fontFamily: "Inter_500Medium",
      color: C.textSecondary,
    },
  });
}
