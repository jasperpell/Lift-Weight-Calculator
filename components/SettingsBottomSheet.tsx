import React, { useEffect, useRef, useState } from "react";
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
  TextInput,
  Dimensions,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { SegmentControl } from "@/components/SegmentControl";
import { COLOR_SWATCHES, ColorMode } from "@/lib/calculator";

interface Props {
  visible: boolean;
  onClose: () => void;
}

const SCREEN_HEIGHT = Dimensions.get("window").height;

// Rejects inputs like "1.2.3" — requires digits with at most one decimal point
const VALID_DECIMAL_RE = /^\d+(\.\d*)?$/;
function isValidWeight(clean: string): boolean {
  return VALID_DECIMAL_RE.test(clean) && parseFloat(clean) > 0;
}

const APPEARANCE_OPTIONS: {
  value: "light" | "auto" | "dark";
  icon: "sunny-outline" | "phone-portrait-outline" | "moon-outline";
  label: string;
}[] = [
  { value: "light", icon: "sunny-outline", label: "Light" },
  { value: "auto", icon: "phone-portrait-outline", label: "Auto" },
  { value: "dark", icon: "moon-outline", label: "Dark" },
];

const COLOR_MODE_OPTIONS: {
  value: ColorMode;
  label: string;
  description: string;
}[] = [
  { value: "rainbow", label: "Rainbow", description: "Default multicolor" },
  { value: "gradient", label: "Gradient", description: "Shades of one color" },
  { value: "solid", label: "Solid", description: "One color for all" },
];

/** Returns a contrasting foreground color (#000 or #fff) for a given hex background. */
function contrastColor(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  // Standard relative luminance formula
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55 ? "#000" : "#fff";
}

function BarWeightAndroidModal({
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
        {/* Stop press events from reaching the overlay */}
        <Pressable style={styles.androidDialog} onPress={() => {}}>
          <Text style={styles.androidDialogTitle}>Bar weight</Text>
          <TextInput
            style={styles.androidDialogInput}
            value={value}
            onChangeText={(t) => setValue(t.replace(/[^0-9.]/g, ""))}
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

export function SettingsBottomSheet({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, barWeight, setBarWeight, appearance, setAppearance, colorMode, setColorMode, plateColor, setPlateColor } =
    useCalculator();
  const [sheetVisible, setSheetVisible] = useState(false);
  const [showBarWeightModal, setShowBarWeightModal] = useState(false);

  // Separate animations: overlay fades in, sheet slides up
  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  // Keep a stable ref to onClose so the pan responder can call it
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // When true, the current close was triggered by the `visible` prop flipping to
  // false — the parent already knows, so we must NOT call onClose again.
  const skipOnCloseRef = useRef(false);

  // Shared close-with-animation logic used by button and pan responder
  const animateCloseRef = useRef(() => {
    Keyboard.dismiss();
    setShowBarWeightModal(false);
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

  // PanResponder – makes the sheet draggable from any surface area.
  //
  // onStartShouldSetPanResponder: claims the touch when it lands on the sheet's
  //   own surface (handle, gaps between elements, section backgrounds). React
  //   Native's responder system lets the deepest view win the start phase, so
  //   button taps are unaffected — the button itself wins and the sheet's start
  //   handler is never asked.
  // onMoveShouldSetPanResponderCapture: intercepts a downward drag that begins on
  //   a child element (buttons, rows, etc.) before the child can claim the move.
  //   Together the two cover every touch point inside the sheet.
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
      // Prop-driven close: parent already knows, so don't call onClose again
      skipOnCloseRef.current = true;
      animateCloseRef.current();
    }
  }, [visible]);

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

  return (
    <Modal
      visible={sheetVisible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      {/* Overlay fades in independently of the sheet */}
      <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]} pointerEvents="box-none">
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
      </Animated.View>

      {/* Sheet slides up independently */}
      <Animated.View
        style={[styles.sheetWrap, { transform: [{ translateY }] }]}
        pointerEvents="box-none"
      >
        <View style={styles.sheet} {...panResponder.panHandlers}>
          {Platform.OS === "ios" && (
            <BlurView
              intensity={100}
              tint="systemMaterialDark"
              style={StyleSheet.absoluteFill}
            />
          )}
          <View style={[StyleSheet.absoluteFill, styles.sheetBg]} />

          {/* Drag handle */}
          <View style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>

          {/* Header – spacer + centered title + close button mirrors Apple sheet layout */}
          <View style={styles.header}>
            <View style={styles.closeBtnSpacer} />
            <Text style={styles.title}>Settings</Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
              hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
              onPress={handleClose}
              accessibilityLabel="Close settings"
            >
              <Ionicons name="close" size={18} color={Colors.textSecondary} />
            </Pressable>
          </View>

          {/* Appearance section */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Appearance</Text>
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
                        tint="systemUltraThinMaterialDark"
                        style={StyleSheet.absoluteFill}
                      />
                    )}
                    {isSelected && Platform.OS === "ios" && (
                      <BlurView
                        intensity={70}
                        tint="systemThinMaterialDark"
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
                      color={isSelected ? Colors.text : Colors.textSecondary}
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

          {/* Plate Colors section */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Plate Colors</Text>
            <View style={styles.appearanceRow}>
              {COLOR_MODE_OPTIONS.map(({ value, label, description }) => {
                const isSelected = colorMode === value;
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
                      setColorMode(value);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${label} plate color mode`}
                  >
                    {Platform.OS === "ios" && !isSelected && (
                      <BlurView
                        intensity={40}
                        tint="systemUltraThinMaterialDark"
                        style={StyleSheet.absoluteFill}
                      />
                    )}
                    {isSelected && Platform.OS === "ios" && (
                      <BlurView
                        intensity={70}
                        tint="systemThinMaterialDark"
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
                    <Text
                      style={[
                        styles.colorModeLabel,
                        isSelected && styles.colorModeLabelSelected,
                      ]}
                    >
                      {label}
                    </Text>
                    <Text
                      style={[
                        styles.colorModeDescription,
                        isSelected && styles.colorModeDescriptionSelected,
                      ]}
                    >
                      {description}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {colorMode !== "rainbow" && (
              <View style={styles.swatchGrid}>
                {COLOR_SWATCHES.map((hex) => {
                  const isSelected = plateColor === hex;
                  return (
                    <Pressable
                      key={hex}
                      style={({ pressed }) => [
                        styles.swatch,
                        { backgroundColor: hex },
                        isSelected && styles.swatchSelected,
                        pressed && { opacity: 0.7 },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setPlateColor(hex);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Plate color ${hex}`}
                    >
                      {isSelected && (
                        <Ionicons name="checkmark" size={14} color={contrastColor(hex)} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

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

          {/* Bar weight – standard iOS settings row: label left, value right */}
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
                  tint="systemUltraThinMaterialDark"
                  style={StyleSheet.absoluteFill}
                />
              )}
              <View style={[StyleSheet.absoluteFill, styles.settingsRowBg]} />
              <Text style={styles.settingsRowLabel}>Bar weight</Text>
              <Text style={styles.settingsRowValue}>{barWeight} {unit}</Text>
            </Pressable>
          </View>

          <View style={{ height: insets.bottom + 16 }} />
        </View>
      </Animated.View>

      {showBarWeightModal && (
        <BarWeightAndroidModal
          unit={unit}
          initialValue={String(barWeight)}
          onConfirm={(v) => setBarWeight(parseFloat(v))}
          onClose={() => setShowBarWeightModal(false)}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.card : "transparent",
  },
  sheetBg: {
    backgroundColor:
      Platform.OS !== "ios" ? Colors.card : "rgba(0, 0, 0, 0.62)",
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
    backgroundColor: Colors.systemFill,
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
    color: Colors.text,
    textAlign: "center",
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.surface,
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
    color: Colors.textSecondary,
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
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  appearanceOptionSelected: {
    borderColor: Colors.glassBorderStrong,
  },
  appearanceOptionOverlay: {
    backgroundColor: Colors.glassHighlight,
    borderRadius: 12,
  },
  appearanceLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  appearanceLabelSelected: {
    color: Colors.text,
  },
  // Settings row (label left, value right) — standard iOS settings row
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 44,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  settingsRowBg: {
    backgroundColor: Colors.glassBg,
    borderRadius: 12,
  },
  settingsRowLabel: {
    flex: 1,
    fontSize: 17,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  settingsRowValue: {
    fontSize: 17,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },

  // Android bar weight dialog
  androidOverlay: {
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

  // Color mode options
  colorModeLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textAlign: "center",
  },
  colorModeLabelSelected: {
    color: Colors.text,
  },
  colorModeDescription: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    textAlign: "center",
  },
  colorModeDescriptionSelected: {
    color: Colors.textSecondary,
  },

  // Color swatches
  swatchGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  swatchSelected: {
    borderColor: Colors.glassBorderStrong,
  },
});
