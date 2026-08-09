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
  LayoutAnimation,
  UIManager,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";
import { AnimatedNumber } from "@/components/AnimatedNumber";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
import { getTabBarFooterPadding } from "@/constants/layout";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { DEV_MENU_LONG_PRESS_DELAY_MS, useDevMenuLongPress } from "@/hooks/useDevMenuLongPress";
import { calculatePR, getPRAlgorithmValue, PR_ALGORITHM_LABELS, PR_ALGORITHMS } from "@/lib/calculator";
import { promptTextInput } from "@/lib/native-prompt";
import { ScreenTopShadow } from "@/components/ScreenTopShadow";
import { SettingsBottomSheet } from "@/components/SettingsBottomSheet";

// Enable LayoutAnimation on Android
if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const MIN_REPS = 1;
const MAX_REPS = 36;
const MIN_WEIGHT = 0.5;

function WeightInputModalWeb({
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
    const isValidFormat = clean === "" || /^\d*\.?\d*$/.test(clean);
    if (!isValidFormat) {
      Alert.alert("Invalid weight", "Please enter a valid number.");
      return;
    }
    const num = parseFloat(clean);
    if (!clean || isNaN(num) || num < MIN_WEIGHT) {
      Alert.alert("Invalid weight", `Please enter a weight of at least ${MIN_WEIGHT}.`);
      return;
    }
    onConfirm(String(num));
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}}>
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
  const { unit, targetInput, setTargetInput, prAlgorithms, prReps, setPRReps } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const [showSettings, setShowSettings] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);

  const handleSettingsPress = useCallback(() => {
    Haptics.selectionAsync();
    setShowSettings(true);
  }, [setShowSettings]);

  const settingsLongPressHandlers = useDevMenuLongPress(handleSettingsPress);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const footerPad = getTabBarFooterPadding(insets.bottom);

  const weightNum = parseFloat(targetInput);
  const hasValidInput = !isNaN(weightNum) && weightNum >= MIN_WEIGHT && prReps >= MIN_REPS;

  const prResult = useMemo(() => {
    if (!hasValidInput) return null;
    return calculatePR(weightNum, prReps, prAlgorithms);
  }, [weightNum, prReps, prAlgorithms, hasValidInput]);

  const handleWeightPress = useCallback(() => {
    if (Platform.OS === "web") {
      setShowWeightModal(true);
      return;
    }

    promptTextInput({
      title: "",
      message: "Enter the weight you lifted",
      keyboardType: "decimal-pad",
      onSubmit: (text) => {
        const clean = text.replace(/[^0-9.]/g, "");
        const isValidFormat = clean === "" || /^\d*\.?\d*$/.test(clean);
        if (!isValidFormat) {
          Alert.alert("Invalid weight", "Please enter a valid number.");
          return;
        }
        const num = parseFloat(clean);
        if (clean && !isNaN(num) && num >= MIN_WEIGHT) {
          setTargetInput(String(num));
        } else if (clean) {
          Alert.alert("Invalid weight", `Please enter a weight of at least ${MIN_WEIGHT}.`);
        }
      },
    });
  }, [setTargetInput]);

  const adjustReps = useCallback((delta: 1 | -1) => {
    setPRReps((prev) => {
      const next = prev + delta;
      if (next < MIN_REPS || next > MAX_REPS) return prev;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return next;
    });
  }, [setPRReps]);

  const activeAlgos = useMemo(() => {
    return PR_ALGORITHMS.filter((a) => prAlgorithms.includes(a));
  }, [prAlgorithms]);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[C.gradientTop, C.gradientMid, C.gradientBottom]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scrollContent, { paddingTop: topPad + 20 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={FadeIn.duration(400)}>
          <View style={styles.headerRow}>
            <Text style={styles.screenTitle}>PR</Text>
            <View style={styles.headerActions}>
              <Pressable
                style={({ pressed }) => [styles.settingsBtn, pressed && { opacity: 0.7 }]}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                onPressIn={settingsLongPressHandlers.onPressIn}
                onLongPress={settingsLongPressHandlers.onLongPress}
                delayLongPress={DEV_MENU_LONG_PRESS_DELAY_MS}
                onPress={settingsLongPressHandlers.onPress}
                accessibilityRole="button"
                accessibilityLabel="Open settings"
              >
                {Platform.OS === "ios" && (
                  <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.settingsBtnOverlay]} />
                <Ionicons name="settings-outline" size={20} color={C.text} />
              </Pressable>
            </View>
          </View>
        </Animated.View>

        <View style={styles.centerContainer}>
          <Animated.View entering={FadeIn.duration(400)} style={styles.resultContent}>
            <Text style={styles.resultLabel}>Estimated 1RM</Text>
            {prResult ? (
              <View style={styles.resultValueContainer}>
                <View style={styles.resultValueSpacer} />
                <View style={styles.resultValueRow}>
                  <AnimatedNumber value={prResult.oneRepMax} size={96} />
                </View>
                <View style={styles.resultUnitContainer}>
                  <Text style={styles.resultUnit}>{unit}</Text>
                </View>
              </View>
            ) : (
              <Text style={styles.resultPlaceholder}>—</Text>
            )}
          </Animated.View>

        </View>

      </ScrollView>

      <ScreenTopShadow topInset={topPad} />

      {/* Bottom input footer — mirrors the barbell screen's targetFooter */}
      <View style={[styles.inputFooter, { paddingBottom: footerPad }]}>
        {Platform.OS === "ios" && (
          <BlurView intensity={80} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
        )}
        {C.isDark && <View style={[StyleSheet.absoluteFill, styles.footerOverlay]} />}
        <View style={styles.footerBorderTop} />

        {/* Weight Lifted row */}
        <Text style={styles.footerLabel}>Weight Lifted</Text>
        <Pressable
          style={styles.bigInputWrap}
          onPress={handleWeightPress}
          accessibilityRole="button"
          accessibilityLabel="Lift weight input"
          accessibilityHint="Tap to enter weight"
          accessibilityValue={{ text: targetInput ? `${targetInput} ${unit}` : "not set" }}
        >
          {Platform.OS === "ios" && (
            <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
          )}
          <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
          <AnimatedNumber
            value={targetInput || "0"}
            size={44}
          />
          <View style={styles.bigInputUnitWrap} pointerEvents="none">
            <Text style={styles.bigInputUnit}>{unit}</Text>
          </View>
        </Pressable>

        {/* Reps row */}
        <Text style={styles.footerLabel}>Reps Performed</Text>
        <View style={styles.repsRow}>
          <Pressable
            style={({ pressed }) => [styles.adjBtn, styles.adjBtnMinus, pressed && styles.adjBtnPressed]}
            onPress={() => adjustReps(-1)}
            disabled={prReps <= MIN_REPS}
            accessibilityRole="button"
            accessibilityLabel="Decrease reps"
          >
            {Platform.OS === "ios" && (
              <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay, { borderRadius: 14 }]} />
            <Ionicons name="remove" size={22} color={prReps <= MIN_REPS ? C.textTertiary : C.accent} />
            <Text style={[styles.adjBtnLabelMinus, prReps <= MIN_REPS && { color: C.textTertiary }]}>1</Text>
          </Pressable>

          <View style={styles.repsDisplay}>
            {Platform.OS === "ios" && (
              <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
            <AnimatedNumber value={prReps} size={44} />
          </View>

          <Pressable
            style={({ pressed }) => [styles.adjBtn, styles.adjBtnPlus, pressed && styles.adjBtnPressed]}
            onPress={() => adjustReps(1)}
            disabled={prReps >= MAX_REPS}
            accessibilityRole="button"
            accessibilityLabel="Increase reps"
          >
            <Ionicons name="add" size={22} color={getContrastTextColor(C.accent)} />
            <Text style={[styles.adjBtnLabel, prReps >= MAX_REPS && { opacity: 0.4 }]}>1</Text>
          </Pressable>
        </View>
      </View>

      <SettingsBottomSheet visible={showSettings} onClose={() => setShowSettings(false)} page="pr" />

      {showWeightModal && (
        <WeightInputModalWeb
          unit={unit}
          initialValue={targetInput}
          onConfirm={(v) => setTargetInput(v)}
          onClose={() => setShowWeightModal(false)}
          C={C}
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
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    screenTitle: {
      fontSize: 34,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: 0.37,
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
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 20,
      gap: 16,
      paddingBottom: 20,
    },
    centerContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      position: "relative",
    },
    resultContent: {
      alignItems: "center",
      width: "100%",
      gap: 4,
    },
    resultLabel: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 1,
    },
    resultValueContainer: {
      flexDirection: "row",
      width: "100%",
    },
    resultValueSpacer: {
      flex: 1,
    },
    resultValueRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "center",
    },
    resultUnitContainer: {
      flex: 1,
      justifyContent: "flex-end",
      paddingBottom: 18,
      paddingLeft: 6,
    },
    resultValue: {
      fontSize: 96,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -2,
      lineHeight: 96,
    },
    resultUnit: {
      fontSize: 22,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
    },
    resultPlaceholder: {
      fontSize: 96,
      fontFamily: "Inter_700Bold",
      color: C.textTertiary,
      letterSpacing: -2,
      lineHeight: 96,
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    // Bottom footer — mirrors barbell targetFooter
    inputFooter: {
      paddingHorizontal: 20,
      paddingTop: 12,
      gap: 10,
      overflow: "hidden",
      backgroundColor: Platform.OS === "ios" || C.isDark ? "transparent" : C.background,
    },
    footerOverlay: {
      backgroundColor: "rgba(0, 0, 0, 0.4)",
    },
    footerBorderTop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.glassBorder,
    },
    footerLabel: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: C.textSecondary,
      textAlign: "center",
    },
    // Weight input (same as barbell bigInputWrap)
    bigInputWrap: {
      borderRadius: 14,
      height: 72,
      paddingHorizontal: 18,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    glassCardOverlay: {
      backgroundColor: C.glassBg,
      borderRadius: 14,
    },
    bigInput: {
      fontSize: 44,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -1,
      textAlign: "center",
      paddingVertical: 0,
      lineHeight: 44,
    },
    bigInputPlaceholder: {
      color: C.textTertiary,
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
      color: C.textSecondary,
    },
    // Reps row (same pattern as barbell targetInputRow)
    repsRow: {
      flexDirection: "row",
      alignItems: "stretch",
      gap: 10,
    },
    adjBtn: {
      width: 72,
      height: 72,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
      overflow: "hidden",
    },
    adjBtnMinus: {
      backgroundColor: C.accentDim,
    },
    adjBtnPlus: {
      backgroundColor: C.accent,
    },
    adjBtnPressed: {
      opacity: 0.6,
    },
    adjBtnLabel: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: getContrastTextColor(C.accent),
    },
    adjBtnLabelMinus: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: C.accent,
    },
    repsDisplay: {
      flex: 1,
      borderRadius: 14,
      height: 72,
      paddingHorizontal: 18,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    // Web modal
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
      color: getContrastTextColor(C.accent),
    },
  });
}
