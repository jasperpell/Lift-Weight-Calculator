import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  ScrollView,
  Alert,
  Modal,
  TextInput,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";

import { ColorPalette } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { calculatePR, PR_ALGORITHM_LABELS, PR_ALGORITHMS } from "@/lib/calculator";
import { SettingsBottomSheet } from "@/components/SettingsBottomSheet";

const MIN_REPS = 1;
const MAX_REPS = 36;
const MIN_WEIGHT = 0.5;

function WeightInputAndroidModal({
  unit,
  initialValue,
  onConfirm,
  onClose,
  C,
}: {
  unit: string;
  initialValue: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
  C: ColorPalette;
}) {
  const [value, setValue] = useState(initialValue);
  const styles = useMemo(() => makeStyles(C), [C]);

  const handleConfirm = () => {
    const clean = value.replace(/[^0-9.]/g, "");
    const num = parseFloat(clean);
    if (!clean || isNaN(num) || num < MIN_WEIGHT) {
      Alert.alert("Invalid weight", `Please enter a weight of at least ${MIN_WEIGHT}.`);
      return;
    }
    onConfirm(clean);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}}>
          <Text style={styles.androidDialogTitle}>Lift Weight</Text>
          <TextInput
            style={styles.androidDialogInput}
            value={value}
            onChangeText={(t) => setValue(t.replace(/[^0-9.]/g, ""))}
            keyboardType="decimal-pad"
            placeholder={`Weight (${unit})`}
            placeholderTextColor={C.textTertiary}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleConfirm}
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
  const { unit, prAlgorithms } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);

  const [weight, setWeight] = useState<string>("");
  const [reps, setReps] = useState<number>(5);
  const [showSettings, setShowSettings] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const weightNum = parseFloat(weight);
  const hasValidInput = !isNaN(weightNum) && weightNum >= MIN_WEIGHT && reps >= MIN_REPS;

  const prResult = useMemo(() => {
    if (!hasValidInput) return null;
    return calculatePR(weightNum, reps, prAlgorithms);
  }, [weightNum, reps, prAlgorithms, hasValidInput]);

  const handleWeightPress = useCallback(() => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        "Lift Weight",
        "Enter the weight you lifted",
        (text) => {
          if (text != null) {
            const clean = text.replace(/[^0-9.]/g, "");
            const num = parseFloat(clean);
            if (clean && !isNaN(num) && num >= MIN_WEIGHT) {
              setWeight(clean);
            } else if (clean) {
              Alert.alert("Invalid weight", `Please enter a weight of at least ${MIN_WEIGHT}.`);
            }
          }
        },
        "plain-text",
        weight,
        "decimal-pad"
      );
    } else {
      setShowWeightModal(true);
    }
  }, [weight]);

  const adjustReps = useCallback((delta: 1 | -1) => {
    setReps((prev) => {
      const next = prev + delta;
      if (next < MIN_REPS || next > MAX_REPS) return prev;
      Haptics.selectionAsync();
      return next;
    });
  }, []);

  const activeAlgos = PR_ALGORITHMS.filter((a) => prAlgorithms.includes(a));

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[C.gradientTop, C.gradientMid, C.gradientBottom]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: topPad + 16, paddingBottom: insets.bottom + 100 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.screenTitle}>PR Calculator</Text>
          <Pressable
            style={({ pressed }) => [styles.settingsBtn, pressed && { opacity: 0.6 }]}
            onPress={() => setShowSettings(true)}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
          >
            {Platform.OS === "ios" && (
              <BlurView intensity={60} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.settingsBtnBg]} />
            <Ionicons name="settings-outline" size={20} color={C.textSecondary} />
          </Pressable>
        </View>

        {/* Result card */}
        <Animated.View entering={FadeIn.duration(400)}>
          <View style={styles.resultCard}>
            {Platform.OS === "ios" && (
              <BlurView intensity={80} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.resultCardBg]} />
            <Text style={styles.resultLabel}>Estimated 1RM</Text>
            {prResult ? (
              <>
                <Text style={styles.resultValue}>
                  {prResult.oneRepMax}
                </Text>
                <Text style={styles.resultUnit}>{unit}</Text>
              </>
            ) : (
              <Text style={styles.resultPlaceholder}>—</Text>
            )}
          </View>
        </Animated.View>

        {/* Weight input */}
        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>Weight Lifted</Text>
          <Pressable
            style={({ pressed }) => [styles.weightCard, pressed && { opacity: 0.8 }]}
            onPress={handleWeightPress}
            accessibilityRole="button"
            accessibilityLabel="Lift weight input"
            accessibilityHint="Tap to enter weight"
          >
            {Platform.OS === "ios" && (
              <BlurView intensity={60} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.glassCardBg]} />
            <Text style={[styles.weightValue, !weight && styles.weightPlaceholder]}>
              {weight || "0"}
            </Text>
            <Text style={styles.weightUnitLabel}>{unit}</Text>
          </Pressable>
        </View>

        {/* Reps input */}
        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>Reps Performed</Text>
          <View style={styles.repsCard}>
            {Platform.OS === "ios" && (
              <BlurView intensity={60} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.glassCardBg]} />
            <Pressable
              style={({ pressed }) => [styles.repsBtn, pressed && styles.repsBtnPressed, reps <= MIN_REPS && styles.repsBtnDisabled]}
              onPress={() => adjustReps(-1)}
              disabled={reps <= MIN_REPS}
              accessibilityRole="button"
              accessibilityLabel="Decrease reps"
            >
              <Ionicons name="remove" size={22} color={reps <= MIN_REPS ? C.textTertiary : C.accent} />
            </Pressable>
            <Text style={styles.repsValue}>{reps}</Text>
            <Pressable
              style={({ pressed }) => [styles.repsBtn, pressed && styles.repsBtnPressed, reps >= MAX_REPS && styles.repsBtnDisabled]}
              onPress={() => adjustReps(1)}
              disabled={reps >= MAX_REPS}
              accessibilityRole="button"
              accessibilityLabel="Increase reps"
            >
              <Ionicons name="add" size={22} color={reps >= MAX_REPS ? C.textTertiary : C.accent} />
            </Pressable>
          </View>
        </View>

        {/* Algorithm breakdown */}
        {prResult && activeAlgos.length > 1 && (
          <Animated.View entering={FadeIn.duration(300)} style={styles.breakdownSection}>
            <Text style={styles.inputLabel}>Algorithm Breakdown</Text>
            <View style={styles.breakdownCard}>
              {Platform.OS === "ios" && (
                <BlurView intensity={60} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.glassCardBg]} />
              {activeAlgos.map((algo, index) => {
                const value = algo === "epley"
                  ? prResult.epley
                  : algo === "brzycki"
                  ? prResult.brzycki
                  : prResult.lombardi;
                const isLast = index === activeAlgos.length - 1;
                return (
                  <View key={algo}>
                    <View style={styles.breakdownRow}>
                      <Text style={styles.breakdownLabel}>{PR_ALGORITHM_LABELS[algo]}</Text>
                      <Text style={styles.breakdownValue}>
                        {value !== null ? `${value} ${unit}` : "N/A"}
                      </Text>
                    </View>
                    {!isLast && <View style={styles.breakdownSeparator} />}
                  </View>
                );
              })}
            </View>
          </Animated.View>
        )}
      </ScrollView>

      <SettingsBottomSheet visible={showSettings} onClose={() => setShowSettings(false)} />

      {showWeightModal && (
        <WeightInputAndroidModal
          unit={unit}
          initialValue={weight}
          onConfirm={(v) => setWeight(v)}
          onClose={() => setShowWeightModal(false)}
          C={C}
        />
      )}
    </View>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: C.background,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 20,
      gap: 20,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    screenTitle: {
      fontSize: 28,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -0.5,
    },
    settingsBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.surface : "transparent",
    },
    settingsBtnBg: {
      backgroundColor: C.glassBg,
      borderRadius: 18,
    },
    resultCard: {
      borderRadius: 20,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorderStrong,
      paddingVertical: 32,
      alignItems: "center",
      gap: 4,
      backgroundColor: Platform.OS !== "ios" ? C.card : "transparent",
    },
    resultCardBg: {
      backgroundColor: C.isDark
        ? "rgba(10, 132, 255, 0.10)"
        : "rgba(10, 132, 255, 0.06)",
      borderRadius: 20,
    },
    resultLabel: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 1,
    },
    resultValue: {
      fontSize: 64,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -2,
      lineHeight: 72,
    },
    resultUnit: {
      fontSize: 18,
      fontFamily: "Inter_500Medium",
      color: C.textSecondary,
    },
    resultPlaceholder: {
      fontSize: 64,
      fontFamily: "Inter_700Bold",
      color: C.textTertiary,
      letterSpacing: -2,
      lineHeight: 72,
    },
    inputSection: {
      gap: 8,
    },
    breakdownSection: {
      gap: 8,
    },
    inputLabel: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      paddingHorizontal: 2,
    },
    weightCard: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      paddingHorizontal: 20,
      paddingVertical: 18,
      backgroundColor: Platform.OS !== "ios" ? C.card : "transparent",
      gap: 8,
    },
    glassCardBg: {
      backgroundColor: C.glassBg,
      borderRadius: 16,
    },
    weightValue: {
      flex: 1,
      fontSize: 34,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -1,
    },
    weightPlaceholder: {
      color: C.textTertiary,
    },
    weightUnitLabel: {
      fontSize: 20,
      fontFamily: "Inter_500Medium",
      color: C.textSecondary,
    },
    repsCard: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      paddingHorizontal: 8,
      paddingVertical: 10,
      backgroundColor: Platform.OS !== "ios" ? C.card : "transparent",
    },
    repsBtn: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
    },
    repsBtnPressed: {
      backgroundColor: C.surface,
    },
    repsBtnDisabled: {
      opacity: 0.4,
    },
    repsValue: {
      flex: 1,
      textAlign: "center",
      fontSize: 34,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -1,
    },
    breakdownCard: {
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.card : "transparent",
    },
    breakdownRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingVertical: 14,
    },
    breakdownLabel: {
      flex: 1,
      fontSize: 17,
      fontFamily: "Inter_500Medium",
      color: C.text,
    },
    breakdownValue: {
      fontSize: 17,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
    },
    breakdownSeparator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.glassBorder,
      marginLeft: 20,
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
