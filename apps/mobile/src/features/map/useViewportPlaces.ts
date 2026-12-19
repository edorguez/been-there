import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Place } from "@been-there/api-client";

import { useAppAuth } from "@/features/auth/AuthProvider";
import { createMobileApiClient } from "@/lib/apiClient";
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

export function useViewportPlaces(): UseViewportPlacesResult {
  const { getToken, isConfigured } = useAppAuth();
  const [places, setPlaces] = useState<Place[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);
  const [hasFetchedOnce, setHasFetchedOnce] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPlacesRef = useRef<Place[]>([]);

  const client = useMemo(() => createMobileApiClient(getToken), [getToken]);

  const controller = useMemo(
    () =>
      createViewportSearchController<Place>(async (bounds) => {
        const query = boundsToQueryParams(bounds);
        const { data, error: apiError } = await client.GET("/v1/places", {
          params: {
            query: {
              ...query,
              limit: 200,
            },
          },
        });
        if (apiError) {
          throw new Error("Failed to load places for this area");
        }
        return data?.items ?? [];
      }),
    [client]
  );

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      controller.cancelPending();
    };
  }, [controller]);

  const searchViewport = useCallback(
    (bounds: ViewportBounds) => {
      if (!isConfigured) {
        setHasFetchedOnce(true);
        setIsLoading(false);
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
            setIsOfflineFallback(lastPlacesRef.current.length > 0);
            return;
          }
          const nextPlaces = result.items ?? [];
          lastPlacesRef.current = nextPlaces;
          setPlaces(nextPlaces);
          setError(null);
          setIsOfflineFallback(false);
        });
      }, SEARCH_DEBOUNCE_MS);
    },
    [controller, isConfigured]
  );

  return {
    places,
    isLoading,
    error,
    isOfflineFallback,
    hasFetchedOnce,
    searchViewport,
  };
}
