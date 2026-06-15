import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countExpandedByWeight,
  detectPlateListChange,
  expandedPlateKeys,
  shouldAnimatePlateRowEnter,
  shouldAnimatePlateRowLayout,
  shouldFreezePlateRow,
} from "./plate-list-change";
import { PlateResult } from "./calculator";

const plates = (...entries: [number, number][]): PlateResult[] =>
  entries.map(([weight, count]) => ({ weight, count, color: "#000000" }));

describe("detectPlateListChange", () => {
  it("returns null when structure is unchanged", () => {
    const current = plates([45, 2], [25, 1]);
    assert.equal(detectPlateListChange(current, current), null);
  });

  it("detects adding a single plate weight", () => {
    const prev = plates([45, 1], [10, 2]);
    const next = plates([45, 1], [25, 1], [10, 2]);
    assert.deepEqual(detectPlateListChange(prev, next), { weight: 25, direction: "add" });
  });

  it("detects removing a single plate weight", () => {
    const prev = plates([45, 1], [25, 1], [10, 1]);
    const next = plates([25, 1], [10, 1]);
    assert.deepEqual(detectPlateListChange(prev, next), { weight: 45, direction: "remove" });
  });
});

describe("shouldFreezePlateRow", () => {
  it("freezes lighter plates with unchanged counts", () => {
    const prev = plates([45, 1], [10, 2]);
    const next = plates([45, 1], [25, 1], [10, 2]);
    const change = detectPlateListChange(prev, next)!;
    const prevCounts = countExpandedByWeight(prev);
    const nextCounts = countExpandedByWeight(next);

    assert.equal(shouldFreezePlateRow(10, change, prevCounts, nextCounts), true);
    assert.equal(shouldFreezePlateRow(45, change, prevCounts, nextCounts), false);
    assert.equal(shouldFreezePlateRow(25, change, prevCounts, nextCounts), false);
  });

  it("does not freeze lighter plates whose count changed", () => {
    const prev = plates([45, 1], [10, 1]);
    const next = plates([45, 1], [10, 2]);
    const change = detectPlateListChange(prev, next)!;
    const prevCounts = countExpandedByWeight(prev);
    const nextCounts = countExpandedByWeight(next);

    assert.equal(shouldFreezePlateRow(10, change, prevCounts, nextCounts), false);
  });
});

describe("shouldAnimatePlateRowLayout", () => {
  it("only animates layout for the changed plate and heavier plates", () => {
    const change = { weight: 25, direction: "remove" as const };
    assert.equal(shouldAnimatePlateRowLayout(45, change), true);
    assert.equal(shouldAnimatePlateRowLayout(25, change), true);
    assert.equal(shouldAnimatePlateRowLayout(10, change), false);
  });
});

describe("shouldAnimatePlateRowEnter", () => {
  it("only animates enter for the newly added plate weight", () => {
    const change = { weight: 25, direction: "add" as const };
    assert.equal(shouldAnimatePlateRowEnter(25, true, change), true);
    assert.equal(shouldAnimatePlateRowEnter(10, true, change), false);
    assert.equal(shouldAnimatePlateRowEnter(25, false, change), false);
  });
});

describe("expandedPlateKeys", () => {
  it("builds stable occurrence keys heaviest-first", () => {
    const keys = expandedPlateKeys(plates([45, 1], [10, 2]));
    assert.deepEqual([...keys], ["45-0", "10-0", "10-1"]);
  });
});
