import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  Platform,
  Pressable,
  TextInput,
  Keyboard,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useAppearance, AppearanceMode } from "@/context/appearance-context";
import { SegmentControl } from "@/components/SegmentControl";

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

function GlassCard({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <View style={[styles.glassCard, style]}>
      {Platform.OS === "ios" && (
        <BlurView
          intensity={50}
          tint="systemUltraThinMaterialDark"
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={[StyleSheet.absoluteFill, styles.glassCardOverlay]} />
      {children}
    </View>
  );
}

export function SettingsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { unit, setUnit, barWeight, setBarWeight } = useCalculator();
  const { appearance, setAppearance } = useAppearance();
  const insets = useSafeAreaInsets();

  const [barWeightText, setBarWeightText] = useState(barWeight.toString());

  // Sync text when barWeight changes (e.g. unit switch resets bar weight)
  useEffect(() => {
    setBarWeightText(barWeight.toString());
  }, [barWeight]);

  const handleBarWeightChange = useCallback(
    (t: string) => {
      const clean = t.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
      setBarWeightText(clean);
      const n = parseFloat(clean);
      if (!isNaN(n) && n > 0) {
        setBarWeight(n);
      }
    },
    [setBarWeight]
  );

  const handleBarWeightBlur = useCallback(() => {
    // If the field is empty or invalid, restore the current bar weight
    const n = parseFloat(barWeightText);
    if (!barWeightText || isNaN(n) || n <= 0) {
      setBarWeightText(barWeight.toString());
    }
  }, [barWeightText, barWeight]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* Backdrop */}
      <Pressable style={styles.backdrop} onPress={onClose} />

      {/* Bottom sheet */}
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        {Platform.OS === "ios" && (
          <BlurView
            intensity={80}
            tint="systemUltraThinMaterialDark"
            style={StyleSheet.absoluteFill}
          />
        )}
        <View style={[StyleSheet.absoluteFill, styles.sheetOverlay]} />

        {/* Drag indicator */}
        <View style={styles.dragIndicator} />

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
          <Pressable
            style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close settings"
          >
            <Ionicons name="close-circle" size={28} color={Colors.textSecondary} />
          </Pressable>
        </View>

        {/* Appearance */}
        <SectionLabel>Appearance</SectionLabel>
        <SegmentControl
          options={[
            { label: "Dark", value: "dark" },
            { label: "Light", value: "light" },
            { label: "System", value: "system" },
          ]}
          selected={appearance}
          onSelect={(v) => setAppearance(v as AppearanceMode)}
        />

        {/* Unit */}
        <SectionLabel>Unit</SectionLabel>
        <SegmentControl
          options={[
            { label: "kg", value: "kg" },
            { label: "lb", value: "lb" },
          ]}
          selected={unit}
          onSelect={(v) => setUnit(v as "kg" | "lb")}
        />

        {/* Bar weight */}
        <SectionLabel>Bar weight</SectionLabel>
        <GlassCard style={styles.barInputCard}>
          <TextInput
            style={styles.barInput}
            value={barWeightText}
            onChangeText={handleBarWeightChange}
            onBlur={handleBarWeightBlur}
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={() => Keyboard.dismiss()}
            selectTextOnFocus
            accessibilityLabel="Bar weight"
            accessibilityHint={`Current bar weight in ${unit}`}
          />
          <Text style={styles.barInputUnit}>{unit}</Text>
        </GlassCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  sheet: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    overflow: "hidden",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? "rgba(20, 18, 38, 0.97)" : "transparent",
  },
  sheetOverlay: {
    backgroundColor: "rgba(10, 8, 24, 0.5)",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  dragIndicator: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.glassBorderStrong,
    marginBottom: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  title: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: 0.2,
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnPressed: {
    opacity: 0.5,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 6,
  },

  // Glass card (for bar weight)
  glassCard: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  glassCardOverlay: {
    backgroundColor: Colors.glassBg,
    borderRadius: 16,
  },
  barInputCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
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
});
