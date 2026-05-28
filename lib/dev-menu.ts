import { Alert, Platform } from "react-native";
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
  const message = `Version: ${version}\nLast updated: ${updateCreatedAt}`;

  if (Platform.OS === "web" && typeof globalThis.alert === "function") {
    globalThis.alert(`About\n\n${message}`);
    return;
  }

  Alert.alert("About", message);
}
