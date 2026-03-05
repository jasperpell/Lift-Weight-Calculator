import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  Switch,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { router } from "expo-router";

import { Colors } from "@/constants/colors";
import { useCalculator } from "@/context/calculator-context";
import {
  BAR_PRESETS_KG,
  BAR_PRESETS_LB,
  LIFT_PRESETS_KG,
  LIFT_PRESETS_LB,
} from "@/lib/calculator";

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

function BarPresetCard({
  name,
  weight,
  unit,
  active,
  onPress,
  index,
}: {
  name: string;
  weight: number;
  unit: string;
  active: boolean;
  onPress: () => void;
  index: number;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(index * 50).duration(300).springify()}>
      <Pressable
        style={[styles.barCard, active && styles.barCardActive]}
        onPress={() => {
          Haptics.selectionAsync();
          onPress();
        }}
      >
        <View style={styles.barCardLeft}>
          <View style={[styles.barbellIcon, active && styles.barbellIconActive]}>
            <Ionicons name="barbell-outline" size={20} color={active ? "#fff" : Colors.textSecondary} />
          </View>
          <View>
            <Text style={[styles.barCardName, active && styles.activeText]}>{name}</Text>
            <Text style={styles.barCardWeight}>{weight}{unit}</Text>
          </View>
        </View>
        {active && (
          <Ionicons name="checkmark-circle" size={22} color={Colors.accent} />
        )}
      </Pressable>
    </Animated.View>
  );
}

function LiftCard({
  liftName,
  targets,
  unit,
  currentTarget,
  onSelect,
  index,
}: {
  liftName: string;
  targets: number[];
  unit: string;
  currentTarget: number;
  onSelect: (t: number) => void;
  index: number;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(200 + index * 60).duration(300).springify()} style={styles.liftCard}>
      <Text style={styles.liftName}>{liftName}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -4 }} contentContainerStyle={{ paddingHorizontal: 4, gap: 6 }}>
        {targets.map((t) => {
          const active = currentTarget === t;
          return (
            <Pressable
              key={t}
              style={[styles.targetChip, active && styles.targetChipActive]}
              onPress={() => {
                Haptics.selectionAsync();
                onSelect(t);
              }}
            >
              <Text style={[styles.targetChipText, active && styles.targetChipTextActive]}>
                {t}{unit}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
}

export default function PresetsScreen() {
  const insets = useSafeAreaInsets();
  const { unit, setUnit, barWeight, setBarWeight, setTargetInput, setInputMode, effectiveTarget } = useCalculator();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 90;

  const barPresets = unit === "kg" ? BAR_PRESETS_KG : BAR_PRESETS_LB;
  const liftPresets = unit === "kg" ? LIFT_PRESETS_KG : LIFT_PRESETS_LB;

  const handleSelectTarget = (t: number) => {
    setInputMode("total");
    setTargetInput(t.toString());
    router.push("/(tabs)");
  };

  return (
    <View style={[styles.root, { backgroundColor: Colors.background }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingTop: topPad + 16, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <Text style={styles.heading}>Presets</Text>
          <Text style={styles.subheading}>Quick-select bars and lift targets</Text>
        </View>

        <View style={styles.unitRow}>
          <Text style={styles.unitLabel}>Unit: {unit === "kg" ? "Kilograms" : "Pounds"}</Text>
          <Pressable
            style={styles.unitToggle}
            onPress={() => {
              Haptics.selectionAsync();
              setUnit(unit === "kg" ? "lb" : "kg");
            }}
          >
            <Text style={styles.unitToggleText}>Switch to {unit === "kg" ? "lb" : "kg"}</Text>
            <Ionicons name="swap-horizontal" size={16} color={Colors.accent} />
          </Pressable>
        </View>

        <SectionHeader title="Bar presets" />
        <View style={styles.barGrid}>
          {barPresets.map((preset, i) => (
            <BarPresetCard
              key={preset.name}
              name={preset.name}
              weight={preset.weight}
              unit={unit}
              active={barWeight === preset.weight}
              onPress={() => setBarWeight(preset.weight)}
              index={i}
            />
          ))}
        </View>

        <SectionHeader title="Lift targets" />
        <Text style={styles.liftHint}>Tap a weight to set it as your target on the calculator</Text>
        <View style={styles.liftList}>
          {liftPresets.map((lift, i) => (
            <LiftCard
              key={lift.name}
              liftName={lift.name}
              targets={lift.targets}
              unit={unit}
              currentTarget={effectiveTarget}
              onSelect={handleSelectTarget}
              index={i}
            />
          ))}
        </View>

        <Animated.View entering={FadeInDown.delay(600).duration(300).springify()} style={styles.tipsCard}>
          <View style={styles.tipsHeader}>
            <Ionicons name="bulb-outline" size={18} color={Colors.warning} />
            <Text style={styles.tipsTitle}>Tips</Text>
          </View>
          <View style={styles.tipsList}>
            {[
              "Plates are loaded symmetrically — per-side weight must match exactly",
              "Inventory quantities represent plates per side",
              "Switch unit system to get presets for kg or lb",
              "Bar weight is not included in the per-side weight input",
            ].map((tip, i) => (
              <View key={i} style={styles.tipRow}>
                <View style={styles.tipDot} />
                <Text style={styles.tipText}>{tip}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 16,
    gap: 14,
  },
  heading: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.5,
  },
  subheading: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  unitRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  unitLabel: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  unitToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.accentDim,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  unitToggleText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.accent,
  },
  sectionHeader: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 6,
    marginBottom: -4,
  },
  barGrid: {
    gap: 8,
  },
  barCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  barCardActive: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentDim,
  },
  barCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  barbellIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  barbellIconActive: {
    backgroundColor: Colors.accent,
  },
  barCardName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  activeText: {
    color: Colors.accent,
  },
  barCardWeight: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 1,
  },
  liftHint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    marginTop: -6,
    marginBottom: 2,
  },
  liftList: {
    gap: 8,
  },
  liftCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
  },
  liftName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  targetChip: {
    backgroundColor: Colors.surface,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  targetChipActive: {
    backgroundColor: Colors.accentDim,
    borderColor: Colors.accent,
  },
  targetChipText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  targetChipTextActive: {
    color: Colors.accent,
  },
  tipsCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 12,
    marginTop: 6,
  },
  tipsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tipsTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  tipsList: {
    gap: 8,
  },
  tipRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
  },
  tipDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.accent,
    marginTop: 6,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 18,
  },
});
