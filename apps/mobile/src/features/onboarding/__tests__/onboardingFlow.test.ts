import * as Location from "expo-location";
import * as TrackingTransparency from "expo-tracking-transparency";
import { Platform } from "react-native";

import {
  DEFAULT_FALLBACK_CITY,
  getFallbackCity,
  getHasCompletedOnboarding,
  resetOnboardingState,
  resolveInitialRoute,
  setFallbackCity,
  setHasCompletedOnboarding,
} from "../onboardingStorage";
import {
  requestLocationPermission,
  requestTrackingPermission,
} from "../permissions";

jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
  };
});

jest.mock("expo-location", () => ({
  PermissionStatus: {
    GRANTED: "granted",
    DENIED: "denied",
    UNDETERMINED: "undetermined",
  },
  requestForegroundPermissionsAsync: jest.fn(),
}));

jest.mock("expo-tracking-transparency", () => ({
  PermissionStatus: {
    GRANTED: "granted",
    DENIED: "denied",
    UNDETERMINED: "undetermined",
  },
  requestTrackingPermissionsAsync: jest.fn(),
}));

describe("Onboarding routing, persistence & permissions", () => {
  beforeEach(async () => {
    await resetOnboardingState();
    jest.clearAllMocks();
  });

  it("resolves startup route deterministically for all auth/onboarding states", () => {
    expect(
      resolveInitialRoute({
        isAuthLoaded: false,
        isSignedIn: false,
        hasCompletedOnboarding: false,
      })
    ).toBeNull();

    expect(
      resolveInitialRoute({
        isAuthLoaded: true,
        isSignedIn: false,
        hasCompletedOnboarding: null,
      })
    ).toBeNull();

    expect(
      resolveInitialRoute({
        isAuthLoaded: true,
        isSignedIn: false,
        hasCompletedOnboarding: false,
      })
    ).toBe("/onboarding");

    expect(
      resolveInitialRoute({
        isAuthLoaded: true,
        isSignedIn: true,
        hasCompletedOnboarding: false,
      })
    ).toBe("/onboarding");

    expect(
      resolveInitialRoute({
        isAuthLoaded: true,
        isSignedIn: false,
        hasCompletedOnboarding: true,
      })
    ).toBe("/(auth)/sign-in");

    expect(
      resolveInitialRoute({
        isAuthLoaded: true,
        isSignedIn: true,
        hasCompletedOnboarding: true,
      })
    ).toBe("/(tabs)");
  });

  it("persists onboarding completion and defaults fallback city to Caracas", async () => {
    expect(await getHasCompletedOnboarding()).toBe(false);
    expect(await getFallbackCity()).toBe(DEFAULT_FALLBACK_CITY);

    await setHasCompletedOnboarding(true);
    await setFallbackCity("Valencia");

    expect(await getHasCompletedOnboarding()).toBe(true);
    expect(await getFallbackCity()).toBe("Valencia");

    await setFallbackCity("   ");
    expect(await getFallbackCity()).toBe("Caracas");

    await resetOnboardingState();
    expect(await getHasCompletedOnboarding()).toBe(false);
    expect(await getFallbackCity()).toBe("Caracas");
  });

  it("handles granted, denied, and throwing location permission requests gracefully", async () => {
    const req = Location.requestForegroundPermissionsAsync as jest.Mock;
    req.mockResolvedValueOnce({ status: "granted" });
    expect(await requestLocationPermission()).toBe("granted");

    req.mockResolvedValueOnce({ status: "denied" });
    expect(await requestLocationPermission()).toBe("denied");

    req.mockRejectedValueOnce(new Error("native error"));
    expect(await requestLocationPermission()).toBe("unavailable");
  });

  it("handles iOS ATT requests and returns unavailable on non-iOS platforms", async () => {
    const req = TrackingTransparency.requestTrackingPermissionsAsync as jest.Mock;
    const originalOS = Platform.OS;

    Object.defineProperty(Platform, "OS", { value: "android" });
    expect(await requestTrackingPermission()).toBe("unavailable");
    expect(req).not.toHaveBeenCalled();

    Object.defineProperty(Platform, "OS", { value: "ios" });
    req.mockResolvedValueOnce({ status: "granted" });
    expect(await requestTrackingPermission()).toBe("granted");

    req.mockResolvedValueOnce({ status: "denied" });
    expect(await requestTrackingPermission()).toBe("denied");

    Object.defineProperty(Platform, "OS", { value: originalOS });
  });
});
