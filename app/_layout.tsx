import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { queryClient } from "@/lib/query-client";
import { CalculatorProvider, useCalculator } from "@/context/calculator-context";
import { getColors } from "@/constants/colors";
import { THEME_FADE_OUT_MS, THEME_FADE_IN_MS } from "@/hooks/useThemeTransition";

SplashScreen.preventAutoHideAsync();

/**
 * Wraps the app tree with a background view and an animated opacity layer.
 * When the user switches between light and dark themes the content fades out,
 * the colour palette is swapped at opacity 0 (invisible), and the content
 * fades back in — giving a smooth cross-fade effect across all themed UI.
 */
function ThemedAppContainer({ children }: { children: React.ReactNode }) {
  const { appearance, displayedAppearance, setDisplayedAppearance } = useCalculator();
  const opacity = useRef(new Animated.Value(1)).current;
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const C = getColors(displayedAppearance);

  useEffect(() => {
    if (displayedAppearance === appearance) return;
    animRef.current?.stop();
    const fadeOut = Animated.timing(opacity, {
      toValue: 0,
      duration: THEME_FADE_OUT_MS,
      useNativeDriver: true,
    });
    animRef.current = fadeOut;
    fadeOut.start(({ finished }) => {
      if (!finished) return;
      setDisplayedAppearance(appearance);
      const fadeIn = Animated.timing(opacity, {
        toValue: 1,
        duration: THEME_FADE_IN_MS,
        useNativeDriver: true,
      });
      animRef.current = fadeIn;
      fadeIn.start();
    });
  }, [appearance]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <Animated.View style={{ flex: 1, opacity }}>
        {children}
      </Animated.View>
    </View>
  );
}

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: "Back" }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <CalculatorProvider>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <ThemedAppContainer>
                <RootLayoutNav />
              </ThemedAppContainer>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </CalculatorProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
