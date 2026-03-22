import { useCalculator } from "@/context/calculator-context";
import { getColors, ColorPalette } from "@/constants/colors";

export function useTheme(): ColorPalette {
  const { appearance } = useCalculator();
  return getColors(appearance);
}
