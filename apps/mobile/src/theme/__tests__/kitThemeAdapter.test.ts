import { toKitLabels, toKitThemeConfig } from "../kitThemeAdapter";
import { defaultThemes } from "../tokens";
describe("Unistyles -> ExpoKit KitProvider theme adapter", () => {
  it("maps light theme tokens into KitProvider overrides", () => {
    const { light } = defaultThemes;
    const config = toKitThemeConfig(light);

    expect(config.scheme).toBe("light");
    expect(config.accent).toBe("#0B3D91");
    expect(config.radius).toBe(light.radius.md);
    expect(config.colors?.light?.background).toBe("#F7F8FA");
    expect(config.colors?.light?.popover).toBe("#FFFFFF");
    expect(config.colors?.light?.card).toBe("#FFFFFF");
    expect(config.colors?.light?.primary).toBe("#0B3D91");
    expect(config.colors?.light?.accent).toBe("#FF5CAE");
    expect(config.colors?.light?.ring).toBe("#0B3D91");
  });

  it("maps dark theme tokens into KitProvider overrides", () => {
    const { dark } = defaultThemes;
    const config = toKitThemeConfig(dark);

    expect(config.scheme).toBe("dark");
    expect(config.accent).toBe("#29C1F2");
    expect(config.colors?.dark?.background).toBe("#0B1220");
    expect(config.colors?.dark?.card).toBe("#1D293B");
    expect(config.colors?.dark?.accent).toBe("#FF7AC0");
  });

  it("maps i18n keys into ExpoKit labels dictionary", () => {
    const labels = toKitLabels((key) => `es:${key}`);
    expect(labels.close).toBe("es:kit.close");
    expect(labels.cancel).toBe("es:kit.cancel");
    expect(labels.search).toBe("es:kit.search");
    expect(labels.noResults).toBe("es:kit.noResults");
  });
});
