import { Platform } from "react-native";
import { prompt as nativePrompt, type PromptButton } from "@ebrimasamba/react-native-prompt";

export type NativePromptOptions = {
  title: string;
  message?: string;
  defaultValue?: string;
  placeholder?: string;
  confirmText?: string;
  keyboardType?: string;
  onSubmit: (text: string) => void;
  onCancel?: () => void;
};

export function promptTextInput(options: NativePromptOptions): void {
  if (Platform.OS === "web") return;

  const buttons: PromptButton[] = [
    { text: "Cancel", style: "cancel" },
    { text: options.confirmText ?? "OK", style: "default" },
  ];

  void nativePrompt({
    title: options.title,
    message: options.message,
    type: "plain-text",
    defaultValue: options.defaultValue ?? "",
    placeholder: options.placeholder,
    keyboardType: options.keyboardType,
    buttons,
    onConfirm: (text) => options.onSubmit(text),
    onCancel: options.onCancel,
  });
}
