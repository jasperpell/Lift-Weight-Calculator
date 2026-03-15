import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Modal,
  Platform,
  Keyboard,
  ScrollView,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useAppearance, AppearanceMode } from "@/context/appearance-context";
import { SegmentControl } from "@/components/SegmentControl";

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
      statusBarTranslucent
    >
      <Pressable style={styles.overlay} onPress={handleClose}>
        {/* Prevent taps on the sheet from closing the modal */}
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]} onPress={() => {}}>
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
            <Text style={styles.title}>Settings</Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.6 }]}
              onPress={handleClose}
              accessibilityLabel="Close settings"
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.closeBtnOverlay]} />
              <Ionicons name="close" size={18} color={Colors.text} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Appearance section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Appearance</Text>
              <View style={styles.card}>
                {Platform.OS === "ios" && (
                  <BlurView intensity={40} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.cardOverlay]} />
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Theme</Text>
                  <View style={styles.rowControl}>
                    <SegmentControl
                      options={[
                        { label: "Auto", value: "system" },
                        { label: "Light", value: "light" },
                        { label: "Dark", value: "dark" },
                      ]}
                      selected={appearanceMode}
                      onSelect={(v) => {
                        Haptics.selectionAsync();
                        setAppearanceMode(v as AppearanceMode);
                      }}
                    />
                  </View>
                </View>
              </View>
            </View>

            {/* Units section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Units</Text>
              <View style={styles.card}>
                {Platform.OS === "ios" && (
                  <BlurView intensity={40} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.cardOverlay]} />
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Unit</Text>
                  <View style={styles.rowControl}>
                    <SegmentControl
                      options={[
                        { label: "kg", value: "kg" },
                        { label: "lb", value: "lb" },
                      ]}
                      selected={unit}
                      onSelect={(v) => {
                        setUnit(v as "kg" | "lb");
                      }}
                    />
                  </View>
                </View>
                <View style={styles.separator} />
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Bar weight</Text>
                  <View style={styles.barInputWrap}>
                    <TextInput
                      style={styles.barInput}
                      value={barWeightText}
                      onChangeText={handleBarWeightChange}
                      keyboardType="decimal-pad"
                      returnKeyType="done"
                      onSubmitEditing={() => Keyboard.dismiss()}
                      selectTextOnFocus
                      accessibilityLabel="Bar weight"
                    />
                    <Text style={styles.barInputUnit}>{unit}</Text>
                  </View>
                </View>
              </View>
            </View>
          </ScrollView>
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
    paddingTop: 12,
    paddingHorizontal: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.card : "transparent",
  },
  sheetBg: {
    backgroundColor: "rgba(10, 8, 24, 0.85)",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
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
    justifyContent: "space-between",
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  closeBtnOverlay: {
    backgroundColor: Colors.glassHighlight,
    borderRadius: 15,
  },
  section: {
    marginBottom: 20,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  cardOverlay: {
    backgroundColor: Colors.glassBg,
    borderRadius: 14,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  rowLabel: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  rowControl: {
    flex: 1,
    maxWidth: 200,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.glassSeparator,
    marginLeft: 16,
  },
  barInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Colors.glassBg,
    minWidth: 90,
  },
  barInput: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    paddingVertical: 0,
    minWidth: 50,
    textAlign: "right",
  },
  barInputUnit: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
});
