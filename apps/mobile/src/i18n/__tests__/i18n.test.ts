import i18n, { setAppLanguage, resources } from "../index";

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
  it("maintains 100% translation key parity between en-US and es-419", () => {
    const enKeys = flattenKeys(resources["en-US"].translation).sort();
    const esKeys = flattenKeys(resources["es-419"].translation).sort();
    expect(esKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(0);
  });

  it("switches languages cleanly at runtime", async () => {
    await setAppLanguage("es-419");
    expect(i18n.language).toBe("es-419");
    expect(i18n.t("preview.statusBeenThere")).toBe("Ya Fui");

    await setAppLanguage("en-US");
    expect(i18n.language).toBe("en-US");
    expect(i18n.t("preview.statusBeenThere")).toBe("Been There");
  });
});
