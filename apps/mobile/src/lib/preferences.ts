import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const memoryStore = new Map<string, string>();

export async function readItem(key: string): Promise<string | null> {
  const cached = memoryStore.get(key);
  if (cached !== undefined) return cached;
  try {
    if (Platform.OS === "web")
      return (
        globalThis.localStorage?.getItem(key) ?? memoryStore.get(key) ?? null
      );
    return await SecureStore.getItemAsync(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

export async function writeItem(key: string, value: string): Promise<void> {
  memoryStore.set(key, value);
  try {
    if (Platform.OS === "web") {
      globalThis.localStorage?.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Fall back to in-memory store when SecureStore is unavailable.
  }
}

export async function loadPreferences() {
  const [mode, language] = await Promise.all([
    readItem("beenthere.mode"),
    readItem("beenthere.language"),
  ]);
  return {
    mode: mode === "light" || mode === "dark" ? mode : undefined,
    language:
      language === "en-US" || language === "es-419" ? language : undefined,
  } as const;
}
