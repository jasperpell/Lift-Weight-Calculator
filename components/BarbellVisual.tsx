import React, { useState } from "react";
import { View, StyleSheet, Text } from "react-native";
import Animated, {
  Easing,
  Keyframe,
  LinearTransition,
} from "react-native-reanimated";
import { PlateResult } from "@/lib/calculator";
import { Colors } from "@/constants/colors";

const BLUR_SCALE = 0.96;

const BlurIn = new Keyframe({
  0: {
    opacity: 0,
    transform: [{ scale: BLUR_SCALE }],
  },
  100: {
    opacity: 1,
    transform: [{ scale: 1 }],
    easing: Easing.out(Easing.cubic),
  },
});

const BlurOut = new Keyframe({
  0: {
    opacity: 1,
    transform: [{ scale: 1 }],
  },
  100: {
    opacity: 0,
    transform: [{ scale: BLUR_SCALE }],
    easing: Easing.in(Easing.cubic),
  },
});

interface BarbellVisualProps {
  plates: PlateResult[];
  unit: "kg" | "lb";
  perSideWeight?: number;
  totalWeight?: number;
  barWeight?: number;
}

const BAR_THICKNESS = 16;
const PLATE_HEIGHT = BAR_THICKNESS * 16;
const FIXED_PLATE_WIDTH = 18;
const PLATE_SPACING = 2;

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

function PlateStack({ plates, align, maxPlateHeight }: { plates: PlateResult[]; align: "left" | "right"; maxPlateHeight: number }) {
  return (
    <View style={[styles.plateStack, align === "right" ? styles.plateStackRight : styles.plateStackLeft]}>
      {plates.map((plate, index) => (
        <View
          key={`${plate.weight}-${index}`}
          style={[
            styles.plate,
            {
              width: FIXED_PLATE_WIDTH,
              height: plateHeightFromWeight(plate.weight, maxPlateHeight),
              backgroundColor: plate.color,
              marginRight: index === plates.length - 1 ? 0 : PLATE_SPACING,
            },
          ]}
        />
      ))}
    </View>
  );
}

export function BarbellVisual({ plates, unit, perSideWeight, totalWeight, barWeight }: BarbellVisualProps) {
  const [rowHeight, setRowHeight] = useState(0);
  const expanded = expandPlates(plates);
  const leftPlates = [...expanded].reverse();
  const rightPlates = expanded;
  const oneSideSummary = expanded;

  const showTotals =
    perSideWeight !== undefined && totalWeight !== undefined;

  const effectivePlateHeight = rowHeight > 0
    ? Math.min(rowHeight, Math.max(40, rowHeight - 20)) // leave a little breathing room; 40px minimum, but never exceed available rowHeight
    : PLATE_HEIGHT;

  return (
    <View style={styles.container}>
      <View
        style={styles.barbellRow}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (Math.abs(h - rowHeight) > 1) setRowHeight(h);
        }}
      >
        <View style={styles.barShaft} />
        <View style={styles.sideWrap}>
          <PlateStack plates={leftPlates} align="left" maxPlateHeight={effectivePlateHeight} />
        </View>
        <View style={styles.sideWrap}>
          <PlateStack plates={rightPlates} align="right" maxPlateHeight={effectivePlateHeight} />
        </View>
      </View>

      {oneSideSummary.length > 0 && (
        <View style={styles.summaryWrap}>
          <Text style={styles.label}>Plates</Text>
          {oneSideSummary.map((plate, index) => (
            <Animated.View
              key={`summary-${plate.weight}-${index}`}
              entering={BlurIn.duration(280)}
              exiting={BlurOut.duration(180)}
              layout={LinearTransition.springify().damping(20).stiffness(200)}
              style={styles.summaryRow}
            >
              <View style={[styles.summaryDot, { backgroundColor: plate.color }]} />
              <Text style={styles.summaryText}>{plate.weight} {unit}</Text>
            </Animated.View>
          ))}
          {showTotals && (
            <>
              <View style={styles.divider} />
              <Animated.View
                key={`summary-totals-${perSideWeight}-${totalWeight}`}
                entering={BlurIn.duration(280)}
                exiting={BlurOut.duration(180)}
                layout={LinearTransition.springify().damping(20).stiffness(200)}
                style={styles.summaryRow}
              >
                <Text style={styles.checkmark}>✓</Text>
                <Text style={styles.summaryText}>
                  {perSideWeight} {unit}{" "}
                  <Text style={styles.totalMath}>
                    × 2{barWeight ? ` + ${barWeight} ${unit}` : ""} ={" "}
                  </Text>
                  {totalWeight} {unit}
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
    flex: 1,
  },
  barbellRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
  },
  barShaft: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "50%",
    marginTop: -BAR_THICKNESS / 2,
    height: BAR_THICKNESS,
    borderRadius: BAR_THICKNESS / 2,
    backgroundColor: "#8E8E93",
  },
  sideWrap: {
    flex: 1,
    justifyContent: "center",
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
