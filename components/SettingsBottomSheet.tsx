import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Alert,
  Platform,
  TextInput,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { GestureDetector } from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { useBottomSheetAnimation } from "@/hooks/useBottomSheetAnimation";
import { SegmentControl } from "@/components/SegmentControl";
import { BottomSheetBlurBackground, bottomSheetEdgeFadeColor } from "@/components/BottomSheetBlurBackground";
import { BottomSheetHost } from "@/components/BottomSheetHost";
import { calculatePR, getPRAlgorithmValue, PlateColorMode, PLATE_COLOR_OPTIONS, PR_ALGORITHM_LABELS, PR_ALGORITHMS } from "@/lib/calculator";
import { SHEET_BOTTOM_OVERHANG } from "@/constants/layout";
import { promptTextInput } from "@/lib/native-prompt";

type SettingsPage = "barbell" | "pr" | "inventory";

interface Props {
  visible: boolean;
  onClose: () => void;
  page?: SettingsPage;
}

const VALID_DECIMAL_RE = /^\d+(\.\d*)?$/;
function isValidWeight(clean: string): boolean {
  return VALID_DECIMAL_RE.test(clean) && parseFloat(clean) > 0;
}

const APPEARANCE_OPTIONS: {
  value: "light" | "dark";
  icon: "sunny-outline" | "moon-outline";
  label: string;
}[] = [
  { value: "light", icon: "sunny-outline", label: "Light" },
  { value: "dark", icon: "moon-outline", label: "Dark" },
];

const PLATE_COLOR_MODES: {
  value: PlateColorMode;
  icon: "color-palette-outline" | "layers-outline" | "ellipse-outline";
  label: string;
}[] = [
  { value: "rainbow", icon: "color-palette-outline", label: "Rainbow" },
  { value: "gradient", icon: "layers-outline", label: "Gradient" },
  { value: "solid", icon: "ellipse-outline", label: "Solid" },
];

/** Returns black or white depending on which contrasts better against the given hex color. */

function BarWeightModalWeb({
  unit,
  initialValue,
  onConfirm,
  onClose,
  C,
  styles,
}: {
  unit: string;
  initialValue: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
}) {
  const [value, setValue] = useState(initialValue);

  const handleConfirm = () => {
    const clean = value.replace(/[^0-9.]/g, "");
    if (!isValidWeight(clean)) {
      Alert.alert("Invalid weight", "Please enter a valid weight greater than 0.");
      return;
    }
    onConfirm(clean);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.androidOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}}>
          <Text style={styles.androidDialogTitle}>Bar weight</Text>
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

export function SettingsBottomSheet({ visible, onClose, page = "barbell" }: Props) {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, barWeight, setBarWeight, appearance, setAppearance, plateColorMode, setPlateColorMode, plateColorBase, setPlateColorBase, prAlgorithms, setPRAlgorithms, targetInput, prReps } =
    useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const [showBarWeightModal, setShowBarWeightModal] = useState(false);
  const [swatchScrollX, setSwatchScrollX] = useState(0);
  const [swatchViewWidth, setSwatchViewWidth] = useState(0);
  const [swatchContentWidth, setSwatchContentWidth] = useState(0);

  const swatchEdgeOverlayDark = bottomSheetEdgeFadeColor(C.isDark);
  const swatchEdgeOverlayClear = "rgba(0, 0, 0, 0)";

  const { sheetVisible, overlayStyle, sheetStyle, panGesture, handleClose } =
    useBottomSheetAnimation(visible, onClose, { dismissKeyboard: true });

  const handleSheetClose = () => {
    setShowBarWeightModal(false);
    handleClose();
  };

  const weightNum = parseFloat(targetInput || "0");
  const hasValidInput = !isNaN(weightNum) && weightNum > 0 && (prReps || 0) > 0;
  const prResult = useMemo(() => {
    if (!hasValidInput) return null;
    return calculatePR(weightNum, prReps, PR_ALGORITHMS);
  }, [weightNum, prReps, hasValidInput]);

  const handleBarWeightPress = () => {
    if (Platform.OS === "web") {
      setShowBarWeightModal(true);
      return;
    }

    promptTextInput({
      title: "Bar weight",
      defaultValue: String(barWeight),
      keyboardType: "decimal-pad",
      onSubmit: (text) => {
        const clean = text.replace(/[^0-9.]/g, "");
        if (isValidWeight(clean)) {
          setBarWeight(parseFloat(clean));
        } else {
          Alert.alert("Invalid weight", "Please enter a number greater than zero.");
        }
      },
    });
  };

  return (
    <BottomSheetHost visible={sheetVisible} onRequestClose={handleSheetClose}>
        <Animated.View style={[styles.overlay, overlayStyle]} pointerEvents="box-none">
          <Pressable style={StyleSheet.absoluteFill} onPress={handleSheetClose} />
        </Animated.View>

        <Animated.View style={[styles.sheetWrap, sheetStyle]} pointerEvents="box-none">
          <GestureDetector gesture={panGesture}>
            <View style={styles.sheet}>
              <BottomSheetBlurBackground />
          <View style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>

          {/* Bar weight - Barbell only */}
          {page === "barbell" && (
          <View style={styles.section}>
            <Pressable
              style={({ pressed }) => [styles.settingsRow, pressed && { opacity: 0.6 }]}
              onPress={handleBarWeightPress}
              accessibilityRole="button"
              accessibilityLabel="Bar weight"
              accessibilityHint="Tap to set bar weight"
              accessibilityValue={{ text: `${barWeight} ${unit}` }}
            >
              <Text style={styles.settingsRowLabel}>Bar weight</Text>
              <Text style={styles.settingsRowValue}>{barWeight} {unit}</Text>
            </Pressable>
          </View>
          )}

          {/* Unit section */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Unit</Text>
            <SegmentControl
              options={[
                { label: "kg", value: "kg" },
                { label: "lb", value: "lb" },
              ]}
              selected={unit}
              onSelect={(v) => setUnit(v as "kg" | "lb")}
            />
          </View>

          {/* Plate Colors section - Barbell and Inventory */}
          {(page === "barbell" || page === "inventory") && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Plate Colors</Text>
            <View style={styles.appearanceRow}>
              {PLATE_COLOR_MODES.map(({ value, icon, label }) => {
                const isSelected = plateColorMode === value;
                return (
                  <Pressable
                    key={value}
                    style={({ pressed }) => [
                      styles.appearanceOption,
                      isSelected && styles.appearanceOptionSelected,
                      pressed && { opacity: 0.7 },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setPlateColorMode(value);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${label} plate color mode`}
                  >
                    {isSelected && (
                      <View
                        style={[
                          StyleSheet.absoluteFill,
                          styles.appearanceOptionOverlay,
                        ]}
                      />
                    )}
                    <Ionicons
                      name={icon}
                      size={22}
                      color={isSelected ? C.accent : C.textSecondary}
                    />
                    <Text
                      style={[
                        styles.appearanceLabel,
                        isSelected && styles.appearanceLabelSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {(plateColorMode === "gradient" || plateColorMode === "solid") && (
              <View style={styles.colorSwatchScrollWrap}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.colorSwatchRow}
                  scrollEventThrottle={16}
                  onScroll={(e) => setSwatchScrollX(e.nativeEvent.contentOffset.x)}
                  onLayout={(e) => setSwatchViewWidth(e.nativeEvent.layout.width)}
                  onContentSizeChange={(w) => setSwatchContentWidth(w)}
                >
                  {PLATE_COLOR_OPTIONS.filter(hex =>
                    // White is excluded from gradient mode (gradient shading of white is not meaningful)
                    !(plateColorMode === "gradient" && hex === "#E5E5EA")
                  ).map((hex) => {
                    const isSelected = plateColorBase === hex;
                    return (
                      <Pressable
                        key={hex}
                        style={({ pressed }) => [
                          styles.colorSwatch,
                          { backgroundColor: hex },
                          isSelected && styles.colorSwatchSelected,
                          pressed && { opacity: 0.7 },
                        ]}
                        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setPlateColorBase(hex);
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isSelected }}
                        accessibilityLabel={`Select plate color ${hex}`}
                      >
                        {isSelected && (
                          <Ionicons name="checkmark" size={16} color={getContrastTextColor(hex)} />
                        )}
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {swatchScrollX > 2 && (
                  <View
                    pointerEvents="none"
                    style={[styles.colorSwatchEdgeFade, styles.colorSwatchEdgeFadeLeft]}
                  >
                    <LinearGradient
                      pointerEvents="none"
                      colors={[swatchEdgeOverlayDark, swatchEdgeOverlayClear]}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={StyleSheet.absoluteFill}
                    />
                  </View>
                )}
                {swatchContentWidth - swatchViewWidth - swatchScrollX > 2 && (
                  <View
                    pointerEvents="none"
                    style={[styles.colorSwatchEdgeFade, styles.colorSwatchEdgeFadeRight]}
                  >
                    <LinearGradient
                      pointerEvents="none"
                      colors={[swatchEdgeOverlayClear, swatchEdgeOverlayDark]}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={StyleSheet.absoluteFill}
                    />
                  </View>
                )}
              </View>
            )}
          </View>
          )}

          {/* Appearance section */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>App Appearance</Text>
            <View style={styles.appearanceRow}>
              {APPEARANCE_OPTIONS.map(({ value, icon, label }) => {
                const isSelected = appearance === value;
                return (
                  <Pressable
                    key={value}
                    style={({ pressed }) => [
                      styles.appearanceOption,
                      isSelected && styles.appearanceOptionSelected,
                      pressed && { opacity: 0.7 },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setAppearance(value);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${label} appearance`}
                  >
                    {isSelected && (
                      <View
                        style={[
                          StyleSheet.absoluteFill,
                          styles.appearanceOptionOverlay,
                        ]}
                      />
                    )}
                    <Ionicons
                      name={icon}
                      size={22}
                      color={isSelected ? C.accent : C.textSecondary}
                    />
                    <Text
                      style={[
                        styles.appearanceLabel,
                        isSelected && styles.appearanceLabelSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 1RM Algorithms section - PR only */}
          {page === "pr" && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>1RM Algorithms</Text>
            <View style={styles.algoGroup}>
              {PR_ALGORITHMS.map((algo, index, arr) => {
                const isSelected = prAlgorithms.includes(algo);
                const isLast = index === arr.length - 1;
                const canDeselect = prAlgorithms.length > 1;
                const value = prResult ? getPRAlgorithmValue(prResult, algo) : null;
                return (
                  <React.Fragment key={algo}>
                    <Pressable
                      style={({ pressed }) => [styles.algoRow, pressed && { opacity: 0.6 }]}
                      onPress={() => {
                        if (!isSelected) {
                          Haptics.selectionAsync();
                          setPRAlgorithms([...prAlgorithms, algo]);
                        } else if (canDeselect) {
                          Haptics.selectionAsync();
                          setPRAlgorithms(prAlgorithms.filter((a) => a !== algo));
                        }
                      }}
                      disabled={isSelected && !canDeselect}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isSelected, disabled: isSelected && !canDeselect }}
                      accessibilityLabel={`${PR_ALGORITHM_LABELS[algo]} algorithm`}
                    >
                      <Text style={styles.settingsRowLabel}>{PR_ALGORITHM_LABELS[algo]}</Text>
                      {value !== null && (
                        <Text style={styles.algoValue}>{value} {unit}</Text>
                      )}
                      <View style={[styles.algoCheckbox, isSelected && styles.algoCheckboxSelected]}>
                        {isSelected && <Ionicons name="checkmark" size={14} color={getContrastTextColor(C.accent)} />}
                      </View>
                    </Pressable>
                    {!isLast && <View style={styles.algoSeparator} />}
                  </React.Fragment>
                );
              })}
            </View>
          </View>
          )}

          <View style={{ height: Math.max(0, insets.bottom - 48) + SHEET_BOTTOM_OVERHANG }} />
            </View>
          </GestureDetector>
        </Animated.View>

      {showBarWeightModal && (
        <BarWeightModalWeb
          unit={unit}
          initialValue={String(barWeight)}
          onConfirm={(v) => setBarWeight(parseFloat(v))}
          onClose={() => setShowBarWeightModal(false)}
          C={C}
          styles={styles}
        />
      )}
    </BottomSheetHost>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    modalRoot: {
      flex: 1,
    },
    overlay: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    sheetWrap: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: -SHEET_BOTTOM_OVERHANG,
    },
    sheet: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: 0,
      borderColor: C.glassBorder,
      backgroundColor: "transparent",
    },
    handleContainer: {
      alignItems: "center",
      paddingTop: 12,
      paddingBottom: 16,
    },
    handle: {
      width: 36,
      height: 5,
      borderRadius: 3,
      backgroundColor: C.systemFill,
    },
    section: {
      paddingHorizontal: 20,
      paddingBottom: 18,
      gap: 8,
    },
    sectionLabel: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    appearanceRow: {
      flexDirection: "row",
      gap: 10,
    },
    appearanceOption: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 14,
      borderRadius: 12,
      gap: 6,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: C.glassBg,
    },
    appearanceOptionSelected: {
      borderColor: C.glassBorderStrong,
    },
    appearanceOptionOverlay: {
      backgroundColor: C.glassHighlight,
      borderRadius: 12,
    },
    appearanceLabel: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
    },
    appearanceLabelSelected: {
      color: C.accent,
    },
    settingsRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: 13,
      minHeight: 44,
      borderRadius: 12,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: C.glassBg,
    },
    settingsRowLabel: {
      flex: 1,
      fontSize: 17,
      fontFamily: "Inter_500Medium",
      color: C.text,
    },
    settingsRowValue: {
      fontSize: 17,
      fontFamily: "Inter_400Regular",
      color: C.accent,
    },
    androidOverlay: {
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
    colorSwatchRow: {
      flexDirection: "row",
      gap: 10,
      marginTop: 4,
      paddingBottom: 2,
    },
    colorSwatchScrollWrap: {
      position: "relative",
    },
    colorSwatchEdgeFade: {
      position: "absolute",
      top: 0,
      bottom: 2,
      width: 24,
    },
    colorSwatchEdgeFadeLeft: {
      left: 0,
    },
    colorSwatchEdgeFadeRight: {
      right: 0,
    },
    colorSwatch: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "transparent",
    },
    colorSwatchSelected: {
      borderColor: C.accent,
    },
    algoGroup: {
      borderRadius: 12,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: C.glassBg,
    },
    algoRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: 13,
      minHeight: 44,
    },
    algoValue: {
      fontSize: 17,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
      marginRight: 12,
    },
    algoSeparator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.glassBorder,
      marginLeft: 14,
    },
    algoCheckbox: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: C.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },
    algoCheckboxSelected: {
      backgroundColor: C.accent,
      borderColor: C.accent,
    },
  });
}
