import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  Modal,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeOutUp, Layout } from "react-native-reanimated";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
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
}: {
  weight: number;
  quantity: number;
  unit: string;
  color: string;
  onQuantityChange: (q: number) => void;
  onRemove: () => void;
  index: number;
  isLast: boolean;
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
            onPress={() => {
              if (shouldShowTrash) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                onRemove();
              } else {
                decrement();
              }
            }}
          >
            {Platform.OS === "ios" && (
              <BlurView intensity={30} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.qBtnOverlay]} />
            <Ionicons
              name={shouldShowTrash ? "trash-outline" : "remove"}
              size={16}
              color={shouldShowTrash ? Colors.textTertiary : Colors.text}
            />
          </Pressable>

          <Text style={styles.qValue}>{quantity}</Text>

          <Pressable style={styles.qBtn} onPress={increment}>
            {Platform.OS === "ios" && (
              <BlurView intensity={30} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
            )}
            <View style={[StyleSheet.absoluteFill, styles.qBtnOverlay]} />
            <Ionicons name="add" size={16} color={Colors.accent} />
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
}: {
  unit: string;
  onConfirm: () => void;
  onClose: () => void;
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
}: {
  unit: string;
  onAdd: (weight: number) => void;
  onClose: () => void;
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
            placeholderTextColor={Colors.textTertiary}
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

export default function InventoryScreen() {
  const insets = useSafeAreaInsets();
  const { unit, inventory, updatePlateQuantity, addPlate, removePlate, resetInventory, plateColorMode, plateColorBase } = useCalculator();
  const [showAndroidModal, setShowAndroidModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const colorMap = useMemo(() => {
    // Mirror calculate() behavior: only positive weights, and dedupe by weight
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
            onPress: (value) => {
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

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[Colors.gradientTop, Colors.gradientMid, Colors.gradientBottom]}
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
                onPress={() => {
                  Haptics.selectionAsync();
                  setShowSettings(true);
                }}
                accessibilityLabel="Settings"
                accessibilityHint="Open settings"
              >
                {Platform.OS === "ios" && (
                  <BlurView intensity={30} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.glassButtonOverlay]} />
                <Ionicons name="settings-outline" size={18} color={Colors.text} />
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.glassButton, pressed && { opacity: 0.7 }]}
                hitSlop={HIT_SLOP}
                onPress={handleResetPress}
                accessibilityLabel="Reset inventory to defaults"
                accessibilityHint="Resets the plate inventory to the default set of plates"
              >
                {Platform.OS === "ios" && (
                  <BlurView intensity={30} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.glassButtonOverlay]} />
                <Ionicons name="refresh-outline" size={18} color={Colors.text} style={{ transform: [{ scaleX: -1 }] }} />
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.7 }]}
                onPress={handleAddPlatePress}
              >
                <Ionicons name="add" size={22} color="#fff" />
              </Pressable>
            </View>
          </View>
        </View>

        {inventory.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              {Platform.OS === "ios" && (
                <BlurView intensity={40} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.emptyIconOverlay]} />
              <Ionicons name="layers-outline" size={32} color={Colors.textTertiary} />
            </View>
            <Text style={styles.emptyTitle}>No plates</Text>
            <Text style={styles.emptyText}>Tap + to add plate denominations</Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {Platform.OS === "ios" && (
              <BlurView
                intensity={50}
                tint="systemUltraThinMaterialDark"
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
        />
      )}

      {showResetModal && (
        <ResetConfirmModal
          unit={unit}
          onConfirm={resetInventory}
          onClose={() => setShowResetModal(false)}
        />
      )}

      <SettingsBottomSheet
        visible={showSettings}
        onClose={() => setShowSettings(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
    color: Colors.text,
    letterSpacing: 0.37,
  },
  subheading: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accent,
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
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  glassButtonOverlay: {
    backgroundColor: Colors.glassHighlight,
    borderRadius: 18,
  },

  // Glass list card
  listCard: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  listCardOverlay: {
    backgroundColor: Colors.glassBg,
    borderRadius: 16,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.glassSeparator,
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
    color: Colors.text,
  },
  plateUnit: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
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
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  qBtnOverlay: {
    backgroundColor: Colors.glassHighlight,
    borderRadius: 14,
  },
  qValue: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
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
    borderColor: Colors.glassBorder,
    backgroundColor: Platform.OS !== "ios" ? Colors.glassBg : "transparent",
  },
  emptyIconOverlay: {
    backgroundColor: Colors.glassBg,
    borderRadius: 32,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },

  footnote: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    paddingHorizontal: 4,
    lineHeight: 18,
  },

  // Android fallback dialog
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
  androidDialogConfirmDestructive: {
    backgroundColor: Colors.error,
  },
  androidDialogConfirmText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  resetConfirmText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
  },
});
