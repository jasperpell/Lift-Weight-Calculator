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
import { AnimatedNumber } from "@/components/AnimatedNumber";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
import { getTabBarFooterPadding } from "@/constants/layout";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { DEV_MENU_LONG_PRESS_DELAY_MS, useDevMenuLongPress } from "@/hooks/useDevMenuLongPress";
import {
  calculate,
  getColorMap,
  getRemainingInventory,
  MAX_PLATES_PER_SIDE,
} from "@/lib/calculator";
import { BarbellVisual } from "@/components/BarbellVisual";
import { PlateSelectorModal } from "@/components/PlateSelectorModal";
import { SettingsBottomSheet } from "@/components/SettingsBottomSheet";

function cleanWeightInput(text: string): string {
  return text.split('.')[0].replace(/[^0-9]/g, "");
}

function TargetWeightAndroidModal({
  unit,
  initialValue,
  onConfirm,
  onClose,
  maxTargetInput,
  C,
}: {
  unit: string;
  initialValue: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
  maxTargetInput: number;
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
    if (numericValue > maxTargetInput) {
      Alert.alert("Invalid weight", `Please enter no more than ${maxTargetInput}.`);
      return;
    }
    onConfirm(clean);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}}>
          <Text style={styles.androidDialogTitle}>Target Weight</Text>
          <TextInput
            style={styles.androidDialogInput}
            value={value}
            onChangeText={(t) => setValue(cleanWeightInput(t))}
            keyboardType="number-pad"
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
  const {
    unit,
    inputMode,
    targetInput,
    setTargetInput,
    barWeight,
    inventory,
    maxSupportedWeight,
    result,
    plateColorMode,
    plateColorBase,
  } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const inputRef = useRef<TextInput>(null);
  const [showAndroidPrompt, setShowAndroidPrompt] = useState(false);
  const [showPlateSelector, setShowPlateSelector] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isFocused, setIsFocused] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const handleSettingsPress = useCallback(() => {
    Haptics.selectionAsync();
    setShowSettings(true);
  }, [setShowSettings]);

  const settingsLongPressHandlers = useDevMenuLongPress(handleSettingsPress);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const selectedIncrement = useMemo(() => {
    return (
      inventory
        .filter((p) => p.weight > 0)
        .sort((a, b) => b.weight - a.weight)[0]?.weight ?? null
    );
  }, [inventory]);

  const maxTargetInput = useMemo(() => {
    if (inputMode === "perside") {
      return Math.max(0, (maxSupportedWeight - barWeight) / 2);
    }
    return maxSupportedWeight;
  }, [inputMode, maxSupportedWeight, barWeight]);

  const effectiveTarget = useMemo(() => {
    const num = parseFloat(targetInput);
    if (isNaN(num) || num <= 0) return 0;
    if (inputMode === "perside") return num * 2 + barWeight;
    return num;
  }, [targetInput, inputMode, barWeight]);

  const remainingInventory = useMemo(
    () => getRemainingInventory(inventory, result?.plates ?? []),
    [inventory, result?.plates],
  );

  const plateColorMap = useMemo(() => {
    const uniqueWeights = inventory
      .filter((p) => p.weight > 0)
      .map((p) => p.weight)
      .sort((a, b) => b - a);
    return getColorMap(uniqueWeights, plateColorMode, plateColorBase);
  }, [inventory, plateColorMode, plateColorBase]);

  const platesPerSide = useMemo(
    () => (result?.plates ?? []).reduce((sum, p) => sum + p.count, 0),
    [result?.plates],
  );

  const canSelectPlateWeight = useCallback(
    (weight: number) => {
      if (platesPerSide >= MAX_PLATES_PER_SIDE) return false;
      const remaining = remainingInventory.find((p) => p.weight === weight);
      if (!remaining || remaining.quantity < 2) return false;
      const next = effectiveTarget + weight * 2;
      if (next > maxTargetInput) return false;
      const trial = calculate(
        next,
        barWeight,
        inventory,
        maxSupportedWeight,
        unit,
        plateColorMode,
        plateColorBase,
      );
      return trial.success;
    },
    [
      platesPerSide,
      remainingInventory,
      effectiveTarget,
      maxTargetInput,
      barWeight,
      inventory,
      maxSupportedWeight,
      unit,
      plateColorMode,
      plateColorBase,
    ],
  );

  const canAddPlate = useMemo(
    () => remainingInventory.some((p) => canSelectPlateWeight(p.weight)),
    [remainingInventory, canSelectPlateWeight],
  );

  const handleAddPlatePress = useCallback(() => {
    setShowPlateSelector(true);
  }, []);

  const handleSelectPlate = useCallback(
    (weight: number) => {
      if (!canSelectPlateWeight(weight)) return;
      const next = Math.min(maxTargetInput, effectiveTarget + weight * 2);
      setTargetInput(String(next));
    },
    [canSelectPlateWeight, maxTargetInput, effectiveTarget, setTargetInput],
  );

  const adjust = useCallback(
    (dir: 1 | -1) => {
      if (selectedIncrement == null) return;
      const current = parseFloat(targetInput) || 0;
      const delta = selectedIncrement * 2 * dir;
      const next = Math.max(barWeight, Math.min(maxTargetInput, Math.round((current + delta) * 1000) / 1000));
      if (next === current) return;
      if (dir === 1) {
        const trial = calculate(next, barWeight, inventory, maxSupportedWeight, unit);
        if (!trial.success) return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setTargetInput(next.toString());
    },
    [selectedIncrement, targetInput, barWeight, setTargetInput, unit, inventory, maxSupportedWeight, maxTargetInput]
  );

  const handleInputChange = useCallback(
    (text: string) => {
      const clean = cleanWeightInput(text);
      if (!clean) {
        setTargetInput("");
        return;
      }

      const numericValue = parseFloat(clean);
      if (Number.isNaN(numericValue)) return;

      const clampedValue = Math.min(numericValue, maxTargetInput);
      setTargetInput(String(clampedValue));
    },
    [setTargetInput, maxTargetInput]
  );

  const handleTargetWeightPress = useCallback(() => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        "Target Weight",
        undefined,
        (text) => {
          if (text != null) {
            const clean = cleanWeightInput(text);
            const numericValue = parseFloat(clean);
            if (clean && !Number.isNaN(numericValue) && numericValue > 0 && numericValue <= maxTargetInput) {
              setTargetInput(clean);
            } else {
              Alert.alert("Invalid weight", `Please enter a number greater than zero${maxTargetInput > 0 ? ` and no more than ${maxTargetInput}` : ""}.`);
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
  }, [setTargetInput, maxTargetInput]);

  const footerPad = getTabBarFooterPadding(insets.bottom);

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
              onPressIn={settingsLongPressHandlers.onPressIn}
              onLongPress={settingsLongPressHandlers.onLongPress}
              delayLongPress={DEV_MENU_LONG_PRESS_DELAY_MS}
              onPress={settingsLongPressHandlers.onPress}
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
            onAddPlatePress={handleAddPlatePress}
            canAddPlate={canAddPlate}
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
        <Text style={styles.targetFooterLabel}>Target weight</Text>
        <View style={styles.targetInputRow}>
          {selectedIncrement !== null && (
            <Pressable
              style={({ pressed }) => [styles.adjBtn, styles.adjBtnMinus, pressed && styles.adjBtnPressed]}
              onPress={() => adjust(-1)}
              accessibilityRole="button"
              accessibilityLabel={`Decrease weight by ${selectedIncrement * 2} ${unit}`}
              accessibilityHint="Reduces the target weight"
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay, { borderRadius: 14 }]} />
              <Ionicons name="remove" size={22} color={C.accent} />
              <Text style={styles.adjBtnLabelMinus}>{selectedIncrement * 2}</Text>
            </Pressable>
          )}
          <Pressable
            style={styles.bigInputWrap}
            onPress={handleTargetWeightPress}
            accessibilityRole="button"
            accessibilityLabel="Target weight"
            accessibilityHint="Tap to enter target weight"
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
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={C.textTertiary}
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
                selectTextOnFocus
              />
            ) : (
              targetInput ? (
                <AnimatedNumber value={targetInput} style={styles.bigInput} height={44} />
              ) : (
                <Text style={[styles.bigInput, styles.bigInputPlaceholder]}>
                  0
                </Text>
              )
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
              accessibilityLabel={`Increase weight by ${selectedIncrement * 2} ${unit}`}
              accessibilityHint="Increases the target weight"
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <Ionicons name="add" size={22} color={getContrastTextColor(C.accent)} />
              <Text style={styles.adjBtnLabel}>{selectedIncrement * 2}</Text>
            </Pressable>
          )}
        </View>
      </View>

      <PlateSelectorModal
        visible={showPlateSelector}
        onClose={() => setShowPlateSelector(false)}
        plates={remainingInventory}
        unit={unit}
        colorMap={plateColorMap}
        onSelect={handleSelectPlate}
        canSelectWeight={canSelectPlateWeight}
      />

      {showAndroidPrompt && (
        <TargetWeightAndroidModal
          unit={unit}
          initialValue=""
          maxTargetInput={maxTargetInput}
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
      zIndex: 1,
      paddingHorizontal: 20,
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
      overflow: "visible",
    },
    glassCardOverlay: {
      backgroundColor: C.glassBg,
      borderRadius: 16,
    },
    targetFooter: {
      zIndex: 2,
      elevation: 4,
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
      lineHeight: 44,
    },
    bigInputPlaceholder: {
      color: C.textTertiary,
      ...(Platform.OS === "ios" ? { transform: [{ translateY: 5 }] } : {}),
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
