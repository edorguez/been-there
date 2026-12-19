import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import type { Place } from "@been-there/api-client";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { styles } from "./PlaceSummaryCard.styles";

export interface PlaceSummaryCardProps {
  place: Place;
  selected?: boolean;
  onPress: (place: Place) => void;
}

const VERDICT_LABELS: Record<string, string> = {
  must_return: "🔥",
  solid: "👍",
  skip: "👎",
};

function formatPriceTier(tier?: number): string {
  if (!tier || tier < 1) {
    return "";
  }
  return "$".repeat(Math.min(4, Math.round(tier)));
}

/**
 * Editorial swipeable summary card shown inside ExploreGlassSheet,
 * synchronized with map pin selection.
 */
export function PlaceSummaryCard({
  place,
  selected = false,
  onPress,
}: PlaceSummaryCardProps) {
  const { t } = useTranslation();
  const coverUrl = place.photos?.[0]?.url;
  const priceLabel = formatPriceTier(place.price_tier);
  const locationParts = [place.neighborhood, place.city].filter(Boolean);
  const verdictEmoji = place.verdict ? VERDICT_LABELS[place.verdict] : undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={place.name}
      accessibilityHint={
        selected ? t("sheet.viewDetails") : undefined
      }
      onPress={() => onPress(place)}
      style={[styles.card, selected && styles.cardSelected]}
    >
      <View style={styles.thumbnail}>
        {coverUrl ? (
          <Image
            source={{ uri: coverUrl }}
            style={styles.thumbnailImage}
            resizeMode="cover"
          />
        ) : (
          <Text style={styles.monogramText}>
            {place.name.slice(0, 1).toUpperCase() || "P"}
          </Text>
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {place.is_favorite ? "★ " : ""}
            {verdictEmoji ? `${verdictEmoji} ` : ""}
            {place.name}
          </Text>
          {priceLabel ? <Text style={styles.priceText}>{priceLabel}</Text> : null}
        </View>

        {locationParts.length > 0 && (
          <Text style={styles.location} numberOfLines={1}>
            {locationParts.join(" · ")}
          </Text>
        )}

        <View style={styles.badgeRow}>
          <Badge
            variant={place.status === "been_there" ? "solid" : "soft"}
            tone={place.status === "been_there" ? "accent" : "neutral"}
            size="sm"
          >
            {place.status === "been_there"
              ? t("explore.statusBeenThere")
              : t("explore.statusWantToGo")}
          </Badge>

          {place.is_open_now === true && (
            <Badge variant="soft" tone="success" size="sm">
              {t("sheet.openNow")}
            </Badge>
          )}

          {selected && (
            <Badge variant="outline" tone="accent" size="sm">
              {t("sheet.viewDetails")}
            </Badge>
          )}
        </View>
      </View>
    </Pressable>
  );
}
