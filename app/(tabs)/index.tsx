import React, { useRef, useCallback, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Platform,
  Keyboard,
  Alert,
  Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { calculate, MAX_WEIGHT_KG, MAX_WEIGHT_LB } from "@/lib/calculator";
import { BarbellVisual } from "@/components/BarbellVisual";
import { SettingsBottomSheet } from "@/components/SettingsBottomSheet";

function cleanWeightInput(text: string): string {
  return text.replace(/[^0-9.]/g, "");
}

function TargetWeightAndroidModal({
  unit,
  title,
  initialValue,
  onConfirm,
  onClose,
  C,
}: {
  unit: string;
  title: string;
  initialValue: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
  C: ColorPalette;
}) {
  const [value, setValue] = useState(initialValue);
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
          <Text style={styles.androidDialogTitle}>{title}</Text>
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

export default function CalculatorScreen() {
  const insets = useSafeAreaInsets();
  const { unit, targetInput, setTargetInput, barWeight, inventory, result, inputMode } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const inputRef = useRef<TextInput>(null);
  const [showAndroidPrompt, setShowAndroidPrompt] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isFocused, setIsFocused] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const selectedIncrement = useMemo(() => {
    return (
      inventory
        .filter((p) => p.weight > 0)
        .sort((a, b) => b.weight - a.weight)[0]?.weight ?? null
    );
  }, [inventory]);

  const adjust = useCallback(
    (dir: 1 | -1) => {
      if (selectedIncrement == null) return;
      const current = parseFloat(targetInput) || 0;
      const maxWeight = unit === "kg" ? MAX_WEIGHT_KG : MAX_WEIGHT_LB;

      let next: number;
      if (inputMode === "perside") {
        const maxPerSide = (maxWeight - barWeight) / 2;
        const delta = selectedIncrement * dir;
        next = Math.max(0, Math.min(maxPerSide, Math.round((current + delta) * 1000) / 1000));
        if (next === current) return;
        if (dir === 1) {
          const trial = calculate(next * 2 + barWeight, barWeight, inventory, maxWeight, unit);
          if (!trial.success) return;
        }
      } else {
        const delta = selectedIncrement * 2 * dir;
        next = Math.max(barWeight, Math.min(maxWeight, Math.round((current + delta) * 1000) / 1000));
        if (next === current) return;
        if (dir === 1) {
          const trial = calculate(next, barWeight, inventory, maxWeight, unit);
          if (!trial.success) return;
        }
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setTargetInput(next.toString());
    },
    [selectedIncrement, targetInput, barWeight, setTargetInput, unit, inventory, inputMode]
  );

  const handleInputChange = useCallback(
    (text: string) => {
      setTargetInput(cleanWeightInput(text));
    },
    [setTargetInput]
  );

  const handleTargetWeightPress = useCallback(() => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        inputMode === "perside" ? "Weight Per Side" : "Target Weight",
        undefined,
        (text) => {
          if (text != null) {
            const clean = cleanWeightInput(text);
            const numericValue = parseFloat(clean);
            if (clean && !Number.isNaN(numericValue) && numericValue > 0) {
              setTargetInput(clean);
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
      setShowAndroidPrompt(true);
    } else {
      inputRef.current?.focus();
    }
  }, [setTargetInput, inputMode]);

  const TAB_BAR_HEIGHT = Platform.OS === "web" ? 84 : 49;
  const footerPad = TAB_BAR_HEIGHT + insets.bottom;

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
            <Text style={styles.heading}>Barbell</Text>
            <Pressable
              style={({ pressed }) => [styles.settingsBtn, pressed && { opacity: 0.7 }]}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              onPress={() => {
                Haptics.selectionAsync();
                setShowSettings(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              accessibilityHint="Open calculator settings"
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.settingsBtnOverlay]} />
              <Ionicons name="settings-outline" size={20} color={C.text} />
            </Pressable>
          </View>
        </Animated.View>

        <View style={styles.barbellContainer}>
          <BarbellVisual
            plates={result?.plates ?? []}
            unit={unit}
            perSideWeight={result?.perSideWeight}
            totalWeight={result?.totalWeight}
            barWeight={barWeight}
            isFocused={isFocused}
            infoMessage={
              result && result.success && result.plates.length === 0
                ? "Your target weight requires no plates. Change your target weight below."
                : undefined
            }
            errorMessage={
              result && !result.success ? result.errorMessage : undefined
            }
          />
        </View>

      </View>

      <View style={[styles.targetFooter, { paddingBottom: footerPad + 12 }]}>
        {Platform.OS === "ios" && (
          <BlurView
            intensity={80}
            tint={C.blurTintUltraThin}
            style={StyleSheet.absoluteFill}
          />
        )}
        {C.isDark && <View style={[StyleSheet.absoluteFill, styles.footerOverlay]} />}
        <View style={styles.footerBorderTop} />
        <Text style={styles.targetFooterLabel}>{inputMode === "perside" ? "Weight per side" : "Target weight"}</Text>
        <View style={styles.targetInputRow}>
          {selectedIncrement !== null && (
            <Pressable
              style={({ pressed }) => [styles.adjBtn, styles.adjBtnMinus, pressed && styles.adjBtnPressed]}
              onPress={() => adjust(-1)}
              accessibilityRole="button"
              accessibilityLabel={`Decrease weight by ${inputMode === "perside" ? selectedIncrement : selectedIncrement * 2} ${unit}`}
              accessibilityHint="Reduces the target weight"
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay, { borderRadius: 14 }]} />
              <Ionicons name="remove" size={22} color={C.text} />
              <Text style={styles.adjBtnLabelMinus}>{inputMode === "perside" ? selectedIncrement : selectedIncrement * 2}</Text>
            </Pressable>
          )}
          <Pressable
            style={styles.bigInputWrap}
            onPress={handleTargetWeightPress}
            accessibilityRole="button"
            accessibilityLabel={inputMode === "perside" ? "Weight per side" : "Target weight"}
            accessibilityHint={inputMode === "perside" ? "Tap to enter weight per side" : "Tap to enter target weight"}
            accessibilityValue={{ text: targetInput ? `${targetInput} ${unit}` : "not set" }}
          >
            {Platform.OS === "ios" && (
              <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay, { borderRadius: 14 }]} />
            {Platform.OS === "web" ? (
              <TextInput
                ref={inputRef}
                style={styles.bigInput}
                value={targetInput}
                onChangeText={handleInputChange}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={C.textTertiary}
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
                selectTextOnFocus
              />
            ) : (
              <Text style={[styles.bigInput, !targetInput && { color: C.textTertiary }]}>
                {targetInput || "0"}
              </Text>
            )}
            <View style={styles.bigInputUnitWrap} pointerEvents="none">
              <Text style={styles.bigInputUnit}>{unit}</Text>
            </View>
          </Pressable>
          {selectedIncrement !== null && (
            <Pressable
              style={({ pressed }) => [styles.adjBtn, styles.adjBtnPlus, pressed && styles.adjBtnPressed]}
              onPress={() => adjust(1)}
              accessibilityRole="button"
              accessibilityLabel={`Increase weight by ${inputMode === "perside" ? selectedIncrement : selectedIncrement * 2} ${unit}`}
              accessibilityHint="Increases the target weight"
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <Ionicons name="add" size={22} color={getContrastTextColor(C.accent)} />
              <Text style={styles.adjBtnLabel}>{inputMode === "perside" ? selectedIncrement : selectedIncrement * 2}</Text>
            </Pressable>
          )}
        </View>
      </View>

      {showAndroidPrompt && (
        <TargetWeightAndroidModal
          unit={unit}
          title={inputMode === "perside" ? "Weight Per Side" : "Target Weight"}
          initialValue=""
          onConfirm={(v) => setTargetInput(v)}
          onClose={() => setShowAndroidPrompt(false)}
          C={C}
        />
      )}

      <SettingsBottomSheet
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        page="barbell"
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
    barbellContainer: {
      flex: 1,
    },
    glassCardOverlay: {
      backgroundColor: C.glassBg,
      borderRadius: 16,
    },
    targetFooter: {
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
    targetFooterLabel: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: C.textSecondary,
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
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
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
      fontWeight: "700",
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
