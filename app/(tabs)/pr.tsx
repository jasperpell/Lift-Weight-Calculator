import React, { useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  GestureResponderEvent,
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
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { calculatePR, PR_ALGORITHM_LABELS, PR_ALGORITHMS } from "@/lib/calculator";
import { SettingsBottomSheet } from "@/components/SettingsBottomSheet";

// Enable LayoutAnimation on Android
if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const MIN_REPS = 1;
const MAX_REPS = 36;
const MIN_WEIGHT = 0.5;
const SETTINGS_LONG_PRESS_MS = 700;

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
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const settingsPressStartRef = useRef(0);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const TAB_BAR_HEIGHT = Platform.OS === "web" ? 84 : 49;
  const footerPad = TAB_BAR_HEIGHT + insets.bottom;

  const weightNum = parseFloat(weight);
  const hasValidInput = !isNaN(weightNum) && weightNum >= MIN_WEIGHT && reps >= MIN_REPS;

  const prResult = useMemo(() => {
    if (!hasValidInput) return null;
    return calculatePR(weightNum, reps, prAlgorithms);
  }, [weightNum, reps, prAlgorithms, hasValidInput]);

  const handleSettingsPressIn = useCallback((event: GestureResponderEvent) => {
    settingsPressStartRef.current = event.nativeEvent.timestamp ?? Date.now();
  }, []);

  const handleSettingsPress = useCallback((event: GestureResponderEvent) => {
    const pressDuration = (event.nativeEvent.timestamp ?? Date.now()) - settingsPressStartRef.current;
    if (pressDuration >= SETTINGS_LONG_PRESS_MS) {
      return;
    }
    Haptics.selectionAsync();
    setShowSettings(true);
  }, [setShowSettings]);

  const handleSettingsLongPress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const appVersion =
      Constants.expoConfig?.version ?? Constants.manifest?.version ?? "unknown";
    const extra = Constants.expoConfig?.extra as { lastUpdated?: string } | undefined;
    const lastUpdated = extra?.lastUpdated ?? "unknown";
    Alert.alert("About", `Version ${appVersion}\nLast updated ${lastUpdated}`);
  }, []);

  const handleWeightPress = useCallback(() => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        "Lift Weight",
        "Enter the weight you lifted",
        (text) => {
          if (text != null) {
            const clean = text.replace(/[^0-9.]/g, "");
            const isValidFormat = clean === "" || /^\d*\.?\d*$/.test(clean);
            if (!isValidFormat) {
              Alert.alert("Invalid weight", "Please enter a valid number.");
              return;
            }
            const num = parseFloat(clean);
            if (clean && !isNaN(num) && num >= MIN_WEIGHT) {
              setWeight(String(num));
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
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return next;
    });
  }, []);

  const activeAlgos = useMemo(() => {
    return PR_ALGORITHMS.filter((a) => prAlgorithms.includes(a));
  }, [prAlgorithms]);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[C.gradientTop, C.gradientMid, C.gradientBottom]}
        style={StyleSheet.absoluteFill}
      />

      {/* Main scrollable content */}
      <View style={[styles.content, { paddingTop: topPad + 20 }]}>
        {/* Header */}
        <Animated.View entering={FadeIn.duration(400)}>
          <View style={styles.headerRow}>
            <Text style={styles.screenTitle}>PR</Text>
            <Pressable
              style={({ pressed }) => [styles.settingsBtn, pressed && { opacity: 0.7 }]}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              onPressIn={handleSettingsPressIn}
              onPress={handleSettingsPress}
              onLongPress={handleSettingsLongPress}
              delayLongPress={SETTINGS_LONG_PRESS_MS}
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
        </Animated.View>

        {/* Scrollable area: result + breakdown */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Result card */}
          <Animated.View entering={FadeIn.duration(400)}>
            <View style={styles.resultCard}>
              {Platform.OS === "ios" && (
                <BlurView intensity={80} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.resultCardBg]} />
              <Text style={styles.resultLabel}>Estimated 1RM</Text>
              {prResult ? (
                <View style={styles.resultValueRow}>
                  <Text style={styles.resultValue}>{prResult.oneRepMax}</Text>
                  <Text style={styles.resultUnit}>{unit}</Text>
                </View>
              ) : (
                <Text style={styles.resultPlaceholder}>—</Text>
              )}
            </View>
          </Animated.View>

          {/* Algorithm breakdown — single unified collapsible card */}
          {prResult && activeAlgos.length > 1 && (
            <Animated.View entering={FadeIn.duration(300)} style={styles.breakdownCard}>
              {Platform.OS === "ios" && (
                <BlurView intensity={60} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.glassCardBg]} />

              {/* Toggle header — sits inside the card */}
              <Pressable
                style={({ pressed }) => [styles.breakdownToggle, pressed && { opacity: 0.7 }]}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setBreakdownOpen((v) => !v);
                }}
                accessibilityRole="button"
                accessibilityLabel={breakdownOpen ? "Hide algorithm breakdown" : "Show algorithm breakdown"}
              >
                <Text style={styles.breakdownToggleLabel}>Algorithm Breakdown</Text>
                <Ionicons
                  name={breakdownOpen ? "chevron-up" : "chevron-down"}
                  size={16}
                  color={C.textSecondary}
                />
              </Pressable>

              {/* Expandable rows — inside the same card */}
              {breakdownOpen && (
                <View>
                  <View style={styles.breakdownSeparator} />
                  {activeAlgos.map((algo, index) => {
                    const value =
                      algo === "epley"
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
              )}
            </Animated.View>
          )}
        </ScrollView>
      </View>

      {/* Bottom input footer — mirrors the barbell screen's targetFooter */}
      <View style={[styles.inputFooter, { paddingBottom: footerPad + 12 }]}>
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
          accessibilityValue={{ text: weight ? `${weight} ${unit}` : "not set" }}
        >
          {Platform.OS === "ios" && (
            <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
          )}
          <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
          <Text style={[styles.bigInput, !weight && { color: C.textTertiary }]}>
            {weight || "0"}
          </Text>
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
            disabled={reps <= MIN_REPS}
            accessibilityRole="button"
            accessibilityLabel="Decrease reps"
          >
            {Platform.OS === "ios" && (
              <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay, { borderRadius: 14 }]} />
            <Ionicons name="remove" size={22} color={reps <= MIN_REPS ? C.textTertiary : C.text} />
            <Text style={[styles.adjBtnLabelMinus, reps <= MIN_REPS && { color: C.textTertiary }]}>1</Text>
          </Pressable>

          <View style={styles.repsDisplay}>
            {Platform.OS === "ios" && (
              <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
            <Text style={styles.repsValue}>{reps}</Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles.adjBtn, styles.adjBtnPlus, pressed && styles.adjBtnPressed]}
            onPress={() => adjustReps(1)}
            disabled={reps >= MAX_REPS}
            accessibilityRole="button"
            accessibilityLabel="Increase reps"
          >
            <Ionicons name="add" size={22} color={getContrastTextColor(C.accent)} />
            <Text style={[styles.adjBtnLabel, reps >= MAX_REPS && { opacity: 0.4 }]}>1</Text>
          </Pressable>
        </View>
      </View>

      <SettingsBottomSheet visible={showSettings} onClose={() => setShowSettings(false)} page="pr" />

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
    root: {
      flex: 1,
    },
    content: {
      flex: 1,
      paddingHorizontal: 20,
      paddingBottom: 12,
      gap: 16,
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
    scroll: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "center",
      gap: 16,
      paddingVertical: 8,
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
      backgroundColor: C.accentDim,
      borderRadius: 20,
    },
    resultLabel: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 1,
    },
    resultValueRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 6,
    },
    resultValue: {
      fontSize: 64,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -2,
      lineHeight: 72,
    },
    resultUnit: {
      fontSize: 22,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      paddingBottom: 8,
    },
    resultPlaceholder: {
      fontSize: 64,
      fontFamily: "Inter_700Bold",
      color: C.textTertiary,
      letterSpacing: -2,
      lineHeight: 72,
    },
    breakdownCard: {
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.card : "transparent",
    },
    glassCardBg: {
      backgroundColor: C.glassBg,
      borderRadius: 16,
    },
    breakdownToggle: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 14,
    },
    breakdownToggleLabel: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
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
      paddingHorizontal: 18,
      paddingVertical: 14,
      justifyContent: "center",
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
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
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
      color: C.textSecondary,
    },
    repsDisplay: {
      flex: 2,
      borderRadius: 14,
      paddingHorizontal: 18,
      paddingVertical: 14,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    repsValue: {
      fontSize: 44,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: -1,
      textAlign: "center",
      paddingVertical: 0,
    },
    // Android modal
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
      color: getContrastTextColor(C.accent),
    },
  });
}
