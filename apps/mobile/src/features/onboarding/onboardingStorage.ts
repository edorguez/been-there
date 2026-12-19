import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export const DEFAULT_FALLBACK_CITY = "Caracas";

const ONBOARDING_COMPLETED_KEY = "beenthere.onboarding.completed";
const FALLBACK_CITY_KEY = "beenthere.onboarding.fallbackCity";

const memoryStore = new Map<string, string>();

async function readItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return memoryStore.get(key) ?? null;
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

async function writeItem(key: string, value: string): Promise<void> {
  memoryStore.set(key, value);
  if (Platform.OS === "web") {
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Fall back to in-memory store when SecureStore is unavailable.
  }
}

async function deleteItem(key: string): Promise<void> {
  memoryStore.delete(key);
  if (Platform.OS === "web") {
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Gracefully ignore deletion failures in unsupported environments.
  }
}

export async function getHasCompletedOnboarding(): Promise<boolean> {
  const value = await readItem(ONBOARDING_COMPLETED_KEY);
  return value === "true";
}

export async function setHasCompletedOnboarding(
  completed: boolean
): Promise<void> {
  await writeItem(ONBOARDING_COMPLETED_KEY, completed ? "true" : "false");
}

export async function getFallbackCity(): Promise<string> {
  const value = await readItem(FALLBACK_CITY_KEY);
  return value && value.trim().length > 0 ? value : DEFAULT_FALLBACK_CITY;
}

export async function setFallbackCity(city: string): Promise<void> {
  const normalized = city.trim() || DEFAULT_FALLBACK_CITY;
  await writeItem(FALLBACK_CITY_KEY, normalized);
}

export async function resetOnboardingState(): Promise<void> {
  await Promise.all([
    deleteItem(ONBOARDING_COMPLETED_KEY),
    deleteItem(FALLBACK_CITY_KEY),
  ]);
}

export type InitialRoute = "/onboarding" | "/(auth)/sign-in" | "/(tabs)" | null;

export interface RouteGateState {
  isAuthLoaded: boolean;
  isSignedIn: boolean;
  hasCompletedOnboarding: boolean | null;
}

/**
 * Deterministic startup route resolver:
 * - While auth or onboarding persistence is loading -> null (wait).
 * - First-launch users -> /onboarding.
 * - Completed onboarding but signed out -> /(auth)/sign-in.
 * - Completed onboarding and signed in -> /(tabs).
 */
export function resolveInitialRoute(state: RouteGateState): InitialRoute {
  if (!state.isAuthLoaded || state.hasCompletedOnboarding === null) {
    return null;
  }
  if (!state.hasCompletedOnboarding) {
    return "/onboarding";
  }
  if (!state.isSignedIn) {
    return "/(auth)/sign-in";
  }
  return "/(tabs)";
}
