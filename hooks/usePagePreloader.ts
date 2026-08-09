import { useEffect, useCallback } from "react";

export const PRELOAD_ROUTES = [
  "/",
  "/pr",
  "/inventory",
  "/(tabs)",
  "/(tabs)/index",
  "/(tabs)/pr",
  "/(tabs)/inventory",
] as const;

export type PreloadRoute = (typeof PRELOAD_ROUTES)[number] | string;

/**
 * Preloads a target route using Expo Router's prefetch API if available.
 */
export function preloadRoute(route: PreloadRoute): void {
  try {
    const { router } = require("expo-router");
    if (router && typeof router.prefetch === "function") {
      router.prefetch(route as any);
    }
  } catch (err) {
    // Quietly ignore prefetch errors in environments where expo-router is not available
  }
}

/**
 * Custom hook that preloads app tab pages on mount and provides a helper for on-demand preloading.
 */
export function usePagePreloader(routes: readonly PreloadRoute[] = PRELOAD_ROUTES) {
  const triggerPreloadAll = useCallback(() => {
    routes.forEach((r) => {
      preloadRoute(r);
    });
  }, [routes]);

  useEffect(() => {
    // Eagerly prefetch routes shortly after initial mount
    const timer = setTimeout(() => {
      triggerPreloadAll();
    }, 100);

    return () => clearTimeout(timer);
  }, [triggerPreloadAll]);

  return {
    preloadRoute,
    triggerPreloadAll,
  };
}
