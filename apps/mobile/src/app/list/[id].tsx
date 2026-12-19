import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { ListDetail } from "@been-there/api-client";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlassSurface } from "@/components/GlassSurface";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { Button } from "@/components/ui/button";
import { GlassBackdrop } from "@/components/ui/glass";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useAppAuth } from "@/features/auth/AuthProvider";
import { createMobileApiClient } from "@/lib/apiClient";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./[id].styles";

export default function ListDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { getToken, isConfigured } = useAppAuth();

  const [detail, setDetail] = useState<ListDetail | null>(null);
  const [isLoading, setIsLoading] = useState(isConfigured);

  const client = useMemo(() => createMobileApiClient(getToken), [getToken]);

  useEffect(() => {
    if (!id || !isConfigured) {
      return;
    }
    let active = true;
    void (async () => {
      try {
        const { data, error } = await client.GET("/v1/lists/{id}", {
          params: { path: { id } },
        });
        if (!active) {
          return;
        }
        if (error || !data) {
          toast.error(t("lists.errorLoad"));
          setIsLoading(false);
          return;
        }
        setDetail(data);
        setIsLoading(false);
      } catch {
        if (!active) {
          return;
        }
        toast.error(t("lists.errorLoad"));
        setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, isConfigured, client, t]);

  const handleRemovePlace = async (placeId: string) => {
    if (!id) {
      return;
    }
    void triggerImpactHaptic();
    try {
      await client.DELETE("/v1/lists/{id}/places/{place_id}", {
        params: { path: { id, place_id: placeId } },
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              places: (prev.places ?? []).filter((p) => p.id !== placeId),
            }
          : prev
      );
      toast.success(t("lists.removedToast"));
    } catch {
      toast.error(t("lists.errorLoad"));
    }
  };

  return (
    <View style={styles.root}>
      <GlassBackdrop>
        <HalftoneBackdrop />
        <View
          style={[
            styles.header,
            { paddingTop: Math.max(insets.top, 12) + 8 },
          ]}
        >
          <Button variant="ghost" size="sm" onPress={() => router.back()}>
            {t("placeDetail.back")}
          </Button>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {isLoading ? (
            <GlassSurface style={styles.emptyCard}>
              <Skeleton height={28} width="65%" radius="capsule" />
              <Skeleton height={56} width="100%" radius="md" />
            </GlassSurface>
          ) : !detail ? (
            <GlassSurface style={styles.emptyCard}>
              <Text style={styles.placeName}>{t("lists.errorLoad")}</Text>
            </GlassSurface>
          ) : (
            <>
              <View>
                <Text style={styles.title}>
                  {`${detail.emoji || "📍"} ${detail.name}`}
                </Text>
                {detail.description ? (
                  <Text style={styles.subtitle}>{detail.description}</Text>
                ) : null}
              </View>

              {(detail.places?.length ?? 0) === 0 ? (
                <GlassSurface style={styles.emptyCard}>
                  <Text style={styles.placeName}>
                    {t("lists.detailEmptyTitle")}
                  </Text>
                  <Text style={styles.placeMeta}>
                    {t("lists.detailEmptyBody")}
                  </Text>
                </GlassSurface>
              ) : (
                (detail.places ?? []).map((place) => (
                  <GlassSurface key={place.id} style={styles.placeRow}>
                    <Pressable
                      style={styles.placeInfo}
                      onPress={() => {
                        void triggerSelectionHaptic();
                        router.push(`/place/${place.id}`);
                      }}
                    >
                      <Text style={styles.placeName} numberOfLines={1}>
                        {place.name}
                      </Text>
                      <Text style={styles.placeMeta} numberOfLines={1}>
                        {[place.neighborhood, place.city]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                    </Pressable>
                    <Button
                      variant="ghost"
                      size="sm"
                      onPress={() => void handleRemovePlace(place.id)}
                    >
                      {t("lists.removePlace")}
                    </Button>
                  </GlassSurface>
                ))
              )}
            </>
          )}
        </ScrollView>
      </GlassBackdrop>
    </View>
  );
}
