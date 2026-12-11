export interface PlateEntry {
  weight: number;
  /** Total physical plates of this weight, across both sides. */
  quantity: number;
}

export interface PlateResult {
  weight: number;
  count: number;
  color: string;
}

export interface CalculationResult {
  success: boolean;
  perSideWeight: number;
  totalWeight: number;
  plates: PlateResult[];
  leftover: number;
  errorMessage?: string;
}

export type PlateColorMode = "rainbow" | "gradient" | "solid";

/** Ordered list of selectable plate base colors (no black). */
export const PLATE_COLOR_OPTIONS: string[] = [
  "#FF453A", // Red
  "#FF9F0A", // Orange
  "#FFD60A", // Yellow
  "#32D74B", // Green
  "#64D2FF", // Sky Blue
  "#0A84FF", // Blue
  "#BF5AF2", // Purple
  "#FF375F", // Pink
  "#8E8E93", // Gray
  "#E5E5EA", // White/Silver
];

/** Default base color used for gradient/solid modes. */
export const DEFAULT_PLATE_COLOR_BASE = "#0A84FF";

/** Floating-point tolerance used to detect a non-zero leftover after plate assignment. */
export const PLATE_CALC_TOLERANCE = 0.001;

/**
 * Returns the app accent color derived from the current plate color settings.
 * Rainbow mode uses red (the heaviest-plate hue); gradient/solid modes use the chosen base color.
 */
export function getAccentColor(mode: PlateColorMode, base: string): string {
  if (mode === "rainbow") return "#FF453A";
  return base;
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
    return Math.round(255 * color).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/**
 * Generates a spectrum of colors for a set of plate weights.
 * The heaviest plate gets red (hue 0°) and colors descend through
 * the rainbow to violet (hue 270°) for the lightest plate.
 *
 * @param sortedWeightsDesc - Plate weights sorted heaviest to lightest
 */
export function generateSpectrumColors(sortedWeightsDesc: number[]): Record<number, string> {
  // Deduplicate while preserving order so hue spacing is based on distinct weights.
  const uniqueWeightsDesc = [...new Set(sortedWeightsDesc)];
  const n = uniqueWeightsDesc.length;
  const colorMap: Record<number, string> = {};
  for (let i = 0; i < n; i++) {
    const hue = n === 1 ? 0 : (i / (n - 1)) * 270;
    colorMap[uniqueWeightsDesc[i]] = hslToHex(hue, 85, 55);
  }
  return colorMap;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: Math.round(lum * 100) };
  const d = max - min;
  const sat = lum > 0.5 ? d / (2 - max - min) : d / (max + min);
  let hue = 0;
  if (max === r) hue = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) hue = ((b - r) / d + 2) / 6;
  else hue = ((r - g) / d + 4) / 6;
  return { h: Math.round(hue * 360), s: Math.round(sat * 100), l: Math.round(lum * 100) };
}

/**
 * Generates gradient shades of a base color for a set of plate weights.
 * The heaviest plate gets the darkest shade and the lightest plate gets
 * the lightest shade, preserving the hue and saturation of the base color.
 *
 * @param sortedWeightsDesc - Plate weights sorted heaviest to lightest
 * @param baseHex - The base hex color to derive the gradient from
 */
export function generateGradientColors(sortedWeightsDesc: number[], baseHex: string): Record<number, string> {
  const uniqueWeightsDesc = [...new Set(sortedWeightsDesc)];
  const n = uniqueWeightsDesc.length;
  const { h, s } = hexToHsl(baseHex);
  const colorMap: Record<number, string> = {};
  const darkL = 38;
  const lightL = 75;
  for (let i = 0; i < n; i++) {
    // i=0 is heaviest → darkL (dark); i=n-1 is lightest → lightL (bright)
    const l = n === 1 ? (lightL + darkL) / 2 : darkL + (i / (n - 1)) * (lightL - darkL);
    colorMap[uniqueWeightsDesc[i]] = hslToHex(h, s, l);
  }
  return colorMap;
}

/**
 * Assigns a single solid color to every plate weight.
 *
 * @param sortedWeightsDesc - Plate weights sorted heaviest to lightest
 * @param solidHex - The hex color to use for every plate
 */
export function generateSolidColors(sortedWeightsDesc: number[], solidHex: string): Record<number, string> {
  const uniqueWeightsDesc = [...new Set(sortedWeightsDesc)];
  const colorMap: Record<number, string> = {};
  for (const w of uniqueWeightsDesc) {
    colorMap[w] = solidHex;
  }
  return colorMap;
}

/**
 * Helper to consolidate the generation of plate colors based on the current mode and base color.
 *
 * @param sortedWeightsDesc - Plate weights sorted heaviest to lightest
 * @param plateColorMode - The current mode for generating colors (rainbow, gradient, solid)
 * @param plateColorBase - The base hex color, required for gradient and solid modes
 */
export function getColorMap(
  sortedWeightsDesc: number[],
  plateColorMode?: PlateColorMode,
  plateColorBase?: string,
): Record<number, string> {
  if (plateColorMode === "gradient" && plateColorBase) {
    return generateGradientColors(sortedWeightsDesc, plateColorBase);
  }
  if (plateColorMode === "solid" && plateColorBase) {
    return generateSolidColors(sortedWeightsDesc, plateColorBase);
  }
  return generateSpectrumColors(sortedWeightsDesc);
}

export const MAX_WEIGHT_KG = 1000;
export const MAX_WEIGHT_LB = 2200;
export const MAX_PLATES_PER_SIDE = 10;

/**
 * Returns inventory entries with quantities reduced by plates already loaded on the bar.
 * Inventory quantities are total physical plate counts; used plate counts are per side.
 */
export function getRemainingInventory(
  inventory: PlateEntry[],
  usedPlates: PlateResult[],
): PlateEntry[] {
  const usedPerSide = new Map(usedPlates.map((p) => [p.weight, p.count]));

  return inventory
    .map((plate) => {
      const usedOnSide = usedPerSide.get(plate.weight) ?? 0;
      const remaining = Math.max(0, plate.quantity - usedOnSide * 2);
      return { weight: plate.weight, quantity: remaining };
    })
    .filter((p) => p.weight > 0 && p.quantity > 0)
    .sort((a, b) => b.weight - a.weight);
}

function getAvailableCountPerSide(quantity: number): number {
  return Number.isFinite(quantity) ? Math.max(0, Math.floor(quantity / 2)) : 0;
}

export function getMaxSupportedTotalWeight(inventory: PlateEntry[], barWeight: number): number {
  const availablePlates = inventory
    .flatMap((plate) => {
      const quantity = Math.min(getAvailableCountPerSide(plate.quantity), MAX_PLATES_PER_SIDE);
      if (plate.weight <= 0 || quantity <= 0) return [];
      return Array.from({ length: quantity }, () => plate.weight);
    })
    .sort((a, b) => b - a)
    .slice(0, MAX_PLATES_PER_SIDE);

  const maxPerSide = availablePlates.reduce((sum, weight) => sum + weight, 0);
  return barWeight + maxPerSide * 2;
}

export function calculate(
  targetTotal: number,
  barWeight: number,
  inventory: PlateEntry[],
  maxTotalWeight?: number,
  unit?: string,
  plateColorMode?: PlateColorMode,
  plateColorBase?: string,
): CalculationResult {
  if (maxTotalWeight !== undefined && targetTotal > maxTotalWeight) {
    return {
      success: false,
      perSideWeight: Math.max(0, (targetTotal - barWeight) / 2),
      totalWeight: targetTotal,
      plates: [],
      leftover: 0,
      errorMessage: `Target exceeds the maximum supported weight of ${maxTotalWeight}${unit ? ` ${unit}` : ""}`,
    };
  }

  if (targetTotal < barWeight) {
    return {
      success: false,
      perSideWeight: 0,
      totalWeight: targetTotal,
      plates: [],
      leftover: 0,
      errorMessage: `Target must be at least the bar weight (${barWeight}${unit ? ` ${unit}` : ""})`,
    };
  }

  const perSide = (targetTotal - barWeight) / 2;

  if (perSide === 0) {
    return {
      success: true,
      perSideWeight: 0,
      totalWeight: targetTotal,
      plates: [],
      leftover: 0,
    };
  }

  const allWeights = inventory
    .filter((p) => p.weight > 0)
    .map((p) => p.weight)
    .sort((a, b) => b - a);

  const colorMap = getColorMap(allWeights, plateColorMode, plateColorBase);

  const sorted = inventory
    .filter((p) => p.quantity > 0 && p.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  let remaining = Math.round(perSide * 1000) / 1000;
  const usedPlates: PlateResult[] = [];

  for (const plate of sorted) {
    if (remaining <= PLATE_CALC_TOLERANCE) break;
    const maxCount = Math.floor(remaining / plate.weight + 0.0001);
    const count = Math.min(maxCount, getAvailableCountPerSide(plate.quantity));
    if (count > 0) {
      remaining = Math.round((remaining - count * plate.weight) * 1000) / 1000;
      usedPlates.push({
        weight: plate.weight,
        count,
        color: colorMap[plate.weight] ?? "#64748B",
      });
    }
  }

  const leftover = Math.round(remaining * 1000) / 1000;

  usedPlates.sort((a, b) => b.weight - a.weight);

  if (leftover > PLATE_CALC_TOLERANCE) {
    const shortBy = Math.round(leftover * 2 * 1000) / 1000;
    const closest = Math.round((targetTotal - leftover * 2) * 1000) / 1000;
    return {
      success: false,
      perSideWeight: perSide - leftover,
      totalWeight: targetTotal - leftover * 2,
      plates: usedPlates,
      leftover,
      errorMessage: `Cannot reach ${targetTotal}${unit ? ` ${unit}` : ""} — ${shortBy}${unit ? ` ${unit}` : ""} short. Closest: ${closest}${unit ? ` ${unit}` : ""}`,
    };
  }

  const totalPlatesPerSide = usedPlates.reduce((sum, p) => sum + p.count, 0);
  if (totalPlatesPerSide > MAX_PLATES_PER_SIDE) {
    return {
      success: false,
      perSideWeight: perSide,
      totalWeight: targetTotal,
      plates: usedPlates,
      leftover: 0,
      errorMessage: `Too many plates: ${totalPlatesPerSide} per side exceeds the maximum of ${MAX_PLATES_PER_SIDE}`,
    };
  }

  return {
    success: true,
    perSideWeight: perSide,
    totalWeight: targetTotal,
    plates: usedPlates,
    leftover: 0,
  };
}

export type PRAlgorithm =
  | "epley"
  | "brzycki"
  | "lombardi"
  | "oconner"
  | "lander"
  | "mayhew";

export const PR_ALGORITHMS: readonly PRAlgorithm[] = [
  "brzycki",
  "epley",
  "lander",
  "lombardi",
  "mayhew",
  "oconner",
];
export const PR_ALGORITHMS_SET = new Set<string>(PR_ALGORITHMS);

export const PR_ALGORITHM_LABELS: Record<PRAlgorithm, string> = {
  epley: "Epley",
  brzycki: "Brzycki",
  lombardi: "Lombardi",
  oconner: "O'Conner",
  lander: "Lander",
  mayhew: "Mayhew",
};

export interface PRResult {
  oneRepMax: number;
  epley: number;
  brzycki: number | null;
  lombardi: number;
  oconner: number;
  lander: number | null;
  mayhew: number;
  algorithms: PRAlgorithm[];
}

export function getPRAlgorithmValue(result: PRResult, algo: PRAlgorithm): number | null {
  switch (algo) {
    case "epley":
      return result.epley;
    case "brzycki":
      return result.brzycki;
    case "lombardi":
      return result.lombardi;
    case "oconner":
      return result.oconner;
    case "lander":
      return result.lander;
    case "mayhew":
      return result.mayhew;
  }
}

/**
 * Calculates the estimated 1 rep max using the selected algorithms,
 * returning the average of the chosen formulas.
 *
 * Formulas:
 *   Epley:    1RM = weight × (1 + reps / 30)
 *   Brzycki:  1RM = weight × (36 / (37 − reps))  [undefined for reps ≥ 37]
 *   Lombardi: 1RM = weight × reps^0.10
 *   O'Conner: 1RM = weight × (1 + 0.025 × reps)
 *   Lander:   1RM = (100 × weight) / (101.3 − 2.67123 × reps)  [undefined for reps ≥ 38]
 *   Mayhew:   1RM = (100 × weight) / (52.2 + 41.9 × e^(−0.055 × reps))
 *
 * @param weight - Weight lifted (must be > 0)
 * @param reps - Number of reps performed (must be ≥ 1)
 * @param algorithms - Which algorithms to average (at least one)
 */
export function calculatePR(
  weight: number,
  reps: number,
  algorithms: readonly PRAlgorithm[],
): PRResult {
  const active = algorithms.length > 0 ? [...algorithms] : [...PR_ALGORITHMS];

  const epley = weight * (1 + reps / 30);
  const brzycki = reps < 37 ? weight * (36 / (37 - reps)) : null;
  const lombardi = weight * Math.pow(reps, 0.10);
  const oconner = weight * (1 + 0.025 * reps);
  const landerDenominator = 101.3 - 2.67123 * reps;
  const lander = landerDenominator > 0 ? (100 * weight) / landerDenominator : null;
  const mayhew = (100 * weight) / (52.2 + 41.9 * Math.exp(-0.055 * reps));

  const values: number[] = [];
  if (active.includes("epley")) values.push(epley);
  if (active.includes("brzycki") && brzycki !== null) values.push(brzycki);
  if (active.includes("lombardi")) values.push(lombardi);
  if (active.includes("oconner")) values.push(oconner);
  if (active.includes("lander") && lander !== null) values.push(lander);
  if (active.includes("mayhew")) values.push(mayhew);

  const avg = values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;

  return {
    oneRepMax: Math.round(avg),
    epley: Math.round(epley),
    brzycki: brzycki !== null ? Math.round(brzycki) : null,
    lombardi: Math.round(lombardi),
    oconner: Math.round(oconner),
    lander: lander !== null ? Math.round(lander) : null,
    mayhew: Math.round(mayhew),
    algorithms: active,
  };
}
