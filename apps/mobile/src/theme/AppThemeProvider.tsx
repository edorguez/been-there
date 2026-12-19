import React, { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useUnistyles } from "react-native-unistyles";

import { GlassProvider } from "@/components/ui/glass";
import { KitProvider } from "@/lib/kit";
import { toKitLabels, toKitThemeConfig } from "./kitThemeAdapter";
import { ReducedTransparencyProvider } from "./useReducedTransparency";

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useUnistyles();
  const { t } = useTranslation();
  const kitConfig = useMemo(() => toKitThemeConfig(theme), [theme]);
  const kitLabels = useMemo(() => toKitLabels(t), [t]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ReducedTransparencyProvider>
          <KitProvider
            scheme={kitConfig.scheme}
            accent={kitConfig.accent}
            radius={kitConfig.radius}
            colors={kitConfig.colors}
            labels={kitLabels}
          >
            <GlassProvider style={{ flex: 1 }}>{children}</GlassProvider>
          </KitProvider>
        </ReducedTransparencyProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
