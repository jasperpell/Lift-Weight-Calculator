import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeOutUp, Layout } from "react-native-reanimated";

import { useFocusEffect } from "expo-router";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { getPlateColor } from "@/lib/calculator";
import { SegmentControl } from "@/components/SegmentControl";

function PlateRow({
  weight,
  quantity,
  unit,
  onQuantityChange,
  onRemove,
  index,
  isLast,
}: {
  weight: number;
  quantity: number;
  unit: string;
  onQuantityChange: (q: number) => void;
  onRemove: () => void;
  index: number;
  isLast: boolean;
}) {
  const color = getPlateColor(weight);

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
            style={[styles.qBtn, quantity <= 0 && styles.qBtnDisabled]}
            onPress={decrement}
            disabled={quantity <= 0}
          >
            <Ionicons name="remove" size={16} color={quantity <= 0 ? Colors.textTertiary : Colors.text} />
          </Pressable>

          <Text style={styles.qValue}>{quantity}</Text>

          <Pressable style={styles.qBtn} onPress={increment}>
            <Ionicons name="add" size={16} color={Colors.accent} />
          </Pressable>
        </View>

        <Pressable
          style={styles.removeBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onRemove();
          }}
          hitSlop={8}
        >
          <Ionicons name="trash-outline" size={15} color={Colors.textTertiary} />
        </Pressable>
      </View>
      {!isLast && <View style={styles.separator} />}
    </Animated.View>
  );
}

function AddPlateModal({
  unit,
  onAdd,
  onClose,
}: {
  unit: string;
  onAdd: (weight: number) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState("");

  const STEP = 2.5;

  const handleAdd = () => {
    const n = parseFloat(value);
    if (isNaN(n) || n <= 0) {
      Alert.alert("Invalid weight", "Please enter a valid weight greater than 0.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onAdd(n);
    onClose();
  };

  const decrement = () => {
    Haptics.selectionAsync();
    const current = parseFloat(value) || 0;
    const next = Math.max(0, Math.round((current - STEP) * 1000) / 1000);
    setValue(next > 0 ? next.toString() : "");
  };

  const increment = () => {
    Haptics.selectionAsync();
    const current = parseFloat(value) || 0;
    const next = Math.round((current + STEP) * 1000) / 1000;
    setValue(next.toString());
  };

  return (
    <View style={styles.modalOverlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View entering={FadeInDown.springify()} style={styles.modal}>
        <View style={styles.modalHandle} />
        <Text style={styles.modalTitle}>Add plate</Text>
        <View style={styles.modalInputRow}>
          <Pressable style={styles.stepBtn} onPress={decrement}>
            <Ionicons name="remove" size={22} color={Colors.text} />
          </Pressable>
          <View style={styles.modalInputWrap}>
            <TextInput
              style={styles.modalInput}
              value={value}
              onChangeText={setValue}
              keyboardType="decimal-pad"
              placeholder="Weight"
              placeholderTextColor={Colors.textTertiary}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleAdd}
            />
            <Text style={styles.modalUnit}>{unit}</Text>
          </View>
          <Pressable style={styles.stepBtn} onPress={increment}>
            <Ionicons name="add" size={22} color={Colors.accent} />
          </Pressable>
        </View>
        <View style={styles.modalActions}>
          <Pressable style={styles.modalCancel} onPress={onClose}>
            <Text style={styles.modalCancelText}>Cancel</Text>
          </Pressable>
          <Pressable style={styles.modalConfirm} onPress={handleAdd}>
            <Text style={styles.modalConfirmText}>Add</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

export default function InventoryScreen() {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, inventory, updatePlateQuantity, addPlate, removePlate } = useCalculator();
  const [showModal, setShowModal] = useState(false);

  const [focusKey, setFocusKey] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setFocusKey(k => k + 1);
    }, [])
  );

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 90;

  const totalPlates = inventory.reduce((acc, p) => acc + p.quantity, 0);
  const totalMass = inventory.reduce((acc, p) => acc + p.weight * p.quantity, 0);

  return (
    <View style={[styles.root, { backgroundColor: Colors.background }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingTop: topPad + 20, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.heading}>Plates</Text>
              <Text style={styles.subheading}>
                {totalPlates} plates · {totalMass}{unit}
              </Text>
            </View>
            <Pressable
              style={styles.addButton}
              onPress={() => {
                Haptics.selectionAsync();
                setShowModal(true);
              }}
            >
              <Ionicons name="add" size={22} color="#fff" />
            </Pressable>
          </View>
          <View style={styles.unitRow}>
            <Text style={styles.unitLabel}>Unit</Text>
            <View style={styles.unitSegment}>
              <SegmentControl
                options={[
                  { label: "kg", value: "kg" },
                  { label: "lb", value: "lb" },
                ]}
                selected={unit}
                onSelect={(v) => setUnit(v as "kg" | "lb")}
              />
            </View>
          </View>
        </View>

        {inventory.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="layers-outline" size={32} color={Colors.textTertiary} />
            </View>
            <Text style={styles.emptyTitle}>No plates</Text>
            <Text style={styles.emptyText}>Tap + to add plate denominations</Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {inventory.map((plate, i) => (
              <PlateRow
                key={`${plate.weight}-${focusKey}`}
                weight={plate.weight}
                quantity={plate.quantity}
                unit={unit}
                index={i}
                isLast={i === inventory.length - 1}
                onQuantityChange={(q) => updatePlateQuantity(plate.weight, q)}
                onRemove={() => removePlate(plate.weight)}
              />
            ))}
          </View>
        )}

        <Text style={styles.footnote}>
          Set the number of plates available per side. The calculator uses this to find the best combination.
        </Text>
      </ScrollView>

      {showModal && (
        <AddPlateModal
          unit={unit}
          onAdd={addPlate}
          onClose={() => setShowModal(false)}
        />
      )}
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
  unitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  unitSegment: {
    flex: 1,
  },
  unitLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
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

  // Inset grouped list
  listCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    overflow: "hidden",
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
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
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  qBtnDisabled: {
    opacity: 0.35,
  },
  qValue: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    minWidth: 28,
    textAlign: "center",
  },
  removeBtn: {
    padding: 4,
    marginLeft: 4,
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
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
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

  // Modal / sheet
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
    zIndex: 100,
  },
  modal: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.surfaceLight,
    alignSelf: "center",
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  modalInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  modalInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  modalInput: {
    flex: 1,
    fontSize: 22,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    paddingVertical: 0,
  },
  modalUnit: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
  },
  modalCancel: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  modalCancelText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  modalConfirm: {
    flex: 1,
    backgroundColor: Colors.accent,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  modalConfirmText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
