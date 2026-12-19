import React from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { GlassSurface } from "@/components/GlassSurface";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { GlassBackdrop } from "@/components/ui/glass";
import { Skeleton } from "@/components/ui/skeleton";
import { styles } from "./lists.styles";

export default function ListsScreen() {
  const { t } = useTranslation();

  return (
    <View style={styles.root}>
      <GlassBackdrop>
        <HalftoneBackdrop />
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>{t("lists.title")}</Text>
            <Text style={styles.subtitle}>{t("lists.subtitle")}</Text>
          </View>

          <GlassSurface style={styles.card}>
            <Text style={styles.cardTitle}>{t("lists.emptyTitle")}</Text>
            <Text style={styles.cardBody}>{t("lists.emptyBody")}</Text>
            <Skeleton height={48} width="100%" radius="md" />
            <Skeleton height={48} width="100%" radius="md" />
          </GlassSurface>
        </View>
      </GlassBackdrop>
    </View>
  );
}
