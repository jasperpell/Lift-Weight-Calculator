import React, { useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated from "react-native-reanimated";

import { dotsContainerWidth, maxDotsForWidth, PlateColorDots } from "@/components/PlateColorDots";
import { plateRowLayoutTransition } from "@/components/plateRowAnimation";

export const PLATE_LABEL_GAP = 10;
export const PLATE_ROW_HORIZONTAL_PADDING = 16;
const ESTIMATED_TEXT_WIDTH = 52;

/** Space outside plateLabel: list padding, row padding, row gap, and trailing controls. */
export const INVENTORY_ROW_INSET = 40 + 32 + 12 + 108;
export const PLATE_SELECTOR_ROW_INSET = 40 + 32 + 12 + 28;

export function plateRowSeparatorMarginLeft(
  dotsWidth: number,
  rowPadding = PLATE_ROW_HORIZONTAL_PADDING,
): number {
  return rowPadding + dotsWidth + PLATE_LABEL_GAP;
}

export function estimatePlateRowSeparatorMarginLeft(
  quantity: number,
  rowPadding = PLATE_ROW_HORIZONTAL_PADDING,
): number {
  const pairCount = Math.max(0, Math.floor(quantity / 2));
  return plateRowSeparatorMarginLeft(dotsContainerWidth(pairCount), rowPadding);
}

interface Props {
  color: string;
  quantity: number;
  dimmed?: boolean;
  rowInset: number;
  rowPadding?: number;
  onSeparatorMarginLeft?: (marginLeft: number) => void;
  children: React.ReactNode;
}

export function PlateLabel({
  color,
  quantity,
  dimmed,
  rowInset,
  rowPadding = PLATE_ROW_HORIZONTAL_PADDING,
  onSeparatorMarginLeft,
  children,
}: Props) {
  const [labelWidth, setLabelWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const { width: windowWidth } = useWindowDimensions();

  const maxDots = useMemo(() => {
    const available =
      labelWidth > 0 && textWidth > 0
        ? labelWidth - textWidth - PLATE_LABEL_GAP
        : windowWidth - rowInset - ESTIMATED_TEXT_WIDTH - PLATE_LABEL_GAP;
    return maxDotsForWidth(available);
  }, [labelWidth, textWidth, windowWidth, rowInset]);

  return (
    <Animated.View
      style={styles.plateLabel}
      layout={plateRowLayoutTransition}
      onLayout={(e) => setLabelWidth(e.nativeEvent.layout.width)}
    >
      <PlateColorDots
        color={color}
        quantity={quantity}
        dimmed={dimmed}
        maxDots={maxDots}
        onLayout={(dotsWidth) =>
          onSeparatorMarginLeft?.(plateRowSeparatorMarginLeft(dotsWidth, rowPadding))
        }
      />
      <Animated.View
        style={styles.plateInfo}
        layout={plateRowLayoutTransition}
        onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  plateLabel: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: PLATE_LABEL_GAP,
    minWidth: 0,
  },
  plateInfo: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 3,
    flexShrink: 0,
  },
});
