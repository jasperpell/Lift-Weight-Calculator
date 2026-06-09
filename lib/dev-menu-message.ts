const formatUpdatedAt = (date: Date | null) => {
  if (!date) return "Unavailable";
  try {
    return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return date.toLocaleString();
  }
};

export const getDevMenuMessage = (version: string | undefined, updatedAt: Date | null) => {
  const appVersion = version ?? "Unknown";
  return `Version: ${appVersion}\nLast updated: ${formatUpdatedAt(updatedAt)}`;
};
