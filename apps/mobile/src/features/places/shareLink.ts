import type { components } from "@been-there/api-client";

import type { PlaceFormValues } from "./placeForm";

export type PlaceCandidate = components["schemas"]["PlaceCandidate"];

const URL_REGEX = /https:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.com|(?:www\.)?google\.com\/maps)[^\s]*/i;

/**
 * Extracts the first supported Google Maps URL from raw OS Share Sheet text.
 */
export function extractSharedMapsUrl(rawText: string): string | null {
  const match = rawText.trim().match(URL_REGEX);
  return match ? match[0] : null;
}

const VALID_CATEGORIES = new Set<PlaceFormValues["primaryCategory"]>([
  "bar",
  "nightclub",
  "restaurant",
  "fast_food",
  "cafe",
  "cinema",
  "entertainment",
  "live_music",
  "outdoors",
  "other",
]);

/**
 * Maps an enrichment PlaceCandidate into PlaceFormValues while keeping any
 * user-selected status or city fallback intact when omitted by the provider.
 */
export function candidateToPlaceFormValues(
  candidate: PlaceCandidate,
  base: PlaceFormValues
): PlaceFormValues {
  const category = VALID_CATEGORIES.has(
    candidate.primary_category as PlaceFormValues["primaryCategory"]
  )
    ? (candidate.primary_category as PlaceFormValues["primaryCategory"])
    : base.primaryCategory;

  return {
    ...base,
    name: candidate.name || base.name,
    address: candidate.address || base.address,
    city: candidate.city || base.city,
    neighborhood: candidate.neighborhood || base.neighborhood,
    latitude:
      Number.isFinite(candidate.latitude) && candidate.latitude !== 0
        ? candidate.latitude
        : base.latitude,
    longitude:
      Number.isFinite(candidate.longitude) && candidate.longitude !== 0
        ? candidate.longitude
        : base.longitude,
    primaryCategory: category,
    priceTier: candidate.price_tier ?? base.priceTier,
  };
}
