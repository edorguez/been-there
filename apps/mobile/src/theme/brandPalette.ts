export type BrandPresetName =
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
  halo: string;
  pinBorder: string;
  gradientStart: string;
  gradientEnd: string;
}

export interface BrandPreset {
  name: BrandPresetName;
  seedHex: string;
  light: BrandColorScale;
  dark: BrandColorScale;
}

/**
 * SINGLE-VARIABLE BRAND THEME SWITCH
 * -----------------------------------------------------------------------------
 * Change this ONE constant to re-theme the entire app (buttons, chips, map pin
 * halos, active states, and gradients in both Light and Dark mode) without
 * touching any screen or component style file.
 */
export const ACTIVE_BRAND_PRESET: BrandPresetName = "terracotta";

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
      halo: withAlpha(primaryDark, 0.36),
      pinBorder: "#1C1917",
      gradientStart: primaryDark,
      gradientEnd: secondaryDark,
    },
  };
}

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
