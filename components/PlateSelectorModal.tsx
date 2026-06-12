import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Platform,
  ScrollView,
  Animated,
  PanResponder,
  Dimensions,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { ColorPalette } from "@/constants/colors";
import { useTheme } from "@/hooks/useTheme";
import { estimatePlateRowSeparatorMarginLeft, PLATE_SELECTOR_ROW_INSET, PlateLabel } from "@/components/PlateLabel";
import { PlateEntry } from "@/lib/calculator";

const SCREEN_HEIGHT = Dimensions.get("window").height;
const SHEET_BOTTOM_OVERHANG = 48;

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
  const [sheetVisible, setSheetVisible] = useState(false);
  const [displayPlates, setDisplayPlates] = useState<PlateEntry[]>([]);
  const [selectableWeights, setSelectableWeights] = useState<Set<number>>(() => new Set());
  const wasOpenRef = useRef(false);

  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const skipOnCloseRef = useRef(false);

  const animateCloseRef = useRef(() => {
    Animated.parallel([
      Animated.timing(overlayOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: SCREEN_HEIGHT, duration: 250, useNativeDriver: true }),
    ]).start(() => {
      setSheetVisible(false);
      translateY.setValue(SCREEN_HEIGHT);
      overlayOpacity.setValue(0);
      if (!skipOnCloseRef.current) {
        onCloseRef.current();
      }
      skipOnCloseRef.current = false;
    });
  });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, { dy, dx }) =>
        dy > 8 && Math.abs(dy) > Math.abs(dx) * 1.5,
      onMoveShouldSetPanResponderCapture: (_, { dy, dx }) =>
        dy > 8 && Math.abs(dy) > Math.abs(dx) * 1.5,
      onPanResponderMove: (_, { dy }) => {
        if (dy > 0) {
          translateY.setValue(dy);
          overlayOpacity.setValue(Math.max(0, 1 - dy / 300));
        }
      },
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > 120 || vy > 0.5) {
          animateCloseRef.current();
        } else {
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              damping: 20,
              stiffness: 200,
            }),
            Animated.timing(overlayOpacity, {
              toValue: 1,
              duration: 150,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
    }),
  ).current;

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

    if (visible) {
      setSheetVisible(true);
      translateY.setValue(SCREEN_HEIGHT);
      overlayOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(overlayOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true, damping: 22, stiffness: 200 }),
      ]).start();
    } else if (sheetVisible) {
      skipOnCloseRef.current = true;
      animateCloseRef.current();
    }
  }, [visible, sheetVisible, translateY, overlayOpacity, plates, canSelectWeight]);

  const handleClose = animateCloseRef.current;

  const handleSelect = (weight: number) => {
    if (!selectableWeights.has(weight)) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelect(weight);
    onClose();
  };

  return (
    <Modal visible={sheetVisible} transparent animationType="none" onRequestClose={handleClose}>
      <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]} pointerEvents="box-none">
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
      </Animated.View>

      <Animated.View
        style={[styles.sheetWrap, { transform: [{ translateY }] }]}
        pointerEvents="box-none"
      >
        <View style={styles.sheet} {...panResponder.panHandlers}>
          {Platform.OS === "ios" && (
            <BlurView intensity={100} tint={C.blurTintRegular} style={StyleSheet.absoluteFill} />
          )}
          <View style={[StyleSheet.absoluteFill, styles.sheetBg]} />

          <View style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>

          <View style={styles.section}>
            {displayPlates.length === 0 ? (
              <Text style={styles.emptyText}>No plates left in your inventory</Text>
            ) : (
              <View style={styles.listCard}>
                {Platform.OS === "ios" && (
                  <BlurView intensity={50} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, styles.listCardOverlay]} />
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

          <View style={{ height: insets.bottom + 16 + SHEET_BOTTOM_OVERHANG }} />
        </View>
      </Animated.View>
    </Modal>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFillObject,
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
      backgroundColor: Platform.OS !== "ios" ? C.card : "transparent",
    },
    sheetBg: {
      backgroundColor:
        Platform.OS !== "ios" ? C.card : C.isDark ? "rgba(0, 0, 0, 0.62)" : "rgba(255, 255, 255, 0.62)",
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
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
      backgroundColor: Platform.OS !== "ios" ? C.glassBg : "transparent",
      maxHeight: SCREEN_HEIGHT * 0.45,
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
