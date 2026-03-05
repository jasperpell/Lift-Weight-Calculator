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

export const PLATE_COLORS: Record<string, string> = {
  "45": "#E8412C",
  "35": "#1D6FA4",
  "25": "#F59E0B",
  "20": "#E8412C",
  "15": "#F59E0B",
  "10": "#2E7D32",
  "5": "#7C3AED",
  "2.5": "#0891B2",
  "1.25": "#64748B",
  "0.5": "#78716C",
  "0.25": "#92400E",
};

export function getPlateColor(weight: number): string {
  const key = weight.toString();
  return PLATE_COLORS[key] ?? "#64748B";
}

export function calculate(
  targetTotal: number,
  barWeight: number,
  inventory: PlateEntry[]
): CalculationResult {
  if (targetTotal < barWeight) {
    return {
      success: false,
      perSideWeight: 0,
      totalWeight: targetTotal,
      plates: [],
      leftover: 0,
      errorMessage: `Target must be at least the bar weight (${barWeight})`,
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

  let remaining = Math.round(perSide * 1000) / 1000;
  const usedPlates: PlateResult[] = [];

  for (const plate of sorted) {
    if (remaining <= 0.001) break;
    const maxCount = Math.floor(remaining / plate.weight + 0.0001);
    const count = Math.min(maxCount, plate.quantity);
    if (count > 0) {
      remaining = Math.round((remaining - count * plate.weight) * 1000) / 1000;
      usedPlates.push({
        weight: plate.weight,
        count,
        color: getPlateColor(plate.weight),
      });
    }
  }

  const leftover = Math.round(remaining * 1000) / 1000;

  if (leftover > 0.001) {
    return {
      success: false,
      perSideWeight: perSide - leftover,
      totalWeight: targetTotal - leftover * 2,
      plates: usedPlates,
      leftover,
      errorMessage: `Cannot reach ${targetTotal} — ${leftover * 2} short. Closest: ${targetTotal - leftover * 2}`,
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

export const LIFT_PRESETS_KG = [
  { name: "Squat", targets: [60, 80, 100, 120, 140] },
  { name: "Bench", targets: [60, 80, 100, 120] },
  { name: "Deadlift", targets: [100, 120, 140, 180, 220] },
  { name: "OHP", targets: [40, 50, 60, 80, 100] },
  { name: "Row", targets: [60, 80, 100, 120] },
];

export const LIFT_PRESETS_LB = [
  { name: "Squat", targets: [135, 185, 225, 275, 315] },
  { name: "Bench", targets: [95, 135, 185, 225] },
  { name: "Deadlift", targets: [185, 225, 315, 405, 495] },
  { name: "OHP", targets: [65, 95, 115, 135] },
  { name: "Row", targets: [95, 135, 185, 225] },
];
