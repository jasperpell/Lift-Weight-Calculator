import React from "react";
import { StyleSheet } from "react-native";
import Animated, { ZoomIn, ZoomOut } from "react-native-reanimated";

import { plateRowLayoutTransition } from "@/components/plateRowAnimation";

export const PLATE_DOT_SIZE = 14;
export const PLATE_DOT_GAP = 8;

export function dotsContainerWidth(dotCount: number): number {
  if (dotCount <= 0) return 0;
  return dotCount * PLATE_DOT_SIZE + (dotCount - 1) * PLATE_DOT_GAP;
}

export function maxDotsForWidth(availableWidth: number): number {
  if (availableWidth < PLATE_DOT_SIZE) return 0;
  return Math.floor((availableWidth + PLATE_DOT_GAP) / (PLATE_DOT_SIZE + PLATE_DOT_GAP));
}

interface Props {
  color: string;
  quantity: number;
  dimmed?: boolean;
  maxDots?: number;
  onLayout?: (width: number) => void;
}

export function PlateColorDots({ color, quantity, dimmed, maxDots, onLayout }: Props) {
  const pairCount = Math.max(0, Math.floor(quantity / 2));
  const visibleCount =
    maxDots !== undefined ? Math.min(pairCount, Math.max(0, maxDots)) : pairCount;

  return (
    <Animated.View
      style={styles.container}
      layout={plateRowLayoutTransition}
      onLayout={(e) => onLayout?.(e.nativeEvent.layout.width)}
      accessibilityLabel={pairCount === 1 ? "1 pair" : `${pairCount} pairs`}
    >
      {Array.from({ length: visibleCount }, (_, i) => (
        <Animated.View
          key={i}
          entering={ZoomIn.duration(200)}
          exiting={ZoomOut.duration(160)}
          layout={plateRowLayoutTransition}
          style={[
            styles.dot,
            { backgroundColor: color },
            dimmed && styles.dotDimmed,
          ]}
        />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    flexShrink: 0,
    gap: PLATE_DOT_GAP,
    alignItems: "center",
  },
  dot: {
    width: PLATE_DOT_SIZE,
    height: PLATE_DOT_SIZE,
    borderRadius: PLATE_DOT_SIZE / 2,
  },
  dotDimmed: {
    opacity: 0.45,
  },
});
