import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  Platform,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeOutUp, Layout } from "react-native-reanimated";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { getPlateColor } from "@/lib/calculator";

function PlateRow({
  weight,
  quantity,
  unit,
  onQuantityChange,
  onRemove,
  index,
}: {
  weight: number;
  quantity: number;
  unit: string;
  onQuantityChange: (q: number) => void;
  onRemove: () => void;
  index: number;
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
      style={styles.plateRow}
    >
      <View style={[styles.colorBar, { backgroundColor: color }]} />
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
          <Ionicons name="remove" size={18} color={quantity <= 0 ? Colors.textTertiary : Colors.text} />
        </Pressable>

        <View style={styles.qDisplay}>
          <Text style={styles.qValue}>{quantity}</Text>
          <Text style={styles.qLabel}>plates</Text>
        </View>

        <Pressable style={styles.qBtn} onPress={increment}>
          <Ionicons name="add" size={18} color={Colors.text} />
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
        <Ionicons name="trash-outline" size={16} color={Colors.textTertiary} />
      </Pressable>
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

  return (
    <View style={styles.modalOverlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View entering={FadeInDown.springify()} style={styles.modal}>
        <Text style={styles.modalTitle}>Add plate denomination</Text>
        <View style={styles.modalInputRow}>
          <TextInput
            style={styles.modalInput}
            value={value}
            onChangeText={setValue}
            keyboardType="decimal-pad"
            placeholder="e.g. 0.5"
            placeholderTextColor={Colors.textTertiary}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />
          <Text style={styles.modalUnit}>{unit}</Text>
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
  const { unit, inventory, updatePlateQuantity, addPlate, removePlate } = useCalculator();
  const [showModal, setShowModal] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 90;

  const totalPlates = inventory.reduce((acc, p) => acc + p.quantity, 0);
  const totalMass = inventory.reduce((acc, p) => acc + p.weight * p.quantity, 0);

  return (
    <View style={[styles.root, { backgroundColor: Colors.background }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingTop: topPad + 16, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.heading}>Plate inventory</Text>
            <Text style={styles.subheading}>
              {totalPlates} plates · {totalMass}{unit} total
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

        <View style={styles.infoCard}>
          <Ionicons name="information-circle-outline" size={16} color={Colors.textSecondary} />
          <Text style={styles.infoText}>
            Set the number of plates available on each side. The calculator uses this inventory to find the best combination.
          </Text>
        </View>

        {inventory.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="layers-outline" size={48} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>No plates added</Text>
            <Text style={styles.emptyText}>Add plate denominations to get started</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {inventory.map((plate, i) => (
              <PlateRow
                key={plate.weight}
                weight={plate.weight}
                quantity={plate.quantity}
                unit={unit}
                index={i}
                onQuantityChange={(q) => updatePlateQuantity(plate.weight, q)}
                onRemove={() => removePlate(plate.weight)}
              />
            ))}
          </View>
        )}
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
    paddingHorizontal: 16,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heading: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.5,
  },
  subheading: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  infoCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  list: {
    gap: 8,
  },
  plateRow: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    gap: 12,
    paddingRight: 12,
  },
  colorBar: {
    width: 6,
    height: "100%",
    minHeight: 60,
  },
  plateInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    gap: 3,
  },
  plateWeight: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.3,
  },
  plateUnit: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  quantityControl: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  qBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  qBtnDisabled: {
    opacity: 0.4,
  },
  qDisplay: {
    alignItems: "center",
    minWidth: 46,
  },
  qValue: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    lineHeight: 22,
  },
  qLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
  },
  removeBtn: {
    padding: 4,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
    zIndex: 100,
  },
  modal: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
    gap: 16,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.border,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  modalInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  modalInput: {
    flex: 1,
    fontSize: 22,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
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
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalCancelText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  modalConfirm: {
    flex: 1,
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalConfirmText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
