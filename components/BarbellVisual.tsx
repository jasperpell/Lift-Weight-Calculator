import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { BlurView } from "expo-blur";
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
    backgroundColor: "rgba(200,200,210,0.7)",
    borderRadius: 3,
  },
  collarRight: {
    width: 10,
    height: 28,
    backgroundColor: "rgba(200,200,210,0.7)",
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
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 3,
  },
  barCenter: {
    width: 60,
    height: 10,
    backgroundColor: "rgba(180,180,195,0.75)",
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
    marginTop: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.06)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.12)",
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontFamily: "Inter_500Medium",
  },
});
