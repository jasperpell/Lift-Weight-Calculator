import React, { useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Platform,
  Keyboard,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeIn,
  FadeInDown,
} from "react-native-reanimated";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { calculate, MAX_WEIGHT_KG, MAX_WEIGHT_LB } from "@/lib/calculator";
import { SegmentControl } from "@/components/SegmentControl";
import { BarbellVisual } from "@/components/BarbellVisual";
import { PLATE_CALC_TOLERANCE } from "@/lib/calculator";

function GlassCard({ children, style, error }: { children: React.ReactNode; style?: any; error?: boolean }) {
  return (
    <View style={[styles.glassCard, error && styles.glassCardError, style]}>
      {Platform.OS === "ios" && (
        <BlurView
          intensity={50}
          tint="systemUltraThinMaterialDark"
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={[StyleSheet.absoluteFill, error ? styles.glassCardErrorOverlay : styles.glassCardOverlay]} />
      {children}
    </View>
  );
}

function ResultCard() {
  const { result } = useCalculator();

  if (!result) return null;

  if (!result.success) {
    // "Not enough plates" error: shown inside BarbellVisual, above the plates list
    if (result.leftover > PLATE_CALC_TOLERANCE) return null;

    return (
      <Animated.View entering={FadeInDown.duration(300).springify()}>
        <GlassCard error>
          <View style={styles.errorState}>
            <Ionicons name="alert-circle" size={20} color={Colors.error} />
            <Text style={styles.errorText}>{result.errorMessage}</Text>
          </View>
        </GlassCard>
      </Animated.View>
    );
  }

  if (result.plates.length === 0) {
    return (
      <Animated.View entering={FadeInDown.duration(300).springify()} style={styles.noPlatesAlertWrap}>
        <GlassCard style={styles.noPlatesAlertCard}>
          <View style={styles.noPlatesAlertInner}>
            <Ionicons name="information-circle" size={20} color={Colors.warning} accessibilityLabel="Information" />
            <Text style={styles.noPlatesAlertText}>
              Your target weight requires no plates. Change your target weight below.
            </Text>
          </View>
        </GlassCard>
      </Animated.View>
    );
  }

  // Success with plates: plate list and calculation are shown inside BarbellVisual
  return null;
}

export default function CalculatorScreen() {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, targetInput, setTargetInput, barWeight, setBarWeight, inventory, result } = useCalculator();
  const inputRef = useRef<TextInput>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const selectedIncrement =
    inventory
      .filter((p) => p.weight > 0)
      .sort((a, b) => b.weight - a.weight)[0]?.weight ?? null;

  const adjust = useCallback(
    (dir: 1 | -1) => {
      if (selectedIncrement == null) return;
      const current = parseFloat(targetInput) || 0;
      const delta = selectedIncrement * 2 * dir;
      const maxWeight = unit === "kg" ? MAX_WEIGHT_KG : MAX_WEIGHT_LB;
      const next = Math.max(barWeight, Math.min(maxWeight, Math.round((current + delta) * 1000) / 1000));
      if (next === current) return;
      if (dir === 1) {
        const trial = calculate(next, barWeight, inventory, maxWeight);
        if (!trial.success) return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setTargetInput(next.toString());
    },
    [selectedIncrement, targetInput, barWeight, setTargetInput, unit, inventory]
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
    <View style={styles.root}>
      <LinearGradient
        colors={[Colors.gradientTop, Colors.gradientMid, Colors.gradientBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.content, { paddingTop: topPad + 20 }]}>
        <Animated.View entering={FadeIn.duration(400)}>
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
            <GlassCard style={styles.barInputCard}>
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
            </GlassCard>
          </View>
        </View>

        {/* Barbell — fills remaining space */}
        <View style={styles.barbellContainer}>
          <BarbellVisual
            plates={result?.plates ?? []}
            unit={unit}
            perSideWeight={result?.perSideWeight}
            totalWeight={result?.totalWeight}
            barWeight={barWeight}
            errorMessage={
              result && !result.success && result.leftover > PLATE_CALC_TOLERANCE
                ? `Cannot reach ${targetInput} ${unit} with the current plate inventory.${result.totalWeight != null ? ` Closest possible: ${result.totalWeight} ${unit}.` : ""}`
                : undefined
            }
          />
        </View>

        {/* Result: status message (error or empty bar) */}
        <ResultCard />
      </View>

      {/* Target weight — sticky footer above nav bar */}
      <View style={[styles.targetFooter, { paddingBottom: footerPad + 12 }]}>
        {Platform.OS === "ios" && (
          <BlurView
            intensity={80}
            tint="systemUltraThinMaterialDark"
            style={StyleSheet.absoluteFill}
          />
        )}
        <View style={[StyleSheet.absoluteFill, styles.footerOverlay]} />
        <View style={styles.footerBorderTop} />
        <Text style={styles.targetFooterLabel}>Target weight</Text>
        <View style={styles.targetInputRow}>
          {selectedIncrement !== null && (
            <Pressable
              style={({ pressed }) => [styles.adjBtn, styles.adjBtnMinus, pressed && styles.adjBtnPressed]}
              onPress={() => adjust(-1)}
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay, { borderRadius: 14 }]} />
              <Ionicons name="remove" size={22} color={Colors.text} />
              <Text style={styles.adjBtnLabelMinus}>{selectedIncrement * 2}</Text>
            </Pressable>
          )}
          <Pressable style={styles.bigInputWrap} onPress={() => inputRef.current?.focus()}>
            {Platform.OS === "ios" && (
              <BlurView intensity={40} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay, { borderRadius: 14 }]} />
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
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 16,
  },
  heading: {
    fontSize: 34,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: 0.37,
  },

  // Glass card
  glassCard: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  glassCardError: {
    borderColor: "rgba(255,69,58,0.35)",
  },
  glassCardOverlay: {
    backgroundColor: Colors.glassBg,
    borderRadius: 16,
  },
  glassCardErrorOverlay: {
    backgroundColor: Colors.errorGlass,
    borderRadius: 16,
  },

  // Bar input
  barInputCard: {
    flexDirection: "row",
    alignItems: "center",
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

  label: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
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
  barbellContainer: {
    flex: 1,
  },

  // Result card content
  noPlatesAlertWrap: {
    alignItems: "center",
  },
  noPlatesAlertCard: {
    alignSelf: "stretch",
  },
  noPlatesAlertInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 16,
  },
  noPlatesAlertText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.warning,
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

  // Footer
  targetFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    overflow: "hidden",
  },
  footerOverlay: {
    backgroundColor: "rgba(10, 8, 24, 0.4)",
  },
  footerBorderTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.glassBorder,
  },
  targetFooterLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  targetInputRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  bigInputWrap: {
    flex: 2,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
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
    overflow: "hidden",
  },
  adjBtnMinus: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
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
