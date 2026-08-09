import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Dimensions,
} from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { ColorPalette } from "@/constants/colors";
import { useTheme } from "@/hooks/useTheme";
import { useBottomSheetAnimation } from "@/hooks/useBottomSheetAnimation";
import { BottomSheetBlurBackground } from "@/components/BottomSheetBlurBackground";
import { BottomSheetHost } from "@/components/BottomSheetHost";
import { estimatePlateRowSeparatorMarginLeft, PLATE_SELECTOR_ROW_INSET, PlateLabel } from "@/components/PlateLabel";
import { PlateEntry } from "@/lib/calculator";
import { SHEET_BOTTOM_OVERHANG } from "@/constants/layout";

const SCREEN_HEIGHT = Dimensions.get("window").height;

function PlateSelectorRow({
  plate,
  unit,
  color,
  selectable,
  isLast,
  onSelect,
  styles,
}: {
  plate: PlateEntry;
  unit: string;
  color: string;
  selectable: boolean;
  isLast: boolean;
  onSelect: (weight: number) => void;
  styles: ReturnType<typeof makeStyles>;
}) {
  const [separatorMarginLeft, setSeparatorMarginLeft] = useState(() =>
    estimatePlateRowSeparatorMarginLeft(plate.quantity),
  );

  useEffect(() => {
    setSeparatorMarginLeft(estimatePlateRowSeparatorMarginLeft(plate.quantity));
  }, [plate.quantity]);

  return (
    <>
      <Pressable
        style={({ pressed }) => [
          styles.plateRow,
          pressed && selectable && styles.plateRowPressed,
          !selectable && styles.plateRowDisabled,
        ]}
        onPress={() => onSelect(plate.weight)}
        disabled={!selectable}
        accessibilityRole="button"
        accessibilityLabel={`Add ${plate.weight} ${unit} plate`}
        accessibilityHint={`Adds one ${plate.weight} ${unit} plate per side`}
        accessibilityState={{ disabled: !selectable }}
      >
        <PlateLabel
          color={color}
          quantity={plate.quantity}
          dimmed={!selectable}
          rowInset={PLATE_SELECTOR_ROW_INSET}
          onSeparatorMarginLeft={setSeparatorMarginLeft}
        >
          <Text style={[styles.plateWeight, !selectable && styles.plateTextDisabled]}>
            {plate.weight}
          </Text>
          <Text style={[styles.plateUnit, !selectable && styles.plateTextDisabled]}>{unit}</Text>
        </PlateLabel>
        <Text
          style={[styles.quantity, !selectable && styles.plateTextDisabled]}
          accessibilityLabel={`${plate.quantity} remaining`}
        >
          {plate.quantity}
        </Text>
      </Pressable>
      {!isLast && <View style={[styles.separator, { marginLeft: separatorMarginLeft }]} />}
    </>
  );
}

interface Props {
  visible: boolean;
  onClose: () => void;
  plates: PlateEntry[];
  unit: string;
  colorMap: Record<number, string>;
  onSelect: (weight: number) => void;
  canSelectWeight?: (weight: number) => boolean;
}

export function PlateSelectorModal({
  visible,
  onClose,
  plates,
  unit,
  colorMap,
  onSelect,
  canSelectWeight,
}: Props) {
  const insets = useSafeAreaInsets();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const [displayPlates, setDisplayPlates] = useState<PlateEntry[]>([]);
  const [selectableWeights, setSelectableWeights] = useState<Set<number>>(() => new Set());
  const wasOpenRef = useRef(false);

  const { sheetVisible, overlayStyle, sheetStyle, panGesture, handleClose } =
    useBottomSheetAnimation(visible, onClose);

  useEffect(() => {
    if (visible && !wasOpenRef.current) {
      setDisplayPlates(plates.map((p) => ({ ...p })));
      setSelectableWeights(
        new Set(
          plates
            .filter((p) => !canSelectWeight || canSelectWeight(p.weight))
            .map((p) => p.weight),
        ),
      );
    }
    wasOpenRef.current = visible;
  }, [visible, plates, canSelectWeight]);

  const handleSelect = (weight: number) => {
    if (!selectableWeights.has(weight)) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelect(weight);
    onClose();
  };

  return (
    <BottomSheetHost visible={sheetVisible} onRequestClose={handleClose}>
        <Animated.View style={[styles.overlay, overlayStyle]} pointerEvents="box-none">
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        </Animated.View>

        <Animated.View style={[styles.sheetWrap, sheetStyle]} pointerEvents="box-none">
          <GestureDetector gesture={panGesture}>
            <View style={styles.sheet}>
              <BottomSheetBlurBackground />
              <View style={styles.handleContainer}>
                <View style={styles.handle} />
              </View>

              <View style={styles.section}>
                {displayPlates.length === 0 ? (
                  <Text style={styles.emptyText}>No plates left in your inventory</Text>
                ) : (
                  <View style={styles.listCard}>
                    <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
                      {displayPlates.map((plate, i) => (
                        <PlateSelectorRow
                          key={plate.weight}
                          plate={plate}
                          unit={unit}
                          color={colorMap[plate.weight] ?? "#64748B"}
                          selectable={selectableWeights.has(plate.weight)}
                          isLast={i === displayPlates.length - 1}
                          onSelect={handleSelect}
                          styles={styles}
                        />
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>

              <View style={{ height: Math.max(0, insets.bottom - 40) + SHEET_BOTTOM_OVERHANG }} />
            </View>
          </GestureDetector>
        </Animated.View>
    </BottomSheetHost>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    modalRoot: {
      flex: 1,
    },
    overlay: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    sheetWrap: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: -SHEET_BOTTOM_OVERHANG,
    },
    sheet: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: 0,
      borderColor: C.glassBorder,
      backgroundColor: "transparent",
    },
    handleContainer: {
      alignItems: "center",
      paddingTop: 12,
      paddingBottom: 12,
    },
    handle: {
      width: 36,
      height: 5,
      borderRadius: 3,
      backgroundColor: C.systemFill,
    },
    section: {
      paddingHorizontal: 20,
      paddingBottom: 8,
    },
    emptyText: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
      lineHeight: 20,
      textAlign: "center",
      paddingVertical: 12,
    },
    listCard: {
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
      backgroundColor: C.glassBg,
      maxHeight: SCREEN_HEIGHT * 0.45,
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
    plateRowPressed: {
      opacity: 0.7,
    },
    plateRowDisabled: {
      opacity: 0.45,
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
    plateTextDisabled: {
      color: C.textTertiary,
    },
    quantity: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: C.text,
      minWidth: 28,
      textAlign: "center",
    },
  });
}
