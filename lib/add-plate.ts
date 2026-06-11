import { PlateEntry, PlateResult } from "./calculator";

export function getUnusedPlateWeights(inventory: PlateEntry[], usedPlates: PlateResult[]): number[] {
  const usedCounts = new Map<number, number>();
  for (const plate of usedPlates) {
    usedCounts.set(plate.weight, (usedCounts.get(plate.weight) ?? 0) + plate.count);
  }

  return inventory
    .filter((plate) => plate.weight > 0 && plate.quantity > (usedCounts.get(plate.weight) ?? 0))
    .map((plate) => plate.weight)
    .sort((a, b) => b - a);
}

export function getNextTargetInputAfterAddingPlate(
  targetInput: string,
  inputMode: "total" | "perside",
  barWeight: number,
  plateWeight: number,
  maxTargetInput: number,
): string {
  const parsed = parseFloat(targetInput);
  const current = inputMode === "perside"
    ? (Number.isFinite(parsed) ? Math.max(0, parsed) : 0)
    : (Number.isFinite(parsed) ? Math.max(barWeight, parsed) : barWeight);
  const delta = inputMode === "perside" ? plateWeight : plateWeight * 2;
  const next = Math.min(maxTargetInput, Math.round((current + delta) * 1000) / 1000);
  return String(next);
}
