import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassBackdrop } from "@/components/ui/glass";
import { toast } from "@/components/ui/toast";
import { useAppAuth } from "@/features/auth/AuthProvider";
import {
  extractSharedMapsUrl,
  type PlaceCandidate,
} from "@/features/places/shareLink";
import { createMobileApiClient } from "@/lib/apiClient";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./import.styles";

export default function ImportPlaceScreen() {
  const { url: sharedParam } = useLocalSearchParams<{ url?: string }>();
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { getToken, isConfigured } = useAppAuth();

  const [shareUrl, setShareUrl] = useState(sharedParam ?? "");
  const [searchQuery, setSearchQuery] = useState("");
  const [candidates, setCandidates] = useState<PlaceCandidate[]>([]);
  const [isCached, setIsCached] = useState(false);
  const [busy, setBusy] = useState(false);

  const client = useMemo(() => createMobileApiClient(getToken), [getToken]);

  const openEditorWithCandidate = (candidate: PlaceCandidate) => {
    void triggerSelectionHaptic();
    const encoded = encodeURIComponent(JSON.stringify(candidate));
    router.replace(`/place/editor?prefill=${encoded}`);
  };

  const handleResolveShareLink = async (raw: string) => {
    const extracted = extractSharedMapsUrl(raw);
    if (!extracted) {
      toast.error(t("import.errorInvalidUrl"));
      return;
    }
    if (!isConfigured) {
      toast.info(t("import.previewNotice"));
      return;
    }

    setBusy(true);
    try {
      void triggerImpactHaptic();
      const { data, error } = await client.POST("/v1/enrichment/share-link", {
        body: { url: extracted },
      });
      if (error || !data) {
        toast.error(t("import.errorResolve"));
        return;
      }
      openEditorWithCandidate(data);
    } catch {
      toast.error(t("import.errorResolve"));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!sharedParam || !isConfigured) {
      return;
    }
    const extracted = extractSharedMapsUrl(sharedParam);
    if (!extracted) {
      return;
    }
    let active = true;
    void (async () => {
      try {
        const { data, error } = await client.POST("/v1/enrichment/share-link", {
          body: { url: extracted },
        });
        if (!active || error || !data) {
          return;
        }
        const encoded = encodeURIComponent(JSON.stringify(data));
        router.replace(`/place/editor?prefill=${encoded}`);
      } catch {
        // User can retry manually using the Resolve button.
      }
    })();
    return () => {
      active = false;
    };
  }, [sharedParam, isConfigured, client, router]);

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) {
      return;
    }
    if (!isConfigured) {
      toast.info(t("import.previewNotice"));
      return;
    }

    setBusy(true);
    try {
      void triggerImpactHaptic();
      const { data, error } = await client.GET("/v1/enrichment/places/search", {
        params: { query: { q } },
      });
      if (error || !data) {
        toast.error(t("import.errorSearch"));
        return;
      }
      setCandidates(data.items ?? []);
      setIsCached(Boolean(data.cached));
    } catch {
      toast.error(t("import.errorSearch"));
    } finally {
      setBusy(false);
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
          <Text style={styles.headerTitle} numberOfLines={1}>
            {t("import.title")}
          </Text>
          <Badge variant="soft" tone="accent" size="sm">
            {t("import.badge")}
          </Badge>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <GlassSurface style={styles.section}>
            <Text style={styles.sectionLabel}>{t("import.shareLinkLabel")}</Text>
            <TextInput
              value={shareUrl}
              onChangeText={setShareUrl}
              placeholder={t("import.shareLinkPlaceholder")}
              placeholderTextColor={theme.colors.text.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={styles.input}
            />
            <Button
              variant="gradient"
              color={theme.colors.brand.gradientStart}
              gradientTo={theme.colors.brand.gradientEnd}
              pill
              block
              loading={busy}
              onPress={() => void handleResolveShareLink(shareUrl)}
            >
              {t("import.resolveButton")}
            </Button>
          </GlassSurface>

          <GlassSurface style={styles.section}>
            <Text style={styles.sectionLabel}>{t("import.searchLabel")}</Text>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t("import.searchPlaceholder")}
              placeholderTextColor={theme.colors.text.muted}
              style={styles.input}
              returnKeyType="search"
              onSubmitEditing={() => void handleSearch()}
            />
            <Button
              variant="outline"
              pill
              block
              color={theme.colors.brand.primary}
              loading={busy}
              onPress={() => void handleSearch()}
            >
              {t("import.searchButton")}
            </Button>
          </GlassSurface>

          {candidates.length > 0 && (
            <View style={styles.section}>
              {isCached && (
                <Badge variant="soft" tone="neutral" size="sm">
                  {t("import.cachedBadge")}
                </Badge>
              )}
              {candidates.map((candidate, idx) => (
                <GlassSurface
                  key={candidate.google_place_id ?? `${candidate.name}-${idx}`}
                  style={styles.candidateCard}
                >
                  <Text style={styles.candidateName}>{candidate.name}</Text>
                  {candidate.address ? (
                    <Text style={styles.candidateAddress}>
                      {candidate.address}
                    </Text>
                  ) : null}
                  <Button
                    variant="soft"
                    size="sm"
                    pill
                    color={theme.colors.brand.primary}
                    onPress={() => openEditorWithCandidate(candidate)}
                  >
                    {t("import.useCandidate")}
                  </Button>
                </GlassSurface>
              ))}
            </View>
          )}
        </ScrollView>
      </GlassBackdrop>
    </View>
  );
}
