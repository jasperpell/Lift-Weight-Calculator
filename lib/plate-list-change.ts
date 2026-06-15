import { PlateResult } from "@/lib/calculator";

export type PlateListChange = {
  weight: number;
  direction: "add" | "remove";
};

export function platesStructureKey(plates: PlateResult[]): string {
  return plates.map((p) => `${p.weight}:${p.count}`).join(",");
}

export function countExpandedByWeight(plates: PlateResult[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const plate of plates) {
    counts.set(plate.weight, (counts.get(plate.weight) ?? 0) + plate.count);
  }
  return counts;
}

export function expandedPlateKeys(plates: PlateResult[]): Set<string> {
  const keys = new Set<string>();
  const seen = new Map<number, number>();
  const sorted = [...plates].sort((a, b) => b.weight - a.weight);
  for (const plate of sorted) {
    for (let i = 0; i < plate.count; i += 1) {
      const occurrence = seen.get(plate.weight) ?? 0;
      seen.set(plate.weight, occurrence + 1);
      keys.add(`${plate.weight}-${occurrence}`);
    }
  }
  return keys;
}

/**
 * Detects a single-plate add/remove when possible. Falls back to the lightest
 * changed weight when multiple plate counts change at once.
 */
export function detectPlateListChange(
  prev: PlateResult[],
  next: PlateResult[],
): PlateListChange | null {
  if (platesStructureKey(prev) === platesStructureKey(next)) return null;

  const prevCounts = countExpandedByWeight(prev);
  const nextCounts = countExpandedByWeight(next);

  const deltas: { weight: number; delta: number }[] = [];
  const weights = new Set([...prevCounts.keys(), ...nextCounts.keys()]);
  for (const weight of weights) {
    const delta = (nextCounts.get(weight) ?? 0) - (prevCounts.get(weight) ?? 0);
    if (delta !== 0) deltas.push({ weight, delta });
  }
  if (deltas.length === 0) return null;

  const unitChanges = deltas.filter((entry) => Math.abs(entry.delta) === 1);
  if (unitChanges.length === 1) {
    const { weight, delta } = unitChanges[0];
    return { weight, direction: delta > 0 ? "add" : "remove" };
  }

  const added = deltas.filter((entry) => entry.delta > 0);
  const removed = deltas.filter((entry) => entry.delta < 0);
  if (added.length === 1 && removed.length === 0) {
    return { weight: added[0].weight, direction: "add" };
  }
  if (removed.length === 1 && added.length === 0) {
    return { weight: removed[0].weight, direction: "remove" };
  }

  const minChangedWeight = Math.min(...deltas.map((entry) => entry.weight));
  const netDelta = (nextCounts.get(minChangedWeight) ?? 0) - (prevCounts.get(minChangedWeight) ?? 0);
  return {
    weight: minChangedWeight,
    direction: netDelta > 0 ? "add" : "remove",
  };
}

/** Lighter plates with unchanged counts should stay visually fixed. */
export function shouldFreezePlateRow(
  plateWeight: number,
  change: PlateListChange | null,
  prevCounts: Map<number, number>,
  nextCounts: Map<number, number>,
): boolean {
  if (!change) return false;
  if (plateWeight >= change.weight) return false;
  return (prevCounts.get(plateWeight) ?? 0) === (nextCounts.get(plateWeight) ?? 0);
}

export function shouldAnimatePlateRowLayout(
  plateWeight: number,
  change: PlateListChange | null,
): boolean {
  if (!change) return true;
  return plateWeight >= change.weight;
}

export function shouldAnimatePlateRowEnter(
  plateWeight: number,
  isNewKey: boolean,
  change: PlateListChange | null,
): boolean {
  if (!isNewKey || !change || change.direction !== "add") return false;
  return plateWeight === change.weight;
}
