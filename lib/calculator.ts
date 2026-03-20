export interface PlateEntry {
  weight: number;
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

/** Floating-point tolerance used to detect a non-zero leftover after plate assignment. */
export const PLATE_CALC_TOLERANCE = 0.001;

export const PLATE_COLORS: Record<string, string> = {
  "45": "#FF453A",  // systemRed
  "35": "#0A84FF",  // systemBlue
  "25": "#FFD60A",  // systemYellow
  "20": "#FF9F0A",  // systemOrange
  "15": "#FFD60A",  // systemYellow
  "10": "#30D158",  // systemGreen
  "5": "#BF5AF2",   // systemPurple
  "2.5": "#5AC8FA", // systemTeal
  "1.25": "#8E8E93", // systemGray
  "0.5": "#A2845E",  // systemBrown
  "0.25": "#FF375F", // systemPink
};

export type ColorMode = "rainbow" | "gradient" | "solid";

export const DEFAULT_PLATE_COLOR = "#0A84FF";

export const COLOR_SWATCHES = [
  "#FF453A",
  "#FF9F0A",
  "#FFD60A",
  "#30D158",
  "#5AC8FA",
  "#0A84FF",
  "#BF5AF2",
  "#FF375F",
  "#FFFFFF",
  "#8E8E93",
];

function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hNorm = h / 360;
  const sNorm = s / 100;
  const lNorm = l / 100;
  const hue2rgb = (p: number, q: number, t: number) => {
    let tVal = t;
    if (tVal < 0) tVal += 1;
    if (tVal > 1) tVal -= 1;
    if (tVal < 1 / 6) return p + (q - p) * 6 * tVal;
    if (tVal < 1 / 2) return q;
    if (tVal < 2 / 3) return p + (q - p) * (2 / 3 - tVal) * 6;
    return p;
  };
  const q = lNorm < 0.5 ? lNorm * (1 + sNorm) : lNorm + sNorm - lNorm * sNorm;
  const p = 2 * lNorm - q;
  const rVal = hue2rgb(p, q, hNorm + 1 / 3);
  const gVal = hue2rgb(p, q, hNorm);
  const bVal = hue2rgb(p, q, hNorm - 1 / 3);
  const toHex = (x: number) => Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${toHex(rVal)}${toHex(gVal)}${toHex(bVal)}`;
}

/** Lightness (%) for a single plate when there's only one plate in the gradient */
const GRADIENT_SINGLE_LIGHTNESS = 50;
/** Darkest lightness (%) for the heaviest plate in a gradient */
const GRADIENT_MIN_LIGHTNESS = 25;
/** Range of lightness across all plates in a gradient */
const GRADIENT_LIGHTNESS_RANGE = 45;

/**
 * Builds a weight → color map for the given sorted (heaviest→lightest) weights
 * based on the chosen color mode and selected color.
 */
export function buildPlateColorMap(
  sortedWeights: number[],
  colorMode: ColorMode,
  plateColor: string
): Record<number, string> {
  if (colorMode === "rainbow") {
    return Object.fromEntries(
      sortedWeights.map((w) => [w, PLATE_COLORS[w.toString()] ?? "#64748B"])
    );
  }
  if (colorMode === "solid") {
    return Object.fromEntries(sortedWeights.map((w) => [w, plateColor]));
  }
  // gradient: heaviest plate gets darkest shade, lightest gets brightest
  const [h, s] = hexToHsl(plateColor);
  const n = sortedWeights.length;
  return Object.fromEntries(
    sortedWeights.map((w, i) => {
      const l =
        n <= 1
          ? GRADIENT_SINGLE_LIGHTNESS
          : GRADIENT_MIN_LIGHTNESS + (i / (n - 1)) * GRADIENT_LIGHTNESS_RANGE;
      return [w, hslToHex(h, Math.min(s, 90), l)];
    })
  );
}

export function getPlateColor(weight: number, colorMap?: Record<number, string>): string {
  if (colorMap) return colorMap[weight] ?? "#64748B";
  const key = weight.toString();
  return PLATE_COLORS[key] ?? "#64748B";
}

export const MAX_WEIGHT_KG = 1000;
export const MAX_WEIGHT_LB = 2200;
export const MAX_PLATES_PER_SIDE = 10;

export function calculate(
  targetTotal: number,
  barWeight: number,
  inventory: PlateEntry[],
  maxTotalWeight?: number,
  unit?: string,
  colorMode: ColorMode = "rainbow",
  plateColor: string = DEFAULT_PLATE_COLOR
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

  const sorted = [...inventory]
    .filter((p) => p.quantity > 0 && p.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  const sortedWeights = sorted.map((p) => p.weight);
  const colorMap = buildPlateColorMap(sortedWeights, colorMode, plateColor);

  let remaining = Math.round(perSide * 1000) / 1000;
  const usedPlates: PlateResult[] = [];

  for (const plate of sorted) {
    if (remaining <= PLATE_CALC_TOLERANCE) break;
    const maxCount = Math.floor(remaining / plate.weight + 0.0001);
    const count = Math.min(maxCount, plate.quantity);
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

export const DEFAULT_KG_INVENTORY: PlateEntry[] = [
  { weight: 25, quantity: 4 },
  { weight: 20, quantity: 4 },
  { weight: 15, quantity: 2 },
  { weight: 10, quantity: 4 },
  { weight: 5, quantity: 4 },
  { weight: 2.5, quantity: 4 },
  { weight: 1.25, quantity: 4 },
];

export const DEFAULT_LB_INVENTORY: PlateEntry[] = [
  { weight: 45, quantity: 4 },
  { weight: 35, quantity: 2 },
  { weight: 25, quantity: 4 },
  { weight: 10, quantity: 4 },
  { weight: 5, quantity: 4 },
  { weight: 2.5, quantity: 4 },
];

export const BAR_PRESETS_KG = [
  { name: "Olympic", weight: 20 },
  { name: "Women's", weight: 15 },
  { name: "EZ Bar", weight: 10 },
  { name: "Hex Bar", weight: 25 },
  { name: "Safety", weight: 20 },
];

export const BAR_PRESETS_LB = [
  { name: "Olympic", weight: 45 },
  { name: "Women's", weight: 35 },
  { name: "EZ Bar", weight: 25 },
  { name: "Hex Bar", weight: 55 },
  { name: "Safety", weight: 45 },
];

