import React from "react";
import { View, Text, StyleSheet, ScrollView, Platform } from "react-native";
import { PlateResult } from "@/lib/calculator";
import { Colors } from "@/constants/colors";

interface BarbellVisualProps {
  plates: PlateResult[];
  barWeight: number;
  unit: string;
}

function PlateChip({ plate }: { plate: PlateResult }) {
  const height = Math.max(28, Math.min(72, plate.weight * 1.5 + 20));
  const width = 18;

  return (
    <View style={styles.plateWithLabel}>
      <View
        style={[
          styles.plate,
          {
            height,
            width,
            backgroundColor: plate.color,
          },
        ]}
      />
      <Text style={styles.plateLabel}>{plate.weight}</Text>
    </View>
  );
}

export function BarbellVisual({ plates, barWeight, unit: _unit }: BarbellVisualProps) {
  const leftPlates = [...plates].reverse();
  const rightPlates = plates;

  return (
    <View style={styles.container}>
      <View style={styles.barbellRow}>
        <View style={styles.collarLeft} />

        {leftPlates.map((plate, i) => (
          <React.Fragment key={`l-${i}`}>
            <PlateChip plate={plate} />
            <Text style={styles.plus}>+</Text>
          </React.Fragment>
        ))}

        <View style={styles.barColumn}>
          <View style={styles.barCenter} />
          <Text style={styles.barLabel}>{barWeight}</Text>
        </View>

        {rightPlates.map((plate, i) => (
          <React.Fragment key={`r-${i}`}>
            <Text style={styles.plus}>+</Text>
            <PlateChip plate={plate} />
          </React.Fragment>
        ))}

        <View style={styles.collarRight} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  barbellRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    minHeight: 80,
  },
  collarLeft: {
    width: 10,
    height: 28,
    backgroundColor: "#9CA3AF",
    borderRadius: 3,
  },
  collarRight: {
    width: 10,
    height: 28,
    backgroundColor: "#9CA3AF",
    borderRadius: 3,
  },
  plate: {
    borderRadius: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  plateWithLabel: {
    alignItems: "center",
    gap: 4,
  },
  plateLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  barColumn: {
    alignItems: "center",
    gap: 4,
  },
  barCenter: {
    width: 60,
    height: 10,
    backgroundColor: "#9CA3AF",
    borderRadius: 5,
  },
  barLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  plus: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
  },
});
