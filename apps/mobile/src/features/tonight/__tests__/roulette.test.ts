import type { Place } from "@been-there/api-client";

import {
  buildRouletteSequence,
  doesPlaceMatchMood,
  pickRouletteWinner,
} from "../roulette";

const makePlace = (overrides: Partial<Place>): Place => ({
  id: "p1",
  user_id: "u1",
  name: "Spot",
  status: "been_there",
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
  visit_count: 1,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

describe("Tonight Mode moods & Pick for Us roulette (T4.4)", () => {
  it("matches places accurately for each Tonight Mode mood", () => {
    const bar = makePlace({ primary_category: "bar", is_open_now: true });
    const restaurant = makePlace({
      id: "p2",
      primary_category: "restaurant",
      is_open_now: false,
    });
    const club = makePlace({
      id: "p3",
      primary_category: "nightclub",
      is_open_now: true,
    });
    const cafe = makePlace({
      id: "p4",
      primary_category: "cafe",
      is_open_now: false,
    });

    expect(doesPlaceMatchMood(bar, null)).toBe(true);
    expect(doesPlaceMatchMood(bar, "open_now")).toBe(true);
    expect(doesPlaceMatchMood(restaurant, "open_now")).toBe(false);
    expect(doesPlaceMatchMood(bar, "drinks")).toBe(true);
    expect(doesPlaceMatchMood(restaurant, "dinner")).toBe(true);
    expect(doesPlaceMatchMood(club, "party")).toBe(true);
    expect(doesPlaceMatchMood(cafe, "chill")).toBe(true);
    expect(doesPlaceMatchMood(club, "chill")).toBe(false);
  });

  it("handles empty candidate lists and deterministic winner selection", () => {
    expect(pickRouletteWinner([])).toBeNull();
    expect(buildRouletteSequence([])).toEqual([]);

    const candidates = ["A", "B", "C"];
    expect(pickRouletteWinner(candidates, () => 0)).toBe("A");
    expect(pickRouletteWinner(candidates, () => 0.5)).toBe("B");
    expect(pickRouletteWinner(candidates, () => 0.99)).toBe("C");

    const seq = buildRouletteSequence(candidates, 6, () => 0.5);
    expect(seq).toHaveLength(6);
    expect(seq[seq.length - 1]).toBe("B");
  });
});
