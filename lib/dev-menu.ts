import { Alert } from "react-native";
import Constants from "expo-constants";
import * as Updates from "expo-updates";

const formatUpdatedAt = (date: Date | null) => {
  if (!date) return "Unavailable";
  try {
    return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return date.toLocaleString();
  }
};

export function showDevMenuAlert() {
  const version = Constants.expoConfig?.version ?? "Unknown";
  const updateCreatedAt = formatUpdatedAt(Updates.createdAt ?? null);

  Alert.alert("About", `Version: ${version}\nLast updated: ${updateCreatedAt}`);
}
