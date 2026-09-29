import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text as RNText, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  Group,
  Host,
  Menu,
  Button,
  Divider,
  RNHostView,
} from "@expo/ui/swift-ui";
import { contentTransition } from "@expo/ui/swift-ui/modifiers";

import { ColorPalette } from "@/constants/colors";
import { InventoryPreset } from "@/lib/storage-state";

export const CREATE_PRESET_MENU_LABEL = "Create New Preset…";

const PRESSED_STYLE = { opacity: 0.7 } as const;

type TitleStyleProps = {
  C: ColorPalette;
  headingStyle: object;
};

function PresetTitleLabel({
  name,
  C,
  headingStyle,
  accessible = true,
}: TitleStyleProps & { name: string; accessible?: boolean }) {
  return (
    <View
      style={styles.titleRow}
      accessible={accessible}
      accessibilityLabel={accessible ? `${name}, Inventory preset` : undefined}
      accessibilityHint={accessible ? "Shows preset options" : undefined}
    >
      <RNText style={[headingStyle, styles.headingText]} numberOfLines={1}>
        {name}
      </RNText>
      <View style={styles.chevrons} importantForAccessibility="no-hide-descendants">
        <Ionicons name="chevron-up" size={16} color={C.textSecondary} style={styles.chevronUp} />
        <Ionicons name="chevron-down" size={16} color={C.textSecondary} style={styles.chevronDown} />
      </View>
    </View>
  );
}

type MeasuredTitle = { key: string; name: string };

/**
 * iOS keeps a menu label at the width it had when the menu opened, then snaps
 * to the new title after the close animation. Switching onto a shorter name
 * such as "Default" makes that snap jerk the title and chevron. Measuring
 * every preset and locking the label to the widest one keeps the frame still.
 */
function useWidestTitle(labels: MeasuredTitle[]) {
  const widths = useRef(new Map<string, number>());
  const [footprint, setFootprint] = useState(0);

  const onWidth = useCallback((key: string, width: number) => {
    const next = Math.ceil(width);
    if (widths.current.get(key) === next) return;
    widths.current.set(key, next);
    const max = Math.max(...widths.current.values());
    setFootprint((prev) => (prev === max ? prev : max));
  }, []);

  useEffect(() => {
    const valid = new Set(labels.map((label) => label.key));
    let removed = false;
    for (const key of widths.current.keys()) {
      if (!valid.has(key)) {
        widths.current.delete(key);
        removed = true;
      }
    }
    if (!removed) return;
    const max = widths.current.size > 0 ? Math.max(...widths.current.values()) : 0;
    setFootprint(max);
  }, [labels]);

  return { footprint, onWidth };
}

/**
 * Invisible copy drives intrinsic width (Host/Menu alone truncates early).
 * Visible Pressable inside the Menu label provides the shared 0.7 press dim.
 */
export function InventoryPresetMenuIOS({
  presets,
  activePresetId,
  activePresetName,
  onSelect,
  onCreateNew,
  C,
  headingStyle,
}: TitleStyleProps & {
  presets: InventoryPreset[];
  activePresetId: string;
  activePresetName: string;
  onSelect: (id: string) => void;
  onCreateNew: () => void;
}) {
  const measuredTitles = useMemo(() => {
    const seen = new Set<string>();
    const labels: MeasuredTitle[] = [];
    for (const preset of presets) {
      if (seen.has(preset.name)) continue;
      seen.add(preset.name);
      labels.push({ key: preset.id, name: preset.name });
    }
    if (!seen.has(activePresetName)) {
      labels.push({ key: "active", name: activePresetName });
    }
    return labels;
  }, [presets, activePresetName]);
  const { footprint, onWidth } = useWidestTitle(measuredTitles);

  return (
    <View style={[styles.wrap, footprint > 0 && { width: footprint }]}>
      <View
        style={styles.measure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {measuredTitles.map((label) => (
          <View
            key={label.key}
            onLayout={(event) => onWidth(label.key, event.nativeEvent.layout.width)}
          >
            <PresetTitleLabel
              name={label.name}
              C={C}
              headingStyle={headingStyle}
              accessible={false}
            />
          </View>
        ))}
      </View>
      <View
        style={styles.sizer}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
      >
        <PresetTitleLabel
          name={activePresetName}
          C={C}
          headingStyle={headingStyle}
          accessible={false}
        />
      </View>
      <Host style={styles.menuHost} matchContents={false}>
        <Menu
          label={
            <Group modifiers={[contentTransition("identity")]}>
              <RNHostView>
                <Pressable
                  style={({ pressed }) => [styles.menuLabel, pressed && PRESSED_STYLE]}
                >
                  <PresetTitleLabel
                    name={activePresetName}
                    C={C}
                    headingStyle={headingStyle}
                  />
                </Pressable>
              </RNHostView>
            </Group>
          }
        >
          {presets.map((preset) => (
            <Button
              key={preset.id}
              label={preset.name}
              systemImage={preset.id === activePresetId ? "checkmark" : undefined}
              onPress={() => onSelect(preset.id)}
            />
          ))}
          <Divider />
          <Button
            label={CREATE_PRESET_MENU_LABEL}
            systemImage="plus"
            onPress={onCreateNew}
          />
        </Menu>
      </Host>
    </View>
  );
}

export function InventoryPresetTitleButton({
  activePresetName,
  onPress,
  C,
  headingStyle,
}: TitleStyleProps & {
  activePresetName: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${activePresetName}, Inventory preset`}
      accessibilityHint="Shows preset options"
      style={({ pressed }) => [styles.wrap, pressed && PRESSED_STYLE]}
    >
      <PresetTitleLabel
        name={activePresetName}
        C={C}
        headingStyle={headingStyle}
        accessible={false}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: "flex-start",
    maxWidth: "100%",
  },
  measure: {
    position: "absolute",
    opacity: 0,
    left: 0,
    top: 0,
    // Wide enough that no title is ever clamped while measuring; otherwise the
    // widest width is capped at the current (possibly short) wrapper width.
    width: 2000,
    alignItems: "flex-start",
  },
  sizer: {
    opacity: 0,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: "100%",
  },
  headingText: {
    flexShrink: 1,
  },
  menuHost: {
    ...StyleSheet.absoluteFill,
  },
  menuLabel: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
  },
  chevrons: {
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
    flexShrink: 0,
  },
  chevronUp: {
    marginBottom: -4,
  },
  chevronDown: {
    marginTop: -4,
  },
});
