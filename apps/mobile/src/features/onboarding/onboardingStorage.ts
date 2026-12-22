import { readItem, writeItem } from "@/lib/preferences";
export const DEFAULT_FALLBACK_CITY = "Caracas";

const ONBOARDING_COMPLETED_KEY = "beenthere.onboarding.completed";
const FALLBACK_CITY_KEY = "beenthere.onboarding.fallbackCity";

export async function getHasCompletedOnboarding(): Promise<boolean> {
  const value = await readItem(ONBOARDING_COMPLETED_KEY);
  return value === "true";
}

export async function completeOnboarding(): Promise<void> {
  await writeItem(ONBOARDING_COMPLETED_KEY, "true");
}
export async function getFallbackCity(): Promise<string> {
  const value = await readItem(FALLBACK_CITY_KEY);
  return value && value.trim().length > 0 ? value : DEFAULT_FALLBACK_CITY;
}

export async function setFallbackCity(city: string): Promise<void> {
  const normalized = city.trim() || DEFAULT_FALLBACK_CITY;
  await writeItem(FALLBACK_CITY_KEY, normalized);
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
