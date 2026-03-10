import React, { useRef, useCallback, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  Platform,
  Keyboard,
  Alert,
  Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
} from "react-native-reanimated";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { BarbellVisual } from "@/components/BarbellVisual";
import { SegmentControl } from "@/components/SegmentControl";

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
  const { result, unit, barWeight } = useCalculator();

  const contentKey = useMemo(() => {
    if (!result) return "";
    return result.success
      ? result.plates.map((p) => `${p.weight}x${p.count}`).join(",") || "empty"
      : `error:${result.errorMessage}`;
  }, [result]);

  if (!result) return null;

  return (
    <Animated.View
      entering={FadeInDown.duration(300).springify()}
    >
      <GlassCard error={!result.success}>
        {result.success ? (
          <>
            <Animated.View
              key={`barbell-${contentKey}`}
              entering={FadeIn.duration(200)}
              exiting={FadeOut.duration(200)}
            >
              {result.plates.length > 0 ? (
                <View style={styles.barbellWrap}>
                  <BarbellVisual plates={result.plates} barWeight={barWeight} unit={unit} />
                </View>
              ) : (
                <View style={styles.emptyBarWrap}>
                  <Text style={styles.emptyBarText}>Bar only — no plates needed</Text>
                </View>
              )}
            </Animated.View>

            {result.plates.length > 0 && (
              <Animated.View
                key={`plates-${contentKey}`}
                entering={FadeIn.duration(200)}
                exiting={FadeOut.duration(200)}
                style={styles.plateList}
              >
                <Text style={styles.plateSectionTitle}>Plates per side</Text>
                {result.plates.map((plate, i) => (
                  <View key={i} style={styles.plateRow}>
                    <View style={[styles.plateColorDot, { backgroundColor: plate.color }]} />
                    <Text style={styles.plateWeightText}>{plate.weight}{unit}</Text>
                    <Text style={styles.plateTotalText}>
                      × {plate.count}
                    </Text>
                  </View>
                ))}
              </Animated.View>
            )}
          </>
        ) : (
          <Animated.View
            key={`error-${contentKey}`}
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(200)}
            style={styles.errorState}
          >
            <Ionicons name="alert-circle" size={20} color={Colors.error} />
            <Text style={styles.errorText}>{result.errorMessage}</Text>
          </Animated.View>
        )}
      </GlassCard>
    </Animated.View>
  );
}

function cleanWeightInput(text: string): string {
  return text.replace(/[^0-9.]/g, "");
}

function TargetWeightAndroidModal({
  unit,
  initialValue,
  onConfirm,
  onClose,
}: {
  unit: string;
  initialValue: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initialValue);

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
          <Text style={styles.androidDialogTitle}>Target Weight</Text>
          <TextInput
            style={styles.androidDialogInput}
            value={value}
            onChangeText={(t) => setValue(cleanWeightInput(t))}
            keyboardType="decimal-pad"
            placeholder={`Weight (${unit})`}
            placeholderTextColor={Colors.textTertiary}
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
  const { unit, setUnit, targetInput, setTargetInput, barWeight, setBarWeight, inventory } = useCalculator();
  const inputRef = useRef<TextInput>(null);
  const [showAndroidPrompt, setShowAndroidPrompt] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const selectedIncrement =
    inventory
      .filter((p) => p.weight > 0)
      .sort((a, b) => b.weight - a.weight)[0]?.weight ?? null;

  const adjust = useCallback(
    (dir: 1 | -1) => {
      if (selectedIncrement == null) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const current = parseFloat(targetInput) || 0;
      const delta = selectedIncrement * 2 * dir;
      const next = Math.max(barWeight, Math.round((current + delta) * 1000) / 1000);
      setTargetInput(next.toString());
    },
    [selectedIncrement, targetInput, barWeight, setTargetInput]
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
        "Target Weight",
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
  }, [setTargetInput]);

  const TAB_BAR_HEIGHT = Platform.OS === "web" ? 84 : 49;
  const footerPad = TAB_BAR_HEIGHT + insets.bottom;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[Colors.gradientTop, Colors.gradientMid, Colors.gradientBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 20, paddingBottom: 20 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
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

        {/* Result */}
        <ResultCard />
      </ScrollView>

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
          <Pressable
            style={styles.bigInputWrap}
            onPress={handleTargetWeightPress}
            accessibilityRole="button"
            accessibilityLabel="Target weight"
            accessibilityHint="Tap to enter target weight"
            accessibilityValue={{ text: targetInput ? `${targetInput} ${unit}` : "not set" }}
          >
            {Platform.OS === "ios" && (
              <BlurView intensity={40} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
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
                placeholderTextColor={Colors.textTertiary}
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
                selectTextOnFocus
              />
            ) : (
              <Text style={[styles.bigInput, !targetInput && { color: Colors.textTertiary }]}>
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
            >
              <Ionicons name="add" size={22} color="#fff" />
              <Text style={styles.adjBtnLabel}>{selectedIncrement * 2}</Text>
            </Pressable>
          )}
        </View>
      </View>

      {showAndroidPrompt && (
        <TargetWeightAndroidModal
          unit={unit}
          initialValue=""
          onConfirm={(v) => setTargetInput(v)}
          onClose={() => setShowAndroidPrompt(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    gap: 22,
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

  // Result card content
  barbellWrap: {
    padding: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.glassSeparator,
  },
  emptyBarWrap: {
    padding: 20,
    alignItems: "center",
  },
  emptyBarText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  plateList: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  plateSectionTitle: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  plateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  plateColorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  plateWeightText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    flex: 1,
  },
  plateTotalText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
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

  // Android target weight prompt dialog
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  androidDialog: {
    width: "80%",
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 20,
    gap: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
  },
  androidDialogTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    fontWeight: "700",
    color: Colors.text,
  },
  androidDialogInput: {
    backgroundColor: Colors.surface,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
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
    color: Colors.textSecondary,
  },
  androidDialogConfirm: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: Colors.accent,
  },
  androidDialogConfirmText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
