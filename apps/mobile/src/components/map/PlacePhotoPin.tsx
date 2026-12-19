import React, { useEffect } from "react";
import { Image, Text, View } from "react-native";
import type { Place } from "@been-there/api-client";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { styles } from "./PlacePhotoPin.styles";

export interface PlacePhotoPinProps {
  place: Place;
  selected?: boolean;
  dimmed?: boolean;
}

const VERDICT_GLYPH: Record<string, string> = {
  must_return: "🔥",
  solid: "👍",
  skip: "👎",
};

const CATEGORY_MONOGRAM: Record<Place["primary_category"], string> = {
  bar: "B",
  nightclub: "N",
  restaurant: "R",
  fast_food: "F",
  cafe: "C",
  cinema: "M",
  entertainment: "E",
  live_music: "L",
  outdoors: "O",
  other: "P",
};

/**
 * Airbnb-style rounded photo pin marker for ExpoKit MapView.
 * Uses Reanimated springs for smooth selection focus and semantic Unistyles status borders.
 */
export function PlacePhotoPin({
  place,
  selected = false,
  dimmed = false,
}: PlacePhotoPinProps) {
  const targetScale = selected ? 1.16 : dimmed ? 0.86 : 1;
  const scale = useSharedValue(targetScale);

  useEffect(() => {
    scale.value = withSpring(targetScale, {
      damping: 16,
      stiffness: 240,
      mass: 0.7,
    });
  }, [targetScale, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: dimmed ? 0.34 : 1,
  }));

  const coverUrl = place.photos?.[0]?.url;
  const verdictGlyph = place.verdict ? VERDICT_GLYPH[place.verdict] : undefined;
  const isBeenThere = place.status === "been_there";

  return (
    <Animated.View style={[styles.wrapper, animatedStyle]}>
      {selected && <View style={styles.halo} pointerEvents="none" />}
      <View
        style={[
          styles.card,
          isBeenThere ? styles.cardBeenThere : styles.cardWantToGo,
          selected && styles.cardSelected,
        ]}
      >
        {coverUrl ? (
          <Image
            source={{ uri: coverUrl }}
            style={styles.image}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.monogramWrap}>
            <Text style={styles.monogramText}>
              {CATEGORY_MONOGRAM[place.primary_category] ?? "P"}
            </Text>
          </View>
        )}
      </View>
      <View
        style={[
          styles.pointer,
          isBeenThere ? styles.pointerBeenThere : styles.pointerWantToGo,
          selected && styles.pointerSelected,
        ]}
      />
      {verdictGlyph && (
        <View style={styles.verdictBadge}>
          <Text style={styles.verdictText}>{verdictGlyph}</Text>
        </View>
      )}
      {place.is_favorite && <View style={styles.favoriteDot} />}
    </Animated.View>
  );
}
