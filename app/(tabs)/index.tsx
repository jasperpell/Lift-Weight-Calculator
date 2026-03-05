import React, { useRef, useCallback } from "react";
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

  const plateCount = result.plates.reduce((acc, p) => acc + p.count, 0);

  return (
    <Animated.View
      entering={FadeInDown.duration(300).springify()}
      style={[styles.resultCard, !result.success && styles.resultCardError]}
    >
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

        {/* Unit toggle */}
        <View style={styles.section}>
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

        {/* Bar weight — custom value only */}
        <View style={styles.section}>
          <Text style={styles.label}>Bar weight</Text>
          <View style={styles.barInputRow}>
            <Ionicons name="barbell-outline" size={20} color={Colors.textSecondary} />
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

        {/* Result */}
        <ResultCard />

        {/* Target weight — at the bottom */}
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
  },
  barInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  barInput: {
    flex: 1,
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  barInputUnit: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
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
