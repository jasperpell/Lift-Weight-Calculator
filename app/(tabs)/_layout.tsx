import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { BlurView } from "expo-blur";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import React from "react";
import { Ionicons } from "@expo/vector-icons";

import { BottomSheetPortalProvider } from "@/components/BottomSheetPortal";
import { ANDROID_TAB_BAR_EXTRA_PADDING, TAB_BAR_HEIGHT } from "@/constants/layout";
import { useTheme } from "@/hooks/useTheme";
import { preloadRoute, usePagePreloader } from "@/hooks/usePagePreloader";

function PreloadableTabBarButton(props: any) {
  const { to, onPressIn, onPointerEnter, children, style } = props;

  const handlePointerEnter = (e: any) => {
    if (to) {
      preloadRoute(to);
    }
    if (onPointerEnter) {
      onPointerEnter(e);
    }
  };

  const handlePressIn = (e: any) => {
    if (to) {
      preloadRoute(to);
    }
    if (onPressIn) {
      onPressIn(e);
    }
  };

  return (
    <Pressable
      {...props}
      onPointerEnter={handlePointerEnter}
      onPressIn={handlePressIn}
      style={style}
    >
      {children}
    </Pressable>
  );
}

function NativeTabLayout() {
  const C = useTheme();
  const blurEffect = C.isDark ? "systemUltraThinMaterialDark" : "systemUltraThinMaterialLight";
  return (
    <NativeTabs blurEffect={blurEffect} tintColor={C.accent} disableTransparentOnScrollEdge>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: "dumbbell", selected: "dumbbell.fill" }} />
        <NativeTabs.Trigger.Label>Barbell</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="pr">
        <NativeTabs.Trigger.Icon sf={{ default: "trophy", selected: "trophy.fill" }} />
        <NativeTabs.Trigger.Label>PR</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="inventory">
        <NativeTabs.Trigger.Icon sf={{ default: "list.bullet", selected: "list.bullet" }} />
        <NativeTabs.Trigger.Label>Inventory</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const C = useTheme();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const isIOS = Platform.OS === "ios";
  const isAndroid = Platform.OS === "android";

  return (
    <BottomSheetPortalProvider>
    <Tabs
      screenOptions={{
        lazy: false,
        tabBarButton: (props) => <PreloadableTabBarButton {...props} />,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.textTertiary,
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: isIOS ? "transparent" : C.card,
          borderTopWidth: 0,
          elevation: 0,
          ...(isWeb ? { height: 84, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border } : {}),
          ...(isAndroid
            ? {
                height: TAB_BAR_HEIGHT + insets.bottom,
                paddingBottom: insets.bottom + ANDROID_TAB_BAR_EXTRA_PADDING,
              }
            : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView intensity={100} tint={C.blurTintUltraThin} style={StyleSheet.absoluteFill} />
          ) : isWeb ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: C.card }]} />
          ) : (
            <BlurView intensity={80} tint={C.blurTintBar} style={StyleSheet.absoluteFill} />
          ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Barbell",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="barbell-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="pr"
        options={{
          title: "PR",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="trophy-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: "Inventory",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="list-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
    </BottomSheetPortalProvider>
  );
}

export default function TabLayout() {
  usePagePreloader();

  if (isLiquidGlassAvailable()) {
    return (
      <BottomSheetPortalProvider>
        <NativeTabLayout />
      </BottomSheetPortalProvider>
    );
  }
  return <ClassicTabLayout />;
}

