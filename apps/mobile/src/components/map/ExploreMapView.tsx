import React, { useMemo, useRef, useState } from "react";
import { Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import type { Place } from "@been-there/api-client";
import { useTranslation } from "react-i18next";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MapClusters,
  MapControls,
  MapMarker,
  MapUserLocation,
  MapView,
  type Camera,
  type LngLat,
  type MapInsets,
  type MapViewHandle,
} from "@/components/ui/map";
import { resolveMapTileConfig } from "@/features/map/tileConfig";
import { placeToLngLat } from "@/features/map/viewportBounds";
import { triggerSelectionHaptic } from "@/lib/haptics";
import { PlacePhotoPin } from "./PlacePhotoPin";
import { styles } from "./ExploreMapView.styles";

export interface ExploreMapViewProps {
  places: Place[];
  selectedPlaceId?: string | null;
  onSelectPlace?: (place: Place) => void;
  initialCamera: Camera;
  userCoordinate?: LngLat | null;
  activeCityLabel: string;
  onOpenCityPicker: () => void;
  onOpenFilters?: () => void;
  onQuickAdd?: () => void;
  isPlaceDimmed?: (place: Place) => boolean;
  topExtra?: React.ReactNode;
  activeFilterCount?: number;
  onLocatePress?: () => void;
  onCameraSettled?: (
    camera: Camera,
    layout: { width: number; height: number }
  ) => void;
  onMapPress?: (coordinate: LngLat) => void;
  contentInset: MapInsets;
  topBarOffset: number;
  isLoading?: boolean;
  isOfflineFallback?: boolean;
  hasFetchedOnce?: boolean;
  errorMessage?: string | null;
  mapRef?: React.RefObject<MapViewHandle | null>;
}

/**
 * Reusable map component built on ExpoKit Pro Map -> Explore (`MapView`, `MapMarker`, `MapClusters`).
 * Shared across discovery (T3.3) and place picking (T4.1) while keeping tile attribution visible.
 */
export function ExploreMapView({
  places,
  selectedPlaceId = null,
  onSelectPlace,
  initialCamera,
  userCoordinate = null,
  activeCityLabel,
  onOpenCityPicker,
  onOpenFilters,
  onQuickAdd,
  isPlaceDimmed,
  topExtra,
  activeFilterCount = 0,
  onLocatePress,
  onCameraSettled,
  onMapPress,
  contentInset,
  topBarOffset,
  isLoading = false,
  isOfflineFallback = false,
  hasFetchedOnce = false,
  errorMessage = null,
  mapRef,
}: ExploreMapViewProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const internalRef = useRef<MapViewHandle | null>(null);
  const resolvedRef = mapRef ?? internalRef;
  const [layout, setLayout] = useState({ width: 375, height: 667 });

  const tileConfig = useMemo(() => resolveMapTileConfig(), []);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setLayout({ width, height });
    }
  };

  const handleCameraChange = (camera: Camera) => {
    onCameraSettled?.(camera, layout);
  };

  const handlePinPress = (place: Place) => {
    void triggerSelectionHaptic();
    onSelectPlace?.(place);
  };

  const showEmptyNotice =
    !isLoading && hasFetchedOnce && !errorMessage && places.length === 0;

  return (
    <View style={styles.root} onLayout={handleLayout}>
      <MapView
        ref={resolvedRef}
        style={styles.map}
        initialCamera={initialCamera}
        theme="auto"
        tileUrl={tileConfig.tileUrl}
        tileMaxZoom={tileConfig.maxZoom}
        attribution={tileConfig.attribution}
        contentInset={contentInset}
        onCameraChange={handleCameraChange}
        onPress={onMapPress}
        accessibilityLabel={t("map.accessibilityLabel")}
      >
        {userCoordinate && (
          <MapUserLocation
            coordinate={userCoordinate}
            color={theme.colors.brand.primary}
          />
        )}

        <MapClusters
          data={places}
          coordinate={placeToLngLat}
          keyExtractor={(item) => item.id}
          standalone={(item) => item.id === selectedPlaceId}
          color={theme.colors.brand.primary}
          renderItem={(place) => (
            <MapMarker
              coordinate={placeToLngLat(place)}
              anchor={{ x: 0.5, y: 0.92 }}
              zIndex={place.id === selectedPlaceId ? 10 : 1}
              onPress={() => handlePinPress(place)}
              accessibilityLabel={place.name}
            >
              <PlacePhotoPin
                place={place}
                selected={place.id === selectedPlaceId}
                dimmed={isPlaceDimmed?.(place) ?? false}
              />
            </MapMarker>
          )}
        />

        <MapControls
          position="top-right"
          onLocate={onLocatePress}
          following={Boolean(userCoordinate)}
          zoomInLabel={t("map.zoomIn")}
          zoomOutLabel={t("map.zoomOut")}
          locateLabel={t("map.locateMe")}
        />
      </MapView>

      <View
        pointerEvents="box-none"
        style={[styles.overlayTop, { top: topBarOffset }]}
      >
        <GlassSurface padded={false} interactive style={styles.headerBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("map.changeCity")}
            onPress={onOpenCityPicker}
            style={styles.cityButton}
          >
            <Text style={styles.cityEyebrow}>{t("map.radarLabel")}</Text>
            <Text style={styles.cityName} numberOfLines={1}>
              {activeCityLabel}
            </Text>
          </Pressable>
          <Badge variant="soft" tone="accent">
            {isLoading
              ? t("map.loadingBadge")
              : t("map.countBadge", { count: places.length })}
          </Badge>
          {onOpenFilters && (
            <Button
              variant={activeFilterCount > 0 ? "soft" : "outline"}
              size="sm"
              pill
              color={theme.colors.brand.primary}
              onPress={onOpenFilters}
            >
              {activeFilterCount > 0
                ? t("filters.buttonCount", { count: activeFilterCount })
                : t("filters.button")}
            </Button>
          )}
        </GlassSurface>

        {(errorMessage || isOfflineFallback) && (
          <GlassSurface padded={false} style={styles.noticePill}>
            <Text style={styles.noticeText}>
              {isOfflineFallback
                ? t("map.cachedNotice")
                : t("map.errorNotice")}
            </Text>
          </GlassSurface>
        )}

        {showEmptyNotice && (
          <GlassSurface padded={false} style={styles.noticePill}>
            <Text style={styles.noticeText}>{t("map.emptyViewport")}</Text>
          </GlassSurface>
        )}

        {topExtra}

        {onQuickAdd && (
          <View style={{ alignSelf: "flex-start" }}>
            <Button
              variant="gradient"
              size="sm"
              pill
              color={theme.colors.brand.gradientStart}
              gradientTo={theme.colors.brand.gradientEnd}
              onPress={onQuickAdd}
            >
              {t("editor.addHereButton")}
            </Button>
          </View>
        )}
      </View>
    </View>
  );
}
