import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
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
import { calculatePR, PRResult, PRAlgorithm } from "@/lib/calculator";
import { PRSettingsBottomSheet } from "@/components/PRSettingsBottomSheet";

function cleanWeightInput(text: string): string {
  return text.replace(/[^0-9.]/g, "");
}

function WeightAndroidModal({
  unit,
  onConfirm,
  onClose,
  C,
}: {
  unit: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
  C: ColorPalette;
}) {
  const [value, setValue] = useState("");
  const styles = useMemo(() => makeStyles(C), [C]);

  const handleConfirm = () => {
    const clean = cleanWeightInput(value);
    const numericValue = parseFloat(clean);
    if (!clean || Number.isNaN(numericValue) || numericValue <= 0) {
      Alert.alert("Invalid weight", "Please enter a valid weight greater than 0.");
      return;
    }
    onConfirm(clean);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}}>
          <Text style={styles.androidDialogTitle}>Weight Lifted</Text>
          <TextInput
            style={styles.androidDialogInput}
            value={value}
            onChangeText={(t) => setValue(cleanWeightInput(t))}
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

const ALGORITHM_LABELS: Record<PRAlgorithm, string> = {
  epley: "Epley",
  brzycki: "Brzycki",
  lombardi: "Lombardi",
};

export default function PRCalculatorScreen() {
  const insets = useSafeAreaInsets();
  const { unit, prAlgorithms } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);

  const [weightInput, setWeightInput] = useState("");
  const [reps, setReps] = useState(5);
  const [showSettings, setShowSettings] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const TAB_BAR_HEIGHT = Platform.OS === "web" ? 84 : 49;
  const footerPad = TAB_BAR_HEIGHT + insets.bottom;

  const weight = useMemo(() => {
    const v = parseFloat(weightInput);
    return isNaN(v) || v <= 0 ? 0 : v;
  }, [weightInput]);

  const prResult = useMemo<PRResult | null>(() => {
    if (weight <= 0 || reps <= 0) return null;
    return calculatePR(weight, reps, prAlgorithms);
  }, [weight, reps, prAlgorithms]);

  const adjustReps = useCallback((dir: 1 | -1) => {
    setReps((prev) => {
      const next = prev + dir;
      if (next < 1) return prev;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return next;
    });
  }, []);

  const handleWeightPress = useCallback(() => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        "Weight Lifted",
        undefined,
        (text) => {
          if (text != null) {
            const clean = cleanWeightInput(text);
            const numericValue = parseFloat(clean);
            if (clean && !Number.isNaN(numericValue) && numericValue > 0) {
              setWeightInput(clean);
            } else {
              Alert.alert("Invalid weight", "Please enter a number greater than zero.");
            }
          }
        },
        "plain-text",
        "",
        "decimal-pad"
      );
    } else if (Platform.OS === "android") {
      setShowWeightModal(true);
    } else {
      setShowWeightModal(true);
    }
  }, []);

  const activeAlgorithmKeys = prResult
    ? (["epley", "brzycki", "lombardi"] as PRAlgorithm[]).filter(
        (k) => prAlgorithms.includes(k) && prResult[k] !== null
      )
    : [];

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[C.gradientTop, C.gradientMid, C.gradientBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.content, { paddingTop: topPad + 20 }]}>
        <Animated.View entering={FadeIn.duration(400)}>
          <View style={styles.headerRow}>
            <Text style={styles.heading}>PR Calculator</Text>
            <Pressable
              style={({ pressed }) => [styles.settingsBtn, pressed && { opacity: 0.7 }]}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              onPress={() => {
                Haptics.selectionAsync();
                setShowSettings(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              accessibilityHint="Open PR calculator settings"
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.settingsBtnOverlay]} />
              <Ionicons name="settings-outline" size={20} color={C.text} />
            </Pressable>
          </View>
        </Animated.View>

        <View style={styles.resultArea}>
          {prResult ? (
            <Animated.View entering={FadeIn.duration(300)} style={styles.resultCard}>
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.resultCardOverlay]} />
              <Text style={styles.resultLabel}>Estimated 1RM</Text>
              <Text style={styles.resultValue}>
                {Math.round(prResult.estimated1RM * 10) / 10}
              </Text>
              <Text style={styles.resultUnit}>{unit}</Text>

              {activeAlgorithmKeys.length > 1 && (
                <View style={styles.breakdownRow}>
                  {activeAlgorithmKeys.map((k) => (
                    <View key={k} style={styles.breakdownItem}>
                      <Text style={styles.breakdownAlg}>{ALGORITHM_LABELS[k]}</Text>
                      <Text style={styles.breakdownVal}>
                        {Math.round(prResult[k]! * 10) / 10} {unit}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </Animated.View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="trophy-outline" size={48} color={C.textTertiary} />
              <Text style={styles.emptyText}>Enter weight and reps to calculate your estimated 1RM</Text>
            </View>
          )}
        </View>
      </View>

      <View style={[styles.footer, { paddingBottom: footerPad + 12 }]}>
        {Platform.OS === "ios" && (
          <BlurView intensity={80} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
        )}
        {C.isDark && <View style={[StyleSheet.absoluteFill, styles.footerOverlay]} />}
        <View style={styles.footerBorderTop} />

        <View style={styles.footerInputsRow}>
          <View style={styles.footerInputGroup}>
            <Text style={styles.footerLabel}>Weight</Text>
            <Pressable
              style={styles.weightInputWrap}
              onPress={handleWeightPress}
              accessibilityRole="button"
              accessibilityLabel="Weight lifted"
              accessibilityHint="Tap to enter the weight you lifted"
              accessibilityValue={{ text: weightInput ? `${weightInput} ${unit}` : "not set" }}
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
              <Text style={[styles.weightInputText, !weightInput && { color: C.textTertiary }]}>
                {weightInput || "0"}
              </Text>
              <View style={styles.weightUnitWrap} pointerEvents="none">
                <Text style={styles.weightUnit}>{unit}</Text>
              </View>
            </Pressable>
          </View>

          <View style={styles.footerInputGroup}>
            <Text style={styles.footerLabel}>Reps</Text>
            <View style={styles.repsRow}>
              <Pressable
                style={({ pressed }) => [styles.repsBtn, styles.repsBtnMinus, pressed && styles.repsBtnPressed]}
                onPress={() => adjustReps(-1)}
                accessibilityRole="button"
                accessibilityLabel="Decrease reps"
              >
                {Platform.OS === "ios" && (
                  <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay, { borderRadius: 14 }]} />
                <Ionicons name="remove" size={22} color={C.text} />
              </Pressable>

              <View style={styles.repsDisplay}>
                {Platform.OS === "ios" && (
                  <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
                <Text style={styles.repsValue}>{reps}</Text>
              </View>

              <Pressable
                style={({ pressed }) => [styles.repsBtn, styles.repsBtnPlus, pressed && styles.repsBtnPressed]}
                onPress={() => adjustReps(1)}
                accessibilityRole="button"
                accessibilityLabel="Increase reps"
              >
                <Ionicons name="add" size={22} color="#fff" />
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {showWeightModal && (
        <WeightAndroidModal
          unit={unit}
          onConfirm={(v) => setWeightInput(v)}
          onClose={() => setShowWeightModal(false)}
          C={C}
        />
      )}

      <PRSettingsBottomSheet
        visible={showSettings}
        onClose={() => setShowSettings(false)}
      />
    </View>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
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
      color: C.text,
      letterSpacing: 0.37,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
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
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    settingsBtnOverlay: {
      backgroundColor: C.glassHighlight,
      borderRadius: 18,
    },
    resultArea: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    resultCard: {
      width: "100%",
      borderRadius: 20,
      paddingVertical: 32,
      paddingHorizontal: 24,
      alignItems: "center",
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
      gap: 4,
    },
    resultCardOverlay: {
      backgroundColor: C.glassBg,
      borderRadius: 20,
    },
    resultLabel: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
      color: C.textSecondary,
      letterSpacing: 0.2,
      marginBottom: 8,
    },
    resultValue: {
      fontSize: 72,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -2,
      lineHeight: 80,
    },
    resultUnit: {
      fontSize: 24,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      marginBottom: 20,
    },
    breakdownRow: {
      flexDirection: "row",
      gap: 8,
      flexWrap: "wrap",
      justifyContent: "center",
      marginTop: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: C.glassBorder,
      paddingTop: 16,
      width: "100%",
    },
    breakdownItem: {
      alignItems: "center",
      minWidth: 90,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: C.surface,
      gap: 3,
    },
    breakdownAlg: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
      color: C.textTertiary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    breakdownVal: {
      fontSize: 14,
      fontFamily: "Inter_700Bold",
      color: C.text,
    },
    emptyState: {
      alignItems: "center",
      gap: 16,
      paddingHorizontal: 32,
    },
    emptyText: {
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: C.textTertiary,
      textAlign: "center",
      lineHeight: 22,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      gap: 10,
      overflow: "hidden",
      backgroundColor: Platform.OS === "ios" || C.isDark ? "transparent" : C.background,
    },
    footerOverlay: {
      backgroundColor: C.isDark ? "rgba(0, 0, 0, 0.4)" : "rgba(255, 255, 255, 0.4)",
    },
    footerBorderTop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.glassBorder,
    },
    footerInputsRow: {
      flexDirection: "row",
      gap: 12,
    },
    footerInputGroup: {
      flex: 1,
      gap: 6,
    },
    footerLabel: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: C.textSecondary,
      textAlign: "center",
    },
    weightInputWrap: {
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 14,
      justifyContent: "center",
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
      alignItems: "center",
    },
    weightInputText: {
      fontSize: 32,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -0.5,
      textAlign: "center",
    },
    weightUnitWrap: {
      position: "absolute",
      right: 12,
      top: 0,
      bottom: 0,
      justifyContent: "center",
    },
    weightUnit: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
    },
    glassCardOverlay: {
      backgroundColor: C.glassBg,
      borderRadius: 14,
    },
    repsRow: {
      flexDirection: "row",
      gap: 8,
      alignItems: "stretch",
    },
    repsBtn: {
      borderRadius: 14,
      paddingVertical: 14,
      paddingHorizontal: 14,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    repsBtnMinus: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    repsBtnPlus: {
      backgroundColor: C.accent,
    },
    repsBtnPressed: {
      opacity: 0.6,
    },
    repsDisplay: {
      flex: 1,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 14,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    repsValue: {
      fontSize: 32,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -0.5,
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
