import React, { useEffect, useRef, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Animated,
  Keyboard,
  PanResponder,
  Platform,
  Dimensions,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ColorPalette } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";
import { PRAlgorithm } from "@/lib/calculator";

interface Props {
  visible: boolean;
  onClose: () => void;
}

const SCREEN_HEIGHT = Dimensions.get("window").height;

const ALGORITHM_INFO: {
  value: PRAlgorithm;
  label: string;
  formula: string;
}[] = [
  { value: "epley", label: "Epley", formula: "w × (1 + r/30)" },
  { value: "brzycki", label: "Brzycki", formula: "w × 36 / (37 − r)" },
  { value: "lombardi", label: "Lombardi", formula: "w × r^0.10" },
];

export function PRSettingsBottomSheet({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { prAlgorithms, setPrAlgorithms } = useCalculator();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);
  const [sheetVisible, setSheetVisible] = useState(false);

  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const skipOnCloseRef = useRef(false);

  const animateCloseRef = useRef(() => {
    Keyboard.dismiss();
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
    })
  ).current;

  useEffect(() => {
    if (visible) {
      setSheetVisible(true);
      Animated.parallel([
        Animated.timing(overlayOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          damping: 20,
          stiffness: 180,
        }),
      ]).start();
    } else if (sheetVisible) {
      animateCloseRef.current();
    }
  }, [visible]);

  const toggleAlgorithm = (alg: PRAlgorithm) => {
    Haptics.selectionAsync();
    if (prAlgorithms.includes(alg)) {
      if (prAlgorithms.length === 1) return;
      setPrAlgorithms(prAlgorithms.filter((a) => a !== alg));
    } else {
      setPrAlgorithms([...prAlgorithms, alg] as PRAlgorithm[]);
    }
  };

  if (!sheetVisible) return null;

  return (
    <Modal transparent visible={sheetVisible} animationType="none" onRequestClose={() => animateCloseRef.current()}>
      <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => animateCloseRef.current()} />
      </Animated.View>

      <Animated.View
        style={[styles.sheet, { transform: [{ translateY }], paddingBottom: insets.bottom + 16 }]}
      >
        {Platform.OS === "ios" && (
          <BlurView intensity={80} tint={C.blurTintRegular} style={StyleSheet.absoluteFill} />
        )}
        <View style={[StyleSheet.absoluteFill, styles.sheetBg]} />

        <View style={styles.handleArea} {...panResponder.panHandlers}>
          <View style={styles.handle} />
        </View>

        <View style={styles.header}>
          <Text style={styles.title}>PR Settings</Text>
          <Pressable
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.6 }]}
            onPress={() => animateCloseRef.current()}
            accessibilityRole="button"
            accessibilityLabel="Close settings"
          >
            <Ionicons name="close" size={18} color={C.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ALGORITHMS</Text>
          <Text style={styles.sectionSubtitle}>
            The estimated 1RM is the average of the selected algorithms.
            At least one must remain active.
          </Text>
          {ALGORITHM_INFO.map((info) => {
            const isSelected = prAlgorithms.includes(info.value);
            const isDisabled = isSelected && prAlgorithms.length === 1;
            return (
              <Pressable
                key={info.value}
                style={({ pressed }) => [
                  styles.algorithmRow,
                  pressed && !isDisabled && { opacity: 0.7 },
                ]}
                onPress={() => toggleAlgorithm(info.value)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected, disabled: isDisabled }}
                accessibilityLabel={`${info.label} algorithm`}
              >
                <View style={styles.algorithmInfo}>
                  <Text style={styles.algorithmLabel}>{info.label}</Text>
                  <Text style={styles.algorithmFormula}>{info.formula}</Text>
                </View>
                <View
                  style={[
                    styles.checkbox,
                    isSelected && styles.checkboxSelected,
                    isDisabled && styles.checkboxDisabled,
                  ]}
                >
                  {isSelected && (
                    <Ionicons name="checkmark" size={14} color="#fff" />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Animated.View>
    </Modal>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.45)",
    },
    sheet: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      overflow: "hidden",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
    },
    sheetBg: {
      backgroundColor: Platform.OS === "ios" ? "transparent" : C.card,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
    },
    handleArea: {
      paddingTop: 12,
      paddingBottom: 8,
      alignItems: "center",
    },
    handle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: C.textTertiary,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingBottom: 16,
    },
    title: {
      fontSize: 20,
      fontFamily: "Inter_700Bold",
      color: C.text,
    },
    closeBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: C.glassBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
    },
    section: {
      paddingHorizontal: 20,
      gap: 10,
    },
    sectionTitle: {
      fontSize: 12,
      fontFamily: "Inter_600SemiBold",
      color: C.textTertiary,
      letterSpacing: 0.8,
    },
    sectionSubtitle: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
      lineHeight: 18,
      marginBottom: 4,
    },
    algorithmRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: 12,
      backgroundColor: C.glassBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
    },
    algorithmInfo: {
      gap: 3,
    },
    algorithmLabel: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: C.text,
    },
    algorithmFormula: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: C.textSecondary,
    },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: C.border,
      alignItems: "center",
      justifyContent: "center",
    },
    checkboxSelected: {
      backgroundColor: C.accent,
      borderColor: C.accent,
    },
    checkboxDisabled: {
      opacity: 0.4,
    },
  });
}
