import React, { useMemo, useRef } from "react";
import { Text, View } from "react-native";
import * as Location from "expo-location";
import { useTranslation } from "react-i18next";
import { useUnistyles } from "react-native-unistyles";

import { Button } from "@/components/ui/button";
import {
  MapControls,
  MapPin,
  MapView,
  type LngLat,
  type MapViewHandle,
} from "@/components/ui/map";
import { resolveMapTileConfig } from "@/features/map/tileConfig";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./MapPinPicker.styles";

export interface MapPinPickerProps {
  latitude: number;
  longitude: number;
  onChangeCoordinate: (coord: { latitude: number; longitude: number }) => void;
  onGpsDenied?: () => void;
}

/**
 * Reusable interactive pin picker built on the same ExpoKit Pro MapView
 * as Explore (T3.3). Tap anywhere on the map or use 1-tap GPS to place the pin.
 */
export function MapPinPicker({
  latitude,
  longitude,
  onChangeCoordinate,
  onGpsDenied,
}: MapPinPickerProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const mapRef = useRef<MapViewHandle | null>(null);
  const tileConfig = useMemo(() => resolveMapTileConfig(), []);

  const coordinate: LngLat = [longitude, latitude];

  const handleMapPress = (coord: LngLat) => {
    void triggerSelectionHaptic();
    onChangeCoordinate({ latitude: coord[1], longitude: coord[0] });
  };

  const handleUseGps = async () => {
    void triggerImpactHaptic();
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== Location.PermissionStatus.GRANTED) {
        onGpsDenied?.();
        return;
      }
      const position = await Location.getCurrentPositionAsync({});
      const next = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      onChangeCoordinate(next);
      mapRef.current?.flyTo({
        center: [next.longitude, next.latitude],
        zoom: 15,
      });
    } catch {
      onGpsDenied?.();
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.mapFrame}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialCamera={{ center: coordinate, zoom: 14 }}
          theme="auto"
          tileUrl={tileConfig.tileUrl}
          tileMaxZoom={tileConfig.maxZoom}
          attribution={tileConfig.attribution}
          onPress={handleMapPress}
          accessibilityLabel={t("editor.mapPickerLabel")}
        >
          <MapPin
            coordinate={coordinate}
            color={theme.colors.brand.primary}
            selected
          />
          <MapControls
            position="top-right"
            onLocate={() => void handleUseGps()}
            zoomInLabel={t("map.zoomIn")}
            zoomOutLabel={t("map.zoomOut")}
            locateLabel={t("editor.useMyGps")}
          />
        </MapView>
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.coordText}>
          {`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`}
        </Text>
        <Button
          variant="outline"
          size="sm"
          pill
          color={theme.colors.brand.primary}
          onPress={() => void handleUseGps()}
        >
          {t("editor.useMyGps")}
        </Button>
      </View>
    </View>
  );
}
