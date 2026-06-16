import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme } from "@/hooks/useTheme";

/** Matches the gap between safe area and screen title on PR and inventory. */
const TITLE_TOP_GAP = 20;

interface ScreenTopShadowProps {
  topInset: number;
}

/** Fixed top scrim that fades out just above the screen title. */
export function ScreenTopShadow({ topInset }: ScreenTopShadowProps) {
  const C = useTheme();
  const height = topInset + TITLE_TOP_GAP;

  const colors = C.isDark
    ? (["rgba(0, 0, 0, 0.92)", "rgba(0, 0, 0, 0.55)", "transparent"] as const)
    : (["rgba(0, 0, 0, 0.62)", "rgba(0, 0, 0, 0.28)", "transparent"] as const);

  return (
    <View style={[styles.container, { height }]} pointerEvents="none">
      <LinearGradient
        colors={[...colors]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
});
