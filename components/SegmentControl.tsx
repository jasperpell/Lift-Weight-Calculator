import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { GlassContainer, GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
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
  const handlePress = (value: string) => {
    Haptics.selectionAsync();
    onSelect(value);
  };

  if (isLiquidGlassAvailable()) {
    return (
      <GlassContainer style={styles.glassContainer}>
        {options.map((opt) => (
          <Pressable
            key={opt.value}
            style={styles.glassItemPressable}
            onPress={() => handlePress(opt.value)}
          >
            <GlassView
              isInteractive
              glassEffectStyle={selected === opt.value ? "regular" : "clear"}
              style={styles.glassItem}
            >
              <Text style={[styles.glassText, selected === opt.value && styles.glassSelectedText]}>
                {opt.label}
              </Text>
            </GlassView>
          </Pressable>
        ))}
      </GlassContainer>
    );
  }

  return (
    <View style={styles.container}>
      {options.map((opt) => (
        <Pressable
          key={opt.value}
          style={[styles.item, selected === opt.value && styles.selected]}
          onPress={() => handlePress(opt.value)}
        >
          <Text style={[styles.text, selected === opt.value && styles.selectedText]}>
            {opt.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    backgroundColor: "rgba(118, 118, 128, 0.24)",
    borderRadius: 9,
    padding: 2,
  },
  item: {
    flex: 1,
    paddingVertical: 7,
    alignItems: "center",
    borderRadius: 7,
  },
  selected: {
    backgroundColor: Colors.surface,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 2,
  },
  text: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  selectedText: {
    color: Colors.text,
  },

  // Liquid glass styles (iOS 26+)
  glassContainer: {
    flexDirection: "row",
    borderRadius: 9,
    gap: 2,
  },
  glassItemPressable: {
    flex: 1,
  },
  glassItem: {
    flex: 1,
    paddingVertical: 7,
    alignItems: "center",
    borderRadius: 7,
  },
  glassText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  glassSelectedText: {
    color: Colors.text,
  },
});
