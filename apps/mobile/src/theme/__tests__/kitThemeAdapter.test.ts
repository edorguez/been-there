import { toKitLabels, toKitThemeConfig } from "../kitThemeAdapter";
import { createThemes } from "../tokens";
import { resolveReducedTransparency } from "../useReducedTransparency";

describe("Unistyles -> ExpoKit KitProvider theme adapter", () => {
  it("maps Halftone Cyan light theme tokens into KitProvider overrides", () => {
    const { light } = createThemes("halftoneCyan", null);
    const config = toKitThemeConfig(light);

    expect(config.scheme).toBe("light");
    expect(config.accent).toBe("#00A3D9");
    expect(config.radius).toBe(light.radius.md);
    expect(config.colors?.light?.background).toBe("#EEF6FF");
    expect(config.colors?.light?.card).toBe("#FFFFFF");
    expect(config.colors?.light?.primary).toBe("#00A3D9");
    expect(config.colors?.light?.accent).toBe("#FF5CAE");
    expect(config.colors?.light?.ring).toBe("#00A3D9");
  });

  it("maps Halftone Cyan dark theme tokens into KitProvider overrides", () => {
    const { dark } = createThemes("halftoneCyan", null);
    const config = toKitThemeConfig(dark);

    expect(config.scheme).toBe("dark");
    expect(config.accent).toBe("#29C1F2");
    expect(config.colors?.dark?.background).toBe("#071326");
    expect(config.colors?.dark?.card).toBe("#0D203D");
    expect(config.colors?.dark?.accent).toBe("#FF7AC0");
  });

  it("stays synchronized when switching to another brand preset", () => {
    const { light } = createThemes("terracotta", null);
    const config = toKitThemeConfig(light);

    expect(config.accent).toBe("#D95D39");
    expect(config.colors?.light?.background).toBe("#FAF7F2");
    expect(config.colors?.light?.primary).toBe("#D95D39");
  });

  it("resolves reduced transparency override over OS setting", () => {
    expect(resolveReducedTransparency(false, null)).toBe(false);
    expect(resolveReducedTransparency(true, null)).toBe(true);
    expect(resolveReducedTransparency(false, true)).toBe(true);
    expect(resolveReducedTransparency(true, false)).toBe(false);
  });

  it("maps i18n keys into ExpoKit labels dictionary", () => {
    const labels = toKitLabels((key) => `es:${key}`);
    expect(labels.close).toBe("es:kit.close");
    expect(labels.cancel).toBe("es:kit.cancel");
    expect(labels.search).toBe("es:kit.search");
    expect(labels.noResults).toBe("es:kit.noResults");
  });
});
