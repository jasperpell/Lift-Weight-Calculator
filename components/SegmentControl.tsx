import React, { useMemo } from "react";
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { ColorPalette } from "@/constants/colors";
import { useTheme } from "@/hooks/useTheme";

export function SegmentControl({
  options,
  selected,
  onSelect,
}: {
  options: { label: string; value: string }[];
  selected: string;
  onSelect: (v: string) => void;
}) {
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);

  return (
    <View style={styles.wrapper}>
      {Platform.OS === "ios" && (
        <BlurView
          intensity={40}
          tint={C.blurTintUltraThin}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={styles.container}>
        {options.map((opt) => {
          const isSelected = selected === opt.value;
          return (
            <Pressable
              key={opt.value}
              style={[styles.item, isSelected && styles.selected]}
              onPress={() => {
                Haptics.selectionAsync();
                onSelect(opt.value);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={opt.label}
            >
              {isSelected && Platform.OS === "ios" && (
                <BlurView
                  intensity={60}
                  tint={C.blurTintThin}
                  style={StyleSheet.absoluteFill}
                />
              )}
              {isSelected && (
                <View style={[StyleSheet.absoluteFill, styles.selectedOverlay]} />
              )}
              <Text style={[styles.text, isSelected && styles.selectedText]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    wrapper: {
      borderRadius: 10,
      overflow: "hidden",
      backgroundColor: C.glassBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorder,
    },
    container: {
      flexDirection: "row",
      padding: 3,
    },
    item: {
      flex: 1,
      paddingVertical: 7,
      alignItems: "center",
      borderRadius: 8,
      overflow: "hidden",
    },
    selected: {
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 3,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.glassBorderStrong,
    },
    selectedOverlay: {
      backgroundColor: C.glassHighlight,
      borderRadius: 8,
    },
    text: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
    },
    selectedText: {
      color: C.accent,
    },
  });
}
