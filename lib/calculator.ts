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
  const uniqueWeightsDesc = Array.from(new Set(sortedWeightsDesc));
  const n = uniqueWeightsDesc.length;
  const colorMap: Record<number, string> = {};
  for (let i = 0; i < n; i++) {
    const hue = n === 1 ? 0 : (i / (n - 1)) * 270;
    colorMap[uniqueWeightsDesc[i]] = hslToHex(hue, 85, 55);
  }
  return colorMap;
}

export const MAX_WEIGHT_KG = 1000;
export const MAX_WEIGHT_LB = 2200;
export const MAX_PLATES_PER_SIDE = 10;

export function calculate(
  targetTotal: number,
  barWeight: number,
  inventory: PlateEntry[],
  maxTotalWeight?: number,
  unit?: string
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

  const allWeights = [...inventory]
    .filter((p) => p.weight > 0)
    .map((p) => p.weight)
    .sort((a, b) => b - a);
  const colorMap = generateSpectrumColors(allWeights);

  const sorted = [...inventory]
    .filter((p) => p.quantity > 0 && p.weight > 0)
    .sort((a, b) => b.weight - a.weight);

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

