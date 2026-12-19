import type { Place } from "@been-there/api-client";

export interface KeyValueStorage {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  delete: (key: string) => void;
}

const PLACES_CACHE_KEY = "beenthere.cache.places.v1";
const PLACE_DETAIL_PREFIX = "beenthere.cache.place.v1.";

function createMemoryStorage(): KeyValueStorage {
  const store = new Map<string, string>();
  return {
    getString: (key) => store.get(key),
    set: (key, value) => {
      store.set(key, value);
    },
    delete: (key) => {
      store.delete(key);
    },
  };
}

/**
 * Resolves a fast key-value store: uses `react-native-mmkv` when available in
 * native dev/production builds and falls back cleanly in Jest, web, or Expo Go.
 */
function createDefaultStorage(): KeyValueStorage {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mmkvModule = require("react-native-mmkv") as {
      MMKV?: new (opts?: { id?: string }) => KeyValueStorage;
    };
    if (mmkvModule?.MMKV) {
      return new mmkvModule.MMKV({ id: "been-there-offline" });
    }
  } catch {
    // Gracefully fall back to in-memory storage when MMKV native module isn't linked.
  }
  return createMemoryStorage();
}

export interface CachedPlacesPayload {
  places: Place[];
  savedAt: string;
}

export interface OfflineCache {
  saveCachedPlaces: (places: Place[]) => void;
  loadCachedPlaces: () => CachedPlacesPayload | null;
  saveCachedPlaceDetail: (place: Place) => void;
  loadCachedPlaceDetail: (id: string) => Place | null;
  clear: () => void;
}

export function createOfflineCache(
  storage: KeyValueStorage = createDefaultStorage()
): OfflineCache {
  const trackedKeys = new Set<string>();

  return {
    saveCachedPlaces(places) {
      const payload: CachedPlacesPayload = {
        places,
        savedAt: new Date().toISOString(),
      };
      try {
        storage.set(PLACES_CACHE_KEY, JSON.stringify(payload));
        trackedKeys.add(PLACES_CACHE_KEY);
      } catch {
        // Ignore quota/serialization errors so offline caching never breaks UX.
      }
    },

    loadCachedPlaces() {
      const raw = storage.getString(PLACES_CACHE_KEY);
      if (!raw) {
        return null;
      }
      try {
        const parsed = JSON.parse(raw) as Partial<CachedPlacesPayload>;
        if (!Array.isArray(parsed.places) || typeof parsed.savedAt !== "string") {
          return null;
        }
        return { places: parsed.places, savedAt: parsed.savedAt };
      } catch {
        return null;
      }
    },

    saveCachedPlaceDetail(place) {
      const key = `${PLACE_DETAIL_PREFIX}${place.id}`;
      try {
        storage.set(key, JSON.stringify(place));
        trackedKeys.add(key);
      } catch {
        // Ignore storage write errors cleanly.
      }
    },

    loadCachedPlaceDetail(id) {
      const raw = storage.getString(`${PLACE_DETAIL_PREFIX}${id}`);
      if (!raw) {
        return null;
      }
      try {
        const parsed = JSON.parse(raw) as Place;
        return parsed && typeof parsed.id === "string" ? parsed : null;
      } catch {
        return null;
      }
    },

    clear() {
      for (const key of trackedKeys) {
        storage.delete(key);
      }
      storage.delete(PLACES_CACHE_KEY);
      trackedKeys.clear();
    },
  };
}

export const defaultOfflineCache = createOfflineCache();

export function applyOptimisticFavorite(
  places: readonly Place[],
  placeId: string,
  nextFavorite: boolean
): Place[] {
  return places.map((place) =>
    place.id === placeId ? { ...place, is_favorite: nextFavorite } : place
  );
}

export function applyOptimisticStatus(
  places: readonly Place[],
  placeId: string,
  nextStatus: Place["status"]
): Place[] {
  return places.map((place) =>
    place.id === placeId ? { ...place, status: nextStatus } : place
  );
}

export interface OptimisticMutationOptions<T> {
  current: T;
  optimistic: T;
  onUpdate: (next: T) => void;
  commit: () => Promise<void>;
  onError?: (err: unknown) => void;
}

/**
 * Applies an optimistic state update immediately, persists via `commit()`,
 * and rolls back automatically if the server mutation fails.
 */
export async function executeOptimisticMutation<T>({
  current,
  optimistic,
  onUpdate,
  commit,
  onError,
}: OptimisticMutationOptions<T>): Promise<boolean> {
  onUpdate(optimistic);
  try {
    await commit();
    return true;
  } catch (err) {
    onUpdate(current);
    onError?.(err);
    return false;
  }
}
