export type ReviewPromptState = {
  successfulCalculations: number;
  usageDays: string[];
  installDate: string;
  lastPromptDate: string | null;
  lastPromptVersion: string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_INSTALL_AGE_DAYS = 3;
const MIN_DAYS_BETWEEN_PROMPTS = 90;

function isValidDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isValidDayKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function localDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createReviewPromptState(now = new Date()): ReviewPromptState {
  return {
    successfulCalculations: 0,
    usageDays: [],
    installDate: now.toISOString(),
    lastPromptDate: null,
    lastPromptVersion: null,
  };
}

export function normalizeReviewPromptState(
  value: unknown,
  fallback: ReviewPromptState,
): ReviewPromptState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return fallback;

  const saved = value as Partial<ReviewPromptState>;
  return {
    successfulCalculations:
      typeof saved.successfulCalculations === "number" &&
      Number.isInteger(saved.successfulCalculations) &&
      saved.successfulCalculations >= 0
        ? saved.successfulCalculations
        : 0,
    usageDays: Array.isArray(saved.usageDays)
      ? [...new Set(saved.usageDays.filter(isValidDayKey))]
      : [],
    installDate: isValidDate(saved.installDate) ? saved.installDate : fallback.installDate,
    lastPromptDate: isValidDate(saved.lastPromptDate) ? saved.lastPromptDate : null,
    lastPromptVersion:
      typeof saved.lastPromptVersion === "string" ? saved.lastPromptVersion : null,
  };
}

export function recordSuccessfulCalculation(
  state: ReviewPromptState,
  now = new Date(),
): ReviewPromptState {
  const day = localDayKey(now);
  return {
    ...state,
    successfulCalculations: state.successfulCalculations + 1,
    usageDays: state.usageDays.includes(day) ? state.usageDays : [...state.usageDays, day],
  };
}

export function shouldRequestReview(
  state: ReviewPromptState,
  now = new Date(),
): boolean {
  const installAge = now.getTime() - Date.parse(state.installDate);
  if (
    state.successfulCalculations < 3 ||
    state.usageDays.length < 2 ||
    installAge < MIN_INSTALL_AGE_DAYS * DAY_MS
  ) {
    return false;
  }

  if (state.lastPromptDate) {
    const timeSinceLastPrompt = now.getTime() - Date.parse(state.lastPromptDate);
    if (timeSinceLastPrompt < MIN_DAYS_BETWEEN_PROMPTS * DAY_MS) return false;
  }

  return true;
}

export function markReviewPromptRequested(
  state: ReviewPromptState,
  version: string,
  now = new Date(),
): ReviewPromptState {
  return {
    ...state,
    lastPromptDate: now.toISOString(),
    lastPromptVersion: version,
  };
}
