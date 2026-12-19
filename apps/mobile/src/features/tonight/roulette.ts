import type { Place } from "@been-there/api-client";

export type TonightMood = "open_now" | "drinks" | "dinner" | "party" | "chill";

export const TONIGHT_MOODS: readonly TonightMood[] = [
  "open_now",
  "drinks",
  "dinner",
  "party",
  "chill",
];

/**
 * Evaluates whether a place matches the selected Tonight Mode mood.
 * Non-matching pins dim smoothly on the map while staying visible.
 */
export function doesPlaceMatchMood(
  place: Place,
  mood: TonightMood | null
): boolean {
  if (!mood) {
    return true;
  }
  const slugs = new Set((place.tags ?? []).map((t) => t.slug));

  switch (mood) {
    case "open_now":
      return place.is_open_now === true;
    case "drinks":
      return (
        place.primary_category === "bar" ||
        slugs.has("cocktails") ||
        slugs.has("craft_beer") ||
        slugs.has("rooftop")
      );
    case "dinner":
      return (
        place.primary_category === "restaurant" ||
        place.primary_category === "fast_food" ||
        slugs.has("burgers") ||
        slugs.has("sushi") ||
        slugs.has("pizza")
      );
    case "party":
      return (
        place.primary_category === "nightclub" ||
        place.primary_category === "live_music" ||
        slugs.has("dancing") ||
        slugs.has("open_late") ||
        slugs.has("karaoke")
      );
    case "chill":
      return (
        place.primary_category === "cafe" ||
        place.primary_category === "cinema" ||
        place.primary_category === "outdoors" ||
        slugs.has("date_spot")
      );
  }
}

export function pickRouletteWinner<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T | null {
  if (items.length === 0) {
    return null;
  }
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * items.length);
  return items[idx] ?? items[0] ?? null;
}

/**
 * Produces an animated shuffle sequence of candidate places ending on the winner.
 */
export function buildRouletteSequence<T>(
  items: readonly T[],
  steps = 8,
  rng: () => number = Math.random
): T[] {
  if (items.length === 0) {
    return [];
  }
  if (items.length === 1) {
    return [items[0]!];
  }
  const safeSteps = Math.max(2, steps);
  const seq: T[] = [];
  for (let i = 0; i < safeSteps; i += 1) {
    const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * items.length);
    seq.push(items[idx]!);
  }
  return seq;
}
