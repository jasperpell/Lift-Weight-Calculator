import React, { useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Alert,
  Platform,
  TextInput,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  type EntryExitAnimationFunction,
} from "react-native-reanimated";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import BottomSheet, { BottomSheetView } from '@expo/ui/community/bottom-sheet';
import SegmentedControl from "@expo/ui/community/segmented-control";
import { calculatePR, getPRAlgorithmValue, PlateColorMode, PLATE_COLOR_OPTIONS, PR_ALGORITHM_LABELS, PR_ALGORITHMS, DEFAULT_PLATE_COLOR_BASE } from "@/lib/calculator";
import { promptTextInput } from "@/lib/native-prompt";

type SettingsPage = "barbell" | "pr" | "inventory";

interface Props {
  visible: boolean;
  onClose: () => void;
  page?: SettingsPage;
}

const SWATCH_SIZE = 36;
const SWATCH_MIN_GAP = 10;
const SWATCH_ROW_GAP = 10;
const SWATCH_PADDING_V = 8;

const swatchZoomIn: EntryExitAnimationFunction = () => {
  "worklet";
  return {
    initialValues: {
      opacity: 0,
      transform: [{ scale: 0 }],
    },
    animations: {
      opacity: withTiming(1, {
        duration: 280,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      }),
      transform: [
        {
          scale: withTiming(1, {
            duration: 280,
            easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          }),
        },
      ],
    },
  };
};

const swatchZoomOut: EntryExitAnimationFunction = () => {
  "worklet";
  return {
    initialValues: {
      opacity: 1,
      transform: [{ scale: 1 }],
    },
    animations: {
      opacity: withTiming(0, {
        duration: 280,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      }),
      transform: [
        {
          scale: withTiming(0, {
            duration: 280,
            easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          }),
        },
      ],
    },
  };
};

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

function ColorSwatchItem({
  hex,
  isSelected,
  onSelect,
  isWhite,
  styles,
}: {
  hex: string;
  isSelected: boolean;
  onSelect: (hex: string) => void;
  isWhite: boolean;
  styles: ReturnType<typeof makeStyles>;
}) {
  const selectedProgress = useSharedValue(isSelected ? 1 : 0);

  useEffect(() => {
    selectedProgress.value = withTiming(isSelected ? 1 : 0, {
      duration: 220,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
  }, [isSelected, selectedProgress]);

  const ringAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: selectedProgress.value,
      transform: [{ scale: 0.88 + 0.12 * selectedProgress.value }],
    };
  });

  const innerAnimatedStyle = useAnimatedStyle(() => {
    const scale = 1 - selectedProgress.value * (1 - 24 / 36);
    return {
      transform: [{ scale }],
    };
  });

  return (
    <Animated.View
      entering={isWhite ? swatchZoomIn : undefined}
      exiting={isWhite ? swatchZoomOut : undefined}
    >
      <Pressable
        style={styles.colorSwatch}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        onPress={() => {
          Haptics.selectionAsync();
          onSelect(hex);
        }}
        accessibilityRole="radio"
        accessibilityState={{ selected: isSelected }}
        accessibilityLabel={`Select plate color ${hex}`}
      >
        <Animated.View
          style={[
            styles.colorSwatchRing,
            { borderColor: hex },
            ringAnimatedStyle,
          ]}
          pointerEvents="none"
        />
        <Animated.View
          style={[
            styles.colorSwatchInner,
            { backgroundColor: hex },
            innerAnimatedStyle,
          ]}
        />
      </Pressable>
    </Animated.View>
  );
}

export function SettingsBottomSheet({ visible, onClose, page = "barbell" }: Props) {
  const { unit, setUnit, barWeight, setBarWeight, appearance, setAppearance, plateColorMode, setPlateColorMode, plateColorBase, setPlateColorBase, prAlgorithms, setPRAlgorithms, targetInput, prReps } =
    useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const [showBarWeightModal, setShowBarWeightModal] = useState(false);
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(windowWidth - 40);

  const [lastPickerMode, setLastPickerMode] = useState<"gradient" | "solid">(
    plateColorMode === "solid" ? "solid" : "gradient"
  );

  useEffect(() => {
    if (plateColorMode === "gradient" || plateColorMode === "solid") {
      setLastPickerMode(plateColorMode);
    }
  }, [plateColorMode]);

  const activePickerMode =
    plateColorMode === "gradient" || plateColorMode === "solid"
      ? plateColorMode
      : lastPickerMode;

  const availableColors = useMemo(() => {
    return PLATE_COLOR_OPTIONS.filter(hex =>
      // White is excluded from gradient mode (gradient shading of white is not meaningful)
      !(activePickerMode === "gradient" && hex === "#E5E5EA")
    );
  }, [activePickerMode]);

  const swatchLayout = useMemo(() => {
    const total = availableColors.length;
    const w = Math.max(containerWidth, SWATCH_SIZE);
    const maxCols = Math.max(1, Math.floor((w + SWATCH_MIN_GAP) / (SWATCH_SIZE + SWATCH_MIN_GAP)));
    const cols = Math.min(total, maxCols);

    let gap = SWATCH_MIN_GAP;
    if (cols > 1) {
      const rawGap = (w - cols * SWATCH_SIZE - 0.1) / (cols - 1);
      gap = cols === total ? Math.min(24, Math.max(SWATCH_MIN_GAP, rawGap)) : Math.max(SWATCH_MIN_GAP, rawGap);
    }

    const numRows = Math.ceil(total / cols);
    const totalHeight = numRows * SWATCH_SIZE + (numRows - 1) * SWATCH_ROW_GAP + SWATCH_PADDING_V;

    return { cols, gap, numRows, totalHeight };
  }, [availableColors.length, containerWidth]);

  const isPickerVisible = plateColorMode === "gradient" || plateColorMode === "solid";
  const progress = useSharedValue(isPickerVisible ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(isPickerVisible ? 1 : 0, {
      duration: 280,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
  }, [isPickerVisible, progress]);

  const pickerWrapAnimatedStyle = useAnimatedStyle(() => {
    return {
      height: progress.value * swatchLayout.totalHeight,
      opacity: progress.value,
      overflow: "hidden",
    };
  });

  const swatchAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: progress.value }],
    };
  });

  const handleSheetClose = () => {
    setShowBarWeightModal(false);
    onClose();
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
    <>
      <BottomSheet
        index={visible ? 0 : -1}
        enableDynamicSizing={true}
        enablePanDownToClose={true}
        onChange={(i) => {
          if (i === -1) {
            handleSheetClose();
          }
        }}
        backgroundStyle={{ backgroundColor: C.isDark ? "rgba(28, 28, 30, 0.92)" : "rgba(255, 255, 255, 0.92)" }}
      >
        <BottomSheetView style={styles.sheet}>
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
            <SegmentedControl
              values={["kg", "lb"]}
              selectedIndex={unit === "kg" ? 0 : 1}
              onValueChange={(v) => setUnit(v as "kg" | "lb")}
              tintColor={C.accent}
              appearance={C.isDark ? "dark" : "light"}
            />
          </View>

          {/* Plate Colors section - Barbell and Inventory */}
          {(page === "barbell" || page === "inventory") && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Plate Colors</Text>
            <View
              style={styles.appearanceRow}
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                if (w > 0 && Math.abs(w - containerWidth) > 1) {
                  setContainerWidth(w);
                }
              }}
            >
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
                      if (value === "gradient" && plateColorBase === "#E5E5EA") {
                        setPlateColorBase(DEFAULT_PLATE_COLOR_BASE);
                      }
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
            <Animated.View
              style={[styles.colorSwatchWrap, pickerWrapAnimatedStyle]}
              pointerEvents={isPickerVisible ? "auto" : "none"}
            >
              <View
                style={[
                  styles.colorSwatchGrid,
                  { columnGap: swatchLayout.gap, rowGap: SWATCH_ROW_GAP },
                ]}
              >
                {availableColors.map((hex) => {
                  const isSelected = plateColorBase === hex;
                  const isWhite = hex === "#E5E5EA";
                  return (
                    <Animated.View key={hex} style={swatchAnimatedStyle}>
                      <ColorSwatchItem
                        hex={hex}
                        isSelected={isSelected}
                        isWhite={isWhite}
                        onSelect={setPlateColorBase}
                        styles={styles}
                      />
                    </Animated.View>
                  );
                })}
              </View>
            </Animated.View>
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
            </BottomSheetView>
      </BottomSheet>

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
    </>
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
    sheet: {
      paddingTop: 16,
      backgroundColor: "transparent",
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
    colorSwatchGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      paddingVertical: 4,
    },
    colorSwatchWrap: {
      overflow: "hidden",
    },
    colorSwatch: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
    },
    colorSwatchRing: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: 18,
      borderWidth: 3,
    },
    colorSwatchInner: {
      width: 36,
      height: 36,
      borderRadius: 18,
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
