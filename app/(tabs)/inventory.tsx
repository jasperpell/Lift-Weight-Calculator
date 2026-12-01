import React, { useMemo, useState, useCallback, useEffect, useRef } from "react";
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
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  Layout,
  LayoutAnimationConfig,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { ColorPalette, getContrastTextColor } from "@/constants/colors";
import { getTabBarFooterPadding } from "@/constants/layout";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { DEV_MENU_LONG_PRESS_DELAY_MS, useDevMenuLongPress } from "@/hooks/useDevMenuLongPress";
import { getColorMap } from "@/lib/calculator";
import { promptTextInput } from "@/lib/native-prompt";
import { InventoryPreset } from "@/lib/storage-state";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import {
  InventoryPresetMenuIOS,
  InventoryPresetTitleButton,
  CREATE_PRESET_MENU_LABEL,
} from "@/components/InventoryPresetMenu";
import { estimatePlateRowSeparatorMarginLeft, INVENTORY_ROW_INSET, PlateLabel } from "@/components/PlateLabel";
import {
  inventoryRowEntering,
  inventoryRowExiting,
} from "@/components/plateRowAnimation";
import { ScreenTopShadow } from "@/components/ScreenTopShadow";
import { SettingsBottomSheet } from "@/components/SettingsBottomSheet";

function PlateRow({
  weight,
  quantity,
  unit,
  color,
  editable,
  onQuantityChange,
  onRemove,
  index,
  isLast,
  presetSwitching,
  C,
  styles,
}: {
  weight: number;
  quantity: number;
  unit: string;
  color: string;
  editable: boolean;
  onQuantityChange: (q: number) => void;
  onRemove: () => void;
  index: number;
  isLast: boolean;
  presetSwitching: SharedValue<boolean>;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
}) {
  const entering = useMemo(
    () => inventoryRowEntering(presetSwitching, index * 40),
    [presetSwitching, index],
  );
  const exiting = useMemo(() => inventoryRowExiting(presetSwitching), [presetSwitching]);
  const shouldShowTrash = editable && quantity <= 2;
  const [separatorMarginLeft, setSeparatorMarginLeft] = useState(() =>
    estimatePlateRowSeparatorMarginLeft(quantity),
  );

  useEffect(() => {
    setSeparatorMarginLeft(estimatePlateRowSeparatorMarginLeft(quantity));
  }, [quantity]);

  const decrement = () => {
    if (!editable) return;
    Haptics.selectionAsync();
    if (quantity > 0) onQuantityChange(quantity - 2);
  };

  const increment = () => {
    if (!editable) return;
    Haptics.selectionAsync();
    onQuantityChange(quantity + 2);
  };

  return (
    <Animated.View entering={entering} layout={Layout.springify()} exiting={exiting}>
      <View style={styles.plateRow}>
        <PlateLabel
          color={color}
          quantity={quantity}
          rowInset={INVENTORY_ROW_INSET}
          onSeparatorMarginLeft={setSeparatorMarginLeft}
        >
          <Text style={styles.plateWeight}>{weight}</Text>
          <Text style={styles.plateUnit}>{unit}</Text>
        </PlateLabel>

        <View style={styles.quantityControl}>
          <FadeWhenDisabled disabled={!editable}>
            <Pressable
              style={({ pressed }) => [styles.qBtn, pressed && editable && { opacity: 0.7 }]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              disabled={!editable}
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
              accessibilityHint={
                !editable
                  ? "Unavailable on the Default preset"
                  : shouldShowTrash
                    ? "Removes this plate denomination from the inventory"
                    : "Decreases plate count by 2"
              }
              accessibilityState={{ disabled: !editable }}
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
          </FadeWhenDisabled>

          {Platform.OS !== "web" ? (
            <View accessibilityLabel={`${quantity} plates`}>
              <AnimatedNumber value={quantity} size={17} />
            </View>
          ) : (
            <Text style={styles.qValue} accessibilityLabel={`${quantity} plates`}>{quantity}</Text>
          )}

          <FadeWhenDisabled disabled={!editable}>
            <Pressable
              style={({ pressed }) => [styles.qBtn, pressed && editable && { opacity: 0.7 }]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              disabled={!editable}
              onPress={increment}
              accessibilityRole="button"
              accessibilityLabel={`Increase ${weight} ${unit} plate count`}
              accessibilityHint={
                editable ? "Increases plate count by 2" : "Unavailable on the Default preset"
              }
              accessibilityState={{ disabled: !editable }}
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.qBtnOverlay]} />
              <Ionicons name="add" size={16} color={C.accent} />
            </Pressable>
          </FadeWhenDisabled>
        </View>
      </View>
      {!isLast && <View style={[styles.separator, { marginLeft: separatorMarginLeft }]} />}
    </Animated.View>
  );
}

const DISABLED_FADE_MS = 200;
const DISABLED_OPACITY = 0.5;

/** Animated 0 (enabled) → 1 (disabled) progress for fading controls in and out. */
function useDisabledProgress(disabled: boolean) {
  const progress = useSharedValue(disabled ? 1 : 0);
  useEffect(() => {
    progress.value = withTiming(disabled ? 1 : 0, { duration: DISABLED_FADE_MS });
  }, [disabled, progress]);
  return progress;
}

function FadeWhenDisabled({
  disabled,
  children,
}: {
  disabled: boolean;
  children: React.ReactNode;
}) {
  const progress = useDisabledProgress(disabled);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value * (1 - DISABLED_OPACITY),
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

function AddPlateIcon({
  disabled,
  C,
  styles,
}: {
  disabled: boolean;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
}) {
  const progress = useDisabledProgress(disabled);
  const enabledStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const disabledStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.addButtonEnabledBg, enabledStyle]}
      />
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.addButtonDisabledBg, disabledStyle]}
      />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.addIconLayer, enabledStyle]}>
        <Ionicons name="add" size={22} color={getContrastTextColor(C.accent)} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.addIconLayer, disabledStyle]}>
        <Ionicons name="add" size={22} color={C.textTertiary} />
      </Animated.View>
    </>
  );
}

const ADD_PLATE_TITLE = "Add a Plate";
const CREATE_PRESET_TITLE = "New preset name";

function validatePlateWeight(value: string): number | null {
  const n = parseFloat(value);
  return !isNaN(n) && n > 0 ? n : null;
}

function validatePresetName(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function DeletePresetModal({
  presetName,
  onConfirm,
  onClose,
  styles,
}: {
  presetName: string;
  onConfirm: () => void;
  onClose: () => void;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}} accessible={false} accessibilityViewIsModal>
          <Text style={styles.androidDialogTitle}>Delete preset?</Text>
          <Text style={styles.resetConfirmText}>
            “{presetName}” will be permanently deleted. The default preset will be selected.
          </Text>
          <View style={styles.androidDialogActions}>
            <Pressable style={styles.androidDialogCancel} onPress={onClose} accessibilityRole="button">
              <Text style={styles.androidDialogCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.androidDialogConfirm, styles.androidDialogConfirmDestructive]}
              accessibilityRole="button"
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                onConfirm();
                onClose();
              }}
            >
              <Text style={styles.androidDialogConfirmText}>Delete</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PresetPickerModal({
  presets,
  activePresetId,
  onSelect,
  onCreateNew,
  onClose,
  C,
  styles,
}: {
  presets: InventoryPreset[];
  activePresetId: string;
  onSelect: (id: string) => void;
  onCreateNew: () => void;
  onClose: () => void;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}} accessible={false} accessibilityViewIsModal>
          <Text style={styles.androidDialogTitle}>Inventory presets</Text>
          <View style={styles.presetList}>
            {presets.map((preset) => {
              const selected = preset.id === activePresetId;
              return (
                <Pressable
                  key={preset.id}
                  style={({ pressed }) => [
                    styles.presetRow,
                    pressed && { opacity: 0.7 },
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    onSelect(preset.id);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={preset.name}
                >
                  <Text style={[styles.presetRowText, selected && styles.presetRowTextSelected]}>
                    {preset.name}
                  </Text>
                  {selected && <Ionicons name="checkmark" size={18} color={C.accent} />}
                </Pressable>
              );
            })}
          </View>
          <Pressable
            style={({ pressed }) => [styles.createPresetRow, pressed && { opacity: 0.7 }]}
            onPress={() => {
              Haptics.selectionAsync();
              onClose();
              onCreateNew();
            }}
            accessibilityRole="button"
            accessibilityLabel={CREATE_PRESET_MENU_LABEL}
          >
            <Ionicons name="add" size={18} color={C.accent} />
            <Text style={styles.createPresetText}>{CREATE_PRESET_MENU_LABEL}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function NamePresetModal({
  onSubmit,
  onClose,
  C,
  styles,
}: {
  onSubmit: (name: string) => void;
  onClose: () => void;
  C: ColorPalette;
  styles: ReturnType<typeof makeStyles>;
}) {
  const [value, setValue] = useState("");

  const handleSubmit = () => {
    const name = validatePresetName(value);
    if (name === null) {
      Alert.alert("Invalid name", "Please enter a name for the preset.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSubmit(name);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.androidDialog} onPress={() => {}} accessible={false} accessibilityViewIsModal>
          <Text style={styles.androidDialogTitle}>{CREATE_PRESET_TITLE}</Text>
          <TextInput
            style={styles.androidDialogInput}
            value={value}
            onChangeText={setValue}
            placeholder="Name"
            placeholderTextColor={C.textTertiary}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />
          <View style={styles.androidDialogActions}>
            <Pressable style={styles.androidDialogCancel} onPress={onClose} accessibilityRole="button">
              <Text style={styles.androidDialogCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.androidDialogConfirm} onPress={handleSubmit} accessibilityRole="button">
              <Text style={styles.androidDialogConfirmText}>Create</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function AddPlateModalWeb({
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
        <Pressable style={styles.androidDialog} onPress={() => {}} accessible={false} accessibilityViewIsModal>
          <Text style={styles.androidDialogTitle}>{ADD_PLATE_TITLE}</Text>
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
            <Pressable style={styles.androidDialogCancel} onPress={onClose} accessibilityRole="button">
              <Text style={styles.androidDialogCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.androidDialogConfirm} onPress={handleAdd} accessibilityRole="button">
              <Text style={styles.androidDialogConfirmText}>Add</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

/**
 * Clips its content and tweens its own height to follow the content height.
 * Exiting rows are removed from layout immediately, so a plain layout
 * transition on the card snaps when it shrinks; measuring the content and
 * animating an explicit height keeps the card (and the fading rows inside it)
 * shrinking smoothly.
 */
function AnimatedHeightCard({
  style,
  background,
  children,
}: {
  style: StyleProp<ViewStyle>;
  background: React.ReactNode;
  children: React.ReactNode;
}) {
  const height = useSharedValue(-1);
  const onContentLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const next = e.nativeEvent.layout.height + StyleSheet.hairlineWidth * 2;
      height.value = height.value < 0 ? next : withTiming(next, { duration: 220 });
    },
    [height],
  );
  const animatedStyle = useAnimatedStyle(() =>
    height.value < 0 ? {} : { height: height.value },
  );
  return (
    <Animated.View style={[style, animatedStyle]}>
      {background}
      <View onLayout={onContentLayout}>{children}</View>
    </Animated.View>
  );
}

/** Long enough to cover the exit/enter/layout animations triggered by a preset change. */
const PRESET_SWITCH_WINDOW_MS = 600;

export default function InventoryScreen() {
  return (
    <LayoutAnimationConfig skipEntering>
      <InventoryContent />
    </LayoutAnimationConfig>
  );
}

function InventoryContent() {
  const insets = useSafeAreaInsets();
  const {
    unit,
    inventory,
    presets,
    activePreset,
    isDefaultPreset,
    selectPreset,
    createPreset,
    deleteActivePreset,
    updatePlateQuantity,
    addPlate,
    removePlate,
    plateColorMode,
    plateColorBase,
  } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const [showAddPlateModal, setShowAddPlateModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showPresetPicker, setShowPresetPicker] = useState(false);
  const [showCreatePresetModal, setShowCreatePresetModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // True briefly after the active preset changes so rows use the short uniform fade
  // instead of the per-row edit animations (read from the animation worklets).
  const presetSwitching = useSharedValue(false);
  const presetSwitchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(
    () => () => {
      if (presetSwitchTimer.current) clearTimeout(presetSwitchTimer.current);
    },
    [],
  );

  const markPresetSwitch = useCallback(() => {
    presetSwitching.value = true;
    if (presetSwitchTimer.current) clearTimeout(presetSwitchTimer.current);
    presetSwitchTimer.current = setTimeout(() => {
      presetSwitching.value = false;
      presetSwitchTimer.current = null;
    }, PRESET_SWITCH_WINDOW_MS);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [presetSwitching]);

  const handleSelectPreset = useCallback(
    (id: string) => {
      if (id === activePreset.id) return;
      Haptics.selectionAsync();
      markPresetSwitch();
      selectPreset(id);
    },
    [activePreset.id, markPresetSwitch, selectPreset],
  );

  const handleCreatePreset = useCallback(
    (name: string) => {
      markPresetSwitch();
      createPreset(name);
    },
    [markPresetSwitch, createPreset],
  );

  const handleDeleteActivePreset = useCallback(() => {
    markPresetSwitch();
    deleteActivePreset();
  }, [markPresetSwitch, deleteActivePreset]);

  const handleSettingsPress = useCallback(() => {
    Haptics.selectionAsync();
    setShowSettings(true);
  }, [setShowSettings]);

  const settingsLongPressHandlers = useDevMenuLongPress(handleSettingsPress);

  const colorMap = useMemo(() => {
    const uniqueWeightsSet = inventory.reduce((acc, p) => {
      if (p.weight > 0) acc.add(p.weight);
      return acc;
    }, new Set<number>());

    const uniqueWeights = [...uniqueWeightsSet].sort((a, b) => b - a);

    return getColorMap(uniqueWeights, plateColorMode, plateColorBase);
  }, [inventory, plateColorMode, plateColorBase]);

  const promptCreatePreset = useCallback(() => {
    if (Platform.OS === "web") {
      setShowCreatePresetModal(true);
      return;
    }

    promptTextInput({
      title: CREATE_PRESET_TITLE,
      placeholder: "Name",
      confirmText: "Create",
      keyboardType: "default",
      onSubmit: (value) => {
        const name = validatePresetName(value);
        if (name === null) {
          Alert.alert("Invalid name", "Please enter a name for the preset.");
          return;
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        handleCreatePreset(name);
      },
    });
  }, [handleCreatePreset]);

  const handleCreateNewFromMenu = useCallback(() => {
    // Defer so the native menu can dismiss before the prompt appears.
    setTimeout(() => {
      promptCreatePreset();
    }, 100);
  }, [promptCreatePreset]);

  const handleDeletePress = () => {
    if (isDefaultPreset) return;
    Haptics.selectionAsync();
    if (Platform.OS === "web") {
      setShowDeleteModal(true);
      return;
    }

    Alert.alert(
      "Delete preset?",
      `“${activePreset.name}” will be permanently deleted. The default preset will be selected.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            handleDeleteActivePreset();
          },
        },
      ]
    );
  };

  const handleAddPlatePress = () => {
    if (isDefaultPreset) return;
    Haptics.selectionAsync();
    if (Platform.OS === "web") {
      setShowAddPlateModal(true);
      return;
    }

    promptTextInput({
      title: ADD_PLATE_TITLE,
      confirmText: "Add",
      keyboardType: "decimal-pad",
      onSubmit: (value) => {
        const n = validatePlateWeight(value);
        if (n === null) {
          Alert.alert("Invalid weight", "Please enter a valid weight greater than 0.");
          return;
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        addPlate(n);
      },
    });
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad =
    Platform.OS === "web" ? 84 + 34 : Platform.OS === "android" ? getTabBarFooterPadding(insets.bottom) : 90;

  const totalPlates = inventory.reduce((acc, p) => acc + p.quantity, 0);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[C.gradientTop, C.gradientMid, C.gradientBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.header, { paddingTop: topPad + 20, backgroundColor: C.gradientTop }]}>
        <View style={styles.headerRow}>
          <View style={styles.titleSlot}>
            {Platform.OS === "ios" ? (
              <InventoryPresetMenuIOS
                presets={presets}
                activePresetId={activePreset.id}
                activePresetName={activePreset.name}
                onSelect={handleSelectPreset}
                onCreateNew={handleCreateNewFromMenu}
                C={C}
                headingStyle={styles.heading}
              />
            ) : (
              <InventoryPresetTitleButton
                activePresetName={activePreset.name}
                onPress={() => {
                  Haptics.selectionAsync();
                  setShowPresetPicker(true);
                }}
                C={C}
                headingStyle={styles.heading}
              />
            )}
          </View>
          <View style={styles.headerActions}>
            <Pressable
              style={({ pressed }) => [styles.glassButton, pressed && { opacity: 0.7 }]}
              hitSlop={HIT_SLOP}
              onPressIn={settingsLongPressHandlers.onPressIn}
              onLongPress={settingsLongPressHandlers.onLongPress}
              delayLongPress={DEV_MENU_LONG_PRESS_DELAY_MS}
              onPress={settingsLongPressHandlers.onPress}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              accessibilityHint="Open settings"
            >
              {Platform.OS === "ios" && (
                <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, styles.glassButtonOverlay]} />
              <Ionicons name="settings-outline" size={20} color={C.text} />
            </Pressable>
            <FadeWhenDisabled disabled={isDefaultPreset}>
              <Pressable
                style={({ pressed }) => [
                  styles.glassButton,
                  pressed && !isDefaultPreset && { opacity: 0.7 },
                ]}
                hitSlop={HIT_SLOP}
                onPress={handleDeletePress}
                disabled={isDefaultPreset}
                accessibilityRole="button"
                accessibilityLabel="Delete preset"
                accessibilityHint={
                  isDefaultPreset
                    ? "Unavailable on the Default preset"
                    : "Deletes the current inventory preset"
                }
                accessibilityState={{ disabled: isDefaultPreset }}
              >
                {Platform.OS === "ios" && (
                  <BlurView intensity={30} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.glassButtonOverlay]} />
                <Ionicons name="trash-outline" size={18} color={C.text} />
              </Pressable>
            </FadeWhenDisabled>
            <Pressable
              style={({ pressed }) => [
                styles.addButton,
                pressed && !isDefaultPreset && { opacity: 0.7 },
              ]}
              hitSlop={HIT_SLOP}
              onPress={handleAddPlatePress}
              disabled={isDefaultPreset}
              accessibilityRole="button"
              accessibilityLabel="Add plate"
              accessibilityHint={
                isDefaultPreset
                  ? "Unavailable on the Default preset. Create a new preset to edit plates."
                  : "Add a new plate denomination to the inventory"
              }
              accessibilityState={{ disabled: isDefaultPreset }}
            >
              <AddPlateIcon disabled={isDefaultPreset} C={C} styles={styles} />
            </Pressable>
          </View>
        </View>
        {Platform.OS !== "web" ? (
          <View style={styles.subheadingRow}>
            <AnimatedNumber
              value={totalPlates}
              size={13}
              color={C.textSecondary}
              frameAlignment="leading"
              minWidth={0}
            />
            <Text style={styles.subheading}>plates</Text>
          </View>
        ) : (
          <Text style={styles.subheading}>{totalPlates} plates</Text>
        )}
      </View>
      <LinearGradient
        colors={[C.gradientTop, `${C.gradientTop}00`]}
        locations={[0, 1]}
        style={styles.headerFade}
        pointerEvents="none"
      />

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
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
            <Text style={styles.emptyText}>
              {isDefaultPreset
                ? "Create a new preset to customize plates"
                : "Tap + to add plate denominations"}
            </Text>
          </View>
        ) : (
          <AnimatedHeightCard
            style={styles.listCard}
            background={
              <>
                {Platform.OS === "ios" && (
                  <BlurView
                    intensity={50}
                    tint={C.blurTintUltraThin}
                    style={StyleSheet.absoluteFill}
                  />
                )}
                <View style={[StyleSheet.absoluteFill, styles.listCardOverlay]} />
              </>
            }
          >
            {inventory.map((plate, i) => (
              <PlateRow
                key={plate.weight}
                weight={plate.weight}
                quantity={plate.quantity}
                unit={unit}
                color={colorMap[plate.weight] ?? "#64748B"}
                index={i}
                isLast={i === inventory.length - 1}
                editable={!isDefaultPreset}
                onQuantityChange={(q) => updatePlateQuantity(plate.weight, q)}
                onRemove={() => removePlate(plate.weight)}
                presetSwitching={presetSwitching}
                C={C}
                styles={styles}
              />
            ))}
          </AnimatedHeightCard>
        )}

        <Text style={styles.footnote}>
          {isDefaultPreset
            ? "This preset can’t be edited. Create a new preset to customize your plates."
            : "Set how many plates you have access to. The calculator uses this to find the best combination."}
        </Text>
      </ScrollView>

      <ScreenTopShadow topInset={topPad} />

      {showAddPlateModal && (
        <AddPlateModalWeb
          unit={unit}
          onAdd={addPlate}
          onClose={() => setShowAddPlateModal(false)}
          C={C}
          styles={styles}
        />
      )}

      {showDeleteModal && (
        <DeletePresetModal
          presetName={activePreset.name}
          onConfirm={handleDeleteActivePreset}
          onClose={() => setShowDeleteModal(false)}
          styles={styles}
        />
      )}

      {showPresetPicker && (
        <PresetPickerModal
          presets={presets}
          activePresetId={activePreset.id}
          onSelect={handleSelectPreset}
          onCreateNew={promptCreatePreset}
          onClose={() => setShowPresetPicker(false)}
          C={C}
          styles={styles}
        />
      )}

      {showCreatePresetModal && (
        <NamePresetModal
          onSubmit={handleCreatePreset}
          onClose={() => setShowCreatePresetModal(false)}
          C={C}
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
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 20,
      paddingTop: 20,
      gap: 16,
    },
    header: {
      paddingHorizontal: 20,
      gap: 2,
      zIndex: 1,
    },
    headerFade: {
      height: 24,
      marginBottom: -24,
      zIndex: 1,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    titleSlot: {
      flex: 1,
      flexShrink: 1,
      minWidth: 0,
      justifyContent: "center",
    },
    heading: {
      fontSize: 34,
      fontFamily: "Inter_700Bold",
      color: C.text,
      letterSpacing: 0.37,
    },
    subheadingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    subheading: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
    },
    addButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    addButtonEnabledBg: {
      backgroundColor: C.accent,
      borderRadius: 18,
    },
    addButtonDisabledBg: {
      backgroundColor: C.glassBg,
      borderRadius: 18,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
    },
    addIconLayer: {
      alignItems: "center",
      justifyContent: "center",
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flexShrink: 0,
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
    },
    plateRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 13,
      gap: 12,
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
      textAlign: "center",
      paddingHorizontal: 24,
    },
    footnote: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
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
      minHeight: 44,
      justifyContent: "center",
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
      minHeight: 44,
      justifyContent: "center",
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
    presetList: {
      gap: 4,
    },
    presetRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: 4,
    },
    presetRowText: {
      fontSize: 16,
      fontFamily: "Inter_500Medium",
      color: C.text,
      flexShrink: 1,
    },
    presetRowTextSelected: {
      fontFamily: "Inter_600SemiBold",
      color: C.accent,
    },
    createPresetRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 44,
    },
    createPresetText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: C.accent,
    },
  });
}
