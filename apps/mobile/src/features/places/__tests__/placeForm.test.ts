import type { Place } from "@been-there/api-client";

import {
  resolveUploadContentType,
  uploadPlacePhoto,
} from "../mediaUpload";
import {
  createDefaultPlaceForm,
  formValuesToCreatePayload,
  formValuesToUpdatePayload,
  normalizeCustomTagSlug,
  placeToFormValues,
  validatePlaceForm,
} from "../placeForm";

describe("Place Create/Edit form & presigned media upload (T4.1)", () => {
  it("defaults GPS mode to been_there + Caracas fallback when coordinates omitted", () => {
    const gps = createDefaultPlaceForm({ mode: "gps" });
    expect(gps.status).toBe("been_there");
    expect(gps.verdict).toBe("solid");
    expect(gps.city).toBe("Caracas");

    const manual = createDefaultPlaceForm({ mode: "manual", city: "Madrid" });
    expect(manual.status).toBe("want_to_go");
    expect(manual.verdict).toBe("");
    expect(manual.city).toBe("Madrid");
  });

  it("validates required name, non-negative price, and WGS84 coordinate bounds", () => {
    const invalid = {
      ...createDefaultPlaceForm(),
      name: "   ",
      avgPricePerPerson: "-5",
      latitude: 95,
      longitude: -200,
    };
    expect(validatePlaceForm(invalid)).toEqual({
      name: "required",
      avgPricePerPerson: "invalid",
      latitude: "invalid",
      longitude: "invalid",
    });

    const valid = {
      ...createDefaultPlaceForm(),
      name: "Terraza Chacao",
      avgPricePerPerson: "22.5",
    };
    expect(validatePlaceForm(valid)).toEqual({});
  });

  it("normalizes bilingual custom tag labels into clean slugs", () => {
    expect(normalizeCustomTagSlug("Cerveza Fría!")).toBe("cerveza_fria");
    expect(normalizeCustomTagSlug("  Las Mercedes Crew  ")).toBe(
      "las_mercedes_crew"
    );
  });

  it("serializes Create/Update payloads and roundtrips Place -> FormValues cleanly", () => {
    const form = {
      ...createDefaultPlaceForm({ mode: "gps" }),
      name: "Burger Lab",
      neighborhood: "Las Mercedes",
      primaryCategory: "restaurant" as const,
      tagSlugs: ["burgers", "craft_beer"],
      priceTier: 2,
      avgPricePerPerson: "18",
      instagramHandle: "@burgerlabccs",
      verdict: "must_return" as const,
      isFavorite: true,
    };

    const createPayload = formValuesToCreatePayload(form);
    expect(createPayload.name).toBe("Burger Lab");
    expect(createPayload.avg_price_per_person).toBe(18);
    expect(createPayload.price_tier).toBe(2);
    expect(createPayload.external_links?.instagram_handle).toBe("burgerlabccs");
    expect(createPayload.verdict).toBe("must_return");

    const updatePayload = formValuesToUpdatePayload(form);
    expect(updatePayload.tag_slugs).toEqual(["burgers", "craft_beer"]);

    const mockPlace: Place = {
      id: "place-1",
      user_id: "user-1",
      name: "Burger Lab",
      status: "been_there",
      is_favorite: true,
      latitude: 10.4806,
      longitude: -66.9036,
      city: "Caracas",
      neighborhood: "Las Mercedes",
      address: "",
      currency: "USD",
      primary_category: "restaurant",
      price_tier: 2,
      avg_price_per_person: 18,
      verdict: "must_return",
      notes: "Great fries",
      menu_url: "",
      google_place_id: "",
      opening_hours: {},
      external_links: { instagram_handle: "burgerlabccs" },
      photos: null,
      menu_photos: null,
      tags: [
        {
          id: "t1",
          slug: "burgers",
          label_en: "Burgers",
          label_es: "Hamburguesas",
          icon: "🍔",
          tag_group: "activity",
          is_curated: true,
        },
      ],
      visit_count: 1,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };

    const roundtripped = placeToFormValues(mockPlace);
    expect(roundtripped.name).toBe("Burger Lab");
    expect(roundtripped.tagSlugs).toEqual(["burgers"]);
    expect(roundtripped.avgPricePerPerson).toBe("18");
    expect(roundtripped.instagramHandle).toBe("burgerlabccs");
  });

  it("resolves upload MIME types and runs the 3-step presign -> PUT -> attach flow", async () => {
    expect(resolveUploadContentType("image/png", "file:///a.jpg")).toBe(
      "image/png"
    );
    expect(resolveUploadContentType(null, "file:///shot.webp")).toBe(
      "image/webp"
    );
    expect(resolveUploadContentType(null, "file:///photo.unknown")).toBe(
      "image/jpeg"
    );

    const postMock = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          upload_url: "https://s3.local/put-url",
          object_key: "places/p1.jpg",
          public_url: "https://cdn.local/places/p1.jpg",
          expires_at: "2026-12-19T12:00:00Z",
        },
      })
      .mockResolvedValueOnce({ data: { id: "photo-1" } });

    const mockClient = { POST: postMock } as unknown as Parameters<
      typeof uploadPlacePhoto
    >[0]["client"];

    const fakeBlob = new Blob(["img-bytes"], { type: "image/jpeg" });
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({ blob: async () => fakeBlob })
      .mockResolvedValueOnce({ ok: true, status: 200 });

    await uploadPlacePhoto({
      client: mockClient,
      placeId: "place-1",
      photo: {
        uri: "file:///tmp/spot.jpg",
        mimeType: "image/jpeg",
        fileSize: 1234,
        kind: "place",
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    expect(postMock).toHaveBeenNthCalledWith(1, "/v1/media/presign", {
      body: {
        kind: "place",
        content_type: "image/jpeg",
        content_length: 1234,
      },
    });
    expect(mockFetch).toHaveBeenNthCalledWith(2, "https://s3.local/put-url", {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg" },
      body: fakeBlob,
    });
    expect(postMock).toHaveBeenNthCalledWith(2, "/v1/places/{id}/photos", {
      params: { path: { id: "place-1" } },
      body: {
        kind: "place",
        object_key: "places/p1.jpg",
        url: "https://cdn.local/places/p1.jpg",
      },
    });
  });
});
