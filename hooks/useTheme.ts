import { useCalculator } from "@/context/calculator-context";
import { getColors, ColorPalette } from "@/constants/colors";

export function useTheme(): ColorPalette {
  const { displayedAppearance } = useCalculator();
  return getColors(displayedAppearance);
}
