import type { Place, components } from "@been-there/api-client";

import { DEFAULT_CITY_PRESET } from "@/features/map/cityPresets";

export type CreatePlacePayload = components["schemas"]["CreatePlaceInput"];
export type UpdatePlacePayload = components["schemas"]["UpdatePlaceInput"];
export type PlaceVerdict = "" | "must_return" | "solid" | "skip";

export interface PlaceFormValues {
  name: string;
  status: "been_there" | "want_to_go";
  isFavorite: boolean;
  verdict: PlaceVerdict;
  primaryCategory: Place["primary_category"];
  tagSlugs: string[];
  city: string;
  neighborhood: string;
  address: string;
  latitude: number;
  longitude: number;
  priceTier: number | null;
  avgPricePerPerson: string;
  currency: string;
  notes: string;
  menuUrl: string;
  instagramHandle: string;
}

export interface PlaceFormErrors {
  name?: "required";
  avgPricePerPerson?: "invalid";
  latitude?: "invalid";
  longitude?: "invalid";
}

export function createDefaultPlaceForm(options?: {
  mode?: "gps" | "manual";
  city?: string;
  latitude?: number;
  longitude?: number;
}): PlaceFormValues {
  const isGps = options?.mode === "gps";
  return {
    name: "",
    status: isGps ? "been_there" : "want_to_go",
    isFavorite: false,
    verdict: isGps ? "solid" : "",
    primaryCategory: "bar",
    tagSlugs: [],
    city: options?.city?.trim() || DEFAULT_CITY_PRESET.name,
    neighborhood: "",
    address: "",
    latitude: options?.latitude ?? DEFAULT_CITY_PRESET.center[1],
    longitude: options?.longitude ?? DEFAULT_CITY_PRESET.center[0],
    priceTier: null,
    avgPricePerPerson: "",
    currency: "USD",
    notes: "",
    menuUrl: "",
    instagramHandle: "",
  };
}

export function placeToFormValues(place: Place): PlaceFormValues {
  const verdict =
    place.verdict === "must_return" ||
    place.verdict === "solid" ||
    place.verdict === "skip"
      ? place.verdict
      : "";

  return {
    name: place.name,
    status: place.status,
    isFavorite: place.is_favorite,
    verdict,
    primaryCategory: place.primary_category,
    tagSlugs: (place.tags ?? []).map((t) => t.slug),
    city: place.city,
    neighborhood: place.neighborhood,
    address: place.address,
    latitude: place.latitude,
    longitude: place.longitude,
    priceTier: place.price_tier ?? null,
    avgPricePerPerson:
      place.avg_price_per_person !== undefined
        ? String(place.avg_price_per_person)
        : "",
    currency: place.currency || "USD",
    notes: place.notes,
    menuUrl: place.menu_url,
    instagramHandle: place.external_links?.instagram_handle ?? "",
  };
}

export function validatePlaceForm(values: PlaceFormValues): PlaceFormErrors {
  const errors: PlaceFormErrors = {};

  if (!values.name.trim()) {
    errors.name = "required";
  }

  const priceRaw = values.avgPricePerPerson.trim();
  if (priceRaw.length > 0) {
    const parsed = Number(priceRaw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      errors.avgPricePerPerson = "invalid";
    }
  }

  if (!Number.isFinite(values.latitude) || values.latitude < -90 || values.latitude > 90) {
    errors.latitude = "invalid";
  }

  if (!Number.isFinite(values.longitude) || values.longitude < -180 || values.longitude > 180) {
    errors.longitude = "invalid";
  }

  return errors;
}

export function normalizeCustomTagSlug(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

function parseOptionalPrice(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function formValuesToCreatePayload(
  values: PlaceFormValues
): CreatePlacePayload {
  const avgPrice = parseOptionalPrice(values.avgPricePerPerson);
  const instagram = values.instagramHandle.trim().replace(/^@/, "");
  const payload: CreatePlacePayload = {
    name: values.name.trim(),
    status: values.status,
    is_favorite: values.isFavorite,
    primary_category: values.primaryCategory,
    latitude: values.latitude,
    longitude: values.longitude,
    city: values.city.trim() || DEFAULT_CITY_PRESET.name,
    neighborhood: values.neighborhood.trim(),
    address: values.address.trim(),
    currency: values.currency.trim() || "USD",
    notes: values.notes.trim(),
    menu_url: values.menuUrl.trim(),
    tag_slugs: values.tagSlugs,
  };

  if (values.status === "been_there" && values.verdict) {
    payload.verdict = values.verdict;
  }
  if (values.priceTier !== null && values.priceTier >= 1 && values.priceTier <= 4) {
    payload.price_tier = values.priceTier;
  }
  if (avgPrice !== undefined) {
    payload.avg_price_per_person = avgPrice;
  }
  if (instagram) {
    payload.external_links = { instagram_handle: instagram };
  }

  return payload;
}

export function formValuesToUpdatePayload(
  values: PlaceFormValues
): UpdatePlacePayload {
  const base = formValuesToCreatePayload(values);
  return {
    name: base.name,
    status: base.status,
    is_favorite: base.is_favorite,
    primary_category: base.primary_category,
    latitude: base.latitude,
    longitude: base.longitude,
    city: base.city,
    neighborhood: base.neighborhood,
    address: base.address,
    currency: base.currency,
    notes: base.notes,
    menu_url: base.menu_url,
    tag_slugs: values.tagSlugs,
    ...(base.verdict ? { verdict: base.verdict } : {}),
    ...(base.price_tier !== undefined ? { price_tier: base.price_tier } : {}),
    ...(base.avg_price_per_person !== undefined
      ? { avg_price_per_person: base.avg_price_per_person }
      : {}),
    ...(base.external_links ? { external_links: base.external_links } : {}),
  };
}
