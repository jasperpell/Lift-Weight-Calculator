import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Ionicons } from "@expo/vector-icons";
import { Observe, ObserveRoot } from "expo-observe";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useCallback } from "react";
import { enableFreeze } from "react-native-screens";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { CalculatorProvider, useCalculator } from "@/context/calculator-context";
import { useTheme } from "@/hooks/useTheme";

enableFreeze(true);
SplashScreen.setOptions({ duration: 400, fade: true });
SplashScreen.preventAutoHideAsync();
Observe.configure({ integrations: { "expo-router": true } });

function RootLayoutNav({ fontsReady }: { fontsReady: boolean }) {
  const { isLoaded } = useCalculator();
  const C = useTheme();
  const onLayout = useCallback(() => {
    // The restored screen has now completed its first native layout.
    void SplashScreen.hideAsync();
  }, []);

  if (!fontsReady || !isLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.background }} onLayout={onLayout}>
      <KeyboardProvider>
        <Stack screenOptions={{ headerBackTitle: "Back" }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    ...Ionicons.font,
  });

  return (
    <ErrorBoundary>
      <CalculatorProvider>
        <RootLayoutNav fontsReady={fontsLoaded || !!fontError} />
      </CalculatorProvider>
    </ErrorBoundary>
  );
}

export default ObserveRoot.wrap(RootLayout);
