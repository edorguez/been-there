import "@/theme/unistyles";

import React, { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { setAppLanguage } from "@/i18n";
import { loadPreferences } from "@/lib/preferences";
import { UnistylesRuntime, useUnistyles } from "react-native-unistyles";

import { Toaster } from "@/components/ui/toast";
import { AuthProvider, useAppAuth } from "@/features/auth/AuthProvider";
import {
  getHasCompletedOnboarding,
  resolveInitialRoute,
} from "@/features/onboarding/onboardingStorage";
import { AppThemeProvider } from "@/theme/AppThemeProvider";

const APP_ROUTE_ROOTS = new Set(["(tabs)", "place", "list", "import"]);

function AppNavigationGate() {
  const router = useRouter();
  const segments = useSegments();
  const { isLoaded, isSignedIn } = useAppAuth();
  useEffect(() => {
    let active = true;
    void getHasCompletedOnboarding().then((completed) => {
      if (!active) return;
      const target = resolveInitialRoute({
        isAuthLoaded: isLoaded,
        isSignedIn,
        hasCompletedOnboarding: completed,
      });
      if (!target) return;
      const current = segments[0];
      if (target === "/onboarding" && current !== "onboarding")
        router.replace(target);
      else if (target === "/(auth)/sign-in" && current !== "(auth)")
        router.replace(target);
      else if (
        target === "/(tabs)" &&
        (!current || !APP_ROUTE_ROOTS.has(current))
      )
        router.replace(target);
    });
    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, segments, router]);
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
      <Stack.Screen name="(auth)" options={{ gestureEnabled: false }} />
      <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
      <Stack.Screen name="place/[id]" />
      <Stack.Screen name="place/editor" />
      <Stack.Screen name="import" />
      <Stack.Screen name="list/[id]" />
    </Stack>
  );
}

export default function RootLayout() {
  useEffect(() => {
    void loadPreferences().then(({ mode, language }) => {
      if (mode) {
        UnistylesRuntime.setAdaptiveThemes(false);
        UnistylesRuntime.setTheme(mode);
      }
      if (language) void setAppLanguage(language);
    });
  }, []);
  const { rt } = useUnistyles();
  const isDark = rt.themeName === "dark";

  return (
    <AppThemeProvider>
      <AuthProvider>
        <StatusBar style={isDark ? "light" : "dark"} />
        <AppNavigationGate />
        <Toaster />
      </AuthProvider>
    </AppThemeProvider>
  );
}
