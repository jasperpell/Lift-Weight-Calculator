import test from "node:test";
import assert from "node:assert";
import {
  createReviewPromptState,
  markReviewPromptRequested,
  normalizeReviewPromptState,
  recordSuccessfulCalculation,
  shouldRequestReview,
} from "./review-prompt";

const installDate = new Date("2026-01-01T12:00:00.000Z");
const eligibleState = {
  successfulCalculations: 3,
  usageDays: ["2026-01-01", "2026-01-02"],
  installDate: installDate.toISOString(),
  lastPromptDate: null,
  lastPromptVersion: null,
};

test("review prompt state starts with an install date and no prior activity", () => {
  assert.deepStrictEqual(createReviewPromptState(installDate), {
    successfulCalculations: 0,
    usageDays: [],
    installDate: installDate.toISOString(),
    lastPromptDate: null,
    lastPromptVersion: null,
  });
});

test("successful calculations count once per action and retain distinct local days", () => {
  const firstDay = new Date("2026-01-01T18:00:00.000Z");
  const sameDay = new Date("2026-01-01T20:00:00.000Z");
  const nextDay = new Date("2026-01-02T08:00:00.000Z");
  const first = recordSuccessfulCalculation(createReviewPromptState(installDate), firstDay);
  const second = recordSuccessfulCalculation(first, sameDay);
  const third = recordSuccessfulCalculation(second, nextDay);

  assert.strictEqual(third.successfulCalculations, 3);
  assert.deepStrictEqual(third.usageDays, ["2026-01-01", "2026-01-02"]);
});

test("review requires all usage and install-age thresholds", () => {
  const now = new Date("2026-01-04T12:00:00.000Z");
  assert.strictEqual(shouldRequestReview(eligibleState, now), true);
  assert.strictEqual(
    shouldRequestReview({ ...eligibleState, successfulCalculations: 2 }, now),
    false,
  );
  assert.strictEqual(
    shouldRequestReview({ ...eligibleState, usageDays: ["2026-01-01"] }, now),
    false,
  );
  assert.strictEqual(
    shouldRequestReview(
      { ...eligibleState, installDate: "2026-01-02T12:00:00.000Z" },
      now,
    ),
    false,
  );
});

test("review prompt is limited to once every 90 days", () => {
  const justBeforeLimit = new Date("2026-04-04T11:59:59.999Z");
  const atLimit = new Date("2026-04-04T12:00:00.000Z");
  const prompted = markReviewPromptRequested(eligibleState, "1.0.4", new Date("2026-01-04T12:00:00.000Z"));

  assert.strictEqual(shouldRequestReview(prompted, justBeforeLimit), false);
  assert.strictEqual(shouldRequestReview(prompted, atLimit), true);
  assert.strictEqual(prompted.lastPromptVersion, "1.0.4");
});

test("malformed saved fields are repaired without trusting invalid counters", () => {
  const repaired = normalizeReviewPromptState(
    {
      successfulCalculations: -1,
      usageDays: ["2026-01-01", "bad", "2026-02-30", "2026-01-01"],
      installDate: "not a date",
      lastPromptDate: "not a date",
      lastPromptVersion: 4,
    },
    createReviewPromptState(installDate),
  );

  assert.deepStrictEqual(repaired, {
    successfulCalculations: 0,
    usageDays: ["2026-01-01"],
    installDate: installDate.toISOString(),
    lastPromptDate: null,
    lastPromptVersion: null,
  });
});
