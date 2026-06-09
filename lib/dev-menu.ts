import { Alert, Platform } from "react-native";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { getDevMenuMessage } from "./dev-menu-message";

export function showDevMenuAlert() {
  const message = getDevMenuMessage(Constants.expoConfig?.version, Updates.createdAt ?? null);

  if (Platform.OS === "web" && typeof globalThis.alert === "function") {
    globalThis.alert(`About\n\n${message}`);
    return;
  }

  Alert.alert("About", message);
}
