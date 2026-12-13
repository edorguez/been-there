import React from "react";
import { StatusBar } from "expo-status-bar";
import { useUnistyles } from "react-native-unistyles";

import "./i18n";
import { HomePreviewScreen } from "./screens/HomePreviewScreen";

export function AppRoot() {
  const { rt } = useUnistyles();
  const isDark = rt.themeName === "dark";

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <HomePreviewScreen />
    </>
  );
}
