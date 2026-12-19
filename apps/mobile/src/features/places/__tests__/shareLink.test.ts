import { createDefaultPlaceForm } from "../placeForm";
import {
  candidateToPlaceFormValues,
  extractSharedMapsUrl,
} from "../shareLink";

describe("Google Maps share-link & enrichment helpers (T4.2)", () => {
  it("extracts Google Maps URLs cleanly from OS Share Sheet text", () => {
    expect(
      extractSharedMapsUrl(
        "Check out this bar! https://maps.app.goo.gl/abc123XYZ lets go"
      )
    ).toBe("https://maps.app.goo.gl/abc123XYZ");

    expect(
      extractSharedMapsUrl("https://www.google.com/maps/place/Cafe/@10.4,-66.8")
    ).toBe("https://www.google.com/maps/place/Cafe/@10.4,-66.8");

    expect(extractSharedMapsUrl("https://evil.example.com/foo")).toBeNull();
    expect(extractSharedMapsUrl("No links here")).toBeNull();
  });

  it("maps PlaceCandidate into PlaceFormValues while preserving fallback city/status", () => {
    const base = createDefaultPlaceForm({ mode: "manual", city: "Caracas" });
    const next = candidateToPlaceFormValues(
      {
        name: "Terraza Avila",
        address: "Av. Principal, Las Mercedes",
        city: "",
        neighborhood: "Las Mercedes",
        latitude: 10.4812,
        longitude: -66.8599,
        primary_category: "bar",
        price_tier: 3,
      },
      base
    );

    expect(next.name).toBe("Terraza Avila");
    expect(next.city).toBe("Caracas");
    expect(next.neighborhood).toBe("Las Mercedes");
    expect(next.latitude).toBe(10.4812);
    expect(next.longitude).toBe(-66.8599);
    expect(next.primaryCategory).toBe("bar");
    expect(next.priceTier).toBe(3);
    expect(next.status).toBe("want_to_go");
  });
});
