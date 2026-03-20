import { useColorScheme } from "react-native";
import { useCalculator } from "@/context/calculator-context";
import { getColors, ColorPalette } from "@/constants/colors";

export function useTheme(): ColorPalette {
  const { appearance } = useCalculator();
  const systemScheme = useColorScheme();

  if (appearance === "auto") {
    return getColors(systemScheme === "light" ? "light" : "dark");
  }

  return getColors(appearance);
}
