import * as Localization from "expo-localization";
import i18n, {
  detectInitialLanguage,
  resources,
  setAppLanguage,
} from "../index";

function flattenKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return flattenKeys(value as Record<string, unknown>, next);
    }
    return [next];
  });
}

describe("i18n configuration (en-US & es-419)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("maintains 100% translation key parity between en-US and es-419", () => {
    const enKeys = flattenKeys(resources["en-US"].translation).sort();
    const esKeys = flattenKeys(resources["es-419"].translation).sort();
    expect(esKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(0);
  });

  it("detects Spanish LATAM for Spanish device locales and falls back to en-US", () => {
    jest
      .spyOn(Localization, "getLocales")
      .mockReturnValueOnce([{ languageCode: "es" } as Localization.Locale]);
    expect(detectInitialLanguage()).toBe("es-419");

    jest
      .spyOn(Localization, "getLocales")
      .mockReturnValueOnce([{ languageCode: "fr" } as Localization.Locale]);
    expect(detectInitialLanguage()).toBe("en-US");

    jest
      .spyOn(Localization, "getLocales")
      .mockReturnValueOnce([] as unknown as ReturnType<typeof Localization.getLocales>);
    expect(detectInitialLanguage()).toBe("en-US");
  });

  it("switches languages cleanly at runtime", async () => {
    await setAppLanguage("es-419");
    expect(i18n.language).toBe("es-419");
    expect(i18n.t("preview.statusBeenThere")).toBe("Ya Fui");
    expect(i18n.t("preview.presets.terracotta")).toBe("Terracota");

    await setAppLanguage("en-US");
    expect(i18n.language).toBe("en-US");
    expect(i18n.t("preview.statusBeenThere")).toBe("Been There");
    expect(i18n.t("preview.presets.terracotta")).toBe("Terracotta");
  });
});
