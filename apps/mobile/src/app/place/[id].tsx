import React, { useEffect, useState } from "react";
import {
  Image,
  Linking,
  Modal,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import type { List, Place } from "@been-there/api-client";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassBackdrop } from "@/components/ui/glass";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useAppAuth } from "@/features/auth/AuthProvider";
import {
  defaultOfflineCache,
  executeOptimisticMutation,
} from "@/features/offline/offlineCache";
import { createMobileApiClient } from "@/lib/apiClient";
import { triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./[id].styles";

const VERDICT_LABEL: Record<string, string> = {
  must_return: "🔥",
  solid: "👍",
  skip: "👎",
};

function isSafeExternalUrl(url: string): boolean {
  return (
    url.startsWith("https://") ||
    url.startsWith("http://") ||
    url.startsWith("tel:")
  );
}

async function openSafeUrl(url?: string): Promise<void> {
  if (!url) {
    return;
  }
  const trimmed = url.trim();
  if (!isSafeExternalUrl(trimmed)) {
    return;
  }
  try {
    await Linking.openURL(trimmed);
  } catch {
    // Gracefully ignore when no handler app exists on device.
  }
}

export default function PlaceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { getToken, isSignedIn } = useAppAuth();

  const [place, setPlace] = useState<Place | null>(() =>
    id ? defaultOfflineCache.loadCachedPlaceDetail(id) : null
  );
  const [isLoading, setIsLoading] = useState(() =>
    id ? !defaultOfflineCache.loadCachedPlaceDetail(id) : true
  );
  const [isCachedView, setIsCachedView] = useState(() =>
    id ? Boolean(defaultOfflineCache.loadCachedPlaceDetail(id)) : false
  );
  const [error, setError] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [listPickerOpen, setListPickerOpen] = useState(false);
  const [userLists, setUserLists] = useState<List[]>([]);

  useEffect(() => {
    if (!id) {
      return;
    }
    let active = true;
    const client = createMobileApiClient(getToken);

    void (async () => {
      try {
        const { data, error: apiError } = await client.GET("/v1/places/{id}", {
          params: { path: { id } },
        });
        if (!active) {
          return;
        }
        if (apiError || !data) {
          setError((prev) => prev || !defaultOfflineCache.loadCachedPlaceDetail(id));
          setIsLoading(false);
          return;
        }
        defaultOfflineCache.saveCachedPlaceDetail(data);
        setPlace(data);
        setIsCachedView(false);
        setError(false);
        setIsLoading(false);
      } catch {
        if (!active) {
          return;
        }
        setError(!defaultOfflineCache.loadCachedPlaceDetail(id));
        setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [id, getToken]);

  const handlePhotoScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const nextIdx = Math.round(x / Math.max(1, screenWidth));
    if (nextIdx !== photoIndex) {
      setPhotoIndex(nextIdx);
    }
  };

  const photos = place?.photos ?? [];
  const menuPhotos = place?.menu_photos ?? [];
  const hourEntries = Object.entries(place?.opening_hours ?? {}).filter(
    ([, ranges]) => Array.isArray(ranges) && ranges.length > 0
  );
  const links = place?.external_links;

  return (
    <View style={styles.root}>
      <GlassBackdrop>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.heroContainer}>
            {photos.length > 0 ? (
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={handlePhotoScroll}
              >
                {photos.map((photo) => (
                  <View
                    key={photo.id}
                    style={[styles.heroSlide, { width: screenWidth }]}
                  >
                    <Image
                      source={{ uri: photo.url }}
                      style={styles.heroImage}
                      resizeMode="cover"
                    />
                  </View>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.heroFallback}>
                <HalftoneBackdrop />
                <Text style={styles.heroMonogram}>
                  {place?.name?.slice(0, 1).toUpperCase() ?? "B"}
                </Text>
              </View>
            )}

            <View
              style={[
                styles.floatingBack,
                { top: Math.max(insets.top, 12) + 8 },
              ]}
            >
              <Button
                variant="elevated"
                size="sm"
                pill
                onPress={() => {
                  void triggerSelectionHaptic();
                  router.back();
                }}
              >
                {t("placeDetail.back")}
              </Button>
            </View>

            {place && (
              <View
                style={[
                  styles.floatingEdit,
                  { top: Math.max(insets.top, 12) + 8 },
                ]}
              >
                <Button
                  variant="elevated"
                  size="sm"
                  pill
                  onPress={() => {
                    void triggerSelectionHaptic();
                    if (!isSignedIn) {
                      router.push("/(auth)/sign-in");
                      return;
                    }
                    router.push(`/place/editor?id=${place.id}`);
                  }}
                >
                  {t("placeDetail.edit")}
                </Button>
              </View>
            )}

            {photos.length > 1 && (
              <View style={styles.photoDots}>
                {photos.map((photo, idx) => (
                  <View
                    key={photo.id}
                    style={[
                      styles.photoDot,
                      idx === photoIndex && styles.photoDotActive,
                    ]}
                  />
                ))}
              </View>
            )}
          </View>

          {isLoading ? (
            <View style={styles.loadingContent}>
              <Skeleton height={32} width="70%" radius="capsule" />
              <Skeleton height={18} width="50%" radius="capsule" />
              <Skeleton height={96} width="100%" radius="lg" />
              <Skeleton height={120} width="100%" radius="lg" />
            </View>
          ) : error || !place ? (
            <View style={styles.scrollContent}>
              <GlassSurface style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t("placeDetail.errorTitle")}
                </Text>
                <Text style={styles.sectionBody}>
                  {t("placeDetail.errorBody")}
                </Text>
                <Button
                  variant="outline"
                  pill
                  onPress={() => router.back()}
                >
                  {t("placeDetail.back")}
                </Button>
              </GlassSurface>
            </View>
          ) : (
            <View
              style={[
                styles.scrollContent,
                { paddingBottom: Math.max(insets.bottom, 24) + 24 },
              ]}
            >
              <View style={styles.header}>
                <Text style={styles.title}>{place.name}</Text>
                <Text style={styles.subtitle}>
                  {[place.neighborhood, place.city, place.address]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
                <View style={styles.badgeRow}>
                  <Badge
                    variant={place.status === "been_there" ? "solid" : "soft"}
                    tone={place.status === "been_there" ? "accent" : "neutral"}
                  >
                    {place.status === "been_there"
                      ? t("explore.statusBeenThere")
                      : t("explore.statusWantToGo")}
                  </Badge>
                  {place.verdict && VERDICT_LABEL[place.verdict] && (
                    <Badge variant="soft" tone="neutral">
                      {VERDICT_LABEL[place.verdict]}
                    </Badge>
                  )}
                  {place.is_open_now !== undefined && (
                    <Badge
                      variant="soft"
                      tone={place.is_open_now ? "success" : "danger"}
                    >
                      {place.is_open_now
                        ? t("placeDetail.openNow")
                        : t("placeDetail.closedNow")}
                    </Badge>
                  )}
                  {isCachedView && (
                    <Badge variant="soft" tone="warning">
                      {t("placeDetail.cachedBadge")}
                    </Badge>
                  )}
                </View>
                <View style={styles.badgeRow}>
                  <Button
                    variant={place.is_favorite ? "soft" : "outline"}
                    size="sm"
                    pill
                    color={theme.colors.brand.accent}
                    onPress={() => {
                      void triggerSelectionHaptic();
                      const nextFav = !place.is_favorite;
                      const current = place;
                      const optimistic = { ...place, is_favorite: nextFav };
                      void executeOptimisticMutation({
                        current,
                        optimistic,
                        onUpdate: (next) => {
                          setPlace(next);
                          defaultOfflineCache.saveCachedPlaceDetail(next);
                        },
                        commit: async () => {
                          const client = createMobileApiClient(getToken);
                          const { error: patchErr } = await client.PATCH(
                            "/v1/places/{id}",
                            {
                              params: { path: { id: place.id } },
                              body: { is_favorite: nextFav },
                            }
                          );
                          if (patchErr) {
                            throw new Error("favorite patch failed");
                          }
                        },
                        onError: () =>
                          toast.error(t("placeDetail.toggleStatusError")),
                      });
                    }}
                  >
                    {place.is_favorite
                      ? t("placeDetail.favoriteOn")
                      : t("placeDetail.favoriteOff")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    pill
                    color={theme.colors.brand.primary}
                    onPress={() => {
                      void triggerSelectionHaptic();
                      const nextStatus: Place["status"] =
                        place.status === "been_there"
                          ? "want_to_go"
                          : "been_there";
                      const current = place;
                      const optimistic = { ...place, status: nextStatus };
                      void executeOptimisticMutation({
                        current,
                        optimistic,
                        onUpdate: (next) => {
                          setPlace(next);
                          defaultOfflineCache.saveCachedPlaceDetail(next);
                        },
                        commit: async () => {
                          const client = createMobileApiClient(getToken);
                          const { error: patchErr } = await client.PATCH(
                            "/v1/places/{id}",
                            {
                              params: { path: { id: place.id } },
                              body: { status: nextStatus },
                            }
                          );
                          if (patchErr) {
                            throw new Error("status patch failed");
                          }
                        },
                        onError: () =>
                          toast.error(t("placeDetail.toggleStatusError")),
                      });
                    }}
                  >
                    {place.status === "been_there"
                      ? t("explore.statusWantToGo")
                      : t("explore.statusBeenThere")}
                  </Button>
                </View>
              </View>

              <GlassSurface style={styles.section}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaValue}>
                    {place.price_tier
                      ? "$".repeat(Math.min(4, Math.max(1, place.price_tier)))
                      : "—"}
                  </Text>
                  {place.avg_price_per_person !== undefined && (
                    <Text style={styles.subtitle}>
                      {t("placeDetail.pricePerPerson", {
                        amount: `${place.currency} ${place.avg_price_per_person}`,
                      })}
                    </Text>
                  )}
                </View>
                <Text style={styles.subtitle}>
                  {t("placeDetail.visits", { count: place.visit_count })}
                </Text>
                <Button
                  variant="soft"
                  size="sm"
                  pill
                  color={theme.colors.brand.primary}
                  onPress={async () => {
                    void triggerSelectionHaptic();
                    setListPickerOpen(true);
                    try {
                      const client = createMobileApiClient(getToken);
                      const { data } = await client.GET("/v1/lists");
                      if (data?.items) {
                        setUserLists(data.items);
                      }
                    } catch {
                      // Gracefully show empty picker if offline.
                    }
                  }}
                >
                  {t("lists.saveToList")}
                </Button>
              </GlassSurface>

              {place.notes.trim().length > 0 && (
                <GlassSurface style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t("placeDetail.notesTitle")}
                  </Text>
                  <Text style={styles.sectionBody}>{place.notes}</Text>
                </GlassSurface>
              )}

              {(place.tags?.length ?? 0) > 0 && (
                <GlassSurface style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t("placeDetail.tagsTitle")}
                  </Text>
                  <View style={styles.badgeRow}>
                    <Badge variant="solid" tone="accent" size="sm">
                      {place.primary_category}
                    </Badge>
                    {(place.tags ?? []).map((tag) => (
                      <Badge
                        key={tag.id}
                        variant="soft"
                        tone="neutral"
                        size="sm"
                      >
                        {i18n.language === "es-419"
                          ? tag.label_es
                          : tag.label_en}
                      </Badge>
                    ))}
                  </View>
                </GlassSurface>
              )}

              {hourEntries.length > 0 && (
                <GlassSurface style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t("placeDetail.hoursTitle")}
                  </Text>
                  {hourEntries.map(([day, ranges]) => (
                    <View key={day} style={styles.hourRow}>
                      <Text style={styles.hourDay}>{day}</Text>
                      <Text style={styles.hourText}>
                        {(ranges ?? []).join(", ")}
                      </Text>
                    </View>
                  ))}
                </GlassSurface>
              )}

              {(place.menu_url.trim().length > 0 || menuPhotos.length > 0) && (
                <GlassSurface style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t("placeDetail.menuTitle")}
                  </Text>
                  {menuPhotos.length > 0 && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.menuPhotosRow}
                    >
                      {menuPhotos.map((photo) => (
                        <Image
                          key={photo.id}
                          source={{ uri: photo.url }}
                          style={styles.menuPhotoThumb}
                          resizeMode="cover"
                        />
                      ))}
                    </ScrollView>
                  )}
                  {place.menu_url.trim().length > 0 && (
                    <Button
                      variant="outline"
                      pill
                      color={theme.colors.brand.primary}
                      onPress={() => void openSafeUrl(place.menu_url)}
                    >
                      {t("placeDetail.openMenu")}
                    </Button>
                  )}
                </GlassSurface>
              )}

              {links && (
                <GlassSurface style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t("placeDetail.linksTitle")}
                  </Text>
                  <View style={styles.linksWrap}>
                    {links.google_maps_url ? (
                      <Button
                        variant="soft"
                        size="sm"
                        pill
                        onPress={() => void openSafeUrl(links.google_maps_url)}
                      >
                        {t("placeDetail.linkGoogleMaps")}
                      </Button>
                    ) : null}
                    {links.instagram_handle ? (
                      <Button
                        variant="soft"
                        size="sm"
                        pill
                        onPress={() =>
                          void openSafeUrl(
                            `https://instagram.com/${links.instagram_handle?.replace(/^@/, "")}`
                          )
                        }
                      >
                        {t("placeDetail.linkInstagram")}
                      </Button>
                    ) : null}
                    {links.whatsapp ? (
                      <Button
                        variant="soft"
                        size="sm"
                        pill
                        onPress={() =>
                          void openSafeUrl(
                            `https://wa.me/${links.whatsapp?.replace(/[^0-9]/g, "")}`
                          )
                        }
                      >
                        {t("placeDetail.linkWhatsApp")}
                      </Button>
                    ) : null}
                    {links.phone ? (
                      <Button
                        variant="soft"
                        size="sm"
                        pill
                        onPress={() =>
                          void openSafeUrl(`tel:${links.phone}`)
                        }
                      >
                        {t("placeDetail.linkPhone")}
                      </Button>
                    ) : null}
                    {links.website ? (
                      <Button
                        variant="soft"
                        size="sm"
                        pill
                        onPress={() => void openSafeUrl(links.website)}
                      >
                        {t("placeDetail.linkWebsite")}
                      </Button>
                    ) : null}
                  </View>
                </GlassSurface>
              )}
            </View>
          )}
        </ScrollView>
      </GlassBackdrop>

      <Modal
        visible={listPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setListPickerOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            paddingHorizontal: 16,
            backgroundColor: "rgba(6, 19, 38, 0.4)",
          }}
        >
          <GlassSurface style={styles.section}>
            <Text style={styles.sectionTitle}>{t("lists.saveToList")}</Text>
            {userLists.length === 0 ? (
              <Text style={styles.sectionBody}>{t("lists.emptyBody")}</Text>
            ) : (
              userLists.map((list) => (
                <Button
                  key={list.id}
                  variant="outline"
                  pill
                  block
                  onPress={async () => {
                    if (!place) return;
                    try {
                      const client = createMobileApiClient(getToken);
                      await client.POST("/v1/lists/{id}/places", {
                        params: { path: { id: list.id } },
                        body: { place_id: place.id },
                      });
                      toast.success(
                        t("lists.savedToList", { name: list.name })
                      );
                      setListPickerOpen(false);
                    } catch {
                      toast.error(t("lists.errorLoad"));
                    }
                  }}
                >
                  {`${list.emoji || "📍"} ${list.name}`}
                </Button>
              ))
            )}
            <Button
              variant="ghost"
              size="sm"
              onPress={() => setListPickerOpen(false)}
            >
              {t("kit.close")}
            </Button>
          </GlassSurface>
        </View>
      </Modal>
    </View>
  );
}
