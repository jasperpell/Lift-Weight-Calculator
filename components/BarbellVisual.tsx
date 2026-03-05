import React from "react";
import { View, Text, StyleSheet, ScrollView, Platform } from "react-native";
import { PlateResult } from "@/lib/calculator";
import { Colors } from "@/constants/colors";

interface BarbellVisualProps {
  plates: PlateResult[];
  barWeight: number;
  unit: string;
}

function PlateChip({ plate, side }: { plate: PlateResult; side: "left" | "right" }) {
  const height = Math.max(28, Math.min(72, plate.weight * 1.5 + 20));
  const width = 18;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 1 }}>
      {plate.count > 1 && side === "right" && (
        <Text style={styles.countBadge}>×{plate.count}</Text>
      )}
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
      {plate.count > 1 && side === "left" && (
        <Text style={styles.countBadge}>×{plate.count}</Text>
      )}
    </View>
  );
}

export function BarbellVisual({ plates, barWeight, unit }: BarbellVisualProps) {
  const hasPlates = plates.length > 0;

  return (
    <View style={styles.container}>
      <View style={styles.barbellRow}>
        <View style={styles.collarLeft} />

        <View style={styles.plateSection}>
          {[...plates].reverse().map((plate, i) => (
            <PlateChip key={`l-${i}`} plate={plate} side="left" />
          ))}
        </View>

        <View style={styles.barCenter}>
          <Text style={styles.barLabel}>{barWeight}{unit}</Text>
        </View>

        <View style={styles.plateSection}>
          {plates.map((plate, i) => (
            <PlateChip key={`r-${i}`} plate={plate} side="right" />
          ))}
        </View>

        <View style={styles.collarRight} />
      </View>

      {hasPlates && (
        <View style={styles.legend}>
          {plates.map((plate, i) => (
            <View key={i} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: plate.color }]} />
              <Text style={styles.legendText}>
                {plate.weight}{unit} × {plate.count}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  barbellRow: {
    flexDirection: "row",
    alignItems: "center",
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
  plateSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 1,
  },
  plate: {
    borderRadius: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  barCenter: {
    width: 60,
    height: 10,
    backgroundColor: "#9CA3AF",
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  barLabel: {
    fontSize: 7,
    color: Colors.background,
    fontFamily: "Inter_700Bold",
    position: "absolute",
    bottom: -14,
  },
  countBadge: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontFamily: "Inter_600SemiBold",
    minWidth: 16,
    textAlign: "center",
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
    marginTop: 8,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
  },
});
