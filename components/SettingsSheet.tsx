import React, { useCallback, useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Modal,
  Platform,
  TextInput,
  Keyboard,
  ScrollView,
} from "react-native";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useAppearance, AppearanceMode } from "@/context/appearance-context";
import { SegmentControl } from "@/components/SegmentControl";
import { BAR_PRESETS_KG, BAR_PRESETS_LB } from "@/lib/calculator";

const APPEARANCE_OPTIONS: { label: string; value: AppearanceMode; icon: string }[] = [
  { label: "Light", value: "light", icon: "sunny" },
  { label: "Dark", value: "dark", icon: "moon" },
  { label: "Auto", value: "auto", icon: "contrast" },
];

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

function SettingRow({
  children,
  isLast,
  alignItems,
}: {
  children: React.ReactNode;
  isLast?: boolean;
  alignItems?: "center" | "flex-start";
}) {
  return (
    <View style={[styles.settingRow, alignItems === "flex-start" && styles.settingRowTop, isLast && styles.settingRowLast]}>
      {children}
      {!isLast && <View style={styles.rowSeparator} />}
    </View>
  );
}

export function SettingsSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, barWeight, setBarWeight } = useCalculator();
  const { appearanceMode, setAppearanceMode } = useAppearance();
  const [barWeightText, setBarWeightText] = useState(barWeight.toString());

  useEffect(() => {
    setBarWeightText(barWeight.toString());
  }, [barWeight]);

  const handleAppearance = useCallback(
    (mode: AppearanceMode) => {
      Haptics.selectionAsync();
      setAppearanceMode(mode);
    },
    [setAppearanceMode]
  );

  const handleUnit = useCallback(
    (v: string) => {
      setUnit(v as "kg" | "lb");
    },
    [setUnit]
  );

  const presets = unit === "kg" ? BAR_PRESETS_KG : BAR_PRESETS_LB;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.backdrop} onPress={onClose} />

      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        {Platform.OS === "ios" && (
          <BlurView
            intensity={80}
            tint="systemUltraThinMaterialDark"
            style={StyleSheet.absoluteFill}
          />
        )}
        <View style={[StyleSheet.absoluteFill, styles.sheetBg]} />

        {/* Handle */}
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
          <Pressable
            style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close settings"
          >
            {Platform.OS === "ios" && (
              <BlurView
                intensity={50}
                tint="systemUltraThinMaterialDark"
                style={StyleSheet.absoluteFill}
              />
            )}
            <View style={[StyleSheet.absoluteFill, styles.closeBtnOverlay]} />
            <Ionicons name="close" size={16} color={Colors.textSecondary} />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* Appearance */}
        <SectionHeader title="Appearance" />
        <View style={styles.card}>
          {Platform.OS === "ios" && (
            <BlurView
              intensity={50}
              tint="systemUltraThinMaterialDark"
              style={StyleSheet.absoluteFill}
            />
          )}
          <View style={[StyleSheet.absoluteFill, styles.cardOverlay]} />
          <View style={styles.appearanceRow}>
            {APPEARANCE_OPTIONS.map((opt) => {
              const isSelected = appearanceMode === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  style={({ pressed }) => [
                    styles.appearanceOption,
                    isSelected && styles.appearanceOptionSelected,
                    pressed && styles.appearanceOptionPressed,
                  ]}
                  onPress={() => handleAppearance(opt.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={`${opt.label} appearance`}
                >
                  {isSelected && Platform.OS === "ios" && (
                    <BlurView
                      intensity={60}
                      tint="systemThinMaterialDark"
                      style={StyleSheet.absoluteFill}
                    />
                  )}
                  {isSelected && (
                    <View style={[StyleSheet.absoluteFill, styles.appearanceSelectedOverlay]} />
                  )}
                  <Ionicons
                    name={opt.icon as any}
                    size={22}
                    color={isSelected ? Colors.accent : Colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.appearanceLabel,
                      isSelected && styles.appearanceLabelSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Units */}
        <SectionHeader title="Units" />
        <View style={styles.card}>
          {Platform.OS === "ios" && (
            <BlurView
              intensity={50}
              tint="systemUltraThinMaterialDark"
              style={StyleSheet.absoluteFill}
            />
          )}
          <View style={[StyleSheet.absoluteFill, styles.cardOverlay]} />
          <SettingRow isLast>
            <Text style={styles.settingLabel}>Weight unit</Text>
            <View style={styles.segmentWrap}>
              <SegmentControl
                options={[
                  { label: "kg", value: "kg" },
                  { label: "lb", value: "lb" },
                ]}
                selected={unit}
                onSelect={handleUnit}
              />
            </View>
          </SettingRow>
        </View>

        {/* Bar Weight */}
        <SectionHeader title="Bar Weight" />
        <View style={styles.card}>
          {Platform.OS === "ios" && (
            <BlurView
              intensity={50}
              tint="systemUltraThinMaterialDark"
              style={StyleSheet.absoluteFill}
            />
          )}
          <View style={[StyleSheet.absoluteFill, styles.cardOverlay]} />
          <SettingRow>
            <Text style={styles.settingLabel}>Bar weight</Text>
            <View style={styles.barInputWrap}>
              <TextInput
                style={styles.barInput}
                value={barWeightText}
                onChangeText={(t) => {
                  setBarWeightText(t);
                  const n = parseFloat(t);
                  if (!isNaN(n) && n > 0) setBarWeight(n);
                }}
                onBlur={() => {
                  const n = parseFloat(barWeightText);
                  if (isNaN(n) || n <= 0) setBarWeightText(barWeight.toString());
                }}
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
                selectTextOnFocus
              />
              <Text style={styles.barInputUnit}>{unit}</Text>
            </View>
          </SettingRow>
          <SettingRow isLast alignItems="flex-start">
            <Text style={[styles.settingLabel, styles.settingLabelTop]}>Presets</Text>
            <View style={styles.presetsRow}>
              {presets.map((preset) => {
                const isActive = barWeight === preset.weight;
                return (
                  <Pressable
                    key={preset.name}
                    style={({ pressed }) => [
                      styles.presetChip,
                      isActive && styles.presetChipActive,
                      pressed && styles.presetChipPressed,
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setBarWeight(preset.weight);
                      setBarWeightText(preset.weight.toString());
                    }}
                  >
                    {isActive && Platform.OS === "ios" && (
                      <BlurView
                        intensity={40}
                        tint="systemThinMaterialDark"
                        style={StyleSheet.absoluteFill}
                      />
                    )}
                    <Text style={[styles.presetLabel, isActive && styles.presetLabelActive]}>
                      {preset.name}
                    </Text>
                    <Text style={[styles.presetWeight, isActive && styles.presetLabelActive]}>
                      {preset.weight}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </SettingRow>
        </View>

        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
    paddingHorizontal: 16,
    paddingTop: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.card : "transparent",
  },
  sheetBg: {
    backgroundColor: Platform.OS === "ios" ? "rgba(10, 8, 24, 0.6)" : "transparent",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.glassBorder,
    alignSelf: "center",
    marginBottom: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  closeBtnOverlay: {
    backgroundColor: Colors.glassBg,
    borderRadius: 14,
  },
  closeBtnPressed: {
    opacity: 0.6,
  },
  sectionHeader: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 6,
    marginLeft: 4,
    marginTop: 16,
  },
  card: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  cardOverlay: {
    backgroundColor: Colors.glassBg,
    borderRadius: 16,
  },
  appearanceRow: {
    flexDirection: "row",
    padding: 10,
    gap: 8,
  },
  appearanceOption: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    overflow: "hidden",
  },
  appearanceOptionSelected: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorderStrong,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  appearanceOptionPressed: {
    opacity: 0.7,
  },
  appearanceSelectedOverlay: {
    backgroundColor: Colors.accentGlass,
    borderRadius: 12,
  },
  appearanceLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  appearanceLabelSelected: {
    color: Colors.accent,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  settingRowTop: {
    alignItems: "flex-start",
  },
  settingRowLast: {},
  rowSeparator: {
    position: "absolute",
    bottom: 0,
    left: 14,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.glassSeparator,
  },
  settingLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  settingLabelTop: {
    paddingTop: 2,
  },
  segmentWrap: {
    minWidth: 90,
  },
  barInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minWidth: 80,
    justifyContent: "flex-end",
  },
  barInput: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    textAlign: "right",
    minWidth: 50,
    paddingVertical: 0,
  },
  barInputUnit: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  presetsRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
    justifyContent: "flex-end",
    flex: 1,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Colors.glassBg,
    alignItems: "center",
    gap: 1,
  },
  presetChipActive: {
    borderColor: Colors.accent,
    backgroundColor: Platform.OS !== "ios" ? Colors.accentGlass : "transparent",
  },
  presetChipPressed: {
    opacity: 0.7,
  },
  presetLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  presetWeight: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    color: Colors.textSecondary,
  },
  presetLabelActive: {
    color: Colors.accent,
  },
});
