import type { Place } from "@been-there/api-client";

import { matchesPlaceFilters, DEFAULT_PLACE_FILTERS } from "@/features/map/placeFilters";
import {
  applyOptimisticFavorite,
  applyOptimisticStatus,
  createOfflineCache,
  executeOptimisticMutation,
  type KeyValueStorage,
} from "../offlineCache";

function createTestStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getString: (k) => map.get(k),
    set: (k, v) => {
      map.set(k, v);
    },
    delete: (k) => {
      map.delete(k);
    },
  };
}

const makePlace = (overrides: Partial<Place>): Place => ({
  id: "p1",
  user_id: "u1",
  name: "Terraza CCS",
  status: "want_to_go",
  is_favorite: false,
  latitude: 10.48,
  longitude: -66.9,
  city: "Caracas",
  neighborhood: "Las Mercedes",
  address: "",
  currency: "USD",
  primary_category: "bar",
  tags: null,
  photos: null,
  menu_photos: null,
  menu_url: "",
  notes: "",
  opening_hours: {},
  external_links: {},
  google_place_id: "",
  visit_count: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

describe("Offline MMKV cache & optimistic mutations (T5.1)", () => {
  it("persists and restores cached places and place details safely", () => {
    const storage = createTestStorage();
    const cache = createOfflineCache(storage);

    expect(cache.loadCachedPlaces()).toBeNull();
    expect(cache.loadCachedPlaceDetail("p1")).toBeNull();

    const p1 = makePlace({ id: "p1", name: "Spot One" });
    cache.saveCachedPlaces([p1]);
    cache.saveCachedPlaceDetail(p1);

    const loaded = cache.loadCachedPlaces();
    expect(loaded?.places).toHaveLength(1);
    expect(loaded?.places[0]?.name).toBe("Spot One");
    expect(cache.loadCachedPlaceDetail("p1")?.id).toBe("p1");

    // Corrupted JSON never crashes.
    storage.set("beenthere.cache.places.v1", "{bad-json");
    expect(cache.loadCachedPlaces()).toBeNull();

    cache.clear();
    expect(cache.loadCachedPlaceDetail("p1")).toBeNull();
  });

  it("supports offline/tile-outage filtering over cached results vs empty state", () => {
    const cache = createOfflineCache(createTestStorage());
    const places = [
      makePlace({ id: "p1", primary_category: "bar" }),
      makePlace({ id: "p2", primary_category: "cafe" }),
    ];
    cache.saveCachedPlaces(places);

    const cached = cache.loadCachedPlaces()?.places ?? [];
    const matching = cached.filter((p) =>
      matchesPlaceFilters(p, {
        ...DEFAULT_PLACE_FILTERS,
        primaryCategory: "cafe",
      })
    );
    expect(matching.map((p) => p.id)).toEqual(["p2"]);

    cache.clear();
    expect(cache.loadCachedPlaces()).toBeNull();
  });

  it("applies optimistic favorite/status toggles and rolls back on failure", async () => {
    const initial = [makePlace({ id: "p1", is_favorite: false, status: "want_to_go" })];
    const fav = applyOptimisticFavorite(initial, "p1", true);
    expect(fav[0]?.is_favorite).toBe(true);

    const visited = applyOptimisticStatus(fav, "p1", "been_there");
    expect(visited[0]?.status).toBe("been_there");

    let state = initial[0]!;
    const ok = await executeOptimisticMutation({
      current: state,
      optimistic: { ...state, is_favorite: true },
      onUpdate: (next) => {
        state = next;
      },
      commit: async () => undefined,
    });
    expect(ok).toBe(true);
    expect(state.is_favorite).toBe(true);

    let rolledBack = false;
    const failed = await executeOptimisticMutation({
      current: state,
      optimistic: { ...state, is_favorite: false },
      onUpdate: (next) => {
        state = next;
      },
      commit: async () => {
        throw new Error("offline");
      },
      onError: () => {
        rolledBack = true;
      },
    });
    expect(failed).toBe(false);
    expect(rolledBack).toBe(true);
    expect(state.is_favorite).toBe(true);
  });
});
