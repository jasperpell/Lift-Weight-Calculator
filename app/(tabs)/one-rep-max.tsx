import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Platform,
  Keyboard,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { SegmentControl } from "@/components/SegmentControl";

const MAX_REPS = 36;

// 1RM formulas
function epley(weight: number, reps: number): number {
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

function brzycki(weight: number, reps: number): number {
  if (reps === 1) return weight;
  if (reps >= MAX_REPS + 1) return weight * (1 + reps / 30); // fallback to Epley for reps beyond supported range
  return weight * (36 / (37 - reps));
}

function lander(weight: number, reps: number): number {
  if (reps === 1) return weight;
  return (100 * weight) / (101.3 - 2.67123 * reps);
}

function mayhew(weight: number, reps: number): number {
  if (reps === 1) return weight;
  return (100 * weight) / (52.2 + 41.9 * Math.exp(-0.055 * reps));
}

function cleanNumberInput(text: string): string {
  return text.replace(/[^0-9.]/g, "");
}

function formatWeight(value: number, unit: string): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded} ${unit}`;
}

function GlassCard({ children, style }: { children: React.ReactNode; style?: any }) {
  return (
    <View style={[styles.glassCard, style]}>
      {Platform.OS === "ios" && (
        <BlurView
          intensity={50}
          tint="systemUltraThinMaterialDark"
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
      {children}
    </View>
  );
}

function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  unit,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  unit?: string;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>{label}</Text>
      <GlassCard style={styles.inputCard}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={(t) => onChangeText(cleanNumberInput(t))}
          keyboardType="decimal-pad"
          placeholder={placeholder}
          placeholderTextColor={Colors.textTertiary}
          returnKeyType="done"
          onSubmitEditing={() => Keyboard.dismiss()}
          selectTextOnFocus
        />
        {unit ? <Text style={styles.inputUnit}>{unit}</Text> : null}
      </GlassCard>
    </View>
  );
}

interface FormulaResult {
  name: string;
  value: number;
}

function ResultsSection({ weight, reps, unit }: { weight: number; reps: number; unit: string }) {
  const results: FormulaResult[] = [
    { name: "Epley", value: epley(weight, reps) },
    { name: "Brzycki", value: brzycki(weight, reps) },
    { name: "Lander", value: lander(weight, reps) },
    { name: "Mayhew", value: mayhew(weight, reps) },
  ];

  const average = results.reduce((sum, r) => sum + r.value, 0) / results.length;

  return (
    <Animated.View entering={FadeInDown.duration(300).springify()} style={styles.resultsSection}>
      {/* Average / headline result */}
      <GlassCard style={styles.heroCard}>
        <View style={styles.heroContent}>
          <Text style={styles.heroLabel}>Estimated 1RM</Text>
          <Text style={styles.heroValue}>{Math.round(average * 10) / 10}</Text>
          <Text style={styles.heroUnit}>{unit}</Text>
        </View>
      </GlassCard>

      {/* Per-formula breakdown */}
      <View style={styles.formulaCard}>
        {Platform.OS === "ios" && (
          <BlurView
            intensity={50}
            tint="systemUltraThinMaterialDark"
            style={StyleSheet.absoluteFill}
          />
        )}
        <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
        {results.map((r, i) => (
          <React.Fragment key={r.name}>
            <View style={styles.formulaRow}>
              <Text style={styles.formulaName}>{r.name}</Text>
              <Text style={styles.formulaValue}>{formatWeight(r.value, unit)}</Text>
            </View>
            {i < results.length - 1 && <View style={styles.separator} />}
          </React.Fragment>
        ))}
      </View>

      <Text style={styles.footnote}>
        The estimated 1RM is averaged across four common formulas. Results are estimates — actual performance may vary.
      </Text>
    </Animated.View>
  );
}

export default function OneRepMaxScreen() {
  const insets = useSafeAreaInsets();
  const { unit, setUnit } = useCalculator();
  const [weightInput, setWeightInput] = useState("");
  const [repsInput, setRepsInput] = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 90;

  const weight = parseFloat(weightInput);
  const reps = parseInt(repsInput, 10);
  const isValid = !isNaN(weight) && weight > 0 && !isNaN(reps) && reps >= 1 && reps <= MAX_REPS;

  const handleWeightChange = useCallback((text: string) => {
    setWeightInput(text);
  }, []);

  const handleRepsChange = useCallback((text: string) => {
    // Only allow integers for reps
    setRepsInput(text.replace(/[^0-9]/g, ""));
  }, []);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[Colors.gradientTop, Colors.gradientMid, Colors.gradientBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingTop: topPad + 20, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={FadeIn.duration(400)}>
          <Text style={styles.heading}>1 Rep Max</Text>
          <Text style={styles.subheading}>Estimate your maximum single-rep lift</Text>
        </Animated.View>

        <View style={styles.unitRow}>
          <Text style={styles.unitLabel}>Unit</Text>
          <View style={styles.unitSegment}>
            <SegmentControl
              options={[
                { label: "kg", value: "kg" },
                { label: "lb", value: "lb" },
              ]}
              selected={unit}
              onSelect={(v) => setUnit(v as "kg" | "lb")}
            />
          </View>
        </View>

        <View style={styles.inputsRow}>
          <View style={styles.inputsRowLeft}>
            <InputField
              label="Weight Lifted"
              value={weightInput}
              onChangeText={handleWeightChange}
              placeholder="0"
              unit={unit}
            />
          </View>
          <View style={styles.inputsRowRight}>
            <InputField
              label="Reps Performed"
              value={repsInput}
              onChangeText={handleRepsChange}
              placeholder="0"
            />
          </View>
        </View>

        {isValid && (
          <ResultsSection weight={weight} reps={reps} unit={unit} />
        )}

        {!isValid && (weightInput !== "" || repsInput !== "") && (
          <Animated.View entering={FadeInDown.duration(200)}>
            <GlassCard style={styles.hintCard}>
              <Text style={styles.hintText}>
                Enter a weight greater than 0 and reps between 1 and {MAX_REPS} to see your estimated 1RM.
              </Text>
            </GlassCard>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    gap: 16,
  },
  heading: {
    fontSize: 34,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: 0.37,
  },
  subheading: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: 4,
  },
  unitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  unitSegment: {
    flex: 1,
  },
  unitLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  inputsRow: {
    flexDirection: "row",
    gap: 14,
  },
  inputsRowLeft: {
    flex: 1,
  },
  inputsRowRight: {
    flex: 1,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  glassCard: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  glassCardOverlay: {
    backgroundColor: Colors.glassBg,
    borderRadius: 16,
  },
  inputCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  input: {
    flex: 1,
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    paddingVertical: 0,
  },
  inputUnit: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },

  // Results
  resultsSection: {
    gap: 16,
  },
  heroCard: {
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  heroContent: {
    alignItems: "center",
    gap: 2,
  },
  heroLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  heroValue: {
    fontSize: 72,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -2,
    lineHeight: 80,
  },
  heroUnit: {
    fontSize: 22,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },

  formulaCard: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  formulaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  formulaName: {
    fontSize: 17,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  formulaValue: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.glassSeparator,
    marginLeft: 16,
  },

  hintCard: {
    padding: 16,
  },
  hintText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
  },

  footnote: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    paddingHorizontal: 4,
    lineHeight: 18,
  },
});
