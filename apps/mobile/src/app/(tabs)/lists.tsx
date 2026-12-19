import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import type { List } from "@been-there/api-client";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { GlassBackdrop } from "@/components/ui/glass";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useAppAuth } from "@/features/auth/AuthProvider";
import { createMobileApiClient } from "@/lib/apiClient";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./lists.styles";

const LIST_EMOJIS = ["📍", "🔥", "🍸", "🍔", "🌙", "☕", "🎶"];

export default function ListsScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const { getToken, isConfigured } = useAppAuth();

  const [lists, setLists] = useState<List[]>([]);
  const [isLoading, setIsLoading] = useState(isConfigured);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newEmoji, setNewEmoji] = useState("📍");
  const [isSaving, setIsSaving] = useState(false);

  const client = useMemo(() => createMobileApiClient(getToken), [getToken]);

  const loadLists = useCallback(async () => {
    if (!isConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      const { data } = await client.GET("/v1/lists");
      if (data?.items) {
        setLists(data.items);
      }
    } catch {
      toast.error(t("lists.errorLoad"));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [client, isConfigured, t]);

  useEffect(() => {
    if (!isConfigured) {
      return;
    }
    let active = true;
    void (async () => {
      try {
        const { data } = await client.GET("/v1/lists");
        if (active && data?.items) {
          setLists(data.items);
        }
      } catch {
        if (active) {
          toast.error(t("lists.errorLoad"));
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [client, isConfigured, t]);

  const emojiOptions = useMemo(
    () => LIST_EMOJIS.map((emoji) => ({ value: emoji, label: emoji })),
    []
  );

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      return;
    }
    if (!isConfigured) {
      toast.info(t("lists.previewNotice"));
      setCreateOpen(false);
      return;
    }
    setIsSaving(true);
    try {
      void triggerImpactHaptic();
      const { data, error } = await client.POST("/v1/lists", {
        body: {
          name: trimmed,
          description: newDesc.trim(),
          emoji: newEmoji,
        },
      });
      if (error || !data) {
        toast.error(t("lists.errorCreate"));
        return;
      }
      setLists((prev) => [data, ...prev]);
      setNewName("");
      setNewDesc("");
      setNewEmoji("📍");
      setCreateOpen(false);
      toast.success(t("lists.createdToast"));
    } catch {
      toast.error(t("lists.errorCreate"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <GlassBackdrop>
        <HalftoneBackdrop />
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                void loadLists();
              }}
            />
          }
        >
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <Text style={styles.title}>{t("lists.title")}</Text>
              <Button
                variant="gradient"
                size="sm"
                pill
                color={theme.colors.brand.gradientStart}
                gradientTo={theme.colors.brand.gradientEnd}
                onPress={() => {
                  void triggerSelectionHaptic();
                  setCreateOpen(true);
                }}
              >
                {t("lists.newButton")}
              </Button>
            </View>
            <Text style={styles.subtitle}>{t("lists.subtitle")}</Text>
          </View>

          {isLoading ? (
            <GlassSurface style={styles.listCard}>
              <Skeleton height={48} width="100%" radius="md" />
              <Skeleton height={48} width="100%" radius="md" />
            </GlassSurface>
          ) : lists.length === 0 ? (
            <GlassSurface style={styles.listCard}>
              <Text style={styles.cardTitle}>{t("lists.emptyTitle")}</Text>
              <Text style={styles.cardBody}>{t("lists.emptyBody")}</Text>
            </GlassSurface>
          ) : (
            lists.map((list) => (
              <Pressable
                key={list.id}
                accessibilityRole="button"
                accessibilityLabel={list.name}
                onPress={() => {
                  void triggerSelectionHaptic();
                  router.push(`/list/${list.id}`);
                }}
              >
                <GlassSurface style={styles.listCard} interactive>
                  <View style={styles.listTopRow}>
                    <View style={styles.listTitleRow}>
                      <Text style={styles.listEmoji}>{list.emoji || "📍"}</Text>
                      <Text style={styles.listName} numberOfLines={1}>
                        {list.name}
                      </Text>
                    </View>
                    <Badge variant="soft" tone="accent" size="sm">
                      {t("lists.countBadge", { count: list.place_count })}
                    </Badge>
                  </View>
                  {list.description ? (
                    <Text style={styles.listDesc} numberOfLines={2}>
                      {list.description}
                    </Text>
                  ) : null}
                </GlassSurface>
              </Pressable>
            ))
          )}
        </ScrollView>
      </GlassBackdrop>

      <Modal
        visible={createOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <GlassSurface style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("lists.createTitle")}</Text>
            <ChipGroup
              options={emojiOptions}
              value={[newEmoji]}
              deselectable={false}
              showCheck={false}
              onValueChange={(next) => {
                if (next[0]) {
                  setNewEmoji(next[0]);
                }
              }}
              accent={theme.colors.brand.primary}
              variant="soft"
              scrollable
            />
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder={t("lists.namePlaceholder")}
              placeholderTextColor={theme.colors.text.muted}
              style={styles.input}
            />
            <TextInput
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder={t("lists.descPlaceholder")}
              placeholderTextColor={theme.colors.text.muted}
              style={styles.input}
            />
            <Button
              variant="gradient"
              color={theme.colors.brand.gradientStart}
              gradientTo={theme.colors.brand.gradientEnd}
              pill
              block
              loading={isSaving}
              onPress={() => void handleCreate()}
            >
              {t("lists.createSubmit")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onPress={() => setCreateOpen(false)}
            >
              {t("kit.cancel")}
            </Button>
          </GlassSurface>
        </View>
      </Modal>
    </View>
  );
}
