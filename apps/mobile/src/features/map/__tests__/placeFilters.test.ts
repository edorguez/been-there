import type { Place } from "@been-there/api-client";

import { resolveAdBannerConfig } from "@/components/ads/adBannerConfig";
import {
  DEFAULT_PLACE_FILTERS,
  countActiveFilters,
  filtersToQueryParams,
  matchesPlaceFilters,
  type PlaceFilters,
} from "../placeFilters";
import { resolveSelectionAfterPlacesUpdate } from "../sheetSelection";

const makePlace = (overrides: Partial<Place>): Place => ({
  id: "p1",
  user_id: "u1",
  name: "Rooftop Caracas",
  status: "been_there",
  is_favorite: false,
  latitude: 10.4806,
  longitude: -66.9036,
  city: "Caracas",
  neighborhood: "Las Mercedes",
  address: "",
  currency: "USD",
  primary_category: "bar",
  avg_price_per_person: 25,
  is_open_now: true,
  tags: [
    {
      id: "t1",
      slug: "pool",
      label_en: "Pool",
      label_es: "Billar",
      icon: "🎱",
      tag_group: "activity",
      is_curated: true,
    },
    {
      id: "t2",
      slug: "burgers",
      label_en: "Burgers",
      label_es: "Hamburguesas",
      icon: "🍔",
      tag_group: "activity",
      is_curated: true,
    },
  ],
  photos: null,
  menu_photos: null,
  menu_url: "",
  notes: "",
  opening_hours: {},
  external_links: {},
  google_place_id: "",
  visit_count: 1,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

describe("Place multi-filters & AdBannerSlot config (T3.5)", () => {
  it("counts active filters and serializes API query parameters accurately", () => {
    expect(countActiveFilters(DEFAULT_PLACE_FILTERS)).toBe(0);
    expect(filtersToQueryParams(DEFAULT_PLACE_FILTERS)).toEqual({});

    const active: PlaceFilters = {
      status: "been_there",
      primaryCategory: "bar",
      tags: ["pool", "burgers"],
      tagMatch: "all",
      maxPricePerPerson: 30,
      openNow: true,
      query: "  mercedes ",
    };
    expect(countActiveFilters(active)).toBe(7);
    expect(filtersToQueryParams(active)).toEqual({
      status: "been_there",
      primary_category: "bar",
      tags: "pool,burgers",
      tag_match: "all",
      max_price_per_person: "30",
      open_now: "true",
      q: "mercedes",
    });
  });

  it("clears pin and card selection when a filter removes the selected place", () => {
    const places = [
      makePlace({ id: "selected-bar", primary_category: "bar", avg_price_per_person: 40 }),
      makePlace({ id: "cheap-cafe", primary_category: "cafe", avg_price_per_person: 12 }),
    ];

    const filtered = places.filter((p) =>
      matchesPlaceFilters(p, {
        ...DEFAULT_PLACE_FILTERS,
        maxPricePerPerson: 20,
      })
    );
    expect(filtered.map((p) => p.id)).toEqual(["cheap-cafe"]);
    expect(
      resolveSelectionAfterPlacesUpdate("selected-bar", filtered)
    ).toBeNull();
  });

  it("supports AND/OR multi-tag matching and open-now filtering", () => {
    const place = makePlace({});
    expect(
      matchesPlaceFilters(place, {
        ...DEFAULT_PLACE_FILTERS,
        tags: ["pool", "burgers"],
        tagMatch: "all",
        openNow: true,
      })
    ).toBe(true);

    expect(
      matchesPlaceFilters(place, {
        ...DEFAULT_PLACE_FILTERS,
        tags: ["pool", "karaoke"],
        tagMatch: "all",
      })
    ).toBe(false);

    expect(
      matchesPlaceFilters(place, {
        ...DEFAULT_PLACE_FILTERS,
        tags: ["pool", "karaoke"],
        tagMatch: "any",
      })
    ).toBe(true);
  });

  it("collapses AdBannerSlot cleanly on web, offline, or placeholder keys", () => {
    const placeholderEnv = {
      iosAppKey: "replace_me",
      iosBannerUnitId: "replace_me",
      androidAppKey: "",
      androidBannerUnitId: "",
    };
    expect(resolveAdBannerConfig("ios", placeholderEnv, false)).toEqual({
      enabled: false,
      appKey: null,
      adUnitId: null,
      height: 0,
    });

    const realEnv = {
      iosAppKey: "ios_app_key_123",
      iosBannerUnitId: "ios_banner_456",
      androidAppKey: "android_app_key_123",
      androidBannerUnitId: "android_banner_456",
    };
    expect(resolveAdBannerConfig("web", realEnv, false).enabled).toBe(false);
    expect(resolveAdBannerConfig("ios", realEnv, true)).toEqual({
      enabled: false,
      appKey: null,
      adUnitId: null,
      height: 0,
    });
    expect(resolveAdBannerConfig("ios", realEnv, false)).toEqual({
      enabled: true,
      appKey: "ios_app_key_123",
      adUnitId: "ios_banner_456",
      height: 50,
    });
    expect(resolveAdBannerConfig("android", realEnv, false)).toEqual({
      enabled: true,
      appKey: "android_app_key_123",
      adUnitId: "android_banner_456",
      height: 50,
    });
  });
});
