import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  Keyboard,
  Platform,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { SegmentControl } from "./SegmentControl";

interface Props {
  visible: boolean;
  onClose: () => void;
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

export function SettingsBottomSheet({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, barWeight, setBarWeight, appearance, setAppearance } =
    useCalculator();
  const [barWeightText, setBarWeightText] = useState(String(barWeight));

  useEffect(() => {
    setBarWeightText(String(barWeight));
  }, [barWeight]);

  const handleBarWeightChange = (text: string) => {
    const clean = text.replace(/[^0-9.]/g, "");
    setBarWeightText(clean);
    const n = parseFloat(clean);
    if (!isNaN(n) && n > 0) {
      setBarWeight(n);
    }
  };

  const handleClose = () => {
    Keyboard.dismiss();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <Pressable style={styles.overlay} onPress={handleClose}>
        {/* Stop press events from reaching the overlay and closing the sheet */}
        <Pressable style={styles.sheet} onPress={() => {}}>
          {Platform.OS === "ios" && (
            <BlurView
              intensity={80}
              tint="systemUltraThinMaterialDark"
              style={StyleSheet.absoluteFill}
            />
          )}
          <View style={[StyleSheet.absoluteFill, styles.sheetBg]} />

          {/* Drag handle */}
          <View style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Settings</Text>
            <Pressable
              style={({ pressed }) => [
                styles.doneBtn,
                pressed && { opacity: 0.7 },
              ]}
              onPress={handleClose}
            >
              <Text style={styles.doneBtnText}>Done</Text>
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
                    {isSelected && Platform.OS === "ios" && (
                      <BlurView
                        intensity={60}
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

          {/* Bar weight section */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Bar weight</Text>
            <View style={styles.barCard}>
              {Platform.OS === "ios" && (
                <BlurView
                  intensity={50}
                  tint="systemUltraThinMaterialDark"
                  style={StyleSheet.absoluteFill}
                />
              )}
              <View style={[StyleSheet.absoluteFill, styles.barCardOverlay]} />
              <TextInput
                style={styles.barInput}
                value={barWeightText}
                onChangeText={handleBarWeightChange}
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
                selectTextOnFocus
              />
              <Text style={styles.barUnit}>{unit}</Text>
            </View>
          </View>

          <View style={{ height: insets.bottom + 16 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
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
      Platform.OS !== "ios" ? Colors.card : "rgba(20, 18, 36, 0.88)",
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
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 14,
  },
  title: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  doneBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  doneBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.accent,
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
  barCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  barCardOverlay: {
    backgroundColor: Colors.glassBg,
    borderRadius: 12,
  },
  barInput: {
    flex: 1,
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    paddingVertical: 0,
  },
  barUnit: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
});
