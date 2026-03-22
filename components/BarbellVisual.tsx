import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { View, StyleSheet, Text } from "react-native";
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
import { Colors } from "@/constants/colors";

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
}

const PLATE_SPACING = 2;

/** Ratio of bar shaft height to total barbell row width */
const BAR_THICKNESS_RATIO = 0.05;
/** Ratio of maximum plate height to total barbell row width */
const PLATE_HEIGHT_RATIO = 0.40;
/** Ratio of plate width to total barbell row width */
const PLATE_WIDTH_RATIO = 0.05;

/** Milliseconds between successive plates starting their slide */
const PLATE_STAGGER_MS = 55;
/** Duration for a single plate to slide off the bar */
const PLATE_EXIT_DURATION_MS = 160;
/** Duration for a single plate to slide onto the bar */
const PLATE_ENTER_DURATION_MS = 180;
/** Distance (px) a plate travels when sliding on or off */
const OFF_SCREEN_DIST = 500;
/** Extra buffer (ms) added after the last plate's animation completes before advancing the phase */
const ANIMATION_BUFFER_MS = 80;
/** Debounce (ms): after plates change, wait this long before sliding new plates on */
const SETTLE_DEBOUNCE_MS = 300;
/** Duration (ms) for the crossfade when only plate colors change */
const COLOR_FADE_MS = 200;
/** Duration (ms) for an element to fade out */
const FADE_OUT_MS = 140;
/** Duration (ms) for an element to fade in */
const FADE_IN_MS = 260;

/**
 * Returns a scaled dimension (height or width) for a plate given the full sorted-descending list
 * of distinct weights currently on the bar. The heaviest plate (rank 0) gets `maxDimension`; each
 * subsequent rank gets `(N - rank) / N × maxDimension`, so N distinct weights produce N
 * evenly-spaced sizes.
 */
function plateDimensionFromWeight(weight: number, maxDimension: number, sortedDistinctWeights: number[]) {
  const n = sortedDistinctWeights.length;
  // n === 0 is unreachable in practice: this function is only called while rendering a plate
  // from a non-empty displayedPlates, so there is always at least one distinct weight.
  if (n === 0) return maxDimension;
  const rank = sortedDistinctWeights.indexOf(weight);
  if (rank !== -1) {
    // rank 0 (heaviest) → (n/n) × maxDimension = maxDimension
    // rank n-1 (lightest) → (1/n) × maxDimension
    return Math.max(1, Math.round(((n - rank) / n) * maxDimension));
  }
  // Fallback for a custom weight not already in the list.
  // sortedDistinctWeights is descending, so findIndex(w => w < weight) returns the index
  // where this custom weight would be inserted:
  //   - returns 0 if heavier than all known plates → effectiveRank 0 → ≈ maxDimension
  //   - returns -1 if lighter than all known plates → effectiveRank n → ≈ 1/(n+1) × maxDimension
  const insertRank = sortedDistinctWeights.findIndex((w) => w < weight);
  const effectiveRank = insertRank === -1 ? n : insertRank;
  return Math.max(1, Math.round(((n - effectiveRank + 1) / (n + 1)) * maxDimension));
}

function expandPlates(plates: PlateResult[]) {
  const expanded: PlateResult[] = [];
  // Ensure plates are ordered heaviest -> lightest so when rendered
  // the largest plates sit closest to the center and smallest on the outside edge.
  const sorted = [...plates].sort((a, b) => b.weight - a.weight);
  for (const plate of sorted) {
    for (let i = 0; i < plate.count; i += 1) {
      expanded.push({ ...plate, count: 1 });
    }
  }
  return expanded;
}

function platesKey(plates: PlateResult[]): string {
  return plates.map((p) => `${p.weight}:${p.count}`).join(",");
}

/**
 * Maps a plate's weight rank within the current set of distinct weights to an appropriate
 * haptic feedback strength. The heaviest plate gets Heavy feedback; the lightest gets Light.
 * Mirrors plateDimensionFromWeight()'s insertion-rank fallback so custom weights that are
 * heavier or lighter than the known set still map to the correct intensity.
 */
function hapticStyleForPlate(weight: number, sortedDistinctWeights: number[]): Haptics.ImpactFeedbackStyle {
  const n = sortedDistinctWeights.length;
  if (n === 0) return Haptics.ImpactFeedbackStyle.Heavy;
  const rank = sortedDistinctWeights.indexOf(weight);
  let effectiveRank: number;
  if (rank !== -1) {
    effectiveRank = rank;
  } else {
    // sortedDistinctWeights is descending; findIndex(w => w < weight) gives the insertion point.
    //   - 0  → heavier than all known plates → effectiveRank 0 → Heavy
    //   - -1 → lighter than all known plates → effectiveRank n → Light
    const insertRank = sortedDistinctWeights.findIndex((w) => w < weight);
    effectiveRank = insertRank === -1 ? n : insertRank;
  }
  const total = n + (rank === -1 ? 1 : 0); // virtual total when weight is unknown
  const ratio = total <= 1 ? 0 : effectiveRank / (total - 1); // 0 for heaviest, 1 for lightest
  if (ratio <= 0.33) return Haptics.ImpactFeedbackStyle.Heavy;
  if (ratio <= 0.66) return Haptics.ImpactFeedbackStyle.Medium;
  return Haptics.ImpactFeedbackStyle.Light;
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
  sortedDistinctWeights: number[];
}

function AnimatedPlate({ plate, side, index, total, phase, maxPlateHeight, plateWidth, marginRight, sortedDistinctWeights }: AnimatedPlateProps) {
  // When mounting during the entering phase, start off-screen immediately to avoid a visible flash.
  const initialX = phase === "entering" ? (side === "left" ? -OFF_SCREEN_DIST : OFF_SCREEN_DIST) : 0;
  const tx = useSharedValue(initialX);

  // Fire haptic feedback when a plate lands (only on the left side to avoid duplicate feedback).
  const hapticStyle = hapticStyleForPlate(plate.weight, sortedDistinctWeights);
  const triggerHaptic = useCallback(() => {
    Haptics.impactAsync(hapticStyle);
  }, [hapticStyle]);

  // Color crossfade: when color changes (without structural change), animate between old and new.
  const [colorPair, setColorPair] = useState({ from: plate.color, to: plate.color });
  const colorFade = useSharedValue(1);

  useEffect(() => {
    setColorPair((prev) => {
      if (prev.to === plate.color) return prev;
      return { from: prev.to, to: plate.color };
    });
  }, [plate.color]);

  useEffect(() => {
    if (colorPair.from === colorPair.to) return;
    colorFade.value = 0;
    colorFade.value = withTiming(1, { duration: COLOR_FADE_MS });
  }, [colorPair.from, colorPair.to, colorFade]);

  const colorFadeStyle = useAnimatedStyle(() => ({ opacity: colorFade.value }));

  useEffect(() => {
    if (phase === "exiting") {
      // Outermost plate exits first.
      // Left side: index 0 is outermost; right side: index total-1 is outermost.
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
      // Innermost plate (closest to bar) enters first — reverse of exit order.
      // Left side: index total-1 is innermost; right side: index 0 is innermost.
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

  const height = plateDimensionFromWeight(plate.weight, maxPlateHeight, sortedDistinctWeights);
  const width = plateDimensionFromWeight(plate.weight, plateWidth, sortedDistinctWeights);
  return (
    <Animated.View style={[animStyle, { marginRight }]}>
      <View
        style={[
          styles.plate,
          {
            width,
            height,
            backgroundColor: colorPair.from,
            overflow: "hidden",
          },
        ]}
      >
        <Animated.View
          style={[StyleSheet.absoluteFill, colorFadeStyle, { backgroundColor: colorPair.to }]}
        />
      </View>
    </Animated.View>
  );
}

function AnimatedPlateStack({
  plates,
  align,
  maxPlateHeight,
  plateWidth,
  phase,
  sortedDistinctWeights,
}: {
  plates: PlateResult[];
  align: "left" | "right";
  maxPlateHeight: number;
  plateWidth: number;
  phase: AnimPhase;
  sortedDistinctWeights: number[];
}) {
  return (
    <View
      style={[
        styles.plateStack,
        align === "right" ? styles.plateStackRight : styles.plateStackLeft,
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
          sortedDistinctWeights={sortedDistinctWeights}
          marginRight={index === plates.length - 1 ? 0 : PLATE_SPACING}
        />
      ))}
    </View>
  );
}

/** Top margin of the summary wrap (mirrors summaryWrap.marginTop style) */
const SUMMARY_MARGIN_TOP = 14;
/** Gap between direct children of summaryWrap (mirrors summaryWrap.gap style) */
const SUMMARY_WRAP_GAP = 6;
/** Extra bottom margin on the label, in addition to the wrap gap (mirrors label.marginBottom style) */
const SUMMARY_LABEL_MARGIN_BOTTOM = 6;
/** Gap between rows within a column (mirrors summaryColumn.gap style) */
const SUMMARY_COLUMN_GAP = 6;

/** Small colored dot in the plate summary list. Crossfades between colors when color changes. */
function AnimatedSummaryDot({ color }: { color: string }) {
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
/** Fallback plate-row content height used before the first onLayout measurement fires */
const FALLBACK_ROW_HEIGHT = 22;
/** Fallback footer height (divider + internal gap + totals row) used before the first onLayout measurement fires */
const FALLBACK_FOOTER_HEIGHT = 48;
/** Fallback error box height (padding 12×2 + ~14px text) used before the first onLayout measurement fires */
const FALLBACK_ERROR_BOX_HEIGHT = 44;

export function BarbellVisual({ plates, unit, perSideWeight, totalWeight, barWeight, errorMessage, infoMessage, isFocused = true }: BarbellVisualProps) {
  const [rowWidth, setRowWidth] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  // Heights measured via onLayout; 0 means "not yet measured" (fallbacks are used instead).
  const [measuredLabelHeight, setMeasuredLabelHeight] = useState(0);
  const [measuredRowHeight, setMeasuredRowHeight] = useState(0);
  const [measuredFooterHeight, setMeasuredFooterHeight] = useState(0);
  const [measuredErrorBoxHeight, setMeasuredErrorBoxHeight] = useState(0);

  // Plates currently rendered in the barbell visual (lags behind `plates` prop during animation).
  const [displayedPlates, setDisplayedPlates] = useState<PlateResult[]>(plates);
  const displayedPlatesRef = useRef<PlateResult[]>(plates);

  const [animPhase, setAnimPhase] = useState<AnimPhase>("idle");

  // Latest desired plates — may be ahead of displayedPlates during animation.
  const pendingRef = useRef<PlateResult[]>(plates);
  const isAnimatingRef = useRef(false);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Settle-debounce state: enter animation only fires after plates have been stable for SETTLE_DEBOUNCE_MS.
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasSettledRef = useRef(true);
  const enterReadyRef = useRef(false); // exit done; waiting for settle before entering

  // Timer ref for the fade transition on the summary totals row.
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Timer ref for the fade transition on the summary plate list.
  const plateListFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // startExitRef breaks the circular dep between tryEnter (which calls startExit after enter completes)
  // and startExit (which depends on tryEnter).
  const startExitRef = useRef<(() => void) | null>(null);

  // Track whether the info message was visible in the previous render.
  // Used to delay the summary entering animation when transitioning from info → plates,
  // so the summary does not start fading in before the info message finishes fading out.
  // Updated via useEffect (after hasAnyPlates is derived) to avoid render-time mutation.
  const infoVisibleRef = useRef(false);

  // Mirror isFocused in a ref so animation callbacks (running in timeouts) can read it
  // without capturing stale closure values. Updated during render so it is always current.
  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;

  // Refs to snap-to-current functions for the summary and plate-list fade animations.
  // These are assigned during render (after the relevant state/values are declared below)
  // so the blur handler — which is declared before those declarations — can call them.
  const snapSummaryRef = useRef<(() => void) | null>(null);
  const snapPlateListRef = useRef<(() => void) | null>(null);

  const updateDisplayedPlates = useCallback((p: PlateResult[]) => {
    displayedPlatesRef.current = p;
    setDisplayedPlates(p);
  }, []);

  // Start the enter animation if both exit is done AND plates have settled.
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
      // If pending changed while we were entering, kick off another exit immediately.
      if (platesKey(pendingRef.current) !== platesKey(enterPlates)) {
        startExitRef.current?.();
      }
    }, enterMs);
  }, [updateDisplayedPlates]);

  // Start the exit animation immediately; after it completes, mark enterReady and let tryEnter take over.
  const startExit = useCallback(() => {
    if (!isFocusedRef.current) return;
    if (isAnimatingRef.current) return;

    const currentPlates = displayedPlatesRef.current;
    if (platesKey(currentPlates) === platesKey(pendingRef.current)) return;

    const currentExpanded = expandPlates(currentPlates);

    if (currentExpanded.length === 0) {
      // Nothing to exit — mark ready, tryEnter will start when settled.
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

  // Keep startExitRef current so tryEnter's timeout can reference it without a circular dep.
  useEffect(() => {
    startExitRef.current = startExit;
  }, [startExit]);

  useEffect(() => {
    pendingRef.current = plates;

    // Color-only change (same weight/count structure): update displayed plates and
    // summary instantly without triggering the slide-out/in animation sequence.
    if (platesKey(displayedPlatesRef.current) === platesKey(plates)) {
      updateDisplayedPlates(plates);
      return;
    }

    if (!isFocusedRef.current) {
      // Not focused: skip the settle debounce and snap to settled immediately.
      // The isFocused effect will kick off the animation sequence on focus return.
      if (settleTimerRef.current !== null) { clearTimeout(settleTimerRef.current); settleTimerRef.current = null; }
      hasSettledRef.current = true;
      return;
    }

    // Reset the settle debounce on every plates change.
    hasSettledRef.current = false;
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      hasSettledRef.current = true;
      tryEnter();
    }, SETTLE_DEBOUNCE_MS);

    // Exit fires immediately; enter waits for the settle timer above.
    if (!isAnimatingRef.current) {
      startExit();
    }
  }, [plates, startExit, tryEnter, updateDisplayedPlates]);

  // When focus is lost, cancel all pending timers and snap displayed plates to the current
  // pending state so the barbell is up to date when the user returns. When focus is
  // regained, trigger the normal animation sequence if the plates have changed.
  useEffect(() => {
    if (!isFocused) {
      if (animTimerRef.current !== null) { clearTimeout(animTimerRef.current); animTimerRef.current = null; }
      if (settleTimerRef.current !== null) { clearTimeout(settleTimerRef.current); settleTimerRef.current = null; }
      if (fadeTimerRef.current !== null) { clearTimeout(fadeTimerRef.current); fadeTimerRef.current = null; }
      if (plateListFadeTimerRef.current !== null) { clearTimeout(plateListFadeTimerRef.current); plateListFadeTimerRef.current = null; }
      isAnimatingRef.current = false;
      enterReadyRef.current = false;
      hasSettledRef.current = true;
      setAnimPhase("idle");
      updateDisplayedPlates(pendingRef.current);
      // Snap summary and plate-list fade state so the component is not left with stale
      // displayed values or a stuck-at-zero opacity when the user returns.
      snapSummaryRef.current?.();
      snapPlateListRef.current?.();
    } else {
      // Focus regained — kick off the animation if the displayed state lags behind.
      startExit();
    }
  }, [isFocused, updateDisplayedPlates, startExit]);

  // Cancel any pending timers on unmount.
  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) clearTimeout(animTimerRef.current);
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
      if (fadeTimerRef.current !== null) clearTimeout(fadeTimerRef.current);
      if (plateListFadeTimerRef.current !== null) clearTimeout(plateListFadeTimerRef.current);
    };
  }, []);

  // Barbell visual uses the animated (lagged) plates.
  const expanded = expandPlates(displayedPlates);
  const leftPlates = [...expanded].reverse();
  const rightPlates = expanded;

  // Distinct weights currently on the bar, sorted heaviest-first.
  // Used to compute rank-based plate heights: heaviest = plateMaxHeight, each step down = 1/N less.
  const sortedDistinctWeights = Array.from(
    new Set(displayedPlates.map((p) => p.weight))
  ).sort((a, b) => b - a);

  // Fade transition for the plate calculation summary text (totals row only).
  // `displayedPerSideWeight` / `displayedTotalWeight` lag behind the incoming props so the old
  // values remain visible while fading out; new values appear after the fade peaks,
  // then fade back in. The plates list updates immediately without animation.
  const summaryOpacity = useSharedValue(1);
  const [displayedPerSideWeight, setDisplayedPerSideWeight] = useState<number | undefined>(perSideWeight);
  const [displayedTotalWeight, setDisplayedTotalWeight] = useState<number | undefined>(totalWeight);

  const summaryKey = `${perSideWeight}_${totalWeight}`;
  const prevSummaryKeyRef = useRef(summaryKey);

  const applyNewSummary = useCallback(
    (newPerSide: number | undefined, newTotal: number | undefined) => {
      setDisplayedPerSideWeight(newPerSide);
      setDisplayedTotalWeight(newTotal);
    },
    []
  );

  // Updated every render so the blur handler (declared earlier) can snap summary state
  // to current even if a fade-out was interrupted mid-way.
  snapSummaryRef.current = () => {
    applyNewSummary(perSideWeight, totalWeight);
    summaryOpacity.value = 1;
  };

  useEffect(() => {
    if (prevSummaryKeyRef.current === summaryKey) return;
    prevSummaryKeyRef.current = summaryKey;

    if (fadeTimerRef.current !== null) clearTimeout(fadeTimerRef.current);

    // Snapshot the incoming values so the timeout closure captures the right data even
    // if the props change again before it fires.
    const snapshotPerSide = perSideWeight;
    const snapshotTotal = totalWeight;

    if (!isFocusedRef.current) {
      // When not focused, skip the fade and snap immediately.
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
    // `perSideWeight` and `totalWeight` are intentionally omitted from the deps array:
    // they are captured as snapshots inside the closure. `summaryKey` already re-runs this effect
    // whenever either value changes.
  }, [summaryKey, applyNewSummary]); // eslint-disable-line react-hooks/exhaustive-deps

  const summaryAnimStyle = useAnimatedStyle(() => ({
    opacity: summaryOpacity.value,
  }));

  // Fade transition for the plate list (summaryColumns).
  // `displayedSummaryPlates` lags behind `plates` so the old list remains visible while fading
  // out; the new list appears after the fade bottoms out, then fades back in.
  const plateListOpacity = useSharedValue(1);
  const [displayedSummaryPlates, setDisplayedSummaryPlates] = useState<PlateResult[]>(() => plates);

  const plateListKey = platesKey(plates);
  const prevPlateListKeyRef = useRef(plateListKey);

  // A key that changes whenever plate colors change (used to sync summary on color-only updates).
  const plateColorsKey = useMemo(() => plates.map((p) => p.color).join(","), [plates]);

  useEffect(() => {
    if (prevPlateListKeyRef.current === plateListKey) return;
    prevPlateListKeyRef.current = plateListKey;

    if (plateListFadeTimerRef.current !== null) clearTimeout(plateListFadeTimerRef.current);

    // Snapshot the incoming plates so the timeout closure captures the right data even
    // if the prop changes again before it fires.
    const snapshotPlates = plates;

    if (!isFocusedRef.current) {
      // When not focused, skip the fade and snap immediately.
      setDisplayedSummaryPlates(snapshotPlates);
      plateListOpacity.value = 1;
      return;
    }

    plateListOpacity.value = withTiming(0, { duration: FADE_OUT_MS, easing: Easing.in(Easing.ease) });

    plateListFadeTimerRef.current = setTimeout(() => {
      plateListFadeTimerRef.current = null;
      setDisplayedSummaryPlates(snapshotPlates);
      plateListOpacity.value = withTiming(1, { duration: FADE_IN_MS, easing: Easing.out(Easing.ease) });
    }, FADE_OUT_MS);
    // `plates` is intentionally omitted from the deps array: it is captured as a snapshot
    // inside the closure. `plateListKey` already re-runs this effect whenever plates change.
  }, [plateListKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // When only plate colors change (structure unchanged), update the summary list immediately
  // without the fade animation. The plateListKey effect handles structural changes.
  useEffect(() => {
    setDisplayedSummaryPlates((prev) =>
      platesKey(prev) === platesKey(plates) ? plates : prev
    );
  }, [plateColorsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const plateListAnimStyle = useAnimatedStyle(() => ({
    opacity: plateListOpacity.value,
  }));

  // Updated every render so the blur handler (declared earlier) can snap plate-list state
  // to current even if a fade-out was interrupted mid-way.
  snapPlateListRef.current = () => {
    setDisplayedSummaryPlates(plates);
    plateListOpacity.value = 1;
  };

  // Plates list renders from the lagged `displayedSummaryPlates` so the fade animation can
  // swap in the new content at the opacity trough without a visible jump.
  // `totalPlateCount` is derived from the current `plates` prop (not lagged) so the column
  // layout math stays correct even during the fade transition.
  const totalPlateCount = expandPlates(plates).length;
  const showTotals = displayedPerSideWeight !== undefined && displayedTotalWeight !== undefined;

  // Dimensions derived from the measured row width (W) using fixed ratios.
  // Fallback values are used only during the initial render before the first layout event fires.
  const barThickness = rowWidth > 0 ? rowWidth * BAR_THICKNESS_RATIO : 16;
  const plateMaxHeight = rowWidth > 0 ? rowWidth * PLATE_HEIGHT_RATIO : 80;
  const plateWidth = rowWidth > 0 ? rowWidth * PLATE_WIDTH_RATIO : 16;

  // Use onLayout-measured heights; fall back to estimates before the first layout fires.
  const effectiveLabelHeight = measuredLabelHeight > 0 ? measuredLabelHeight : FALLBACK_LABEL_HEIGHT;
  const effectiveRowHeight = measuredRowHeight > 0 ? measuredRowHeight : FALLBACK_ROW_HEIGHT;
  const effectiveFooterHeight = measuredFooterHeight > 0 ? measuredFooterHeight : FALLBACK_FOOTER_HEIGHT;
  const effectiveErrorBoxHeight = measuredErrorBoxHeight > 0 ? measuredErrorBoxHeight : FALLBACK_ERROR_BOX_HEIGHT;

  // Calculate how many columns the plates list needs based on available vertical space.
  // summaryHeaderOverhead: label text + label.marginBottom + summaryWrap gap before columns.
  // summaryFooterOverhead: summaryWrap gap before footer + footer height (when totals visible).
  // errorOverhead: error box height + summaryWrap gap before the label (when error is shown).
  const summaryHeaderOverhead = effectiveLabelHeight + SUMMARY_LABEL_MARGIN_BOTTOM + SUMMARY_WRAP_GAP;
  const summaryFooterOverhead = showTotals ? SUMMARY_WRAP_GAP + effectiveFooterHeight : 0;
  const errorOverhead = errorMessage ? effectiveErrorBoxHeight + SUMMARY_WRAP_GAP : 0;
  const plateRowsAvailable =
    containerHeight > 0
      ? containerHeight - plateMaxHeight - SUMMARY_MARGIN_TOP - summaryHeaderOverhead - summaryFooterOverhead - errorOverhead
      : 0;

  // Guard when there are no plates to avoid NaN / division-by-zero in the column math.
  const hasSummaryPlates = totalPlateCount > 0;

  // Column chunks for the faded (lagged) plate list rendered inside summaryColumns.
  const displayedExpandedPlates = expandPlates(displayedSummaryPlates);

  // Keep the summary mounted while either the incoming plates or the lagged displayed
  // plates are non-empty so the old content can fade out cleanly.
  const hasAnyPlates = hasSummaryPlates || displayedExpandedPlates.length > 0;

  // Must match the render condition for the info box (infoMessage && !hasAnyPlates).
  // wasInfoVisible reads the ref before this render updates it; the ref is then updated
  // after render via useEffect so mutations don't happen during the render phase.
  const infoIsVisible = !!(infoMessage && !hasAnyPlates);
  const wasInfoVisible = infoVisibleRef.current;
  useEffect(() => {
    infoVisibleRef.current = infoIsVisible;
  }, [infoIsVisible]);

  // +SUMMARY_COLUMN_GAP in both numerator and denominator accounts for the fact that only
  // (rows - 1) gaps are needed, so the last row's gap should not be charged against capacity.
  // Use the incoming plate count for layout when available; fall back to the displayed count
  // during fade-out (when incoming plates is empty but old content is still visible).
  const effectivePlateCount = totalPlateCount > 0 ? totalPlateCount : displayedExpandedPlates.length;
  const rowsPerCol =
    hasAnyPlates && plateRowsAvailable > 0
      ? Math.max(1, Math.floor((plateRowsAvailable + SUMMARY_COLUMN_GAP) / (effectiveRowHeight + SUMMARY_COLUMN_GAP)))
      : hasAnyPlates
      ? effectivePlateCount
      : 1;

  const displayedColumnChunks: PlateResult[][] =
    displayedExpandedPlates.length > 0
      ? Array.from({ length: Math.max(1, Math.ceil(displayedExpandedPlates.length / rowsPerCol)) }, (_, c) =>
          displayedExpandedPlates.slice(c * rowsPerCol, (c + 1) * rowsPerCol)
        )
      : [];

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        // Guard against sub-pixel layout rounding causing unnecessary re-renders.
        if (Math.abs(h - containerHeight) > 1) setContainerHeight(h);
      }}
    >
      <View
        style={[styles.barbellRow, { height: plateMaxHeight }]}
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
        <View style={[styles.sideWrap, styles.sideWrapLeft]}>
          <AnimatedPlateStack
            plates={leftPlates}
            align="left"
            maxPlateHeight={plateMaxHeight}
            plateWidth={plateWidth}
            phase={animPhase}
            sortedDistinctWeights={sortedDistinctWeights}
          />
        </View>
        <View style={[styles.sideWrap, styles.sideWrapRight]}>
          <AnimatedPlateStack
            plates={rightPlates}
            align="right"
            maxPlateHeight={plateMaxHeight}
            plateWidth={plateWidth}
            phase={animPhase}
            sortedDistinctWeights={sortedDistinctWeights}
          />
        </View>
      </View>

      {infoMessage && !hasAnyPlates && (
        <Animated.View
          entering={FadeIn.duration(FADE_IN_MS)}
          exiting={FadeOut.duration(FADE_OUT_MS)}
          style={styles.infoBox}
        >
          <View style={styles.infoBoxOverlay} />
          <Ionicons name="information-circle" size={16} color={Colors.textSecondary} />
          <Text style={styles.infoText}>{infoMessage}</Text>
        </Animated.View>
      )}

      {hasAnyPlates && (
        <Animated.View
          entering={FadeIn.duration(FADE_IN_MS).delay(wasInfoVisible ? FADE_OUT_MS : 0)}
          style={styles.summaryWrap}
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
              <Ionicons name="alert-circle" size={16} color={Colors.error} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}
          <Animated.View style={[styles.plateListContent, plateListAnimStyle]}>
            <Text
              style={styles.label}
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height;
                if (Math.abs(h - measuredLabelHeight) > 1) setMeasuredLabelHeight(h);
              }}
            >
              Plates
            </Text>
            <View style={styles.summaryColumns}>
              {displayedColumnChunks.map((chunk, colIdx) => (
                <View key={colIdx} style={styles.summaryColumn}>
                  {chunk.map((plate, index) => (
                    <View
                      key={`summary-${plate.weight}-${colIdx}-${index}`}
                      style={styles.summaryRow}
                      onLayout={
                        colIdx === 0 && index === 0
                          ? (e) => {
                              const h = e.nativeEvent.layout.height;
                              if (Math.abs(h - measuredRowHeight) > 1) setMeasuredRowHeight(h);
                            }
                          : undefined
                      }
                    >
                      <AnimatedSummaryDot color={plate.color} />
                      <Text style={styles.summaryText}>{plate.weight} {unit}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          </Animated.View>
          {showTotals && (
            <View
              style={{ gap: SUMMARY_WRAP_GAP }}
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height;
                if (Math.abs(h - measuredFooterHeight) > 1) setMeasuredFooterHeight(h);
              }}
            >
              {hasAnyPlates && <View style={styles.divider} />}
              <Animated.View style={[styles.summaryRow, summaryAnimStyle]}>
                <View style={{ width: 10, alignItems: "center" }}>
                  <Ionicons
                    name={errorMessage ? "close-circle" : "checkmark"}
                    size={14}
                    color={errorMessage ? Colors.error : Colors.success}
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
            </View>
          )}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "space-between",
  },
  barbellRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
  },
  barShaft: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "50%",
    backgroundColor: "#8E8E93",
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
    gap: 6,
  },
  plateListContent: {
    gap: 6,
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
    backgroundColor: Colors.errorGlass,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.error,
  },
  summaryColumns: {
    flexDirection: "row",
    gap: 12,
  },
  summaryColumn: {
    flex: 1,
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
    color: Colors.text,
  },
  summaryTextError: {
    color: Colors.error,
  },
  totalMath: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.glassSeparator,
    marginVertical: 10,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    overflow: "hidden",
    padding: 12,
    marginBottom: 14,
  },
  infoBoxOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.glassBg,
  },
  infoText: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
});
