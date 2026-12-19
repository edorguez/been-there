import type { components } from "@been-there/api-client";

import type { PlaceFormValues } from "./placeForm";

export type ExtractedPlaceDraft = components["schemas"]["ExtractedPlaceDraft"];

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
 * Maps an AI Gemini Vision ExtractedPlaceDraft into PlaceFormValues
 * for 1-tap user confirmation inside the Place Editor.
 */
export function draftToPlaceFormValues(
  draft: ExtractedPlaceDraft,
  base: PlaceFormValues
): PlaceFormValues {
  const category = VALID_CATEGORIES.has(
    draft.primary_category as PlaceFormValues["primaryCategory"]
  )
    ? (draft.primary_category as PlaceFormValues["primaryCategory"])
    : base.primaryCategory;

  const noteParts: string[] = [];
  if (draft.notes?.trim()) {
    noteParts.push(draft.notes.trim());
  }
  if ((draft.menu_highlights?.length ?? 0) > 0) {
    noteParts.push(`Menu: ${(draft.menu_highlights ?? []).join(", ")}`);
  }

  return {
    ...base,
    name: draft.name?.trim() || base.name,
    city: draft.city?.trim() || base.city,
    neighborhood: draft.neighborhood?.trim() || base.neighborhood,
    primaryCategory: category,
    tagSlugs:
      (draft.tag_slugs?.length ?? 0) > 0
        ? [...new Set([...base.tagSlugs, ...(draft.tag_slugs ?? [])])]
        : base.tagSlugs,
    priceTier: draft.price_tier ?? base.priceTier,
    avgPricePerPerson:
      draft.avg_price_per_person !== undefined
        ? String(draft.avg_price_per_person)
        : base.avgPricePerPerson,
    instagramHandle: draft.instagram_handle?.trim().replace(/^@/, "") || base.instagramHandle,
    notes: noteParts.length > 0 ? noteParts.join("\n") : base.notes,
  };
}
