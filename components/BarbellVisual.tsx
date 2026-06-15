import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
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
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { PlateResult } from "@/lib/calculator";
import { ColorPalette } from "@/constants/colors";
import { useTheme } from "@/hooks/useTheme";
import {
  plateRowLayoutTransition,
  plateRowRelayoutTransition,
  plateRowEntering,
  plateRowExiting,
  plateRowFadeEntering,
  plateRowFadeExiting,
  calculationEntering,
  calculationExiting,
} from "@/components/plateRowAnimation";
import {
  countExpandedByWeight,
  detectPlateListChange,
  expandedPlateKeys,
  shouldAnimatePlateRowEnter,
  shouldAnimatePlateRowLayout,
  shouldFreezePlateRow,
  type PlateListChange,
} from "@/lib/plate-list-change";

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
}

const PLATE_SPACING = 2;

const BAR_THICKNESS_RATIO = 0.05;
const PLATE_HEIGHT_RATIO = 0.40;
const PLATE_WIDTH_RATIO = 0.05;

const PLATE_STAGGER_MS = 55;
const PLATE_EXIT_DURATION_MS = 160;
const PLATE_ENTER_DURATION_MS = 180;
const OFF_SCREEN_DIST = 500;
const ANIMATION_BUFFER_MS = 80;
const SETTLE_DEBOUNCE_MS = 300;
const COLOR_FADE_MS = 200;
/** Duration (ms) for an element to fade out */
const FADE_OUT_MS = 140;
const FADE_IN_MS = 260;
/** Exit (160) + relayout delay (200) + buffer */
const PLATE_LIST_LAYOUT_FREEZE_MS = 400;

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

function expandedPlatesWithKeys(plates: PlateResult[]) {
  const expanded = expandPlates(plates);
  const seen = new Map<number, number>();
  return expanded.map((plate) => {
    const occurrence = seen.get(plate.weight) ?? 0;
    seen.set(plate.weight, occurrence + 1);
    return { plate, key: `${plate.weight}-${occurrence}` };
  });
}

function platesKey(plates: PlateResult[]): string {
  return plates.map((p) => `${p.weight}:${p.count}`).join(",");
}

function platesFullKey(plates: PlateResult[]): string {
  return plates.map((p) => `${p.weight}:${p.count}:${p.color}`).join(",");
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

export function BarbellVisual({ plates, unit, perSideWeight, totalWeight, barWeight, errorMessage, infoMessage, isFocused = true, onAddPlatePress, canAddPlate = true }: BarbellVisualProps) {
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);

  const [rowWidth, setRowWidth] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const [measuredLabelHeight, setMeasuredLabelHeight] = useState(0);
  const [measuredRowHeight, setMeasuredRowHeight] = useState(0);
  const [measuredFooterHeight, setMeasuredFooterHeight] = useState(0);
  const [measuredErrorBoxHeight, setMeasuredErrorBoxHeight] = useState(0);

  const [displayedPlates, setDisplayedPlates] = useState<PlateResult[]>(plates);
  const displayedPlatesRef = useRef<PlateResult[]>(plates);

  const [animPhase, setAnimPhase] = useState<AnimPhase>("idle");

  const pendingRef = useRef<PlateResult[]>(plates);
  const isAnimatingRef = useRef(false);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasSettledRef = useRef(true);
  const enterReadyRef = useRef(false);

  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startExitRef = useRef<(() => void) | null>(null);

  const infoVisibleRef = useRef(false);

  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;

  const snapSummaryRef = useRef<(() => void) | null>(null);

  const prevSummaryPlatesRef = useRef<PlateResult[]>(plates);
  const prevSummaryKeysRef = useRef<Set<string>>(expandedPlateKeys(plates));
  const activePlateListChangeRef = useRef<PlateListChange | null>(null);
  const plateListFreezeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const summaryRowTopsRef = useRef<Map<string, number>>(new Map());
  const [plateListLayoutEpoch, setPlateListLayoutEpoch] = useState(0);

  const updateDisplayedPlates = useCallback((p: PlateResult[]) => {
    displayedPlatesRef.current = p;
    setDisplayedPlates(p);
  }, []);

  const tryEnter = useCallback(() => {
    if (!isFocusedRef.current) return;
    if (!enterReadyRef.current || !hasSettledRef.current || isAnimatingRef.current) return;

    enterReadyRef.current = false;
    const enterPlates = pendingRef.current;
    const enterExpanded = expandPlates(enterPlates);

    updateDisplayedPlates(enterPlates);

    if (enterExpanded.length === 0) {
      setAnimPhase("idle");
      return;
    }

    isAnimatingRef.current = true;
    setAnimPhase("entering");
    const enterMs = (enterExpanded.length - 1) * PLATE_STAGGER_MS + PLATE_ENTER_DURATION_MS + ANIMATION_BUFFER_MS;
    animTimerRef.current = setTimeout(() => {
      setAnimPhase("idle");
      isAnimatingRef.current = false;
      if (platesFullKey(pendingRef.current) !== platesFullKey(enterPlates)) {
        startExitRef.current?.();
      }
    }, enterMs);
  }, [updateDisplayedPlates]);

  const startExit = useCallback(() => {
    if (!isFocusedRef.current) return;
    if (isAnimatingRef.current) return;

    const currentPlates = displayedPlatesRef.current;
    if (platesFullKey(currentPlates) === platesFullKey(pendingRef.current)) return;

    const currentExpanded = expandPlates(currentPlates);

    if (currentExpanded.length === 0) {
      enterReadyRef.current = true;
      tryEnter();
      return;
    }

    isAnimatingRef.current = true;
    enterReadyRef.current = false;
    setAnimPhase("exiting");
    const exitMs = (currentExpanded.length - 1) * PLATE_STAGGER_MS + PLATE_EXIT_DURATION_MS + ANIMATION_BUFFER_MS;
    animTimerRef.current = setTimeout(() => {
      updateDisplayedPlates([]);
      setAnimPhase("idle");
      isAnimatingRef.current = false;
      enterReadyRef.current = true;
      tryEnter();
    }, exitMs);
  }, [updateDisplayedPlates, tryEnter]);

  useEffect(() => {
    startExitRef.current = startExit;
  }, [startExit]);

  useEffect(() => {
    pendingRef.current = plates;

    // No change at all (same weight/count/color): nothing to do.
    if (platesFullKey(displayedPlatesRef.current) === platesFullKey(plates)) {
      return;
    }

    // Color-only change on non-focused screen: update instantly without animation.
    if (!isFocusedRef.current && platesKey(displayedPlatesRef.current) === platesKey(plates)) {
      updateDisplayedPlates(plates);
      return;
    }

    if (!isFocusedRef.current) {
      if (settleTimerRef.current !== null) { clearTimeout(settleTimerRef.current); settleTimerRef.current = null; }
      hasSettledRef.current = true;
      return;
    }

    hasSettledRef.current = false;
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      hasSettledRef.current = true;
      tryEnter();
    }, SETTLE_DEBOUNCE_MS);

    if (!isAnimatingRef.current) {
      startExit();
    }
  }, [plates, startExit, tryEnter, updateDisplayedPlates]);

  useEffect(() => {
    if (!isFocused) {
      if (animTimerRef.current !== null) { clearTimeout(animTimerRef.current); animTimerRef.current = null; }
      if (settleTimerRef.current !== null) { clearTimeout(settleTimerRef.current); settleTimerRef.current = null; }
      if (fadeTimerRef.current !== null) { clearTimeout(fadeTimerRef.current); fadeTimerRef.current = null; }
      isAnimatingRef.current = false;
      enterReadyRef.current = false;
      hasSettledRef.current = true;
      setAnimPhase("idle");
      updateDisplayedPlates(pendingRef.current);
      snapSummaryRef.current?.();
    } else {
      startExit();
    }
  }, [isFocused, updateDisplayedPlates, startExit]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) clearTimeout(animTimerRef.current);
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
      if (fadeTimerRef.current !== null) clearTimeout(fadeTimerRef.current);
      if (plateListFreezeTimerRef.current !== null) clearTimeout(plateListFreezeTimerRef.current);
    };
  }, []);

  useLayoutEffect(() => {
    const change = detectPlateListChange(prevSummaryPlatesRef.current, plates);

    if (change && isFocusedRef.current) {
      activePlateListChangeRef.current = change;
      if (plateListFreezeTimerRef.current !== null) {
        clearTimeout(plateListFreezeTimerRef.current);
      }
      plateListFreezeTimerRef.current = setTimeout(() => {
        plateListFreezeTimerRef.current = null;
        activePlateListChangeRef.current = null;
        setPlateListLayoutEpoch((epoch) => epoch + 1);
      }, PLATE_LIST_LAYOUT_FREEZE_MS);
    } else if (!change && plateListFreezeTimerRef.current === null) {
      activePlateListChangeRef.current = null;
    }

    prevSummaryKeysRef.current = expandedPlateKeys(plates);
    prevSummaryPlatesRef.current = plates;
  }, [plates]);

  useEffect(() => {
    if (!isFocused) {
      if (plateListFreezeTimerRef.current !== null) {
        clearTimeout(plateListFreezeTimerRef.current);
        plateListFreezeTimerRef.current = null;
      }
      activePlateListChangeRef.current = null;
      prevSummaryPlatesRef.current = plates;
      prevSummaryKeysRef.current = expandedPlateKeys(plates);
    }
  }, [isFocused, plates]);

  const expanded = expandPlates(displayedPlates);
  const leftPlates = [...expanded].reverse();
  const rightPlates = expanded;

  const { weightToRankMap, distinctWeightsCount } = useMemo(() => {
    const sorted = Array.from(new Set(displayedPlates.map((p) => p.weight))).sort((a, b) => b - a);
    const map = new Map<number, number>();
    sorted.forEach((w, i) => map.set(w, i));
    return {
      weightToRankMap: map,
      distinctWeightsCount: sorted.length,
    };
  }, [displayedPlates]);

  const totalPlateCount = expandPlates(plates).length;
  const hasSummaryPlates = totalPlateCount > 0;
  const showTotals =
    hasSummaryPlates &&
    perSideWeight !== undefined &&
    totalWeight !== undefined;

  const summaryOpacity = useSharedValue(1);
  const [displayedPerSideWeight, setDisplayedPerSideWeight] = useState(perSideWeight);
  const [displayedTotalWeight, setDisplayedTotalWeight] = useState(totalWeight);

  const summaryKey = `${perSideWeight}_${totalWeight}`;
  const prevSummaryKeyRef = useRef(summaryKey);
  const prevShowTotalsRef = useRef(showTotals);

  const applyNewSummary = useCallback(
    (newPerSide: number | undefined, newTotal: number | undefined) => {
      setDisplayedPerSideWeight(newPerSide);
      setDisplayedTotalWeight(newTotal);
    },
    []
  );

  snapSummaryRef.current = () => {
    applyNewSummary(perSideWeight, totalWeight);
    summaryOpacity.value = 1;
  };

  useEffect(() => {
    const wasShowing = prevShowTotalsRef.current;
    prevShowTotalsRef.current = showTotals;

    const keyChanged = prevSummaryKeyRef.current !== summaryKey;
    prevSummaryKeyRef.current = summaryKey;

    if (!keyChanged && wasShowing === showTotals) return;

    if (fadeTimerRef.current !== null) clearTimeout(fadeTimerRef.current);

    const snapshotPerSide = perSideWeight;
    const snapshotTotal = totalWeight;

    // Appear/disappear uses slide only — sync numbers without fading.
    if (!wasShowing || !showTotals) {
      applyNewSummary(snapshotPerSide, snapshotTotal);
      summaryOpacity.value = 1;
      return;
    }

    if (!keyChanged) return;

    if (!isFocusedRef.current) {
      applyNewSummary(snapshotPerSide, snapshotTotal);
      summaryOpacity.value = 1;
      return;
    }

    summaryOpacity.value = withTiming(0, { duration: FADE_OUT_MS, easing: Easing.in(Easing.ease) });

    fadeTimerRef.current = setTimeout(() => {
      fadeTimerRef.current = null;
      applyNewSummary(snapshotPerSide, snapshotTotal);
      summaryOpacity.value = withTiming(1, { duration: FADE_IN_MS, easing: Easing.out(Easing.ease) });
    }, FADE_OUT_MS);
  }, [summaryKey, showTotals, perSideWeight, totalWeight, applyNewSummary]); // eslint-disable-line react-hooks/exhaustive-deps

  const summaryAnimStyle = useAnimatedStyle(() => ({
    opacity: summaryOpacity.value,
  }));

  const barThickness = rowWidth > 0 ? rowWidth * BAR_THICKNESS_RATIO : 16;
  const plateMaxHeight = rowWidth > 0 ? rowWidth * PLATE_HEIGHT_RATIO : 80;
  const plateWidth = rowWidth > 0 ? rowWidth * PLATE_WIDTH_RATIO : 16;

  const effectiveLabelHeight = measuredLabelHeight > 0 ? measuredLabelHeight : FALLBACK_LABEL_HEIGHT;
  const effectiveRowHeight = measuredRowHeight > 0 ? measuredRowHeight : FALLBACK_ROW_HEIGHT;
  const effectiveFooterHeight = measuredFooterHeight > 0 ? measuredFooterHeight : FALLBACK_FOOTER_HEIGHT;
  const effectiveErrorBoxHeight = measuredErrorBoxHeight > 0 ? measuredErrorBoxHeight : FALLBACK_ERROR_BOX_HEIGHT;

  const summaryHeaderOverhead = effectiveLabelHeight + SUMMARY_LABEL_MARGIN_BOTTOM + SUMMARY_WRAP_GAP;
  const summaryFooterOverhead = showTotals ? SUMMARY_WRAP_GAP + effectiveFooterHeight : 0;
  const errorOverhead = errorMessage ? effectiveErrorBoxHeight + SUMMARY_WRAP_GAP : 0;
  const plateRowsAvailable =
    containerHeight > 0
      ? containerHeight - plateMaxHeight - SUMMARY_MARGIN_TOP - summaryHeaderOverhead - summaryFooterOverhead - errorOverhead
      : 0;

  const summaryExpandedPlates = expandedPlatesWithKeys(plates);

  const hasAnyPlates = hasSummaryPlates;

  const infoIsVisible = !!(infoMessage && !hasAnyPlates);
  const wasInfoVisible = infoVisibleRef.current;
  useEffect(() => {
    infoVisibleRef.current = infoIsVisible;
  }, [infoIsVisible]);

  const effectivePlateCount = totalPlateCount;
  const rowsPerCol =
    hasAnyPlates && plateRowsAvailable > 0
      ? Math.max(1, Math.floor((plateRowsAvailable + SUMMARY_COLUMN_GAP) / (effectiveRowHeight + SUMMARY_COLUMN_GAP)))
      : hasAnyPlates
      ? effectivePlateCount
      : 1;

  const displayedColumnChunks =
    summaryExpandedPlates.length > 0
      ? Array.from({ length: Math.max(1, Math.ceil(summaryExpandedPlates.length / rowsPerCol)) }, (_, c) =>
          summaryExpandedPlates.slice(c * rowsPerCol, (c + 1) * rowsPerCol)
        )
      : [];

  const activePlateListChange =
    detectPlateListChange(prevSummaryPlatesRef.current, plates) ?? activePlateListChangeRef.current;
  const prevSummaryCounts = countExpandedByWeight(prevSummaryPlatesRef.current);
  const nextSummaryCounts = countExpandedByWeight(plates);
  const summaryRowStride = effectiveRowHeight + SUMMARY_COLUMN_GAP;
  void plateListLayoutEpoch;

  const getSummaryColumnMinHeight = (chunk: { plate: PlateResult; key: string }[]) => {
    let minHeight = chunk.length * summaryRowStride - SUMMARY_COLUMN_GAP;
    for (const { plate, key } of chunk) {
      const frozenTop = summaryRowTopsRef.current.get(key);
      if (
        frozenTop !== undefined &&
        shouldFreezePlateRow(plate.weight, activePlateListChange, prevSummaryCounts, nextSummaryCounts)
      ) {
        minHeight = Math.max(minHeight, frozenTop + effectiveRowHeight);
      }
    }
    return Math.max(minHeight, effectiveRowHeight);
  };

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
            phase={animPhase}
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
            phase={animPhase}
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
              <Animated.View layout={plateRowLayoutTransition} style={staticStyles.plateListContent}>
                {onAddPlatePress && (
                  <Animated.View layout={plateRowLayoutTransition} style={staticStyles.platesButtonRow}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.platesButton,
                        pressed && canAddPlate && styles.platesButtonPressed,
                        !canAddPlate && styles.platesButtonDisabled,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        onAddPlatePress();
                      }}
                      disabled={!canAddPlate}
                      onLayout={(e) => {
                        const h = e.nativeEvent.layout.height;
                        if (Math.abs(h - measuredLabelHeight) > 1) setMeasuredLabelHeight(h);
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
                  </Animated.View>
                )}
                <View>
                  <View style={staticStyles.summaryColumns}>
                    {displayedColumnChunks.map((chunk, colIdx) => (
                      <View
                        key={colIdx}
                        style={[
                          staticStyles.summaryColumn,
                          {
                            position: "relative",
                            minHeight: getSummaryColumnMinHeight(chunk),
                          },
                        ]}
                      >
                        {chunk.map(({ plate, key }, index) => {
                          const isNewKey = !prevSummaryKeysRef.current.has(key);
                          const freezeRow = shouldFreezePlateRow(
                            plate.weight,
                            activePlateListChange,
                            prevSummaryCounts,
                            nextSummaryCounts,
                          );
                          const frozenTop = freezeRow ? summaryRowTopsRef.current.get(key) : undefined;
                          const animateLayout = shouldAnimatePlateRowLayout(plate.weight, activePlateListChange);
                          const animateEnter = shouldAnimatePlateRowEnter(
                            plate.weight,
                            isNewKey,
                            activePlateListChange,
                          );
                          const enteringAnimation = isFocused
                            ? animateEnter
                              ? colIdx === 0
                                ? plateRowEntering
                                : plateRowFadeEntering
                              : undefined
                            : undefined;

                          return (
                          <Animated.View
                            key={`summary-${key}`}
                            entering={enteringAnimation}
                            exiting={isFocused ? (colIdx === 0 ? plateRowExiting : plateRowFadeExiting) : undefined}
                            layout={animateLayout && frozenTop === undefined ? plateRowRelayoutTransition : undefined}
                            style={[
                              staticStyles.summaryRow,
                              frozenTop !== undefined
                                ? {
                                    position: "absolute",
                                    top: frozenTop,
                                    left: 0,
                                    right: 0,
                                  }
                                : undefined,
                            ]}
                            onLayout={(e) => {
                              summaryRowTopsRef.current.set(key, e.nativeEvent.layout.y);
                              if (colIdx === 0 && index === 0) {
                                const h = e.nativeEvent.layout.height;
                                if (Math.abs(h - measuredRowHeight) > 1) setMeasuredRowHeight(h);
                              }
                            }}
                          >
                            <AnimatedSummaryDot color={plate.color} styles={styles} />
                            <Text style={styles.summaryText}>{plate.weight} {unit}</Text>
                          </Animated.View>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                </View>
              </Animated.View>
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
                <Animated.View style={[staticStyles.summaryRow, summaryAnimStyle]}>
                  <View style={{ width: 10, alignItems: "center" }}>
                    <Ionicons
                      name={errorMessage ? "close-circle" : "checkmark"}
                      size={14}
                      color={errorMessage ? C.error : C.success}
                    />
                  </View>
                  <Text style={[styles.summaryText, errorMessage ? styles.summaryTextError : undefined]}>
                    {displayedPerSideWeight} {unit}{" "}
                    <Text style={errorMessage ? styles.summaryTextError : styles.totalMath}>
                      × 2{barWeight ? ` + ${barWeight} ${unit}` : ""} ={" "}
                    </Text>
                    {displayedTotalWeight} {unit}
                  </Text>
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
  },
  platesButtonRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
  },
  summaryColumns: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  summaryColumn: {
    gap: 6,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
      ...StyleSheet.absoluteFillObject,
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
      ...StyleSheet.absoluteFillObject,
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
