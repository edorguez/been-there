import {
  ACTIVE_BRAND_PRESET,
  BRAND_PRESETS,
  deriveBrandPaletteFromHex,
  resolveBrandPalette,
  type BrandPresetName,
} from "../brandPalette";
import { createThemes } from "../tokens";

describe("Single-variable brand palette engine", () => {
  it("defaults to halftoneCyan preset with matching surface and glass tokens", () => {
    expect(ACTIVE_BRAND_PRESET).toBe("halftoneCyan");
    const resolved = resolveBrandPalette();
    expect(resolved.light.primary).toBe("#00A3D9");
    expect(resolved.light.accent).toBe("#FF5CAE");
    expect(resolved.light.deep).toBe("#0B3D91");

    const themes = createThemes();
    expect(themes.light.colors.background.canvas).toBe("#EEF6FF");
    expect(themes.light.colors.background.elevated).toBe("#FFFFFF");
    expect(themes.dark.colors.background.canvas).toBe("#071326");
  });

  it("produces complete light and dark tokens for every built-in preset", () => {
    const names = Object.keys(BRAND_PRESETS) as BrandPresetName[];
    expect(names).toEqual([
      "halftoneCyan",
      "terracotta",
      "amber",
      "violet",
      "emerald",
      "cobalt",
    ]);

    for (const name of names) {
      const themes = createThemes(name, null);
      expect(themes.light.colors.brand.primary).toMatch(/^#[0-9A-F]{6}$/);
      expect(themes.dark.colors.brand.primary).toMatch(/^#[0-9A-F]{6}$/);
      expect(themes.light.colors.brand.deep).toMatch(/^#[0-9A-F]{6}$/);
      expect(themes.dark.colors.brand.deep).toMatch(/^#[0-9A-F]{6}$/);
      expect(themes.light.colors.status.beenThere).toBe(
        themes.light.colors.brand.primary
      );
      expect(themes.dark.colors.status.wantToGo).toBe(
        themes.dark.colors.brand.accent
      );
    }

    const warmThemes = createThemes("terracotta", null);
    const cyanThemes = createThemes("halftoneCyan", null);
    expect(warmThemes.light.colors.background.canvas).toBe("#FAF7F2");
    expect(cyanThemes.light.colors.background.canvas).toBe("#EEF6FF");
    expect(warmThemes.light.colors.background.glass).not.toBe(
      cyanThemes.light.colors.background.glass
    );
  });

  it("derives light and dark scales from any arbitrary custom hex seed", () => {
    const customPurple = deriveBrandPaletteFromHex("#7c3aed");
    expect(customPurple.light.primary).toBe("#7C3AED");
    expect(customPurple.light.onPrimary).toBe("#FFFDFB");
    expect(customPurple.dark.primary).not.toBe(customPurple.light.primary);
    expect(customPurple.light.halo).toContain("rgba(");

    const customGreen = resolveBrandPalette("terracotta", "#10B981");
    expect(customGreen.light.primary).toBe("#10B981");
  });

  it("rejects malformed hex colors", () => {
    expect(() => deriveBrandPaletteFromHex("not-a-color")).toThrow(
      /Invalid hex color/
    );
  });
});
