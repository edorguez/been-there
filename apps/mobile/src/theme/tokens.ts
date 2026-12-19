import {
  ACTIVE_BRAND_PRESET,
  CUSTOM_BRAND_SEED_HEX,
  resolveBrandPalette,
  resolveSurfacePalette,
  type BrandColorScale,
  type BrandPresetName,
} from "./brandPalette";

export interface AppTheme {
  mode: "light" | "dark";
  colors: {
    brand: BrandColorScale;
    background: {
      canvas: string;
      elevated: string;
      subtle: string;
      glass: string;
      glassBorder: string;
    };
    text: {
      primary: string;
      secondary: string;
      muted: string;
    };
    border: {
      subtle: string;
      strong: string;
    };
    status: {
      beenThere: string;
      wantToGo: string;
      openNow: string;
      danger: string;
    };
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
  };
  radius: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
    pill: number;
  };
  typography: {
    display: { fontSize: number; lineHeight: number; fontWeight: "700" };
    title: { fontSize: number; lineHeight: number; fontWeight: "700" };
    subtitle: { fontSize: number; lineHeight: number; fontWeight: "600" };
    body: { fontSize: number; lineHeight: number; fontWeight: "400" };
    caption: { fontSize: number; lineHeight: number; fontWeight: "500" };
  };
}

const sharedMetrics = {
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  radius: {
    sm: 10,
    md: 16,
    lg: 24,
    xl: 32,
    pill: 999,
  },
  typography: {
    display: { fontSize: 32, lineHeight: 38, fontWeight: "700" as const },
    title: { fontSize: 22, lineHeight: 28, fontWeight: "700" as const },
    subtitle: { fontSize: 16, lineHeight: 22, fontWeight: "600" as const },
    body: { fontSize: 15, lineHeight: 22, fontWeight: "400" as const },
    caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" as const },
  },
};

export function createThemes(
  preset: BrandPresetName = ACTIVE_BRAND_PRESET,
  customSeedHex: string | null = CUSTOM_BRAND_SEED_HEX
): { light: AppTheme; dark: AppTheme } {
  const brand = resolveBrandPalette(preset, customSeedHex);
  const surfaces = resolveSurfacePalette(preset, customSeedHex);

  return {
    light: {
      mode: "light",
      colors: {
        brand: brand.light,
        background: {
          canvas: surfaces.light.canvas,
          elevated: surfaces.light.elevated,
          subtle: surfaces.light.subtle,
          glass: surfaces.light.glass,
          glassBorder: surfaces.light.glassBorder,
        },
        text: {
          primary: surfaces.light.textPrimary,
          secondary: surfaces.light.textSecondary,
          muted: surfaces.light.textMuted,
        },
        border: {
          subtle: surfaces.light.borderSubtle,
          strong: surfaces.light.borderStrong,
        },
        status: {
          beenThere: brand.light.primary,
          wantToGo: brand.light.accent,
          openNow: "#15803D",
          danger: "#DC2626",
        },
      },
      ...sharedMetrics,
    },
    dark: {
      mode: "dark",
      colors: {
        brand: brand.dark,
        background: {
          canvas: surfaces.dark.canvas,
          elevated: surfaces.dark.elevated,
          subtle: surfaces.dark.subtle,
          glass: surfaces.dark.glass,
          glassBorder: surfaces.dark.glassBorder,
        },
        text: {
          primary: surfaces.dark.textPrimary,
          secondary: surfaces.dark.textSecondary,
          muted: surfaces.dark.textMuted,
        },
        border: {
          subtle: surfaces.dark.borderSubtle,
          strong: surfaces.dark.borderStrong,
        },
        status: {
          beenThere: brand.dark.primary,
          wantToGo: brand.dark.accent,
          openNow: "#4ADE80",
          danger: "#F87171",
        },
      },
      ...sharedMetrics,
    },
  };
}

export const defaultThemes = createThemes();
