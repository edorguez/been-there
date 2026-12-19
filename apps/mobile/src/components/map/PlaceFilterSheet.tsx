import React, { useMemo, useState } from "react";
import { Modal, ScrollView, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import {
  BUDGET_PRESETS,
  CURATED_FILTER_CATEGORIES,
  CURATED_FILTER_TAGS,
  DEFAULT_PLACE_FILTERS,
  countActiveFilters,
  type PlaceCategoryFilter,
  type PlaceFilters,
  type PlaceStatusFilter,
  type TagMatchMode,
} from "@/features/map/placeFilters";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./PlaceFilterSheet.styles";

export interface PlaceFilterSheetProps {
  visible: boolean;
  filters: PlaceFilters;
  onApply: (next: PlaceFilters) => void;
  onClose: () => void;
}

/**
 * Multi-dimensional Liquid Glass filter modal (Category, Activities/Tags,
 * Budget, Status, Open Now, and fuzzy text search).
 */
export function PlaceFilterSheet({
  visible,
  filters,
  onApply,
  onClose,
}: PlaceFilterSheetProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<PlaceFilters>(filters);

  const handleShow = () => {
    setDraft(filters);
  };

  const statusOptions = useMemo(
    () => [
      { value: "been_there", label: t("explore.statusBeenThere") },
      { value: "want_to_go", label: t("explore.statusWantToGo") },
    ],
    [t]
  );

  const openNowOptions = useMemo(
    () => [{ value: "open_now", label: t("filters.openNowOnly") }],
    [t]
  );

  const categoryOptions = useMemo(
    () =>
      CURATED_FILTER_CATEGORIES.map((category) => ({
        value: category,
        label: t(`filters.categories.${category}`),
      })),
    [t]
  );

  const tagOptions = useMemo(
    () =>
      CURATED_FILTER_TAGS.map((tag) => ({
        value: tag,
        label: t(`filters.tags.${tag}`),
      })),
    [t]
  );

  const tagMatchOptions = useMemo(
    () => [
      { value: "any", label: t("filters.matchAny") },
      { value: "all", label: t("filters.matchAll") },
    ],
    [t]
  );

  const budgetOptions = useMemo(
    () =>
      BUDGET_PRESETS.map((amount) => ({
        value: String(amount),
        label: t("filters.budgetCap", { amount }),
      })),
    [t]
  );

  const activeCount = countActiveFilters(draft);

  const handleReset = () => {
    void triggerSelectionHaptic();
    setDraft(DEFAULT_PLACE_FILTERS);
  };

  const handleApply = () => {
    void triggerImpactHaptic();
    onApply(draft);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onShow={handleShow}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <GlassSurface padded={false} style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{t("filters.title")}</Text>
              {activeCount > 0 && (
                <Badge variant="solid" tone="accent" size="sm">
                  {activeCount}
                </Badge>
              )}
            </View>
            <Button variant="ghost" size="sm" onPress={onClose}>
              {t("kit.close")}
            </Button>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t("filters.searchLabel")}</Text>
              <TextInput
                value={draft.query}
                onChangeText={(text) =>
                  setDraft((prev) => ({ ...prev, query: text }))
                }
                placeholder={t("filters.searchPlaceholder")}
                placeholderTextColor={theme.colors.text.muted}
                style={styles.searchInput}
                autoCorrect={false}
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t("filters.quickLabel")}</Text>
              <ChipGroup
                options={openNowOptions}
                value={draft.openNow ? ["open_now"] : []}
                onValueChange={(next) => {
                  void triggerSelectionHaptic();
                  setDraft((prev) => ({
                    ...prev,
                    openNow: next.includes("open_now"),
                  }));
                }}
                accent={theme.colors.brand.primary}
                variant="soft"
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t("filters.statusLabel")}</Text>
              <ChipGroup
                options={statusOptions}
                value={draft.status ? [draft.status] : []}
                onValueChange={(next) => {
                  void triggerSelectionHaptic();
                  setDraft((prev) => ({
                    ...prev,
                    status: (next[0] ?? "") as PlaceStatusFilter,
                  }));
                }}
                accent={theme.colors.brand.primary}
                variant="soft"
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                {t("filters.categoryLabel")}
              </Text>
              <ChipGroup
                options={categoryOptions}
                value={draft.primaryCategory ? [draft.primaryCategory] : []}
                onValueChange={(next) => {
                  void triggerSelectionHaptic();
                  setDraft((prev) => ({
                    ...prev,
                    primaryCategory: (next[0] ?? "") as PlaceCategoryFilter,
                  }));
                }}
                accent={theme.colors.brand.primary}
                variant="soft"
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t("filters.budgetLabel")}</Text>
              <ChipGroup
                options={budgetOptions}
                value={
                  draft.maxPricePerPerson !== null
                    ? [String(draft.maxPricePerPerson)]
                    : []
                }
                onValueChange={(next) => {
                  void triggerSelectionHaptic();
                  const selected = next[0];
                  setDraft((prev) => ({
                    ...prev,
                    maxPricePerPerson: selected ? Number(selected) : null,
                  }));
                }}
                accent={theme.colors.brand.primary}
                variant="soft"
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t("filters.tagsLabel")}</Text>
              <ChipGroup
                options={tagOptions}
                multiple
                value={draft.tags}
                onValueChange={(next) => {
                  void triggerSelectionHaptic();
                  setDraft((prev) => ({ ...prev, tags: next }));
                }}
                accent={theme.colors.brand.primary}
                variant="soft"
              />
              {draft.tags.length > 1 && (
                <ChipGroup
                  options={tagMatchOptions}
                  value={[draft.tagMatch]}
                  deselectable={false}
                  onValueChange={(next) => {
                    const selected = next[0] as TagMatchMode | undefined;
                    if (selected === "any" || selected === "all") {
                      void triggerSelectionHaptic();
                      setDraft((prev) => ({ ...prev, tagMatch: selected }));
                    }
                  }}
                  accent={theme.colors.brand.primary}
                  variant="outline"
                  size="sm"
                />
              )}
            </View>
          </ScrollView>

          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, theme.spacing.md) },
            ]}
          >
            <View style={styles.footerButton}>
              <Button variant="outline" pill block onPress={handleReset}>
                {t("filters.reset")}
              </Button>
            </View>
            <View style={styles.footerButton}>
              <Button
                variant="gradient"
                color={theme.colors.brand.gradientStart}
                gradientTo={theme.colors.brand.gradientEnd}
                pill
                block
                onPress={handleApply}
              >
                {t("filters.apply")}
              </Button>
            </View>
          </View>
        </GlassSurface>
      </View>
    </Modal>
  );
}
