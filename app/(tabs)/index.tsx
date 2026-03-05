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

import { useFocusEffect } from "expo-router";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { BarbellVisual } from "@/components/BarbellVisual";
import { SegmentControl } from "@/components/SegmentControl";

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
              <Text style={styles.plateSectionTitle}>Plates per side</Text>
              {result.plates.map((plate, i) => (
                <View key={i} style={styles.plateRow}>
                  <View style={[styles.plateColorDot, { backgroundColor: plate.color }]} />
                  <Text style={styles.plateWeightText}>{plate.weight}{unit}</Text>
                  <Text style={styles.plateTotalText}>
                    × {plate.count}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </>
      ) : (
        <View style={styles.errorState}>
          <Ionicons name="alert-circle" size={20} color={Colors.error} />
          <Text style={styles.errorText}>{result.errorMessage}</Text>
        </View>
      )}
    </Animated.View>
  );
}

export default function CalculatorScreen() {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, targetInput, setTargetInput, barWeight, setBarWeight, inventory } = useCalculator();
  const inputRef = useRef<TextInput>(null);

  const [focusKey, setFocusKey] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setFocusKey(k => k + 1);
    }, [])
  );

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  // Always use the largest plate in inventory as the step increment
  const selectedIncrement =
    inventory
      .filter((p) => p.weight > 0)
      .sort((a, b) => b.weight - a.weight)[0]?.weight ?? null;

  const adjust = useCallback(
    (dir: 1 | -1) => {
      if (selectedIncrement == null) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const current = parseFloat(targetInput) || 0;
      const delta = selectedIncrement * 2 * dir;
      const next = Math.max(barWeight, Math.round((current + delta) * 1000) / 1000);
      setTargetInput(next.toString());
    },
    [selectedIncrement, targetInput, barWeight, setTargetInput]
  );

  const handleInputChange = useCallback(
    (text: string) => {
      const clean = text.replace(/[^0-9.]/g, "");
      setTargetInput(clean);
    },
    [setTargetInput]
  );

  const TAB_BAR_HEIGHT = Platform.OS === "web" ? 84 : 49;
  const footerPad = TAB_BAR_HEIGHT + insets.bottom;

  return (
    <View style={[styles.root, { backgroundColor: Colors.background }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 20, paddingBottom: 20 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View key={focusKey} entering={FadeIn.duration(400)}>
          <Text style={styles.heading}>Calculator</Text>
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
      </ScrollView>

      {/* Target weight — sticky footer above nav bar */}
      <View style={[styles.targetFooter, { paddingBottom: footerPad + 12 }]}>
        <Text style={styles.targetFooterLabel}>Target weight</Text>
        <View style={styles.targetInputRow}>
          {selectedIncrement !== null && (
            <Pressable
              style={({ pressed }) => [styles.adjBtn, styles.adjBtnMinus, pressed && styles.adjBtnPressed]}
              onPress={() => adjust(-1)}
            >
              <Ionicons name="remove" size={22} color={Colors.text} />
              <Text style={styles.adjBtnLabelMinus}>{selectedIncrement * 2}</Text>
            </Pressable>
          )}
          <Pressable style={styles.bigInputWrap} onPress={() => inputRef.current?.focus()}>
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
            <View style={styles.bigInputUnitWrap} pointerEvents="none">
              <Text style={styles.bigInputUnit}>{unit}</Text>
            </View>
          </Pressable>
          {selectedIncrement !== null && (
            <Pressable
              style={({ pressed }) => [styles.adjBtn, styles.adjBtnPlus, pressed && styles.adjBtnPressed]}
              onPress={() => adjust(1)}
            >
              <Ionicons name="add" size={22} color="#fff" />
              <Text style={styles.adjBtnLabel}>{selectedIncrement * 2}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    gap: 22,
  },
  heading: {
    fontSize: 34,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: 0.37,
  },
  targetFooter: {
    backgroundColor: Colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
  },
  targetFooterLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },

  // Unit + Bar row
  topRow: {
    flexDirection: "row",
    gap: 14,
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  barInput: {
    flex: 1,
    fontSize: 17,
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
    overflow: "hidden",
  },
  resultCardError: {
    backgroundColor: Colors.errorDim,
  },
  barbellWrap: {
    padding: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  emptyBarWrap: {
    padding: 20,
    alignItems: "center",
  },
  emptyBarText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  plateList: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  plateSectionTitle: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  plateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  plateColorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  plateWeightText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    flex: 1,
  },
  plateTotalText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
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
  targetInputRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  bigInputWrap: {
    flex: 2,
    backgroundColor: Colors.card,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    justifyContent: "center",
  },
  bigInput: {
    fontSize: 44,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -1,
    textAlign: "center",
    paddingVertical: 0,
  },
  bigInputUnitWrap: {
    position: "absolute",
    right: 18,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  bigInputUnit: {
    fontSize: 22,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },

  adjBtn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  adjBtnMinus: {
    backgroundColor: Colors.card,
  },
  adjBtnPlus: {
    backgroundColor: Colors.accent,
  },
  adjBtnPressed: {
    opacity: 0.6,
  },
  adjBtnLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  adjBtnLabelMinus: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
});
