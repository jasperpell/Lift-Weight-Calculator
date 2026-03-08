import React from "react";
import { View, StyleSheet, Text } from "react-native";
import { PlateResult } from "@/lib/calculator";
import { Colors } from "@/constants/colors";

interface BarbellVisualProps {
  plates: PlateResult[];
  unit: "kg" | "lb";
  perSideWeight?: number;
  totalWeight?: number;
  barWeight?: number;
  /** When true, renders the plate summary list below the barbell. Defaults to true. */
  showSummary?: boolean;
  /** Available height for the barbell row. When provided, plates are scaled to fit. */
  maxHeight?: number;
}

const BAR_THICKNESS = 16;
const BASE_PLATE_HEIGHT = BAR_THICKNESS * 16;
const MIN_PLATE_HEIGHT = 60;
const CONTAINER_HEIGHT_SCALE = 0.9;
const FIXED_PLATE_WIDTH = 18;
const PLATE_SPACING = 2;

const SIZE_LEVELS = [45, 35, 25, 20, 15, 10, 5];

function plateHeightFromWeight(weight: number, plateHeight: number) {
  const idx = SIZE_LEVELS.indexOf(weight);
  if (idx !== -1) {
    const numerator = 7 - idx; // 45=>7, 35=>6, 25=>5 ...
    return Math.round((numerator / 7) * plateHeight);
  }
  // Fallback: proportion of 45, but don't go below 20% of full plate height
  const proportional = Math.round((weight / 45) * plateHeight);
  return Math.max(Math.round(plateHeight * 0.2), proportional);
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

function PlateStack({ plates, align, plateHeight }: { plates: PlateResult[]; align: "left" | "right"; plateHeight: number }) {
  return (
    <View style={[styles.plateStack, align === "right" ? styles.plateStackRight : styles.plateStackLeft]}>
      {plates.map((plate, index) => (
        <View
          key={`${plate.weight}-${index}`}
          style={[
            styles.plate,
            {
              width: FIXED_PLATE_WIDTH,
              height: plateHeightFromWeight(plate.weight, plateHeight),
              backgroundColor: plate.color,
              marginRight: index === plates.length - 1 ? 0 : PLATE_SPACING,
            },
          ]}
        />
      ))}
    </View>
  );
}

export function BarbellVisual({ plates, unit, perSideWeight, totalWeight, barWeight, showSummary = true, maxHeight }: BarbellVisualProps) {
  const effectivePlateHeight = maxHeight && maxHeight > 0
    ? Math.min(BASE_PLATE_HEIGHT, Math.max(MIN_PLATE_HEIGHT, maxHeight * CONTAINER_HEIGHT_SCALE))
    : BASE_PLATE_HEIGHT;

  const expanded = expandPlates(plates);
  const leftPlates = [...expanded].reverse();
  const rightPlates = expanded;
  const oneSideSummary = expanded;

  const showTotals =
    perSideWeight !== undefined && totalWeight !== undefined;

  return (
    <View style={styles.container}>
      <View style={[styles.barbellRow, { height: effectivePlateHeight }]}>
        <View style={styles.barShaft} />
        <View style={styles.sideWrap}>
          <PlateStack plates={leftPlates} align="left" plateHeight={effectivePlateHeight} />
        </View>
        <View style={styles.sideWrap}>
          <PlateStack plates={rightPlates} align="right" plateHeight={effectivePlateHeight} />
        </View>
      </View>

      {showSummary && oneSideSummary.length > 0 && (
        <View style={styles.summaryWrap}>
          <Text style={styles.label}>Plates</Text>
          {oneSideSummary.map((plate, index) => (
            <View key={`summary-${plate.weight}-${index}`} style={styles.summaryRow}>
              <View style={[styles.summaryDot, { backgroundColor: plate.color }]} />
              <Text style={styles.summaryText}>{plate.weight} {unit}</Text>
            </View>
          ))}
          {showTotals && (
            <>
              <View style={styles.divider} />
              <View style={styles.summaryRow}>
                <Text style={styles.checkmark}>✓</Text>
                <Text style={styles.summaryText}>
                  {perSideWeight} {unit}{" "}
                  <Text style={styles.totalMath}>
                    × 2{barWeight ? ` + ${barWeight} ${unit}` : ""} ={" "}
                  </Text>
                  {totalWeight} {unit}
                </Text>
              </View>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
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
