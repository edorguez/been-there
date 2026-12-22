import {Screen} from "@/components/Screen";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, Text, View, useWindowDimensions } from "react-native";
import type { Place } from "@been-there/api-client";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUnistyles } from "react-native-unistyles";

import { SolidCard } from "@/components/SolidCard";
import { AdBannerSlot } from "@/components/ads/AdBannerSlot";
import { ExploreGlassSheet } from "@/components/map/ExploreGlassSheet";
import { ExploreMapView } from "@/components/map/ExploreMapView";
import { PlaceFilterSheet } from "@/components/map/PlaceFilterSheet";
import { PickForUsModal } from "@/components/tonight/PickForUsModal";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { GlassBackdrop } from "@/components/ui/glass";
import { GLASS_TAB_BAR_HEIGHT } from "@/components/ui/glass-tab-bar";
import type { Camera, LngLat, MapViewHandle } from "@/components/ui/map";
import { toast } from "@/components/ui/toast";
import { useAppAuth } from "@/features/auth/AuthProvider";
import {
  CITY_PRESETS,
  DEFAULT_CITY_PRESET,
  getCityPresetByName,
  type CityPreset,
} from "@/features/map/cityPresets";
import {
  DEFAULT_PLACE_FILTERS,
  countActiveFilters,
  type PlaceFilters,
} from "@/features/map/placeFilters";
import {
  getAllSheetDetentHeights,
  resolveSelectionAfterPlacesUpdate,
  type SheetDetent,
} from "@/features/map/sheetSelection";
import { useViewportPlaces } from "@/features/map/useViewportPlaces";
import {
  TONIGHT_MOODS,
  doesPlaceMatchMood,
  type TonightMood,
} from "@/features/tonight/roulette";
import { cameraToViewportBounds } from "@/features/map/viewportBounds";
import {
  getFallbackCity,
  setFallbackCity,
} from "@/features/onboarding/onboardingStorage";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./ExploreScreen.styles";

export default function ExploreScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { isSignedIn } = useAppAuth();
  const mapRef = useRef<MapViewHandle | null>(null);

  const [activeCity, setActiveCity] = useState<CityPreset>(DEFAULT_CITY_PRESET);
  const [userCoordinate, setUserCoordinate] = useState<LngLat | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [sheetDetent, setSheetDetent] = useState<SheetDetent>("collapsed");
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [filters, setFilters] = useState<PlaceFilters>(DEFAULT_PLACE_FILTERS);
  const [tonightMood, setTonightMood] = useState<TonightMood | null>(null);
  const [rouletteOpen, setRouletteOpen] = useState(false);
  const [adHeight, setAdHeight] = useState(0);

  const activeFilterCount = useMemo(
    () => countActiveFilters(filters),
    [filters]
  );

  const moodOptions = useMemo(
    () =>
      TONIGHT_MOODS.map((mood) => ({
        value: mood,
        label: t(`tonight.moods.${mood}`),
      })),
    [t]
  );

  const {
    places,
    isLoading,
    error,
    isOfflineFallback,
    hasFetchedOnce,
    searchViewport,
  } = useViewportPlaces(filters);

  const initialCamera: Camera = useMemo(
    () => ({
      center: DEFAULT_CITY_PRESET.center,
      zoom: DEFAULT_CITY_PRESET.zoom,
    }),
    []
  );

  const topBarOffset = Math.max(insets.top, 12) + 8;
  const tabBarBottomOffset = Math.max(insets.bottom, 12) + GLASS_TAB_BAR_HEIGHT + 12;
  const sheetHeights = useMemo(
    () => getAllSheetDetentHeights(screenHeight, tabBarBottomOffset),
    [screenHeight, tabBarBottomOffset]
  );
  const effectiveSelectedPlaceId = useMemo(
    () => resolveSelectionAfterPlacesUpdate(selectedPlaceId, places),
    [selectedPlaceId, places]
  );
  const rouletteCandidates = useMemo(
    () => places.filter((p) => doesPlaceMatchMood(p, tonightMood)),
    [places, tonightMood]
  );
  const isPlaceDimmed = useCallback(
    (place: Place) =>
      tonightMood !== null && !doesPlaceMatchMood(place, tonightMood),
    [tonightMood]
  );
  const contentInset = useMemo(
    () => ({
      top: topBarOffset + 114,
      bottom: tabBarBottomOffset + sheetHeights[sheetDetent] + adHeight + 8,
      left: 0,
      right: 0,
    }),
    [topBarOffset, tabBarBottomOffset, sheetHeights, sheetDetent, adHeight]
  );

  const cityOptions = useMemo(
    () =>
      CITY_PRESETS.map((city) => ({
        value: city.id,
        label: `${city.name}, ${city.country}`,
      })),
    []
  );

  const centerOnGps = useCallback(
    async (notifyIfDenied: boolean) => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== Location.PermissionStatus.GRANTED) {
          const fallbackName = await getFallbackCity();
          const fallbackPreset = getCityPresetByName(fallbackName);
          setActiveCity(fallbackPreset);
          mapRef.current?.flyTo({
            center: fallbackPreset.center,
            zoom: fallbackPreset.zoom,
          });
          if (notifyIfDenied) {
            toast.info(
              t("map.gpsDeniedNotice", { city: fallbackPreset.name })
            );
          }
          return;
        }

        const position = await Location.getCurrentPositionAsync({});
        const coord: LngLat = [
          position.coords.longitude,
          position.coords.latitude,
        ];
        setUserCoordinate(coord);
        mapRef.current?.flyTo({ center: coord, zoom: 13.5 });
      } catch {
        const fallbackName = await getFallbackCity();
        const fallbackPreset = getCityPresetByName(fallbackName);
        setActiveCity(fallbackPreset);
        if (notifyIfDenied) {
          toast.info(t("map.gpsDeniedNotice", { city: fallbackPreset.name }));
        }
      }
    },
    [t]
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!active) {
          return;
        }
        if (perm.status !== Location.PermissionStatus.GRANTED) {
          const fallbackName = await getFallbackCity();
          if (!active) {
            return;
          }
          const fallbackPreset = getCityPresetByName(fallbackName);
          setActiveCity(fallbackPreset);
          mapRef.current?.flyTo({
            center: fallbackPreset.center,
            zoom: fallbackPreset.zoom,
          });
          return;
        }
        const position = await Location.getCurrentPositionAsync({});
        if (!active) {
          return;
        }
        const coord: LngLat = [
          position.coords.longitude,
          position.coords.latitude,
        ];
        setUserCoordinate(coord);
        mapRef.current?.flyTo({ center: coord, zoom: 13.5 });
      } catch {
        if (!active) {
          return;
        }
        const fallbackName = await getFallbackCity();
        if (!active) {
          return;
        }
        const fallbackPreset = getCityPresetByName(fallbackName);
        setActiveCity(fallbackPreset);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleCameraSettled = useCallback(
    (camera: Camera, layout: { width: number; height: number }) => {
      const bounds = cameraToViewportBounds(camera, layout);
      searchViewport(bounds);
    },
    [searchViewport]
  );

  const handleOpenPlaceDetail = useCallback(
    (place: Place) => {
      router.push(`/place/${place.id}`);
    },
    [router]
  );

  const handleSelectPlace = useCallback((place: Place) => {
    setSelectedPlaceId(place.id);
    mapRef.current?.easeTo({
      center: [place.longitude, place.latitude],
    });
  }, []);

  const handleCitySelect = (next: string[]) => {
    const selectedId = next[0];
    if (!selectedId) {
      return;
    }
    const preset = getCityPresetByName(selectedId);
    void triggerSelectionHaptic();
    setActiveCity(preset);
    setSelectedPlaceId(null);
    void setFallbackCity(preset.name);
    setCityPickerOpen(false);
    mapRef.current?.flyTo({
      center: preset.center,
      zoom: preset.zoom,
    });
  };

  return (
    <Screen>
      <GlassBackdrop>
        <ExploreMapView
          mapRef={mapRef}
          places={places}
          selectedPlaceId={effectiveSelectedPlaceId}
          onSelectPlace={handleSelectPlace}
          initialCamera={initialCamera}
          userCoordinate={userCoordinate}
          activeCityLabel={`${activeCity.name}, ${activeCity.country}`}
          onOpenCityPicker={() => {
            void triggerImpactHaptic();
            setCityPickerOpen(true);
          }}
          onOpenFilters={() => {
            void triggerImpactHaptic();
            setFilterSheetOpen(true);
          }}
          onQuickAdd={() => {
            void triggerImpactHaptic();
            if (!isSignedIn) {
              router.push("/(auth)/sign-in");
              return;
            }
            router.push(`/place/editor?mode=gps&city=${encodeURIComponent(activeCity.name)}`);
          }}
          isPlaceDimmed={isPlaceDimmed}
          topExtra={
            <View style={{ gap: 8 }}>
              <ChipGroup
                options={moodOptions}
                value={tonightMood ? [tonightMood] : []}
                onValueChange={(next) => {
                  void triggerSelectionHaptic();
                  setTonightMood((next[0] as TonightMood | undefined) ?? null);
                }}
                accent={theme.colors.brand.primary}
                variant="solid"
                size="sm"
                scrollable
              />
              {places.length > 0 && (
                <View style={{ alignSelf: "flex-start" }}>
                  <Button
                    variant="elevated"
                    size="sm"
                    pill
                    color={theme.colors.brand.primary}
                    onPress={() => {
                      void triggerImpactHaptic();
                      setRouletteOpen(true);
                    }}
                  >
                    {t("tonight.pickForUs")}
                  </Button>
                </View>
              )}
            </View>
          }
          activeFilterCount={activeFilterCount}
          onLocatePress={() => {
            void triggerImpactHaptic();
            void centerOnGps(true);
          }}
          onCameraSettled={handleCameraSettled}
          contentInset={contentInset}
          topBarOffset={topBarOffset}
          isLoading={isLoading}
          isOfflineFallback={isOfflineFallback}
          hasFetchedOnce={hasFetchedOnce}
          errorMessage={error}
        />

        <ExploreGlassSheet
          places={places}
          selectedPlaceId={effectiveSelectedPlaceId}
          onSelectPlace={handleSelectPlace}
          onOpenPlaceDetail={handleOpenPlaceDetail}
          detent={sheetDetent}
          onDetentChange={setSheetDetent}
          heights={sheetHeights}
          bottomOffset={tabBarBottomOffset}
          isOfflineFallback={isOfflineFallback}
          footer={
            <AdBannerSlot
              placement="explore-sheet"
              isOffline={isOfflineFallback}
              onHeightChange={setAdHeight}
            />
          }
        />
      </GlassBackdrop>

      <PlaceFilterSheet
        visible={filterSheetOpen}
        filters={filters}
        onApply={setFilters}
        onClose={() => setFilterSheetOpen(false)}
      />

      <PickForUsModal
        visible={rouletteOpen}
        candidates={rouletteCandidates}
        onClose={() => setRouletteOpen(false)}
        onSelectWinner={(winner) => {
          setRouletteOpen(false);
          setSelectedPlaceId(winner.id);
          mapRef.current?.easeTo({
            center: [winner.longitude, winner.latitude],
          });
          router.push(`/place/${winner.id}`);
        }}
      />

      <Modal
        visible={cityPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCityPickerOpen(false)}
      >
        <View style={styles.pickerOverlay}>
          <SolidCard style={styles.pickerCard}>
            <Text style={styles.pickerTitle}>{t("map.cityPickerTitle")}</Text>
            <ChipGroup
              options={cityOptions}
              value={[activeCity.id]}
              deselectable={false}
              onValueChange={handleCitySelect}
              accent={theme.colors.brand.primary}
              variant="soft"
            />
            <Button
              variant="outline"
              pill
              onPress={() => setCityPickerOpen(false)}
            >
              {t("map.cityPickerClose")}
            </Button>
          </SolidCard>
        </View>
      </Modal>
    </Screen>
  );
}
