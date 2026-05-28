import React, { useMemo } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import Constants from "expo-constants";

import { ColorPalette } from "@/constants/colors";
import { useTheme } from "@/hooks/useTheme";

export default function AboutScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const C = useTheme();
  const styles = useMemo(() => makeStyles(C), [C]);

  const appVersion =
    Constants.expoConfig?.version ?? Constants.manifest?.version ?? "unknown";
  const extra = Constants.expoConfig?.extra as { lastUpdated?: string } | undefined;
  const lastUpdated = extra?.lastUpdated ?? "unknown";

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient
        colors={[C.gradientTop, C.gradientMid, C.gradientBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.headerRow}>
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color={C.text} />
          </Pressable>
          <Text style={styles.title}>About</Text>
          <View style={styles.backButtonSpacer} />
        </View>

        <View style={styles.card}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Version</Text>
            <Text style={styles.infoValue}>{appVersion}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Last updated</Text>
            <Text style={styles.infoValue}>{lastUpdated}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function makeStyles(C: ColorPalette) {
  return StyleSheet.create({
    root: {
      flex: 1,
    },
    content: {
      flex: 1,
      paddingHorizontal: 20,
      gap: 24,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: C.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.borderLight,
    },
    backButtonSpacer: {
      width: 36,
      height: 36,
    },
    title: {
      fontSize: 20,
      fontWeight: "600",
      color: C.text,
    },
    card: {
      borderRadius: 18,
      backgroundColor: C.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: C.border,
      paddingHorizontal: 18,
      paddingVertical: 10,
      gap: 12,
    },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 8,
    },
    infoLabel: {
      color: C.textSecondary,
      fontSize: 14,
      fontWeight: "500",
    },
    infoValue: {
      color: C.text,
      fontSize: 15,
      fontWeight: "600",
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: C.borderLight,
    },
  });
}
