import React, { useRef, useCallback, useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Platform,
  Keyboard,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import Constants from "expo-constants";
import * as StoreReview from "expo-store-review";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { AnimatedNumber } from "@/components/AnimatedNumber";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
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
import { ScreenFooter } from "@/components/ScreenFooter";
import { promptTextInput } from "@/lib/native-prompt";
import { shouldRequestReview } from "@/lib/review-prompt";

function cleanWeightInput(text: string): string {
  return text.split('.')[0].replace(/[^0-9]/g, "");
}

export default function CalculatorScreen() {
  const insets = useSafeAreaInsets();
  const {
    unit,
    targetInput,
    setTargetInput,
    barWeight,
    inventory,
    maxSupportedWeight,
    result,
    plateColorMode,
    plateColorBase,
    reviewPromptState,
    recordSuccessfulCalculation,
    markReviewPromptRequested,
  } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const inputRef = useRef<TextInput>(null);
  const [showPlateSelector, setShowPlateSelector] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showTargetPrompt, setShowTargetPrompt] = useState(false);
  const [showWeightErrorAlert, setShowWeightErrorAlert] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const [isTargetInputFocused, setIsTargetInputFocused] = useState(false);
  const [reviewCheckPending, setReviewCheckPending] = useState(false);
  const reviewRequestInFlight = useRef(false);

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

  const completeTargetCalculation = useCallback(
    (target: string | number) => {
      const targetWeight = typeof target === "number" ? target : parseFloat(target);
      if (!Number.isFinite(targetWeight) || targetWeight <= 0) return;
      const completed = calculate(
        targetWeight,
        barWeight,
        inventory,
        maxSupportedWeight,
        unit,
        plateColorMode,
        plateColorBase,
      );
      if (!completed.success || completed.plates.length === 0) return;
      recordSuccessfulCalculation();
      setReviewCheckPending(true);
    },
    [
      barWeight,
      inventory,
      maxSupportedWeight,
      unit,
      plateColorMode,
      plateColorBase,
      recordSuccessfulCalculation,
    ],
  );

  useEffect(() => {
    if (!reviewCheckPending || !isFocused) return;
    if (
      showSettings ||
      showPlateSelector ||
      showTargetPrompt ||
      showWeightErrorAlert ||
      isTargetInputFocused
    ) return;
    if (Platform.OS !== "ios" || !shouldRequestReview(reviewPromptState)) {
      setReviewCheckPending(false);
      return;
    }

    let active = true;
    const timeout = setTimeout(() => {
      if (reviewRequestInFlight.current) return;
      reviewRequestInFlight.current = true;
      void (async () => {
        try {
          const isAvailable = await StoreReview.isAvailableAsync();
          if (!active) return;
          if (!isAvailable) {
            setReviewCheckPending(false);
            return;
          }
          markReviewPromptRequested(Constants.expoConfig?.version ?? "unknown");
          setReviewCheckPending(false);
          await StoreReview.requestReview();
        } catch {
          if (active) setReviewCheckPending(false);
        } finally {
          reviewRequestInFlight.current = false;
        }
      })();
    }, 750);

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [
    isFocused,
    isTargetInputFocused,
    markReviewPromptRequested,
    reviewCheckPending,
    reviewPromptState,
    showTargetPrompt,
    showWeightErrorAlert,
    showPlateSelector,
    showSettings,
  ]);

  const selectedIncrement = useMemo(() => {
    return (
      inventory
        .filter((p) => p.weight > 0)
        .sort((a, b) => b.weight - a.weight)[0]?.weight ?? null
    );
  }, [inventory]);

  const maxTargetInput = useMemo(() => maxSupportedWeight, [maxSupportedWeight]);

  const effectiveTarget = useMemo(() => {
    const num = parseFloat(targetInput);
    if (isNaN(num) || num <= 0) return 0;
    return num;
  }, [targetInput]);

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

  const handleClearPlatePress = useCallback(() => {
    setTargetInput(String(barWeight));
  }, [setTargetInput, barWeight]);

  const handleSelectPlate = useCallback(
    (weight: number) => {
      if (!canSelectPlateWeight(weight)) return;
      const next = Math.min(maxTargetInput, effectiveTarget + weight * 2);
      setTargetInput(String(next));
      completeTargetCalculation(next);
    },
    [canSelectPlateWeight, maxTargetInput, effectiveTarget, setTargetInput, completeTargetCalculation],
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
      completeTargetCalculation(next);
    },
    [selectedIncrement, targetInput, barWeight, setTargetInput, unit, inventory, maxSupportedWeight, maxTargetInput, completeTargetCalculation]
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
    if (Platform.OS === "web") {
      inputRef.current?.focus();
      return;
    }

    setShowTargetPrompt(true);
    promptTextInput({
      title: "Target Weight",
      keyboardType: "decimal-pad",
      onCancel: () => setShowTargetPrompt(false),
      onSubmit: (text) => {
        setShowTargetPrompt(false);
        const clean = cleanWeightInput(text);
        const numericValue = parseFloat(clean);
        if (clean && !Number.isNaN(numericValue) && numericValue > 0 && numericValue <= maxTargetInput) {
          setTargetInput(clean);
          completeTargetCalculation(clean);
        } else {
          setShowWeightErrorAlert(true);
          Alert.alert(
            "Invalid weight",
            `Please enter a number greater than zero${maxTargetInput > 0 ? ` and no more than ${maxTargetInput}` : ""}.`,
            [{ text: "OK", onPress: () => setShowWeightErrorAlert(false) }],
            { onDismiss: () => setShowWeightErrorAlert(false) },
          );
        }
      },
    });
  }, [setTargetInput, maxTargetInput, completeTargetCalculation]);

  const handleTargetInputSubmit = useCallback(() => {
    completeTargetCalculation(targetInput);
    setIsTargetInputFocused(false);
    Keyboard.dismiss();
  }, [completeTargetCalculation, targetInput]);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[C.gradientTop, C.gradientMid, C.gradientBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.content, { paddingTop: topPad + 20 }]}>
        <View>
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
        </View>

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
            onClearPlatePress={handleClearPlatePress}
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

      <ScreenFooter
        style={styles.targetFooter}
        background={
          <>
            {Platform.OS === "ios" && (
              <BlurView
                intensity={80}
                tint={C.blurTintUltraThin}
                style={StyleSheet.absoluteFill}
              />
            )}
            {C.isDark && <View style={[StyleSheet.absoluteFill, styles.footerOverlay]} />}
            <View style={styles.footerBorderTop} />
          </>
        }
      >
        <Text style={styles.targetFooterLabel}>Weight</Text>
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
            accessibilityLabel="Weight"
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
                onSubmitEditing={handleTargetInputSubmit}
                onFocus={() => setIsTargetInputFocused(true)}
                onBlur={() => setIsTargetInputFocused(false)}
                selectTextOnFocus
              />
            ) : (
              targetInput ? (
                <AnimatedNumber value={targetInput} size={44} />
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
      </ScreenFooter>

      <PlateSelectorModal
        visible={showPlateSelector}
        onClose={() => setShowPlateSelector(false)}
        plates={remainingInventory}
        unit={unit}
        colorMap={plateColorMap}
        onSelect={handleSelectPlate}
        canSelectWeight={canSelectPlateWeight}
      />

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
  });
}
