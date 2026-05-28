import React, { useEffect, useRef, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Alert,
  Animated,
  Keyboard,
  PanResponder,
  Platform,
  ActionSheetIOS,
  TextInput,
  Dimensions,
  ScrollView,
} from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { SegmentControl } from "@/components/SegmentControl";
import {
  PlateColorMode,
  PLATE_COLOR_OPTIONS,
  PR_ALGORITHM_LABELS,
  PR_ALGORITHMS,
  formatIncrementOptionLabel,
  getIncrementPlateOptions,
  resolveIncrementPlateWeight,
} from "@/lib/calculator";

type SettingsPage = "barbell" | "pr" | "inventory";

interface Props {
  visible: boolean;
  onClose: () => void;
  page?: SettingsPage;
}

const SCREEN_HEIGHT = Dimensions.get("window").height;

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

function BarWeightAndroidModal({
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
  const { unit, setUnit, barWeight, setBarWeight, appearance, setAppearance, plateColorMode, setPlateColorMode, plateColorBase, setPlateColorBase, prAlgorithms, setPRAlgorithms, inventory, incrementPlateWeight, setIncrementPlateWeight } =
    useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [showBarWeightModal, setShowBarWeightModal] = useState(false);
  const [showIncrementModal, setShowIncrementModal] = useState(false);
  const isDialogVisible = showBarWeightModal || showIncrementModal;
  const [swatchScrollX, setSwatchScrollX] = useState(0);
  const [swatchViewWidth, setSwatchViewWidth] = useState(0);
  const [swatchContentWidth, setSwatchContentWidth] = useState(0);
  const incrementOptions = useMemo(() => getIncrementPlateOptions(inventory), [inventory]);
  const selectedIncrement = useMemo(
    () => resolveIncrementPlateWeight(incrementPlateWeight, inventory),
    [incrementPlateWeight, inventory]
  );

  const swatchEdgeOverlayDark =
    Platform.OS !== "ios"
      ? C.card
      : C.isDark
      ? "rgba(0, 0, 0, 0.38)"
      : "rgba(255, 255, 255, 0.42)";
  const swatchEdgeOverlayClear = "rgba(0, 0, 0, 0)";

  // Separate animations: overlay fades in, sheet slides up
  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const skipOnCloseRef = useRef(false);

  const animateCloseRef = useRef(() => {
    Keyboard.dismiss();
    setShowBarWeightModal(false);
    setShowIncrementModal(false);
    Animated.parallel([
      Animated.timing(overlayOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: SCREEN_HEIGHT, duration: 250, useNativeDriver: true }),
    ]).start(() => {
      setSheetVisible(false);
      translateY.setValue(SCREEN_HEIGHT);
      overlayOpacity.setValue(0);
      if (!skipOnCloseRef.current) {
        onCloseRef.current();
      }
      skipOnCloseRef.current = false;
    });
  });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, { dy, dx }) =>
        dy > 8 && Math.abs(dy) > Math.abs(dx) * 1.5,
      onMoveShouldSetPanResponderCapture: (_, { dy, dx }) =>
        dy > 8 && Math.abs(dy) > Math.abs(dx) * 1.5,
      onPanResponderMove: (_, { dy }) => {
        if (dy > 0) {
          translateY.setValue(dy);
          overlayOpacity.setValue(Math.max(0, 1 - dy / 300));
        }
      },
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > 120 || vy > 0.5) {
          animateCloseRef.current();
        } else {
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              damping: 20,
              stiffness: 200,
            }),
            Animated.timing(overlayOpacity, {
              toValue: 1,
              duration: 150,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    if (visible) {
      setSheetVisible(true);
      translateY.setValue(SCREEN_HEIGHT);
      overlayOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(overlayOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true, damping: 22, stiffness: 200 }),
      ]).start();
    } else if (sheetVisible) {
      skipOnCloseRef.current = true;
      animateCloseRef.current();
    }
  }, [visible, sheetVisible, translateY, overlayOpacity]);

  const handleClose = animateCloseRef.current;

  const handleBarWeightPress = () => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        "Bar weight",
        undefined,
        (text) => {
          if (text != null) {
            const clean = text.replace(/[^0-9.]/g, "");
            if (isValidWeight(clean)) {
              setBarWeight(parseFloat(clean));
            } else {
              Alert.alert("Invalid weight", "Please enter a number greater than zero.");
            }
          }
        },
        "plain-text",
        String(barWeight),
        "decimal-pad"
      );
    } else {
      setShowBarWeightModal(true);
    }
  };

  const handleIncrementPress = () => {
    if (incrementOptions.length === 0) return;
    if (Platform.OS === "ios") {
      const optionLabels = incrementOptions.map((weight) => formatIncrementOptionLabel(weight, unit));
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: "Increment buttons",
          options: [...optionLabels, "Cancel"],
          cancelButtonIndex: optionLabels.length,
        },
        (buttonIndex) => {
          if (buttonIndex >= 0 && buttonIndex < incrementOptions.length) {
            Haptics.selectionAsync();
            setIncrementPlateWeight(incrementOptions[buttonIndex]);
          }
        }
      );
      return;
    }
    setShowIncrementModal(true);
  };

  return (
    <Modal
      visible={sheetVisible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]} pointerEvents="box-none">
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
      </Animated.View>

      <Animated.View
        style={[styles.sheetWrap, { transform: [{ translateY }] }]}
        pointerEvents={isDialogVisible ? "none" : "box-none"}
      >
        <View style={styles.sheet} pointerEvents={isDialogVisible ? "none" : "auto"} {...panResponder.panHandlers}>
          {Platform.OS === "ios" && (
            <BlurView
              intensity={100}
              tint={C.blurTintRegular}
              style={StyleSheet.absoluteFill}
            />
          )}
          <View style={[StyleSheet.absoluteFill, styles.sheetBg]} />

          <View style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>

          <View style={styles.header}>
            <View style={styles.closeBtnSpacer} />
            <Text style={styles.title}>Settings</Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
              hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Close settings"
            >
              <Ionicons name="close" size={18} color={C.textSecondary} />
            </Pressable>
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
              {Platform.OS === "ios" && (
                <BlurView
                  intensity={70}
                  tint={C.blurTintUltraThin}
                  style={StyleSheet.absoluteFill}
                />
              )}
              <View style={[StyleSheet.absoluteFill, styles.settingsRowBg]} />
              <Text style={styles.settingsRowLabel}>Bar weight</Text>
              <Text style={styles.settingsRowValue}>{barWeight} {unit}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.settingsRow, pressed && { opacity: 0.6 }]}
              onPress={handleIncrementPress}
              accessibilityRole="button"
              accessibilityLabel="Increment buttons"
              accessibilityHint="Tap to set increment amount for plus and minus buttons"
              accessibilityValue={{
                text: selectedIncrement ? formatIncrementOptionLabel(selectedIncrement, unit) : "Not available",
              }}
            >
              {Platform.OS === "ios" && (
                <BlurView
                  intensity={70}
                  tint={C.blurTintUltraThin}
                  style={StyleSheet.absoluteFill}
                />
              )}
              <View style={[StyleSheet.absoluteFill, styles.settingsRowBg]} />
              <Text style={styles.settingsRowLabel}>Increment buttons</Text>
              <Text style={styles.settingsRowValue}>
                {selectedIncrement ? formatIncrementOptionLabel(selectedIncrement, unit) : "N/A"}
              </Text>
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
                    {Platform.OS === "ios" && !isSelected && (
                      <BlurView
                        intensity={40}
                        tint={C.blurTintUltraThin}
                        style={StyleSheet.absoluteFill}
                      />
                    )}
                    {isSelected && Platform.OS === "ios" && (
                      <BlurView
                        intensity={70}
                        tint={C.blurTintThin}
                        style={StyleSheet.absoluteFill}
                      />
                    )}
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
                    {Platform.OS === "ios" && !isSelected && (
                      <BlurView
                        intensity={40}
                        tint={C.blurTintUltraThin}
                        style={StyleSheet.absoluteFill}
                      />
                    )}
                    {isSelected && Platform.OS === "ios" && (
                      <BlurView
                        intensity={70}
                        tint={C.blurTintThin}
                        style={StyleSheet.absoluteFill}
                      />
                    )}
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

          <View style={{ height: insets.bottom + 16 }} />
        </View>
      </Animated.View>

      {showBarWeightModal && (
        <BarWeightAndroidModal
          unit={unit}
          initialValue={String(barWeight)}
          onConfirm={(v) => setBarWeight(parseFloat(v))}
          onClose={() => setShowBarWeightModal(false)}
          C={C}
          styles={styles}
        />
      )}
      {showIncrementModal && (
        <Modal transparent animationType="fade" onRequestClose={() => setShowIncrementModal(false)}>
          <Pressable style={styles.androidOverlay} onPress={() => setShowIncrementModal(false)}>
            <Pressable style={styles.androidDialog} onPress={() => {}}>
              <Text style={styles.androidDialogTitle}>Increment buttons</Text>
              <View style={styles.incrementOptionList}>
                {incrementOptions.map((weight, index) => {
                  const isLast = index === incrementOptions.length - 1;
                  const isSelected = selectedIncrement === weight;
                  return (
                    <React.Fragment key={weight}>
                      <Pressable
                        style={({ pressed }) => [styles.incrementOptionRow, pressed && { opacity: 0.6 }]}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setIncrementPlateWeight(weight);
                          setShowIncrementModal(false);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={formatIncrementOptionLabel(weight, unit)}
                      >
                        <Text style={styles.settingsRowLabel}>{formatIncrementOptionLabel(weight, unit)}</Text>
                        {isSelected && <Ionicons name="checkmark" size={18} color={C.accent} />}
                      </Pressable>
                      {!isLast && <View style={styles.incrementOptionSeparator} />}
                    </React.Fragment>
                  );
                })}
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </Modal>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    sheetWrap: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
    },
    sheet: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: 0,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.card : "transparent",
    },
    sheetBg: {
      backgroundColor:
        Platform.OS !== "ios" ? C.card : C.isDark ? "rgba(0, 0, 0, 0.62)" : "rgba(255, 255, 255, 0.62)",
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
    },
    handleContainer: {
      alignItems: "center",
      paddingTop: 12,
      paddingBottom: 4,
    },
    handle: {
      width: 36,
      height: 5,
      borderRadius: 3,
      backgroundColor: C.systemFill,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 4,
      paddingBottom: 14,
    },
    title: {
      flex: 1,
      fontSize: 17,
      fontFamily: "Inter_700Bold",
      color: C.text,
      textAlign: "center",
    },
    closeBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: C.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    closeBtnSpacer: {
      width: 30,
      height: 30,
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
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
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
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    settingsRowBg: {
      backgroundColor: C.glassBg,
      borderRadius: 12,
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
      ...StyleSheet.absoluteFillObject,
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
    incrementOptionList: {
      borderRadius: 12,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: C.glassBg,
    },
    incrementOptionRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: 13,
      minHeight: 44,
    },
    incrementOptionSeparator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.glassBorder,
      marginLeft: 14,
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
