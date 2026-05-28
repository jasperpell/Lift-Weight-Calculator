import React, { useMemo, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  GestureResponderEvent,
  TextInput,
  Alert,
  Modal,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeOutUp, Layout } from "react-native-reanimated";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { generateSpectrumColors, generateGradientColors, generateSolidColors } from "@/lib/calculator";
import { SettingsBottomSheet } from "@/components/SettingsBottomSheet";

function PlateRow({
  weight,
  quantity,
  unit,
  color,
  onQuantityChange,
  onRemove,
  index,
  isLast,
  C,
  styles,
}: {
  weight: number;
  quantity: number;
  unit: string;
  color: string;
  onQuantityChange: (q: number) => void;
  onRemove: () => void;
  index: number;
  isLast: boolean;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
}) {
  const shouldShowTrash = quantity <= 2;

  const decrement = () => {
    Haptics.selectionAsync();
    if (quantity > 0) onQuantityChange(quantity - 2);
  };

  const increment = () => {
    Haptics.selectionAsync();
    onQuantityChange(quantity + 2);
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 40).duration(300).springify()}
      layout={Layout.springify()}
      exiting={FadeOutUp.duration(200)}
    >
      <View style={styles.plateRow}>
        <View style={[styles.colorDot, { backgroundColor: color }]} />
        <View style={styles.plateInfo}>
          <Text style={styles.plateWeight}>{weight}</Text>
          <Text style={styles.plateUnit}>{unit}</Text>
        </View>

        <View style={styles.quantityControl}>
          <Pressable
            style={styles.qBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => {
              if (shouldShowTrash) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                onRemove();
              } else {
                decrement();
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={shouldShowTrash ? `Remove ${weight} ${unit} plate` : `Decrease ${weight} ${unit} plate count`}
            accessibilityHint={shouldShowTrash ? "Removes this plate denomination from the inventory" : "Decreases plate count by 2"}
          >
            {Platform.OS === "ios" && (
              <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.qBtnOverlay]} />
            <Ionicons
              name={shouldShowTrash ? "trash-outline" : "remove"}
              size={16}
              color={shouldShowTrash ? C.textTertiary : C.text}
            />
          </Pressable>

          <Text style={styles.qValue} accessibilityLabel={`${quantity} plates`}>{quantity}</Text>

          <Pressable
            style={styles.qBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={increment}
            accessibilityRole="button"
            accessibilityLabel={`Increase ${weight} ${unit} plate count`}
            accessibilityHint="Increases plate count by 2"
          >
            {Platform.OS === "ios" && (
              <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.qBtnOverlay]} />
            <Ionicons name="add" size={16} color={C.accent} />
          </Pressable>
        </View>
      </View>
      {!isLast && <View style={styles.separator} />}
    </Animated.View>
  );
}

const MODAL_TITLE = "Add a Plate";

function validatePlateWeight(value: string): number | null {
  const n = parseFloat(value);
  return !isNaN(n) && n > 0 ? n : null;
}

function ResetConfirmModal({
  unit,
  onConfirm,
  onClose,
  styles,
}: {
  unit: string;
  onConfirm: () => void;
  onClose: () => void;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}}>
          <Text style={styles.androidDialogTitle}>Reset to default plates?</Text>
          <Text style={styles.resetConfirmText}>
            This will replace your current {unit} inventory with the default plates.
          </Text>
          <View style={styles.androidDialogActions}>
            <Pressable style={styles.androidDialogCancel} onPress={onClose}>
              <Text style={styles.androidDialogCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.androidDialogConfirm, styles.androidDialogConfirmDestructive]}
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                onConfirm();
                onClose();
              }}
            >
              <Text style={styles.androidDialogConfirmText}>Reset</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function AddPlateModalAndroid({
  unit,
  onAdd,
  onClose,
  C,
  styles,
}: {
  unit: string;
  onAdd: (weight: number) => void;
  onClose: () => void;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
}) {
  const [value, setValue] = useState("");

  const handleAdd = () => {
    const n = validatePlateWeight(value);
    if (n === null) {
      Alert.alert("Invalid weight", "Please enter a valid weight greater than 0.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onAdd(n);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}}>
          <Text style={styles.androidDialogTitle}>{MODAL_TITLE}</Text>
          <TextInput
            style={styles.androidDialogInput}
            value={value}
            onChangeText={setValue}
            keyboardType="decimal-pad"
            placeholder={`Weight (${unit})`}
            placeholderTextColor={C.textTertiary}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />
          <View style={styles.androidDialogActions}>
            <Pressable style={styles.androidDialogCancel} onPress={onClose}>
              <Text style={styles.androidDialogCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.androidDialogConfirm} onPress={handleAdd}>
              <Text style={styles.androidDialogConfirmText}>Add</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 };
const SETTINGS_LONG_PRESS_MS = 700;

export default function InventoryScreen() {
  const insets = useSafeAreaInsets();
  const { unit, inventory, updatePlateQuantity, addPlate, removePlate, resetInventory, plateColorMode, plateColorBase } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const [showAndroidModal, setShowAndroidModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const settingsPressStartRef = useRef(0);

  const colorMap = useMemo(() => {
    const sortedPositiveWeights = [...inventory]
      .filter((p) => p.weight > 0)
      .sort((a, b) => b.weight - a.weight)
      .map((p) => p.weight);

    const uniqueWeights = Array.from(new Set(sortedPositiveWeights));

    if (plateColorMode === "gradient" && plateColorBase) {
      return generateGradientColors(uniqueWeights, plateColorBase);
    }
    if (plateColorMode === "solid" && plateColorBase) {
      return generateSolidColors(uniqueWeights, plateColorBase);
    }
    return generateSpectrumColors(uniqueWeights);
  }, [inventory, plateColorMode, plateColorBase]);

  const handleResetPress = () => {
    Haptics.selectionAsync();
    if (Platform.OS === "ios") {
      Alert.alert(
        "Reset to default plates?",
        `This will replace your current ${unit} inventory with the default plates.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Reset",
            style: "destructive",
            onPress: () => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              resetInventory();
            },
          },
        ]
      );
    } else {
      setShowResetModal(true);
    }
  };

  const handleAddPlatePress = () => {
    Haptics.selectionAsync();
    if (Platform.OS === "ios") {
      Alert.prompt(
        MODAL_TITLE,
        undefined,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Add",
            style: "default",
            onPress: (value?: string) => {
              const n = validatePlateWeight(value ?? "");
              if (n === null) {
                Alert.alert("Invalid weight", "Please enter a valid weight greater than 0.");
                return;
              }
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              addPlate(n);
            },
          },
        ],
        "plain-text",
        "",
        "decimal-pad"
      );
    } else {
      setShowAndroidModal(true);
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 90;

  const totalPlates = inventory.reduce((acc, p) => acc + p.quantity, 0);

  const handleSettingsPressIn = useCallback((event: GestureResponderEvent) => {
    settingsPressStartRef.current = event.nativeEvent.timestamp ?? Date.now();
  }, []);

  const handleSettingsPress = useCallback((event: GestureResponderEvent) => {
    const pressDuration = (event.nativeEvent.timestamp ?? Date.now()) - settingsPressStartRef.current;
    if (pressDuration >= SETTINGS_LONG_PRESS_MS) {
      return;
    }
    Haptics.selectionAsync();
    setShowSettings(true);
  }, [setShowSettings]);

  const handleSettingsLongPress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const appVersion =
      Constants.expoConfig?.version ?? Constants.manifest?.version ?? "unknown";
    const extra = Constants.expoConfig?.extra as { lastUpdated?: string } | undefined;
    const lastUpdated = extra?.lastUpdated ?? "unknown";
    Alert.alert("About", `Version ${appVersion}\nLast updated ${lastUpdated}`);
  }, []);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[C.gradientTop, C.gradientMid, C.gradientBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingTop: topPad + 20, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.heading}>Inventory</Text>
              <Text style={styles.subheading}>{totalPlates} plates</Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                style={({ pressed }) => [styles.glassButton, pressed && { opacity: 0.7 }]}
                hitSlop={HIT_SLOP}
                onPressIn={handleSettingsPressIn}
                onPress={handleSettingsPress}
                onLongPress={handleSettingsLongPress}
                delayLongPress={SETTINGS_LONG_PRESS_MS}
                accessibilityRole="button"
                accessibilityLabel="Settings"
                accessibilityHint="Open settings"
              >
                {Platform.OS === "ios" && (
                  <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.glassButtonOverlay]} />
                <Ionicons name="settings-outline" size={18} color={C.text} />
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.glassButton, pressed && { opacity: 0.7 }]}
                hitSlop={HIT_SLOP}
                onPress={handleResetPress}
                accessibilityRole="button"
                accessibilityLabel="Reset inventory to defaults"
                accessibilityHint="Resets the plate inventory to the default set of plates"
              >
                {Platform.OS === "ios" && (
                  <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.glassButtonOverlay]} />
                <Ionicons name="refresh-outline" size={18} color={C.text} style={{ transform: [{ scaleX: -1 }] }} />
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.7 }]}
                hitSlop={HIT_SLOP}
                onPress={handleAddPlatePress}
                accessibilityRole="button"
                accessibilityLabel="Add plate"
                accessibilityHint="Add a new plate denomination to the inventory"
              >
                <Ionicons name="add" size={22} color={getContrastTextColor(C.accent)} />
              </Pressable>
            </View>
          </View>
        </View>

        {inventory.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.emptyIconOverlay]} />
              <Ionicons name="layers-outline" size={32} color={C.textTertiary} />
            </View>
            <Text style={styles.emptyTitle}>No plates</Text>
            <Text style={styles.emptyText}>Tap + to add plate denominations</Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {Platform.OS === "ios" && (
              <BlurView
                intensity={50}
                tint={C.blurTintUltraThin}
                style={StyleSheet.absoluteFill}
              />
            )}
            <View style={[StyleSheet.absoluteFill, styles.listCardOverlay]} />
            {inventory.map((plate, i) => (
              <PlateRow
                key={plate.weight}
                weight={plate.weight}
                quantity={plate.quantity}
                unit={unit}
                color={colorMap[plate.weight] ?? "#64748B"}
                index={i}
                isLast={i === inventory.length - 1}
                onQuantityChange={(q) => updatePlateQuantity(plate.weight, q)}
                onRemove={() => removePlate(plate.weight)}
                C={C}
                styles={styles}
              />
            ))}
          </View>
        )}

        <Text style={styles.footnote}>
          Set how many plates you have access to. The calculator uses this to find the best combination.
        </Text>
      </ScrollView>

      {showAndroidModal && (
        <AddPlateModalAndroid
          unit={unit}
          onAdd={addPlate}
          onClose={() => setShowAndroidModal(false)}
          C={C}
          styles={styles}
        />
      )}

      {showResetModal && (
        <ResetConfirmModal
          unit={unit}
          onConfirm={resetInventory}
          onClose={() => setShowResetModal(false)}
          styles={styles}
        />
      )}

      <SettingsBottomSheet
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        page="inventory"
      />
    </View>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    root: {
      flex: 1,
    },
    scroll: {
      paddingHorizontal: 20,
      gap: 16,
    },
    header: {
      gap: 12,
      marginBottom: 4,
    },
    headerTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    heading: {
      fontSize: 34,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: 0.37,
    },
    subheading: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
      marginTop: 2,
    },
    addButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: C.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    glassButton: {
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
    glassButtonOverlay: {
      backgroundColor: C.glassHighlight,
      borderRadius: 18,
    },
    listCard: {
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    listCardOverlay: {
      backgroundColor: C.glassBg,
      borderRadius: 16,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.glassSeparator,
      marginLeft: 52,
    },
    plateRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 13,
      gap: 12,
    },
    colorDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
    },
    plateInfo: {
      flex: 1,
      flexDirection: "row",
      alignItems: "baseline",
      gap: 3,
    },
    plateWeight: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: C.text,
    },
    plateUnit: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
    },
    quantityControl: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    qBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    qBtnOverlay: {
      backgroundColor: C.glassHighlight,
      borderRadius: 14,
    },
    qValue: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: C.text,
      minWidth: 28,
      textAlign: "center",
    },
    emptyState: {
      alignItems: "center",
      paddingVertical: 60,
      gap: 10,
    },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      marginBottom: 4,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
    },
    emptyIconOverlay: {
      backgroundColor: C.glassBg,
      borderRadius: 32,
    },
    emptyTitle: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: C.text,
    },
    emptyText: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
    },
    footnote: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: C.textTertiary,
      paddingHorizontal: 4,
      lineHeight: 18,
    },
    modalOverlay: {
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
      fontWeight: "700",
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
    androidDialogConfirmDestructive: {
      backgroundColor: C.error,
    },
    androidDialogConfirmText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
    resetConfirmText: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
      lineHeight: 20,
    },
  });
}
