import React from "react";
import { View, StyleSheet } from "react-native";
import { PlateResult } from "@/lib/calculator";

interface BarbellVisualProps {
  plates: PlateResult[];
  availableHeight?: number;
}

const BAR_THICKNESS = 16;
const PLATE_HEIGHT = BAR_THICKNESS * 16;
const FIXED_PLATE_WIDTH = 18;
const PLATE_SPACING = 2;

const SIZE_LEVELS = [45, 35, 25, 20, 15, 10, 5];

function plateHeightFromWeight(weight: number, maxHeight: number) {
  const idx = SIZE_LEVELS.indexOf(weight);
  if (idx !== -1) {
    const numerator = 7 - idx; // 45=>7, 35=>6, 25=>5 ...
    return Math.round((numerator / 7) * maxHeight);
  }
  // Fallback: proportion of 45, but don't go below 20% of full plate height
  const proportional = Math.round((weight / 45) * maxHeight);
  return Math.max(Math.round(maxHeight * 0.2), proportional);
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

export function BarbellVisual({ plates, availableHeight }: BarbellVisualProps) {
  const expanded = expandPlates(plates);
  const leftPlates = [...expanded].reverse();
  const rightPlates = expanded;

  const effectivePlateHeight = availableHeight
    ? Math.max(40, availableHeight - 20) // 20px vertical padding; 40px minimum so plates remain visible
    : PLATE_HEIGHT;

  return (
    <View style={[styles.container, availableHeight ? { height: availableHeight, justifyContent: "center" } : undefined]}>
      <View style={[styles.barbellRow, { height: effectivePlateHeight }]}>
        <View style={styles.barShaft} />
        <View style={styles.sideWrap}>
          <PlateStack plates={leftPlates} align="left" maxPlateHeight={effectivePlateHeight} />
        </View>
        <View style={styles.sideWrap}>
          <PlateStack plates={rightPlates} align="right" maxPlateHeight={effectivePlateHeight} />
        </View>
      </View>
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
});
