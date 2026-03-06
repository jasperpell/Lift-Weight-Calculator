import React from "react";
import { View, Text, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { Colors } from "@/constants/colors";
import { LiquidGlassButton } from "@/components/LiquidGlassButton";

export function SegmentControl({
  options,
  selected,
  onSelect,
}: {
  options: { label: string; value: string }[];
  selected: string;
  onSelect: (v: string) => void;
}) {
  return (
    <View style={styles.container}>
      {options.map((opt) => (
        <LiquidGlassButton
          key={opt.value}
          style={[styles.item, selected === opt.value && styles.selected]}
          onPress={() => {
            Haptics.selectionAsync();
            onSelect(opt.value);
          }}
        >
          <Text style={[styles.text, selected === opt.value && styles.selectedText]}>
            {opt.label}
          </Text>
        </LiquidGlassButton>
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
});
