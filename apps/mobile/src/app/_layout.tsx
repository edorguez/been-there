import "@/theme/unistyles";
import "@/i18n";

import React, { useEffect, useState } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useUnistyles } from "react-native-unistyles";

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
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<
    boolean | null
  >(null);

  useEffect(() => {
    let active = true;
    getHasCompletedOnboarding()
      .then((completed) => {
        if (active) {
          setHasCompletedOnboarding(completed);
        }
      })
      .catch(() => {
        if (active) {
          setHasCompletedOnboarding(false);
        }
      });
    return () => {
      active = false;
    };
  }, [segments]);

  useEffect(() => {
    const target = resolveInitialRoute({
      isAuthLoaded: isLoaded,
      isSignedIn,
      hasCompletedOnboarding,
    });
    if (!target) {
      return;
    }

    const currentRoot = segments[0];
    const isInAppRoute = Boolean(currentRoot && APP_ROUTE_ROOTS.has(currentRoot));

    if (target === "/onboarding" && currentRoot !== "onboarding") {
      router.replace("/onboarding");
    } else if (target === "/(auth)/sign-in" && currentRoot !== "(auth)") {
      router.replace("/(auth)/sign-in");
    } else if (target === "/(tabs)" && !isInAppRoute) {
      router.replace("/(tabs)");
    }
  }, [isLoaded, isSignedIn, hasCompletedOnboarding, segments, router]);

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
