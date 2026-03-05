import React, { useRef, useState, useCallback } from "react";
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
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  FadeIn,
  FadeInDown,
} from "react-native-reanimated";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { BarbellVisual } from "@/components/BarbellVisual";
import { BAR_PRESETS_KG, BAR_PRESETS_LB } from "@/lib/calculator";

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

function BarPresetRow() {
  const { unit, barWeight, setBarWeight } = useCalculator();
  const presets = unit === "kg" ? BAR_PRESETS_KG : BAR_PRESETS_LB;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
      {presets.map((preset) => {
        const active = barWeight === preset.weight;
        return (
          <Pressable
            key={preset.name}
            style={[styles.barChip, active && styles.barChipActive]}
            onPress={() => {
              Haptics.selectionAsync();
              setBarWeight(preset.weight);
            }}
          >
            <Text style={[styles.barChipLabel, active && styles.barChipLabelActive]}>
              {preset.name}
            </Text>
            <Text style={[styles.barChipWeight, active && styles.barChipWeightActive]}>
              {preset.weight}{unit}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function ResultCard() {
  const { result, unit, barWeight } = useCalculator();

  if (!result) return null;

  const totalPerSide = result.perSideWeight;
  const plateCount = result.plates.reduce((acc, p) => acc + p.count, 0);

  return (
    <Animated.View entering={FadeInDown.duration(300).springify()} style={[styles.resultCard, !result.success && styles.resultCardError]}>
      {result.success ? (
        <>
          <View style={styles.resultHeader}>
            <View style={styles.resultMetric}>
              <Text style={styles.resultValue}>{result.totalWeight}</Text>
              <Text style={styles.resultUnit}>{unit} total</Text>
            </View>
            <View style={styles.resultDivider} />
            <View style={styles.resultMetric}>
              <Text style={styles.resultValue}>{result.perSideWeight}</Text>
              <Text style={styles.resultUnit}>{unit} per side</Text>
            </View>
            <View style={styles.resultDivider} />
            <View style={styles.resultMetric}>
              <Text style={styles.resultValue}>{plateCount * 2}</Text>
              <Text style={styles.resultUnit}>plates total</Text>
            </View>
          </View>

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
              <Text style={styles.plateSectionTitle}>Per side</Text>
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

export default function CalculatorScreen() {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, inputMode, setInputMode, targetInput, setTargetInput, barWeight, setBarWeight } = useCalculator();
  const inputRef = useRef<TextInput>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 90;

  const handleInputChange = useCallback((text: string) => {
    const clean = text.replace(/[^0-9.]/g, "");
    setTargetInput(clean);
  }, [setTargetInput]);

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

        <View style={styles.section}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Unit system</Text>
              <SegmentControl
                options={[
                  { label: "kg", value: "kg" },
                  { label: "lb", value: "lb" },
                ]}
                selected={unit}
                onSelect={(v) => setUnit(v as "kg" | "lb")}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Input mode</Text>
              <SegmentControl
                options={[
                  { label: "Total", value: "total" },
                  { label: "Per side", value: "perside" },
                ]}
                selected={inputMode}
                onSelect={(v) => setInputMode(v as "total" | "perside")}
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>
            {inputMode === "total" ? "Total target weight" : "Per-side target weight"}
          </Text>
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

        <View style={styles.section}>
          <Text style={styles.label}>Bar weight</Text>
          <BarPresetRow />
          <View style={styles.customBarRow}>
            <Text style={styles.customBarLabel}>Custom</Text>
            <TextInput
              style={styles.customBarInput}
              value={barWeight.toString()}
              onChangeText={(t) => {
                const n = parseFloat(t);
                if (!isNaN(n)) setBarWeight(n);
              }}
              keyboardType="decimal-pad"
              returnKeyType="done"
              onSubmitEditing={() => Keyboard.dismiss()}
            />
            <Text style={styles.customBarUnit}>{unit}</Text>
          </View>
        </View>

        <ResultCard />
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
  row: {
    flexDirection: "row",
    gap: 12,
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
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
  barChip: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    minWidth: 70,
  },
  barChipActive: {
    backgroundColor: Colors.accentDim,
    borderColor: Colors.accent,
  },
  barChipLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  barChipLabelActive: {
    color: Colors.accent,
  },
  barChipWeight: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    marginTop: 1,
  },
  barChipWeightActive: {
    color: Colors.accentLight,
  },
  customBarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 4,
  },
  customBarLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
    flex: 1,
  },
  customBarInput: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    minWidth: 60,
    textAlign: "right",
  },
  customBarUnit: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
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
  resultHeader: {
    flexDirection: "row",
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  resultMetric: {
    flex: 1,
    alignItems: "center",
  },
  resultValue: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.5,
  },
  resultUnit: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 1,
  },
  resultDivider: {
    width: 1,
    backgroundColor: Colors.border,
    marginVertical: 4,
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
});
