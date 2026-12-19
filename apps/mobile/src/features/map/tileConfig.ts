export const DEFAULT_TILE_ATTRIBUTION = "Esri, HERE, Garmin, © OpenStreetMap";
export const DEFAULT_TILE_MAX_ZOOM = 19;

export interface MapTileConfig {
  tileUrl?: string;
  attribution: string;
  maxZoom: number;
  isProductionProvider: boolean;
}

export function resolveMapTileConfig(
  env: {
    tileUrl?: string;
    attribution?: string;
  } = {
    tileUrl: process.env.EXPO_PUBLIC_MAP_TILE_URL,
    attribution: process.env.EXPO_PUBLIC_MAP_TILE_ATTRIBUTION,
  }
): MapTileConfig {
  const tileUrl = env.tileUrl?.trim();
  const customAttribution = env.attribution?.trim();

  if (tileUrl && tileUrl.startsWith("https://")) {
    return {
      tileUrl,
      attribution:
        customAttribution && customAttribution.length > 0
          ? customAttribution
          : DEFAULT_TILE_ATTRIBUTION,
      maxZoom: DEFAULT_TILE_MAX_ZOOM,
      isProductionProvider: true,
    };
  }

  return {
    attribution: DEFAULT_TILE_ATTRIBUTION,
    maxZoom: DEFAULT_TILE_MAX_ZOOM,
    isProductionProvider: false,
  };
}
