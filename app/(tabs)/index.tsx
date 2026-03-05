import React, { useRef, useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  Platform,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeIn,
  FadeInDown,
} from "react-native-reanimated";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { BarbellVisual } from "@/components/BarbellVisual";

function SegmentControl({
  options,
  selected,
  onSelect,
}: {
  options: { label: string; value: string }[];
  selected: string;
  onSelect: (v: string) => void;
}) {
  return (
    <View style={seg.container}>
      {options.map((opt) => (
        <Pressable
          key={opt.value}
          style={[seg.item, selected === opt.value && seg.selected]}
          onPress={() => {
            Haptics.selectionAsync();
            onSelect(opt.value);
          }}
        >
          <Text style={[seg.text, selected === opt.value && seg.selectedText]}>
            {opt.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const seg = StyleSheet.create({
  container: {
    flexDirection: "row",
    backgroundColor: Colors.card,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  item: {
    flex: 1,
    paddingVertical: 7,
    alignItems: "center",
    borderRadius: 8,
  },
  selected: {
    backgroundColor: Colors.accent,
  },
  text: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textTertiary,
  },
  selectedText: {
    color: "#fff",
  },
});

function ResultCard() {
  const { result, unit, barWeight } = useCalculator();

  if (!result) return null;

  return (
    <Animated.View
      entering={FadeInDown.duration(300).springify()}
      style={[styles.resultCard, !result.success && styles.resultCardError]}
    >
      {result.success ? (
        <>
          {result.plates.length > 0 ? (
            <View style={styles.barbellWrap}>
              <BarbellVisual plates={result.plates} barWeight={barWeight} unit={unit} />
            </View>
          ) : (
            <View style={styles.emptyBarWrap}>
              <Text style={styles.emptyBarText}>Bar only — no plates needed</Text>
            </View>
          )}

          {result.plates.length > 0 && (
            <View style={styles.plateList}>
              <Text style={styles.plateSectionTitle}>Plates needed</Text>
              {result.plates.map((plate, i) => (
                <View key={i} style={styles.plateRow}>
                  <View style={[styles.plateColorDot, { backgroundColor: plate.color }]} />
                  <Text style={styles.plateWeightText}>{plate.weight}{unit}</Text>
                  <View style={styles.plateCountBadge}>
                    <Text style={styles.plateCountText}>×{plate.count}</Text>
                  </View>
                  <Text style={styles.plateTotalText}>
                    = {plate.weight * plate.count}{unit}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </>
      ) : (
        <View style={styles.errorState}>
          <Ionicons name="alert-circle" size={22} color={Colors.error} />
          <Text style={styles.errorText}>{result.errorMessage}</Text>
        </View>
      )}
    </Animated.View>
  );
}

function PlateAdjuster() {
  const { inventory, targetInput, setTargetInput, barWeight, unit } = useCalculator();
  const [selectedIdx, setSelectedIdx] = useState(0);

  // Pick up to 5 increments from inventory (largest first, qty > 0 preferred)
  const increments = inventory
    .filter((p) => p.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5)
    .map((p) => p.weight);

  if (increments.length === 0) return null;

  const safeIdx = Math.min(selectedIdx, increments.length - 1);
  const selected = increments[safeIdx];

  const adjust = (dir: 1 | -1) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const current = parseFloat(targetInput) || 0;
    const delta = selected * 2 * dir; // one plate per side = 2× to total
    const next = Math.max(barWeight, Math.round((current + delta) * 1000) / 1000);
    setTargetInput(next.toString());
  };

  return (
    <View style={styles.adjusterWrap}>
      <Text style={styles.label}>Add / remove plates</Text>

      {/* Increment selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.incrementRow}
      >
        {increments.map((w, i) => (
          <Pressable
            key={w}
            style={[styles.incrementChip, i === safeIdx && styles.incrementChipActive]}
            onPress={() => {
              Haptics.selectionAsync();
              setSelectedIdx(i);
            }}
          >
            <Text style={[styles.incrementChipText, i === safeIdx && styles.incrementChipTextActive]}>
              {w}{unit}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* − / + buttons */}
      <View style={styles.adjusterButtons}>
        <Pressable
          style={({ pressed }) => [styles.adjBtn, styles.adjBtnMinus, pressed && styles.adjBtnPressed]}
          onPress={() => adjust(-1)}
        >
          <Ionicons name="remove" size={28} color="#fff" />
          <Text style={styles.adjBtnLabel}>−{selected * 2}{unit}</Text>
        </Pressable>

        <View style={styles.adjSelectedInfo}>
          <Text style={styles.adjSelectedWeight}>{selected}{unit}</Text>
          <Text style={styles.adjSelectedSub}>per side</Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.adjBtn, styles.adjBtnPlus, pressed && styles.adjBtnPressed]}
          onPress={() => adjust(1)}
        >
          <Ionicons name="add" size={28} color="#fff" />
          <Text style={styles.adjBtnLabel}>+{selected * 2}{unit}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function CalculatorScreen() {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, targetInput, setTargetInput, barWeight, setBarWeight } = useCalculator();
  const inputRef = useRef<TextInput>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 90;

  const handleInputChange = useCallback(
    (text: string) => {
      const clean = text.replace(/[^0-9.]/g, "");
      setTargetInput(clean);
    },
    [setTargetInput]
  );

  return (
    <View style={[styles.root, { backgroundColor: Colors.background }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 16, paddingBottom: bottomPad },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeIn.duration(400)}>
          <Text style={styles.heading}>PlateCalc</Text>
          <Text style={styles.subheading}>Barbell plate calculator</Text>
        </Animated.View>

        {/* Unit + Bar weight on same row */}
        <View style={styles.topRow}>
          <View style={styles.topRowLeft}>
            <Text style={styles.label}>Unit</Text>
            <SegmentControl
              options={[
                { label: "kg", value: "kg" },
                { label: "lb", value: "lb" },
              ]}
              selected={unit}
              onSelect={(v) => setUnit(v as "kg" | "lb")}
            />
          </View>
          <View style={styles.topRowRight}>
            <Text style={styles.label}>Bar weight</Text>
            <View style={styles.barInputRow}>
              <TextInput
                style={styles.barInput}
                value={barWeight.toString()}
                onChangeText={(t) => {
                  const n = parseFloat(t);
                  if (!isNaN(n)) setBarWeight(n);
                }}
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
                selectTextOnFocus
              />
              <Text style={styles.barInputUnit}>{unit}</Text>
            </View>
          </View>
        </View>

        {/* Result */}
        <ResultCard />

        {/* Target weight input */}
        <View style={styles.section}>
          <Text style={styles.label}>Total target weight</Text>
          <Pressable onPress={() => inputRef.current?.focus()}>
            <View style={styles.bigInputWrap}>
              <TextInput
                ref={inputRef}
                style={styles.bigInput}
                value={targetInput}
                onChangeText={handleInputChange}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={Colors.textTertiary}
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
              <Text style={styles.bigInputUnit}>{unit}</Text>
            </View>
          </Pressable>
        </View>

        {/* Plate adjuster */}
        <PlateAdjuster />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 16,
    gap: 20,
  },
  heading: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.5,
  },
  subheading: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  section: {
    gap: 10,
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 4,
  },

  // Unit + Bar row
  topRow: {
    flexDirection: "row",
    gap: 12,
  },
  topRowLeft: {
    flex: 1,
  },
  topRowRight: {
    flex: 1,
  },
  barInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 6,
  },
  barInput: {
    flex: 1,
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    paddingVertical: 0,
  },
  barInputUnit: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },

  // Result card
  resultCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  resultCardError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorDim,
  },
  barbellWrap: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  emptyBarWrap: {
    padding: 20,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  emptyBarText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  plateList: {
    padding: 16,
    gap: 10,
  },
  plateSectionTitle: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  plateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  plateColorDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  plateWeightText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    minWidth: 50,
  },
  plateCountBadge: {
    backgroundColor: Colors.surface,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  plateCountText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  plateTotalText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    marginLeft: "auto",
  },
  errorState: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 16,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.error,
  },

  // Target input
  bigInputWrap: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  bigInput: {
    flex: 1,
    fontSize: 40,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -1,
  },
  bigInputUnit: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    marginLeft: 8,
  },

  // Plate adjuster
  adjusterWrap: {
    gap: 12,
  },
  incrementRow: {
    gap: 8,
    paddingBottom: 2,
  },
  incrementChip: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  incrementChipActive: {
    backgroundColor: Colors.accentDim,
    borderColor: Colors.accent,
  },
  incrementChipText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  incrementChipTextActive: {
    color: Colors.accent,
  },
  adjusterButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  adjBtn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  adjBtnMinus: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  adjBtnPlus: {
    backgroundColor: Colors.accent,
  },
  adjBtnPressed: {
    opacity: 0.75,
  },
  adjBtnLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  adjSelectedInfo: {
    alignItems: "center",
    minWidth: 60,
  },
  adjSelectedWeight: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.3,
  },
  adjSelectedSub: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
  },
});
