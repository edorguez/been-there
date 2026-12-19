import { createDefaultPlaceForm } from "../placeForm";
import { draftToPlaceFormValues } from "../screenshotImport";

describe("AI screenshot/menu draft mapping (T4.3)", () => {
  it("maps Gemini ExtractedPlaceDraft into PlaceFormValues with menu highlights", () => {
    const base = createDefaultPlaceForm({ mode: "manual", city: "Caracas" });
    const mapped = draftToPlaceFormValues(
      {
        name: "Azotea CCS",
        city: "Caracas",
        neighborhood: "Las Mercedes",
        primary_category: "bar",
        tag_slugs: ["rooftop", "cocktails"],
        avg_price_per_person: 28,
        price_tier: 3,
        instagram_handle: "@azoteaccs",
        notes: "Open Thu-Sun",
        menu_highlights: ["Margarita", "Smash Burger"],
      },
      base
    );

    expect(mapped.name).toBe("Azotea CCS");
    expect(mapped.neighborhood).toBe("Las Mercedes");
    expect(mapped.primaryCategory).toBe("bar");
    expect(mapped.tagSlugs).toEqual(["rooftop", "cocktails"]);
    expect(mapped.avgPricePerPerson).toBe("28");
    expect(mapped.priceTier).toBe(3);
    expect(mapped.instagramHandle).toBe("azoteaccs");
    expect(mapped.notes).toContain("Open Thu-Sun");
    expect(mapped.notes).toContain("Menu: Margarita, Smash Burger");
  });

  it("falls back gracefully when optional draft fields are missing", () => {
    const base = createDefaultPlaceForm({ mode: "manual", city: "Madrid" });
    const mapped = draftToPlaceFormValues(
      {
        name: "La Esquina",
        primary_category: "invalid_cat",
      },
      base
    );

    expect(mapped.name).toBe("La Esquina");
    expect(mapped.city).toBe("Madrid");
    expect(mapped.primaryCategory).toBe("bar");
  });
});
