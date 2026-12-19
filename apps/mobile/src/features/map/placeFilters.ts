import type { Place } from "@been-there/api-client";

export type PlaceStatusFilter = "" | "been_there" | "want_to_go";
export type PlaceCategoryFilter = "" | Place["primary_category"];
export type TagMatchMode = "any" | "all";

export interface PlaceFilters {
  status: PlaceStatusFilter;
  primaryCategory: PlaceCategoryFilter;
  tags: string[];
  tagMatch: TagMatchMode;
  maxPricePerPerson: number | null;
  openNow: boolean;
  query: string;
}

export const DEFAULT_PLACE_FILTERS: PlaceFilters = {
  status: "",
  primaryCategory: "",
  tags: [],
  tagMatch: "any",
  maxPricePerPerson: null,
  openNow: false,
  query: "",
};

export const CURATED_FILTER_CATEGORIES: readonly Place["primary_category"][] = [
  "bar",
  "nightclub",
  "restaurant",
  "fast_food",
  "cafe",
  "cinema",
  "entertainment",
  "live_music",
  "outdoors",
];

export const CURATED_FILTER_TAGS: readonly string[] = [
  "pool",
  "bowling",
  "karting",
  "burgers",
  "sushi",
  "pizza",
  "craft_beer",
  "cocktails",
  "karaoke",
  "rooftop",
  "dancing",
  "open_late",
  "good_for_groups",
  "date_spot",
];

export const BUDGET_PRESETS: readonly number[] = [15, 30, 50, 100];

export function countActiveFilters(filters: PlaceFilters): number {
  let count = 0;
  if (filters.status) count += 1;
  if (filters.primaryCategory) count += 1;
  if (filters.tags.length > 0) count += filters.tags.length;
  if (filters.maxPricePerPerson !== null) count += 1;
  if (filters.openNow) count += 1;
  if (filters.query.trim().length > 0) count += 1;
  return count;
}

export function filtersToQueryParams(filters: PlaceFilters) {
  const params: {
    status?: "been_there" | "want_to_go";
    primary_category?: Place["primary_category"];
    tags?: string;
    tag_match?: "any" | "all";
    max_price_per_person?: string;
    open_now?: "true";
    q?: string;
  } = {};

  if (filters.status) {
    params.status = filters.status;
  }
  if (filters.primaryCategory) {
    params.primary_category = filters.primaryCategory;
  }
  if (filters.tags.length > 0) {
    params.tags = filters.tags.join(",");
    params.tag_match = filters.tagMatch;
  }
  if (filters.maxPricePerPerson !== null && filters.maxPricePerPerson > 0) {
    params.max_price_per_person = String(filters.maxPricePerPerson);
  }
  if (filters.openNow) {
    params.open_now = "true";
  }
  const trimmedQuery = filters.query.trim();
  if (trimmedQuery.length > 0) {
    params.q = trimmedQuery;
  }

  return params;
}

/**
 * Pure client-side predicate matching the backend filter semantics.
 * Used for optimistic instant filtering and tests.
 */
export function matchesPlaceFilters(
  place: Place,
  filters: PlaceFilters
): boolean {
  if (filters.status && place.status !== filters.status) {
    return false;
  }
  if (
    filters.primaryCategory &&
    place.primary_category !== filters.primaryCategory
  ) {
    return false;
  }
  if (filters.openNow && place.is_open_now !== true) {
    return false;
  }
  if (
    filters.maxPricePerPerson !== null &&
    place.avg_price_per_person !== undefined &&
    place.avg_price_per_person > filters.maxPricePerPerson
  ) {
    return false;
  }
  if (filters.tags.length > 0) {
    const placeSlugs = new Set((place.tags ?? []).map((t) => t.slug));
    if (filters.tagMatch === "all") {
      if (!filters.tags.every((slug) => placeSlugs.has(slug))) {
        return false;
      }
    } else if (!filters.tags.some((slug) => placeSlugs.has(slug))) {
      return false;
    }
  }
  const q = filters.query.trim().toLowerCase();
  if (q.length > 0) {
    const haystack = `${place.name} ${place.neighborhood} ${place.city}`.toLowerCase();
    if (!haystack.includes(q)) {
      return false;
    }
  }
  return true;
}
