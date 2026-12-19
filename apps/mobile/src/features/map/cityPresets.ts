import type { LngLat } from "@/components/ui/map";

export interface CityPreset {
  id: string;
  name: string;
  country: string;
  /** `[longitude, latitude]` order matching GeoJSON & ExpoKit MapView. */
  center: LngLat;
  zoom: number;
}

export const DEFAULT_CITY_PRESET: CityPreset = {
  id: "caracas",
  name: "Caracas",
  country: "VE",
  center: [-66.9036, 10.4806],
  zoom: 12.5,
};

export const CITY_PRESETS: CityPreset[] = [
  DEFAULT_CITY_PRESET,
  {
    id: "madrid",
    name: "Madrid",
    country: "ES",
    center: [-3.7038, 40.4168],
    zoom: 12.5,
  },
  {
    id: "miami",
    name: "Miami",
    country: "US",
    center: [-80.1918, 25.7617],
    zoom: 12,
  },
  {
    id: "bogota",
    name: "Bogotá",
    country: "CO",
    center: [-74.0721, 4.711],
    zoom: 12,
  },
  {
    id: "cdmx",
    name: "CDMX",
    country: "MX",
    center: [-99.1332, 19.4326],
    zoom: 12,
  },
  {
    id: "buenos-aires",
    name: "Buenos Aires",
    country: "AR",
    center: [-58.3816, -34.6037],
    zoom: 12,
  },
];

export function getCityPresetByName(name?: string | null): CityPreset {
  if (!name) {
    return DEFAULT_CITY_PRESET;
  }
  const normalized = name.trim().toLowerCase();
  return (
    CITY_PRESETS.find(
      (city) =>
        city.id === normalized || city.name.toLowerCase() === normalized
    ) ?? DEFAULT_CITY_PRESET
  );
}
