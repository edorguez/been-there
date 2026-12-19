import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

export async function triggerSelectionHaptic(): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }
  try {
    await Haptics.selectionAsync();
  } catch {
    // Gracefully ignore when haptics hardware is unavailable.
  }
}

export async function triggerImpactHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }
  try {
    await Haptics.impactAsync(style);
  } catch {
    // Gracefully ignore when haptics hardware is unavailable.
  }
}
