import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Platform,
  Alert,
  Modal,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

import { ColorPalette } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { calculateOneRepMax, OneRepMaxResult } from "@/lib/calculator";

function cleanNumberInput(text: string): string {
  return text.replace(/[^0-9.]/g, "");
}

function cleanRepsInput(text: string): string {
  return text.replace(/[^0-9]/g, "");
}

function InputRow({
  label,
  value,
  unit,
  onPress,
  C,
  styles,
}: {
  label: string;
  value: string;
  unit?: string;
  onPress: () => void;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={styles.inputSection}>
      <Text style={styles.inputLabel}>{label}</Text>
      <Pressable
        style={styles.inputWrap}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={`Tap to enter ${label.toLowerCase()}`}
        accessibilityValue={{ text: value || "not set" }}
      >
        {Platform.OS === "ios" && (
          <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
        )}
        <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
        <Text style={[styles.inputValue, !value && { color: C.textTertiary }]}>
          {value || "0"}
        </Text>
        {unit ? (
          <View style={styles.inputUnitWrap} pointerEvents="none">
            <Text style={styles.inputUnit}>{unit}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

function ResultCard({
  label,
  value,
  unit,
  highlight,
  index,
  C,
  styles,
}: {
  label: string;
  value: number;
  unit: string;
  highlight?: boolean;
  index: number;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).duration(300).springify()}
      style={[styles.resultCard, highlight && styles.resultCardHighlight]}
    >
      {Platform.OS === "ios" && (
        <BlurView
          intensity={highlight ? 60 : 40}
          tint={C.blurTintUltraThin}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={[StyleSheet.absoluteFill, highlight ? styles.resultCardHighlightOverlay : styles.resultCardOverlay]} />
      {highlight && (
        <View style={styles.resultCardBorder} />
      )}
      <Text style={[styles.resultLabel, highlight && styles.resultLabelHighlight]}>{label}</Text>
      <View style={styles.resultValueRow}>
        <Text style={[styles.resultValue, highlight && styles.resultValueHighlight]}>
          {value.toFixed(1)}
        </Text>
        <Text style={[styles.resultUnit, highlight && styles.resultUnitHighlight]}>{unit}</Text>
      </View>
    </Animated.View>
  );
}

function InputDialog({
  title,
  keyboardType,
  initialValue,
  onConfirm,
  onClose,
  C,
  styles,
  validator,
}: {
  title: string;
  keyboardType: "decimal-pad" | "number-pad";
  initialValue: string;
  onConfirm: (v: string) => void;
  onClose: () => void;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
  validator: (v: string) => string | null;
}) {
  const [value, setValue] = useState(initialValue);
  const cleanFn = keyboardType === "number-pad" ? cleanRepsInput : cleanNumberInput;

  const handleConfirm = () => {
    const clean = cleanFn(value);
    const error = validator(clean);
    if (error) {
      Alert.alert("Invalid input", error);
      return;
    }
    onConfirm(clean);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}}>
          <Text style={styles.androidDialogTitle}>{title}</Text>
          <TextInput
            style={styles.androidDialogInput}
            value={value}
            onChangeText={(t) => setValue(cleanFn(t))}
            keyboardType={keyboardType}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleConfirm}
            placeholderTextColor={C.textTertiary}
          />
          <View style={styles.androidDialogActions}>
            <Pressable style={styles.androidDialogCancel} onPress={onClose}>
              <Text style={styles.androidDialogCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.androidDialogConfirm} onPress={handleConfirm}>
              <Text style={styles.androidDialogConfirmText}>OK</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function PRScreen() {
  const insets = useSafeAreaInsets();
  const { unit } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);

  const [weightInput, setWeightInput] = useState("");
  const [repsInput, setRepsInput] = useState("");
  const [dialog, setDialog] = useState<"weight" | "reps" | null>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const TAB_BAR_HEIGHT = Platform.OS === "web" ? 84 : 49;
  const footerPad = TAB_BAR_HEIGHT + insets.bottom;

  const result: OneRepMaxResult | null = useMemo(() => {
    const w = parseFloat(weightInput);
    const r = parseInt(repsInput, 10);
    if (Number.isNaN(w) || Number.isNaN(r)) return null;
    return calculateOneRepMax(w, r);
  }, [weightInput, repsInput]);

  const promptWeight = useCallback(() => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        "Weight lifted",
        undefined,
        (text) => {
          if (text != null) {
            const clean = cleanNumberInput(text);
            const v = parseFloat(clean);
            if (clean && !Number.isNaN(v) && v > 0) {
              setWeightInput(clean);
            } else if (clean) {
              Alert.alert("Invalid input", "Please enter a weight greater than 0.");
            }
          }
        },
        "plain-text",
        weightInput,
        "decimal-pad"
      );
    } else if (Platform.OS === "android") {
      setDialog("weight");
    } else {
      setDialog("weight");
    }
  }, [weightInput]);

  const promptReps = useCallback(() => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        "Reps performed",
        "Enter a number between 1 and 36.",
        (text) => {
          if (text != null) {
            const clean = cleanRepsInput(text);
            const v = parseInt(clean, 10);
            if (clean && !Number.isNaN(v) && v >= 1 && v <= 36) {
              setRepsInput(clean);
            } else if (clean) {
              Alert.alert("Invalid input", "Reps must be between 1 and 36.");
            }
          }
        },
        "plain-text",
        repsInput,
        "number-pad"
      );
    } else if (Platform.OS === "android") {
      setDialog("reps");
    } else {
      setDialog("reps");
    }
  }, [repsInput]);

  const weightValidator = (v: string) => {
    const n = parseFloat(v);
    if (!v || Number.isNaN(n) || n <= 0) return "Please enter a weight greater than 0.";
    return null;
  };

  const repsValidator = (v: string) => {
    const n = parseInt(v, 10);
    if (!v || Number.isNaN(n) || n < 1 || n > 36) return "Reps must be between 1 and 36.";
    return null;
  };

  const handleReset = useCallback(() => {
    Haptics.selectionAsync();
    setWeightInput("");
    setRepsInput("");
  }, []);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[C.gradientTop, C.gradientMid, C.gradientBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: topPad + 20, paddingBottom: footerPad + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeIn.duration(400)}>
          <View style={styles.headerRow}>
            <Text style={styles.heading}>PR Calculator</Text>
            {(weightInput || repsInput) ? (
              <Pressable
                style={({ pressed }) => [styles.resetBtn, pressed && { opacity: 0.7 }]}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                onPress={handleReset}
                accessibilityRole="button"
                accessibilityLabel="Reset"
                accessibilityHint="Clear all inputs"
              >
                {Platform.OS === "ios" && (
                  <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.resetBtnOverlay]} />
                <Ionicons name="refresh-outline" size={18} color={C.text} />
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.subtitle}>
            Estimate your one-rep max using the Epley, Brzycki, and Lombardi formulas.
          </Text>
        </Animated.View>

        <Animated.View entering={FadeIn.delay(80).duration(400)} style={styles.inputCard}>
          {Platform.OS === "ios" && (
            <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
          )}
          <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
          <View style={styles.inputCardBorder} />

          <View style={styles.inputRow}>
            <InputRow
              label="Weight"
              value={weightInput}
              unit={unit}
              onPress={() => {
                Haptics.selectionAsync();
                promptWeight();
              }}
              C={C}
              styles={styles}
            />
            <View style={styles.inputDivider} />
            <InputRow
              label="Reps"
              value={repsInput}
              onPress={() => {
                Haptics.selectionAsync();
                promptReps();
              }}
              C={C}
              styles={styles}
            />
          </View>
        </Animated.View>

        {result ? (
          <View style={styles.resultsSection}>
            <Text style={styles.sectionLabel}>Estimated 1RM</Text>

            <ResultCard
              label="Average"
              value={result.average}
              unit={unit}
              highlight
              index={0}
              C={C}
              styles={styles}
            />

            <View style={styles.formulaRow}>
              <ResultCard
                label="Epley"
                value={result.epley}
                unit={unit}
                index={1}
                C={C}
                styles={styles}
              />
              <ResultCard
                label="Brzycki"
                value={result.brzycki}
                unit={unit}
                index={2}
                C={C}
                styles={styles}
              />
              <ResultCard
                label="Lombardi"
                value={result.lombardi}
                unit={unit}
                index={3}
                C={C}
                styles={styles}
              />
            </View>
          </View>
        ) : (
          <Animated.View entering={FadeIn.delay(160).duration(400)} style={styles.emptyState}>
            <Ionicons name="barbell-outline" size={48} color={C.textTertiary} />
            <Text style={styles.emptyStateText}>Enter weight and reps{"\n"}to calculate your 1RM</Text>
          </Animated.View>
        )}
      </ScrollView>

      {dialog === "weight" && (
        <InputDialog
          title="Weight lifted"
          keyboardType="decimal-pad"
          initialValue={weightInput}
          onConfirm={setWeightInput}
          onClose={() => setDialog(null)}
          C={C}
          styles={styles}
          validator={weightValidator}
        />
      )}

      {dialog === "reps" && (
        <InputDialog
          title="Reps performed"
          keyboardType="number-pad"
          initialValue={repsInput}
          onConfirm={setRepsInput}
          onClose={() => setDialog(null)}
          C={C}
          styles={styles}
          validator={repsValidator}
        />
      )}
    </View>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    root: {
      flex: 1,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 20,
      gap: 20,
    },
    heading: {
      fontSize: 34,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: 0.37,
    },
    subtitle: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
      lineHeight: 20,
      marginTop: 6,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    resetBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    resetBtnOverlay: {
      backgroundColor: C.glassHighlight,
      borderRadius: 18,
    },
    inputCard: {
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    inputCardBorder: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.glassHighlight,
    },
    inputRow: {
      flexDirection: "row",
      padding: 16,
      gap: 12,
    },
    inputDivider: {
      width: StyleSheet.hairlineWidth,
      backgroundColor: C.glassBorder,
      marginVertical: 4,
    },
    inputSection: {
      flex: 1,
      gap: 8,
    },
    inputLabel: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    inputWrap: {
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      justifyContent: "center",
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.surface : "transparent",
      minHeight: 56,
    },
    glassCardOverlay: {
      backgroundColor: C.glassBg,
      borderRadius: 16,
    },
    inputValue: {
      fontSize: 32,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -0.5,
      textAlign: "center",
    },
    inputUnitWrap: {
      position: "absolute",
      right: 12,
      top: 0,
      bottom: 0,
      justifyContent: "center",
    },
    inputUnit: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
    },
    resultsSection: {
      gap: 12,
    },
    sectionLabel: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    resultCard: {
      borderRadius: 14,
      overflow: "hidden",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    resultCardHighlight: {
      borderColor: C.accent,
    },
    resultCardOverlay: {
      backgroundColor: C.glassBg,
      borderRadius: 14,
    },
    resultCardHighlightOverlay: {
      backgroundColor: C.accentGlass,
      borderRadius: 14,
    },
    resultCardBorder: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 2,
      backgroundColor: C.accent,
    },
    resultLabel: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    resultLabelHighlight: {
      color: C.accent,
    },
    resultValueRow: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 4,
    },
    resultValue: {
      fontSize: 36,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -1,
    },
    resultValueHighlight: {
      fontSize: 42,
      color: C.text,
    },
    resultUnit: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
    },
    resultUnitHighlight: {
      fontSize: 20,
    },
    formulaRow: {
      flexDirection: "row",
      gap: 10,
    },
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 48,
      gap: 16,
    },
    emptyStateText: {
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: C.textTertiary,
      textAlign: "center",
      lineHeight: 22,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      alignItems: "center",
      justifyContent: "center",
    },
    androidDialog: {
      width: "80%",
      backgroundColor: C.card,
      borderRadius: 14,
      padding: 20,
      gap: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
    },
    androidDialogTitle: {
      fontSize: 17,
      fontFamily: "Inter_700Bold",
      color: C.text,
    },
    androidDialogInput: {
      backgroundColor: C.surface,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: C.text,
    },
    androidDialogActions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 8,
    },
    androidDialogCancel: {
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 10,
    },
    androidDialogCancelText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
    },
    androidDialogConfirm: {
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 10,
      backgroundColor: C.accent,
    },
    androidDialogConfirmText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
  });
}
