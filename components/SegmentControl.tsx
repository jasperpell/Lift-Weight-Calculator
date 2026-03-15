import React from "react";
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { BlurView } from "expo-blur";
import { GlassView, GlassContainer, isLiquidGlassAvailable } from "expo-glass-effect";
import * as Haptics from "expo-haptics";
import { Colors } from "@/constants/colors";

export function SegmentControl({
  options,
  selected,
  onSelect,
}: {
  options: { label: string; value: string }[];
  selected: string;
  onSelect: (v: string) => void;
}) {
  if (isLiquidGlassAvailable()) {
    return (
      <GlassContainer style={styles.nativeWrapper} spacing={4}>
        <View style={styles.container}>
          {options.map((opt) => {
            const isSelected = selected === opt.value;
            return (
              <Pressable
                key={opt.value}
                style={styles.item}
                onPress={() => {
                  Haptics.selectionAsync();
                  onSelect(opt.value);
                }}
              >
                {isSelected && (
                  <GlassView
                    style={[StyleSheet.absoluteFill, styles.nativeSelectedPill]}
                    isInteractive
                  />
                )}
                <Text style={[styles.text, isSelected && styles.selectedText]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassContainer>
    );
  }

  return (
    <View style={styles.wrapper}>
      {Platform.OS === "ios" && (
        <BlurView
          intensity={40}
          tint="systemUltraThinMaterialDark"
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
            >
              {isSelected && Platform.OS === "ios" && (
                <BlurView
                  intensity={60}
                  tint="systemThinMaterialDark"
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

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: Colors.glassBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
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
    borderColor: Colors.glassBorderStrong,
  },
  selectedOverlay: {
    backgroundColor: Colors.glassHighlight,
    borderRadius: 8,
  },
  nativeWrapper: {
    // Capsule-shaped glass trough for iOS 26+ Liquid Glass
    borderRadius: 14,
    overflow: "hidden",
  },
  nativeSelectedPill: {
    // container has padding: 3, so inner radius = 14 - 3 = 11
    borderRadius: 11,
  },
  text: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  selectedText: {
    color: Colors.text,
  },
});
