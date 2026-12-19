import type { ColorScheme, Labels, ThemeOverrides } from "@/lib/kit";
import type { AppTheme } from "./tokens";

export interface KitThemeConfig extends ThemeOverrides {
  scheme: ColorScheme;
}

/**
 * Pure adapter that maps our single-variable Unistyles AppTheme (Halftone Cyan
 * or any other preset in brandPalette.ts) directly into ExpoKit's KitProvider.
 */
export function toKitThemeConfig(theme: AppTheme): KitThemeConfig {
  const scheme: ColorScheme = theme.mode;
  const schemeColors = {
    background: theme.colors.background.canvas,
    foreground: theme.colors.text.primary,
    card: theme.colors.background.elevated,
    cardForeground: theme.colors.text.primary,
    popover: theme.colors.background.elevated,
    muted: theme.colors.background.subtle,
    mutedForeground: theme.colors.text.muted,
    border: theme.colors.border.subtle,
    input: theme.colors.border.strong,
    primary: theme.colors.brand.primary,
    primaryForeground: theme.colors.brand.onPrimary,
    secondary: theme.colors.background.subtle,
    secondaryForeground: theme.colors.text.primary,
    accent: theme.colors.brand.accent,
    accentForeground: theme.colors.brand.onPrimary,
    success: theme.colors.status.openNow,
    danger: theme.colors.status.danger,
    ring: theme.colors.brand.primary,
  };

  return {
    scheme,
    accent: theme.colors.brand.primary,
    radius: theme.radius.md,
    colors: {
      [scheme]: schemeColors,
    },
  };
}

/**
 * Maps i18next keys into ExpoKit's accessible/visible Labels dictionary so
 * built-in ExpoKit controls stay bilingual (en-US / es-419).
 */
export function toKitLabels(t: (key: string) => string): Partial<Labels> {
  return {
    close: t("kit.close"),
    dismiss: t("kit.dismiss"),
    cancel: t("kit.cancel"),
    done: t("kit.done"),
    clear: t("kit.clear"),
    continue: t("kit.continue"),
    delete: t("kit.delete"),
    search: t("kit.search"),
    loading: t("kit.loading"),
    noResults: t("kit.noResults"),
    back: t("kit.back"),
    next: t("kit.next"),
    previous: t("kit.previous"),
  };
}
