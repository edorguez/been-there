import React from "react";
import { StatusBar } from "expo-status-bar";
import { UnistylesRuntime } from "react-native-unistyles";

import "./src/i18n";
import { HomePreviewScreen } from "./src/screens/HomePreviewScreen";

export default function App() {
  const isDark = UnistylesRuntime.themeName === "dark";
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <HomePreviewScreen />
    </>
  );
}
