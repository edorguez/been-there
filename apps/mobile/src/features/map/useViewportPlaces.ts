import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Place } from "@been-there/api-client";

import { useAppAuth } from "@/features/auth/AuthProvider";
import { defaultOfflineCache } from "@/features/offline/offlineCache";
import { createMobileApiClient } from "@/lib/apiClient";
import {
  DEFAULT_PLACE_FILTERS,
  filtersToQueryParams,
  matchesPlaceFilters,
  type PlaceFilters,
} from "./placeFilters";
import { boundsToQueryParams, type ViewportBounds } from "./viewportBounds";
import { createViewportSearchController } from "./viewportSearchController";

const SEARCH_DEBOUNCE_MS = 250;

export interface UseViewportPlacesResult {
  places: Place[];
  isLoading: boolean;
  error: string | null;
  isOfflineFallback: boolean;
  hasFetchedOnce: boolean;
  searchViewport: (bounds: ViewportBounds) => void;
}

export function useViewportPlaces(
  filters: PlaceFilters = DEFAULT_PLACE_FILTERS
): UseViewportPlacesResult {
  const { getToken, isConfigured } = useAppAuth();
  const initialCache = useMemo(
    () => defaultOfflineCache.loadCachedPlaces(),
    []
  );
  const [places, setPlaces] = useState<Place[]>(
    () => initialCache?.places ?? []
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOfflineFallback, setIsOfflineFallback] = useState(
    () => Boolean(initialCache?.places.length)
  );
  const [hasFetchedOnce, setHasFetchedOnce] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPlacesRef = useRef<Place[]>(initialCache?.places ?? []);
  const lastBoundsRef = useRef<ViewportBounds | null>(null);

  const client = useMemo(() => createMobileApiClient(getToken), [getToken]);

  const filterQuery = useMemo(() => filtersToQueryParams(filters), [filters]);

  const controller = useMemo(
    () =>
      createViewportSearchController<Place>(async (bounds) => {
        const query = boundsToQueryParams(bounds);
        const { data, error: apiError } = await client.GET("/v1/places", {
          params: {
            query: {
              ...query,
              ...filterQuery,
              limit: 200,
            },
          },
        });
        if (apiError) {
          throw new Error("Failed to load places for this area");
        }
        return data?.items ?? [];
      }),
    [client, filterQuery]
  );

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      controller.cancelPending();
    };
  }, [controller]);

  const executeSearch = useCallback(
    (bounds: ViewportBounds) => {
      if (!isConfigured) {
        return;
      }

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        setIsLoading(true);
        void controller.run(bounds).then((result) => {
          if (!result.applied) {
            return;
          }
          setIsLoading(false);
          setHasFetchedOnce(true);
          if (result.error) {
            setError(result.error);
            const fallbackSource =
              lastPlacesRef.current.length > 0
                ? lastPlacesRef.current
                : (defaultOfflineCache.loadCachedPlaces()?.places ?? []);
            const filtered = fallbackSource.filter((place) =>
              matchesPlaceFilters(place, filters)
            );
            setPlaces(filtered);
            setIsOfflineFallback(fallbackSource.length > 0);
            return;
          }
          const nextPlaces = result.items ?? [];
          lastPlacesRef.current = nextPlaces;
          defaultOfflineCache.saveCachedPlaces(nextPlaces);
          setPlaces(nextPlaces);
          setError(null);
          setIsOfflineFallback(false);
        });
      }, SEARCH_DEBOUNCE_MS);
    },
    [controller, isConfigured, filters]
  );

  const searchViewport = useCallback(
    (bounds: ViewportBounds) => {
      lastBoundsRef.current = bounds;
      executeSearch(bounds);
    },
    [executeSearch]
  );

  useEffect(() => {
    if (lastBoundsRef.current) {
      executeSearch(lastBoundsRef.current);
    }
  }, [executeSearch]);

  return {
    places,
    isLoading,
    error,
    isOfflineFallback,
    hasFetchedOnce: isConfigured ? hasFetchedOnce : true,
    searchViewport,
  };
}
