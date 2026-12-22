import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import type { Place } from "@been-there/api-client";
import { useTranslation } from "react-i18next";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { GlassSurface } from "@/components/GlassSurface";
import {
  findSelectedPlaceIndex,
  nextSheetDetent,
  snapDetentFromDrag,
  type SheetDetent,
} from "@/features/map/sheetSelection";
import { triggerSelectionHaptic } from "@/lib/haptics";
import { PlaceSummaryCard } from "./PlaceSummaryCard";
import { styles } from "./ExploreGlassSheet.styles";

export interface ExploreGlassSheetProps {
  places: Place[];
  selectedPlaceId: string | null;
  onSelectPlace: (place: Place) => void;
  onOpenPlaceDetail: (place: Place) => void;
  detent: SheetDetent;
  onDetentChange: (next: SheetDetent) => void;
  heights: Record<SheetDetent, number>;
  bottomOffset: number;
  isOfflineFallback?: boolean;
  footer?: React.ReactNode;
}

/**
 * Three-detent non-modal Liquid Glass sheet synchronized with ExpoKit MapView pins.
 * Tapping a pin scrolls its card into view; resizing the sheet preserves selection.
 */
export function ExploreGlassSheet({
  places,
  selectedPlaceId,
  onSelectPlace,
  onOpenPlaceDetail,
  detent,
  onDetentChange,
  heights,
  bottomOffset,
  isOfflineFallback = false,
  footer,
}: ExploreGlassSheetProps) {
  const { t } = useTranslation();
  const listRef = useRef<FlatList<Place> | null>(null);
  const animatedHeight = useSharedValue(heights[detent]);
  const dragStartHeight = useSharedValue(heights[detent]);

  const commitDetent = useCallback(
    (next: SheetDetent) => {
      if (next !== detent) {
        void triggerSelectionHaptic();
        onDetentChange(next);
      }
    },
    [detent, onDetentChange]
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .onStart(() => {
          "worklet";
          dragStartHeight.set(animatedHeight.get());
        })
        .onUpdate((event) => {
          "worklet";
          const next = dragStartHeight.get() - event.translationY;
          animatedHeight.set(
            Math.max(
              heights.collapsed - 16,
              Math.min(heights.expanded + 16, next)
            )
          );
        })
        .onEnd((event) => {
          "worklet";
          const target = snapDetentFromDrag(
            animatedHeight.get(),
            event.velocityY,
            heights
          );
          animatedHeight.set(
            withSpring(heights[target], {
              damping: 26,
              stiffness: 220,
              mass: 0.85,
            })
          );
          scheduleOnRN(commitDetent, target);
        }),
    [animatedHeight, commitDetent, dragStartHeight, heights]
  );

  useEffect(() => {
    animatedHeight.set(
      withSpring(heights[detent], {
        damping: 26,
        stiffness: 220,
        mass: 0.85,
      })
    );
  }, [detent, heights, animatedHeight]);

  useEffect(() => {
    const idx = findSelectedPlaceIndex(selectedPlaceId, places);
    if (idx < 0 || !listRef.current) {
      return;
    }
    try {
      listRef.current.scrollToIndex({
        index: idx,
        animated: true,
        viewPosition: 0.2,
      });
    } catch {
      // Gracefully ignore when list layout hasn't measured this index yet.
    }
  }, [selectedPlaceId, places]);

  const animatedContainerStyle = useAnimatedStyle(() => ({
    height: animatedHeight.value,
  }));

  const handleCardPress = (place: Place) => {
    void triggerSelectionHaptic();
    if (selectedPlaceId === place.id) {
      onOpenPlaceDetail(place);
      return;
    }
    onSelectPlace(place);
  };

  return (
    <Animated.View
      style={[
        styles.container,
        { bottom: bottomOffset },
        animatedContainerStyle,
      ]}
    >
      <GlassSurface padded={false} style={styles.surface}>
        <GestureDetector gesture={panGesture}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("sheet.resizeLabel")}
            onPress={() => commitDetent(nextSheetDetent(detent))}
            style={styles.handleArea}
          >
            <View style={styles.grabber} />
            <View style={styles.headerRow}>
              <Text style={styles.headerTitle}>
                {isOfflineFallback
                  ? t("sheet.cachedTitle", { count: places.length })
                  : t("sheet.title", { count: places.length })}
              </Text>
              <Text style={styles.detentHint}>
                {t(`sheet.detent.${detent}`)}
              </Text>
            </View>
          </Pressable>
        </GestureDetector>

        {places.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>{t("sheet.emptyTitle")}</Text>
            <Text style={styles.emptyBody}>{t("sheet.emptyBody")}</Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={places}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            onScrollToIndexFailed={({ index }) => {
              listRef.current?.scrollToOffset({
                offset: index * 96,
                animated: true,
              });
            }}
            renderItem={({ item }) => (
              <PlaceSummaryCard
                place={item}
                selected={item.id === selectedPlaceId}
                onPress={handleCardPress}
              />
            )}
          />
        )}
        {footer}
      </GlassSurface>
    </Animated.View>
  );
}
