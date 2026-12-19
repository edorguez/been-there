export type BrandPresetName =
  | "halftoneCyan"
  | "terracotta"
  | "amber"
  | "violet"
  | "emerald"
  | "cobalt";

export interface BrandColorScale {
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  deep: string;
  halo: string;
  pinBorder: string;
  gradientStart: string;
  gradientEnd: string;
}

export interface SurfaceScale {
  canvas: string;
  elevated: string;
  subtle: string;
  glass: string;
  glassBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  borderStrong: string;
}

export interface BrandPreset {
  name: BrandPresetName;
  seedHex: string;
  light: BrandColorScale;
  dark: BrandColorScale;
  surfaces?: {
    light: SurfaceScale;
    dark: SurfaceScale;
  };
}

/**
 * SINGLE-VARIABLE BRAND THEME SWITCH
 * -----------------------------------------------------------------------------
 * Change this ONE constant to re-theme the entire app (buttons, chips, map pin
 * halos, active states, surfaces, glass tints, and gradients in both Light and
 * Dark mode) without touching any screen or component style file.
 */
export const ACTIVE_BRAND_PRESET: BrandPresetName = "halftoneCyan";

/**
 * Optional custom hex override: set to a valid "#RRGGBB" string (e.g. "#7C3AED")
 * to automatically derive a complete light & dark palette from any single color.
 * Leave as null to use ACTIVE_BRAND_PRESET above.
 */
export const CUSTOM_BRAND_SEED_HEX: string | null = null;

interface RGB {
  r: number;
  g: number;
  b: number;
}

function parseHex(hex: string): RGB {
  const normalized = hex.replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    throw new Error(`Invalid hex color "${hex}". Expected format "#RRGGBB".`);
  }
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function toHex({ r, g, b }: RGB): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((channel) => channel.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function mixHex(baseHex: string, targetHex: string, weight: number): string {
  const a = parseHex(baseHex);
  const b = parseHex(targetHex);
  const t = Math.max(0, Math.min(1, weight));
  return toHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = parseHex(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function readableOnColor(bgHex: string): string {
  const darkInk = "#171412";
  const lightInk = "#FFFDFB";
  return contrastRatio(bgHex, darkInk) >= contrastRatio(bgHex, lightInk)
    ? darkInk
    : lightInk;
}

/**
 * Derives complete Light and Dark brand color tokens from any single seed hex.
 */
export function deriveBrandPaletteFromHex(
  seedHex: string,
  accentHex?: string
): { light: BrandColorScale; dark: BrandColorScale } {
  const primaryLight = toHex(parseHex(seedHex));
  const secondaryLight = accentHex
    ? toHex(parseHex(accentHex))
    : mixHex(primaryLight, "#F59E0B", 0.35);

  const primaryDark = mixHex(primaryLight, "#FFFFFF", 0.18);
  const secondaryDark = mixHex(secondaryLight, "#FFFFFF", 0.16);

  return {
    light: {
      primary: primaryLight,
      primaryPressed: mixHex(primaryLight, "#000000", 0.16),
      primarySoft: withAlpha(primaryLight, 0.12),
      onPrimary: readableOnColor(primaryLight),
      accent: secondaryLight,
      accentSoft: withAlpha(secondaryLight, 0.16),
      deep: mixHex(primaryLight, "#0B1B33", 0.48),
      halo: withAlpha(primaryLight, 0.28),
      pinBorder: "#FFFFFF",
      gradientStart: primaryLight,
      gradientEnd: secondaryLight,
    },
    dark: {
      primary: primaryDark,
      primaryPressed: mixHex(primaryDark, "#FFFFFF", 0.12),
      primarySoft: withAlpha(primaryDark, 0.2),
      onPrimary: readableOnColor(primaryDark),
      accent: secondaryDark,
      accentSoft: withAlpha(secondaryDark, 0.22),
      deep: mixHex(primaryDark, "#0B1B33", 0.35),
      halo: withAlpha(primaryDark, 0.36),
      pinBorder: "#1C1917",
      gradientStart: primaryDark,
      gradientEnd: secondaryDark,
    },
  };
}

export const DEFAULT_SURFACES: { light: SurfaceScale; dark: SurfaceScale } = {
  light: {
    canvas: "#FAF7F2",
    elevated: "#FFFFFF",
    subtle: "#F2ECE4",
    glass: "rgba(255, 253, 250, 0.82)",
    glassBorder: "rgba(28, 25, 23, 0.08)",
    textPrimary: "#1C1917",
    textSecondary: "#57534E",
    textMuted: "#78716C",
    borderSubtle: "#E7E0D6",
    borderStrong: "#D6CEC2",
  },
  dark: {
    canvas: "#12100E",
    elevated: "#1C1917",
    subtle: "#26221F",
    glass: "rgba(28, 25, 23, 0.80)",
    glassBorder: "rgba(255, 250, 245, 0.10)",
    textPrimary: "#FAF7F2",
    textSecondary: "#D6D3D1",
    textMuted: "#A8A29E",
    borderSubtle: "#2E2925",
    borderStrong: "#44403C",
  },
};

function createPreset(
  name: BrandPresetName,
  seedHex: string,
  accentHex: string
): BrandPreset {
  return {
    name,
    seedHex,
    ...deriveBrandPaletteFromHex(seedHex, accentHex),
  };
}

export const BRAND_PRESETS: Record<BrandPresetName, BrandPreset> = {
  halftoneCyan: {
    name: "halftoneCyan",
    seedHex: "#00A3D9",
    light: {
      primary: "#00A3D9",
      primaryPressed: "#0086B3",
      primarySoft: "rgba(0, 163, 217, 0.14)",
      onPrimary: "#061326",
      accent: "#FF5CAE",
      accentSoft: "rgba(255, 92, 174, 0.16)",
      deep: "#0B3D91",
      halo: "rgba(0, 163, 217, 0.28)",
      pinBorder: "#FFFFFF",
      gradientStart: "#00A3D9",
      gradientEnd: "#0B3D91",
    },
    dark: {
      primary: "#29C1F2",
      primaryPressed: "#56D1F7",
      primarySoft: "rgba(41, 193, 242, 0.20)",
      onPrimary: "#061326",
      accent: "#FF7AC0",
      accentSoft: "rgba(255, 122, 192, 0.22)",
      deep: "#1E56C5",
      halo: "rgba(41, 193, 242, 0.36)",
      pinBorder: "#0B1B33",
      gradientStart: "#29C1F2",
      gradientEnd: "#0B3D91",
    },
    surfaces: {
      light: {
        canvas: "#EEF6FF",
        elevated: "#FFFFFF",
        subtle: "#DFEEFF",
        glass: "rgba(255, 255, 255, 0.72)",
        glassBorder: "rgba(11, 61, 145, 0.12)",
        textPrimary: "#081B36",
        textSecondary: "#2B4C7E",
        textMuted: "#5B78A0",
        borderSubtle: "#D0E4FA",
        borderStrong: "#A9CCF2",
      },
      dark: {
        canvas: "#071326",
        elevated: "#0D203D",
        subtle: "#142D54",
        glass: "rgba(13, 32, 61, 0.72)",
        glassBorder: "rgba(238, 246, 255, 0.14)",
        textPrimary: "#EEF6FF",
        textSecondary: "#B8D4F5",
        textMuted: "#7EA3CC",
        borderSubtle: "#1B3763",
        borderStrong: "#2A4E85",
      },
    },
  },
  terracotta: createPreset("terracotta", "#D95D39", "#F0A202"),
  amber: createPreset("amber", "#D97706", "#F97316"),
  violet: createPreset("violet", "#7C3AED", "#EC4899"),
  emerald: createPreset("emerald", "#059669", "#14B8A6"),
  cobalt: createPreset("cobalt", "#2563EB", "#06B6D4"),
};

export function resolveBrandPalette(
  preset: BrandPresetName = ACTIVE_BRAND_PRESET,
  customSeedHex: string | null = CUSTOM_BRAND_SEED_HEX
): { light: BrandColorScale; dark: BrandColorScale } {
  if (customSeedHex) {
    return deriveBrandPaletteFromHex(customSeedHex);
  }
  return BRAND_PRESETS[preset];
}

export function resolveSurfacePalette(
  preset: BrandPresetName = ACTIVE_BRAND_PRESET,
  customSeedHex: string | null = CUSTOM_BRAND_SEED_HEX
): { light: SurfaceScale; dark: SurfaceScale } {
  if (customSeedHex) {
    return DEFAULT_SURFACES;
  }
  return BRAND_PRESETS[preset].surfaces ?? DEFAULT_SURFACES;
}
