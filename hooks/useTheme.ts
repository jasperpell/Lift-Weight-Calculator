import { useMemo } from "react";
import { useCalculator } from "@/context/calculator-context";
import { getColorsWithAccent, ColorPalette } from "@/constants/colors";
import { getAccentColor } from "@/lib/calculator";

export function useTheme(): ColorPalette {
  const { appearance, plateColorMode, plateColorBase } = useCalculator();
  const accentHex = getAccentColor(plateColorMode, plateColorBase);
  return useMemo(
    () => getColorsWithAccent(appearance, accentHex),
    [appearance, accentHex]
  );
}
