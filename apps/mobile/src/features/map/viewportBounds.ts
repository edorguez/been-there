import type { Camera, LngLat } from "@/components/ui/map";

const TILE_SIZE = 256;
const MAX_LAT = 85.05112878;

export interface ViewportBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface ViewportQueryParams {
  min_lat: string;
  max_lat: string;
  min_lng: string;
  max_lng: string;
}

export function placeToLngLat(place: {
  longitude: number;
  latitude: number;
}): LngLat {
  return [place.longitude, place.latitude];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function projectToWorld(lng: number, lat: number): [number, number] {
  const safeLng = Number.isFinite(lng) ? clamp(lng, -180, 180) : 0;
  const safeLat = Number.isFinite(lat) ? clamp(lat, -MAX_LAT, MAX_LAT) : 0;
  const x = (safeLng + 180) / 360;
  const sinLat = Math.sin((safeLat * Math.PI) / 180);
  const y = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
  return [x, y];
}

function unprojectFromWorld(x: number, y: number): LngLat {
  const lng = clamp(x * 360 - 180, -180, 180);
  const n = Math.PI - 2 * Math.PI * clamp(y, 0, 1);
  const lat = clamp(
    (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))),
    -MAX_LAT,
    MAX_LAT
  );
  return [lng, lat];
}

/**
 * Converts a settled ExpoKit MapView camera (`center: [lng, lat]`, `zoom`)
 * and viewport dimensions into clamped geographic bounds for `/v1/places`.
 */
export function cameraToViewportBounds(
  camera: Camera,
  layout: { width: number; height: number }
): ViewportBounds {
  const width = Number.isFinite(layout.width) && layout.width > 0 ? layout.width : 375;
  const height = Number.isFinite(layout.height) && layout.height > 0 ? layout.height : 667;
  const zoom = Number.isFinite(camera.zoom) ? clamp(camera.zoom, 1, 22) : 12;
  const worldPx = TILE_SIZE * Math.pow(2, zoom);

  const [cx, cy] = projectToWorld(camera.center[0], camera.center[1]);
  const halfW = width / (2 * worldPx);
  const halfH = height / (2 * worldPx);

  const [minLng, maxLat] = unprojectFromWorld(cx - halfW, cy - halfH);
  const [maxLng, minLat] = unprojectFromWorld(cx + halfW, cy + halfH);

  return {
    minLat: Math.min(minLat, maxLat),
    maxLat: Math.max(minLat, maxLat),
    minLng: Math.min(minLng, maxLng),
    maxLng: Math.max(minLng, maxLng),
  };
}

export function boundsToQueryParams(bounds: ViewportBounds): ViewportQueryParams {
  return {
    min_lat: bounds.minLat.toFixed(6),
    max_lat: bounds.maxLat.toFixed(6),
    min_lng: bounds.minLng.toFixed(6),
    max_lng: bounds.maxLng.toFixed(6),
  };
}
