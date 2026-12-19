import "@/theme/unistyles";
import "@/i18n";

import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useUnistyles } from "react-native-unistyles";

import { Toaster } from "@/components/ui/toast";
import { AppThemeProvider } from "@/theme/AppThemeProvider";

export default function RootLayout() {
  const { rt } = useUnistyles();
  const isDark = rt.themeName === "dark";

  return (
    <AppThemeProvider>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }} />
      <Toaster />
    </AppThemeProvider>
  );
}
