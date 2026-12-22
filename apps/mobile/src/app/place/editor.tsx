import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import type { Tag } from "@been-there/api-client";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { MapPinPicker } from "@/components/map/MapPinPicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { GlassBackdrop } from "@/components/ui/glass";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useAppAuth } from "@/features/auth/AuthProvider";
import { getCityPresetByName } from "@/features/map/cityPresets";
import {
  CURATED_FILTER_CATEGORIES,
  CURATED_FILTER_TAGS,
} from "@/features/map/placeFilters";
import {
  uploadPlacePhoto,
  type StagedPhoto,
} from "@/features/places/mediaUpload";
import {
  createDefaultPlaceForm,
  formValuesToCreatePayload,
  formValuesToUpdatePayload,
  normalizeCustomTagSlug,
  placeToFormValues,
  validatePlaceForm,
  type PlaceFormValues,
  type PlaceVerdict,
} from "@/features/places/placeForm";
import {
  draftToPlaceFormValues,
  type ExtractedPlaceDraft,
} from "@/features/places/screenshotImport";
import {
  candidateToPlaceFormValues,
  type PlaceCandidate,
} from "@/features/places/shareLink";
import { createMobileApiClient } from "@/lib/apiClient";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./editor.styles";

export default function PlaceEditorScreen() {
  const { id, mode, city, prefill, draft } = useLocalSearchParams<{
    id?: string;
    mode?: string;
    city?: string;
    prefill?: string;
    draft?: string;
  }>();
  const isEditing = Boolean(id);
  const isGpsMode = mode === "gps" && !isEditing;

  const { t, i18n } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { getToken, isConfigured, isLoaded, isSignedIn } = useAppAuth();

  const initialPreset = useMemo(() => getCityPresetByName(city), [city]);

  const [values, setValues] = useState<PlaceFormValues>(() => {
    const base = createDefaultPlaceForm({
      mode: isGpsMode ? "gps" : "manual",
      city: initialPreset.name,
      latitude: initialPreset.center[1],
      longitude: initialPreset.center[0],
    });
    if (prefill && !isEditing) {
      try {
        const parsed = JSON.parse(decodeURIComponent(prefill)) as PlaceCandidate;
        return candidateToPlaceFormValues(parsed, base);
      } catch {
        return base;
      }
    }
    if (draft && !isEditing) {
      try {
        const parsed = JSON.parse(
          decodeURIComponent(draft)
        ) as ExtractedPlaceDraft;
        return draftToPlaceFormValues(parsed, base);
      } catch {
        return base;
      }
    }
    return base;
  });
  const [availableTags, setAvailableTags] = useState<Tag[]>([]);
  const [customTagText, setCustomTagText] = useState("");
  const [stagedPhotos, setStagedPhotos] = useState<StagedPhoto[]>([]);
  const [isLoading, setIsLoading] = useState(isEditing);
  const [isSaving, setIsSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const client = useMemo(() => createMobileApiClient(getToken), [getToken]);

  // Load GPS automatically in 5-second "I'm Here" mode.
  useEffect(() => {
    if (!isGpsMode || !isSignedIn) {
      return;
    }
    let active = true;
    void (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!active || perm.status !== Location.PermissionStatus.GRANTED) {
          return;
        }
        const position = await Location.getCurrentPositionAsync({});
        if (!active) {
          return;
        }
        setValues((prev) => ({
          ...prev,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }));
      } catch {
        // Keep active city fallback coordinates on GPS failure.
      }
    })();
    return () => {
      active = false;
    };
  }, [isGpsMode, isSignedIn]);

  // Load existing place when editing.
  useEffect(() => {
    if (!id || !isConfigured) {
      return;
    }
    let active = true;
    void (async () => {
      try {
        const { data, error } = await client.GET("/v1/places/{id}", {
          params: { path: { id } },
        });
        if (!active) {
          return;
        }
        if (error || !data) {
          toast.error(t("editor.errorLoad"));
          setIsLoading(false);
          return;
        }
        setValues(placeToFormValues(data));
        setIsLoading(false);
      } catch {
        if (!active) {
          return;
        }
        toast.error(t("editor.errorLoad"));
        setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, isConfigured, client, t]);

  // Fetch curated + user custom tags.
  useEffect(() => {
    if (!isConfigured) {
      return;
    }
    let active = true;
    void (async () => {
      try {
        const { data } = await client.GET("/v1/tags");
        if (active && data?.items) {
          setAvailableTags(data.items);
        }
      } catch {
        // Fall back to curated filter slugs cleanly.
      }
    })();
    return () => {
      active = false;
    };
  }, [client, isConfigured]);

  const errors = useMemo(() => validatePlaceForm(values), [values]);

  const statusOptions = useMemo(
    () => [
      { value: "been_there", label: t("explore.statusBeenThere") },
      { value: "want_to_go", label: t("explore.statusWantToGo") },
    ],
    [t]
  );

  const verdictOptions = useMemo(
    () => [
      { value: "must_return", label: t("editor.verdictMustReturn") },
      { value: "solid", label: t("editor.verdictSolid") },
      { value: "skip", label: t("editor.verdictSkip") },
    ],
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

  const priceTierOptions = useMemo(
    () => [
      { value: "1", label: "$" },
      { value: "2", label: "$$" },
      { value: "3", label: "$$$" },
      { value: "4", label: "$$$$" },
    ],
    []
  );

  const tagOptions = useMemo(() => {
    if (availableTags.length > 0) {
      return availableTags.map((tag) => ({
        value: tag.slug,
        label: i18n.language === "es-419" ? tag.label_es : tag.label_en,
      }));
    }
    return CURATED_FILTER_TAGS.map((slug) => ({
      value: slug,
      label: t(`filters.tags.${slug}`),
    }));
  }, [availableTags, i18n.language, t]);

  const handleAddCustomTag = async () => {
    const label = customTagText.trim();
    const slug = normalizeCustomTagSlug(label);
    if (!label || !slug) {
      return;
    }
    void triggerSelectionHaptic();

    if (isConfigured) {
      try {
        const { data } = await client.POST("/v1/tags", {
          body: {
            label_en: label,
            label_es: label,
            slug,
          },
        });
        if (data) {
          setAvailableTags((prev) =>
            prev.some((tag) => tag.slug === data.slug) ? prev : [...prev, data]
          );
        }
      } catch {
        // Still attach the slug optimistically in local form state.
      }
    }

    setValues((prev) => ({
      ...prev,
      tagSlugs: prev.tagSlugs.includes(slug)
        ? prev.tagSlugs
        : [...prev.tagSlugs, slug],
    }));
    setCustomTagText("");
  };

  const handlePickImage = async (source: "gallery" | "camera") => {
    void triggerSelectionHaptic();
    try {
      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ["images"],
              quality: 0.82,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ["images"],
              quality: 0.82,
              allowsMultipleSelection: true,
            });

      if (result.canceled) {
        return;
      }

      const additions: StagedPhoto[] = result.assets.map((asset) => ({
        uri: asset.uri,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
        kind: "place",
      }));
      setStagedPhotos((prev) => [...prev, ...additions]);
    } catch {
      toast.error(t("editor.errorPhotoPicker"));
    }
  };

  const handleSave = async () => {
    setShowErrors(true);
    if (Object.keys(errors).length > 0) {
      void triggerSelectionHaptic();
      toast.error(t("editor.errorValidation"));
      return;
    }
    if (!isConfigured) {
      toast.info(t("editor.previewSaveNotice"));
      router.back();
      return;
    }

    setIsSaving(true);
    try {
      void triggerImpactHaptic();
      let savedId = id;

      if (isEditing && id) {
        const { error } = await client.PATCH("/v1/places/{id}", {
          params: { path: { id } },
          body: formValuesToUpdatePayload(values),
        });
        if (error) {
          throw new Error("Update failed");
        }
      } else {
        const { data, error } = await client.POST("/v1/places", {
          body: formValuesToCreatePayload(values),
        });
        if (error || !data) {
          throw new Error("Create failed");
        }
        savedId = data.id;
      }

      if (savedId && stagedPhotos.length > 0) {
        for (const photo of stagedPhotos) {
          await uploadPlacePhoto({ client, placeId: savedId, photo });
        }
      }

      toast.success(
        isEditing ? t("editor.savedUpdated") : t("editor.savedCreated")
      );
      router.replace(savedId ? `/place/${savedId}` : "/(tabs)");
    } catch {
      toast.error(t("editor.errorSave"));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoaded && !isSignedIn) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <View style={styles.root}>
      <GlassBackdrop>
        <HalftoneBackdrop />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            style={[
              styles.header,
              { paddingTop: Math.max(insets.top, 12) + 8 },
            ]}
          >
            <Button variant="ghost" size="sm" onPress={() => router.back()}>
              {t("placeDetail.back")}
            </Button>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {isEditing
                ? t("editor.titleEdit")
                : isGpsMode
                  ? t("editor.titleGps")
                  : t("editor.titleNew")}
            </Text>
            <Badge variant="soft" tone="accent" size="sm">
              {isGpsMode ? t("editor.gpsBadge") : t("editor.manualBadge")}
            </Badge>
          </View>

          {isLoading ? (
            <View style={styles.scrollContent}>
              <Skeleton height={48} width="100%" radius="md" />
              <Skeleton height={220} width="100%" radius="lg" />
              <Skeleton height={120} width="100%" radius="lg" />
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {!isEditing && (
                <Button
                  variant="outline"
                  pill
                  block
                  color={theme.colors.brand.primary}
                  onPress={() => router.push("/import")}
                >
                  {t("import.openFromEditor")}
                </Button>
              )}

              <GlassSurface style={styles.section}>
                <Text style={styles.sectionLabel}>{t("editor.nameLabel")}</Text>
                <TextInput
                  value={values.name}
                  onChangeText={(text) =>
                    setValues((prev) => ({ ...prev, name: text }))
                  }
                  placeholder={t("editor.namePlaceholder")}
                  placeholderTextColor={theme.colors.text.muted}
                  style={styles.input}
                />
                {showErrors && errors.name && (
                  <Text style={styles.errorText}>
                    {t("editor.errorNameRequired")}
                  </Text>
                )}

                <Text style={styles.sectionLabel}>
                  {t("filters.statusLabel")}
                </Text>
                <ChipGroup
                  options={statusOptions}
                  value={[values.status]}
                  deselectable={false}
                  onValueChange={(next) => {
                    const selected = next[0];
                    if (selected === "been_there" || selected === "want_to_go") {
                      void triggerSelectionHaptic();
                      setValues((prev) => ({ ...prev, status: selected }));
                    }
                  }}
                  accent={theme.colors.brand.primary}
                  variant="soft"
                />

                {values.status === "been_there" && (
                  <>
                    <Text style={styles.sectionLabel}>
                      {t("editor.verdictLabel")}
                    </Text>
                    <ChipGroup
                      options={verdictOptions}
                      value={values.verdict ? [values.verdict] : []}
                      onValueChange={(next) => {
                        void triggerSelectionHaptic();
                        setValues((prev) => ({
                          ...prev,
                          verdict: (next[0] ?? "") as PlaceVerdict,
                        }));
                      }}
                      accent={theme.colors.brand.primary}
                      variant="soft"
                    />
                  </>
                )}

                <ChipGroup
                  options={[{ value: "fav", label: t("editor.favoriteLabel") }]}
                  value={values.isFavorite ? ["fav"] : []}
                  onValueChange={(next) => {
                    void triggerSelectionHaptic();
                    setValues((prev) => ({
                      ...prev,
                      isFavorite: next.includes("fav"),
                    }));
                  }}
                  accent={theme.colors.brand.accent}
                  variant="soft"
                  size="sm"
                />
              </GlassSurface>

              <GlassSurface style={styles.section}>
                <Text style={styles.sectionLabel}>
                  {t("editor.locationLabel")}
                </Text>
                <MapPinPicker
                  latitude={values.latitude}
                  longitude={values.longitude}
                  onChangeCoordinate={(coord) =>
                    setValues((prev) => ({
                      ...prev,
                      latitude: coord.latitude,
                      longitude: coord.longitude,
                    }))
                  }
                  onGpsDenied={() =>
                    toast.info(
                      t("map.gpsDeniedNotice", { city: values.city })
                    )
                  }
                />
                <View style={styles.row}>
                  <TextInput
                    value={values.city}
                    onChangeText={(text) =>
                      setValues((prev) => ({ ...prev, city: text }))
                    }
                    placeholder={t("editor.cityPlaceholder")}
                    placeholderTextColor={theme.colors.text.muted}
                    style={[styles.input, styles.flexInput]}
                  />
                  <TextInput
                    value={values.neighborhood}
                    onChangeText={(text) =>
                      setValues((prev) => ({ ...prev, neighborhood: text }))
                    }
                    placeholder={t("editor.zonaPlaceholder")}
                    placeholderTextColor={theme.colors.text.muted}
                    style={[styles.input, styles.flexInput]}
                  />
                </View>
              </GlassSurface>

              <GlassSurface style={styles.section}>
                <Text style={styles.sectionLabel}>
                  {t("filters.categoryLabel")}
                </Text>
                <ChipGroup
                  options={categoryOptions}
                  value={[values.primaryCategory]}
                  deselectable={false}
                  onValueChange={(next) => {
                    const selected = next[0] as PlaceFormValues["primaryCategory"];
                    if (selected) {
                      void triggerSelectionHaptic();
                      setValues((prev) => ({
                        ...prev,
                        primaryCategory: selected,
                      }));
                    }
                  }}
                  accent={theme.colors.brand.primary}
                  variant="soft"
                />

                <Text style={styles.sectionLabel}>
                  {t("filters.tagsLabel")}
                </Text>
                <ChipGroup
                  options={tagOptions}
                  multiple
                  value={values.tagSlugs}
                  onValueChange={(next) => {
                    void triggerSelectionHaptic();
                    setValues((prev) => ({ ...prev, tagSlugs: next }));
                  }}
                  accent={theme.colors.brand.primary}
                  variant="soft"
                />

                <View style={styles.tagCreateRow}>
                  <TextInput
                    value={customTagText}
                    onChangeText={setCustomTagText}
                    placeholder={t("editor.customTagPlaceholder")}
                    placeholderTextColor={theme.colors.text.muted}
                    style={[styles.input, styles.flexInput]}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    pill
                    color={theme.colors.brand.primary}
                    onPress={() => void handleAddCustomTag()}
                  >
                    {t("editor.addTag")}
                  </Button>
                </View>
              </GlassSurface>

              <GlassSurface style={styles.section}>
                <Text style={styles.sectionLabel}>
                  {t("editor.budgetLabel")}
                </Text>
                <ChipGroup
                  options={priceTierOptions}
                  value={values.priceTier ? [String(values.priceTier)] : []}
                  onValueChange={(next) => {
                    const selected = next[0];
                    setValues((prev) => ({
                      ...prev,
                      priceTier: selected ? Number(selected) : null,
                    }));
                  }}
                  accent={theme.colors.brand.primary}
                  variant="soft"
                />
                <TextInput
                  value={values.avgPricePerPerson}
                  onChangeText={(text) =>
                    setValues((prev) => ({ ...prev, avgPricePerPerson: text }))
                  }
                  placeholder={t("editor.avgSpendPlaceholder")}
                  placeholderTextColor={theme.colors.text.muted}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
                {showErrors && errors.avgPricePerPerson && (
                  <Text style={styles.errorText}>
                    {t("editor.errorInvalidPrice")}
                  </Text>
                )}

                <Text style={styles.sectionLabel}>
                  {t("placeDetail.notesTitle")}
                </Text>
                <TextInput
                  value={values.notes}
                  onChangeText={(text) =>
                    setValues((prev) => ({ ...prev, notes: text }))
                  }
                  placeholder={t("editor.notesPlaceholder")}
                  placeholderTextColor={theme.colors.text.muted}
                  multiline
                  style={[styles.input, styles.textArea]}
                />

                <TextInput
                  value={values.instagramHandle}
                  onChangeText={(text) =>
                    setValues((prev) => ({ ...prev, instagramHandle: text }))
                  }
                  placeholder={t("editor.instagramPlaceholder")}
                  placeholderTextColor={theme.colors.text.muted}
                  autoCapitalize="none"
                  style={styles.input}
                />
                <TextInput
                  value={values.menuUrl}
                  onChangeText={(text) =>
                    setValues((prev) => ({ ...prev, menuUrl: text }))
                  }
                  placeholder={t("editor.menuUrlPlaceholder")}
                  placeholderTextColor={theme.colors.text.muted}
                  autoCapitalize="none"
                  keyboardType="url"
                  style={styles.input}
                />
              </GlassSurface>

              <GlassSurface style={styles.section}>
                <Text style={styles.sectionLabel}>
                  {t("editor.photosLabel")}
                </Text>
                <View style={styles.photoActionsRow}>
                  <Button
                    variant="outline"
                    size="sm"
                    pill
                    color={theme.colors.brand.primary}
                    onPress={() => void handlePickImage("camera")}
                  >
                    {t("editor.takePhoto")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    pill
                    color={theme.colors.brand.primary}
                    onPress={() => void handlePickImage("gallery")}
                  >
                    {t("editor.chooseGallery")}
                  </Button>
                </View>

                {stagedPhotos.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.photoStrip}
                  >
                    {stagedPhotos.map((photo, idx) => (
                      <View
                        key={`${photo.uri}-${idx}`}
                        style={styles.photoThumbWrap}
                      >
                        <Image
                          source={{ uri: photo.uri }}
                          style={styles.photoThumb}
                          resizeMode="cover"
                        />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t("kit.delete")}
                          onPress={() =>
                            setStagedPhotos((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          style={styles.removeBadge}
                        >
                          <Badge variant="solid" tone="danger" size="sm">
                            ×
                          </Badge>
                        </Pressable>
                      </View>
                    ))}
                  </ScrollView>
                )}
              </GlassSurface>
            </ScrollView>
          )}

          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, theme.spacing.md) },
            ]}
          >
            <Button
              variant="gradient"
              color={theme.colors.brand.gradientStart}
              gradientTo={theme.colors.brand.gradientEnd}
              pill
              block
              loading={isSaving}
              onPress={() => void handleSave()}
            >
              {isEditing ? t("editor.saveChanges") : t("editor.savePlace")}
            </Button>
          </View>
        </KeyboardAvoidingView>
      </GlassBackdrop>
    </View>
  );
}
