import React, { useState, useEffect, useRef, useCallback } from "react";
import { View, StyleSheet, Text } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from "react-native-reanimated";
import { PlateResult } from "@/lib/calculator";
import { Colors } from "@/constants/colors";

interface BarbellVisualProps {
  plates: PlateResult[];
  unit: "kg" | "lb";
  perSideWeight?: number;
  totalWeight?: number;
  barWeight?: number;
}

// Standard Olympic men's barbell proportions (all in mm)
const BAR_TOTAL_LENGTH_MM = 2200;
const SHAFT_DIAMETER_MM = 28;
const MAX_PLATE_DIAMETER_MM = 450; // 45 kg / 100 lb plate outer diameter
const PLATE_THICKNESS_MM = 51;    // Standard plate flange width

// Ratios relative to total bar length — used to derive pixel dimensions from display width
const SHAFT_DIAMETER_RATIO = SHAFT_DIAMETER_MM / BAR_TOTAL_LENGTH_MM;    // ≈ 0.013
const MAX_PLATE_HEIGHT_RATIO = MAX_PLATE_DIAMETER_MM / BAR_TOTAL_LENGTH_MM; // ≈ 0.205
const PLATE_WIDTH_RATIO = PLATE_THICKNESS_MM / BAR_TOTAL_LENGTH_MM;        // ≈ 0.023
const PLATE_SPACING_RATIO = 6 / BAR_TOTAL_LENGTH_MM;                       // ≈ 0.003 (small gap between plates)

// Absolute minimums (px) so elements remain visible on very narrow displays
const MIN_SHAFT_HEIGHT = 6;
const MIN_PLATE_HEIGHT = 40;
const MIN_PLATE_WIDTH = 10;
const MIN_PLATE_SPACING = 1;

function computeDimensions(containerWidth: number) {
  const shaftHeight = Math.max(MIN_SHAFT_HEIGHT, Math.round(containerWidth * SHAFT_DIAMETER_RATIO));
  const maxPlateHeight = Math.max(MIN_PLATE_HEIGHT, Math.round(containerWidth * MAX_PLATE_HEIGHT_RATIO));
  const plateWidth = Math.max(MIN_PLATE_WIDTH, Math.round(containerWidth * PLATE_WIDTH_RATIO));
  const plateSpacing = Math.max(MIN_PLATE_SPACING, Math.round(containerWidth * PLATE_SPACING_RATIO));
  const rowHeight = maxPlateHeight + shaftHeight * 2;
  return { shaftHeight, maxPlateHeight, plateWidth, plateSpacing, rowHeight };
}

// Fallback dimensions used before the first layout measurement
const DEFAULT_DIMS = computeDimensions(360);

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

const SIZE_LEVELS = [45, 35, 25, 20, 15, 10, 5, 2.5, 1.25, 0.5, 0.25];

function plateHeightFromWeight(weight: number, maxHeight: number) {
  const idx = SIZE_LEVELS.indexOf(weight);
  if (idx !== -1) {
    const numerator = SIZE_LEVELS.length - idx; // 45=>11, 35=>10, ... 5=>5, 2.5=>4, 1.25=>3, ...
    return Math.round((numerator / SIZE_LEVELS.length) * maxHeight);
  }
  // Fallback for custom weights: proportional to 45, minimum 5% of plate height
  const proportional = Math.round((weight / 45) * maxHeight);
  return Math.max(Math.round(maxHeight * 0.05), proportional);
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
}

function AnimatedPlate({ plate, side, index, total, phase, maxPlateHeight, plateWidth, marginRight }: AnimatedPlateProps) {
  // When mounting during the entering phase, start off-screen immediately to avoid a visible flash.
  const initialX = phase === "entering" ? (side === "left" ? -OFF_SCREEN_DIST : OFF_SCREEN_DIST) : 0;
  const tx = useSharedValue(initialX);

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
        withTiming(0, { duration: PLATE_ENTER_DURATION_MS, easing: Easing.out(Easing.quad) })
      );
    } else {
      tx.value = 0;
    }
  }, [tx, phase, side, index, total]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
  }));

  const height = plateHeightFromWeight(plate.weight, maxPlateHeight);
  return (
    <Animated.View style={[animStyle, { marginRight }]}>
      <View
        style={[
          styles.plate,
          {
            width: plateWidth,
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
  plateSpacing,
  phase,
}: {
  plates: PlateResult[];
  align: "left" | "right";
  maxPlateHeight: number;
  plateWidth: number;
  plateSpacing: number;
  phase: AnimPhase;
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
          marginRight={index === plates.length - 1 ? 0 : plateSpacing}
        />
      ))}
    </View>
  );
}

export function BarbellVisual({ plates, unit, perSideWeight, totalWeight, barWeight }: BarbellVisualProps) {
  const [containerWidth, setContainerWidth] = useState(0);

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

  // startExitRef breaks the circular dep between tryEnter (which calls startExit after enter completes)
  // and startExit (which depends on tryEnter).
  const startExitRef = useRef<(() => void) | null>(null);

  const updateDisplayedPlates = useCallback((p: PlateResult[]) => {
    displayedPlatesRef.current = p;
    setDisplayedPlates(p);
  }, []);

  // Start the enter animation if both exit is done AND plates have settled.
  const tryEnter = useCallback(() => {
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
  }, [plates, startExit, tryEnter]);

  // Cancel any pending timers on unmount.
  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) clearTimeout(animTimerRef.current);
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
      if (fadeTimerRef.current !== null) clearTimeout(fadeTimerRef.current);
    };
  }, []);

  // Barbell visual uses the animated (lagged) plates.
  const expanded = expandPlates(displayedPlates);
  const leftPlates = [...expanded].reverse();
  const rightPlates = expanded;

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

  useEffect(() => {
    if (prevSummaryKeyRef.current === summaryKey) return;
    prevSummaryKeyRef.current = summaryKey;

    const FADE_OUT_MS = 140;
    const FADE_IN_MS = 260;

    if (fadeTimerRef.current !== null) clearTimeout(fadeTimerRef.current);

    // Snapshot the incoming values so the timeout closure captures the right data even
    // if the props change again before it fires.
    const snapshotPerSide = perSideWeight;
    const snapshotTotal = totalWeight;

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

  // Plates list uses the `plates` prop directly so it updates immediately without animation.
  const summaryPlates = expandPlates(plates);
  const showTotals = displayedPerSideWeight !== undefined && displayedTotalWeight !== undefined;

  // Compute all barbell dimensions from the measured container width.
  // Falls back to DEFAULT_DIMS before the first layout measurement.
  const dims = containerWidth > 0 ? computeDimensions(containerWidth) : DEFAULT_DIMS;

  return (
    <View style={styles.container}>
      <View
        style={[styles.barbellRow, { height: dims.rowHeight }]}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (Math.abs(w - containerWidth) > 1) setContainerWidth(w);
        }}
      >
        <View style={[styles.barShaft, { height: dims.shaftHeight, marginTop: -dims.shaftHeight / 2, borderRadius: dims.shaftHeight / 2 }]} />
        <View style={[styles.sideWrap, styles.sideWrapLeft]}>
          <AnimatedPlateStack
            plates={leftPlates}
            align="left"
            maxPlateHeight={dims.maxPlateHeight}
            plateWidth={dims.plateWidth}
            plateSpacing={dims.plateSpacing}
            phase={animPhase}
          />
        </View>
        <View style={[styles.sideWrap, styles.sideWrapRight]}>
          <AnimatedPlateStack
            plates={rightPlates}
            align="right"
            maxPlateHeight={dims.maxPlateHeight}
            plateWidth={dims.plateWidth}
            plateSpacing={dims.plateSpacing}
            phase={animPhase}
          />
        </View>
      </View>

      {summaryPlates.length > 0 && (
        <View style={styles.summaryWrap}>
          <Text style={styles.label}>Plates</Text>
          {summaryPlates.map((plate, index) => (
            <View key={`summary-${plate.weight}-${index}`} style={styles.summaryRow}>
              <View style={[styles.summaryDot, { backgroundColor: plate.color }]} />
              <Text style={styles.summaryText}>{plate.weight} {unit}</Text>
            </View>
          ))}
          {showTotals && (
            <>
              <View style={styles.divider} />
              <Animated.View style={[styles.summaryRow, summaryAnimStyle]}>
                <Text style={styles.checkmark}>✓</Text>
                <Text style={styles.summaryText}>
                  {displayedPerSideWeight} {unit}{" "}
                  <Text style={styles.totalMath}>
                    × 2{barWeight ? ` + ${barWeight} ${unit}` : ""} ={" "}
                  </Text>
                  {displayedTotalWeight} {unit}
                </Text>
              </Animated.View>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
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
  },
  summaryText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  checkmark: {
    fontSize: 14,
    color: Colors.success,
    width: 10,
    textAlign: "center",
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
});
