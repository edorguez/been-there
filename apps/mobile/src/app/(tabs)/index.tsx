import React, { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChipGroup } from "@/components/ui/chip-group";
import { GlassBackdrop } from "@/components/ui/glass";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./index.styles";

export default function ExploreScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [selectedFilters, setSelectedFilters] = useState<string[]>(["all"]);

  const filterOptions = useMemo(
    () => [
      { value: "all", label: t("explore.filters.all") },
      { value: "bars", label: t("explore.filters.bars") },
      { value: "food", label: t("explore.filters.food") },
      { value: "music", label: t("explore.filters.music") },
    ],
    [t]
  );

  const handleFilterChange = (next: string[]) => {
    void triggerSelectionHaptic();
    setSelectedFilters(next.length > 0 ? next : ["all"]);
  };

  const handlePreviewToast = () => {
    void triggerImpactHaptic();
    toast.success(t("explore.ctaToastMessage"));
  };

  return (
    <View style={styles.root}>
      <GlassBackdrop>
        <HalftoneBackdrop />
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.topRow}>
              <Badge variant="soft" tone="accent">
                {t("explore.badge")}
              </Badge>
              <Text style={styles.cityLabel}>{t("explore.cityLabel")}</Text>
            </View>
            <Text style={styles.title}>{t("app.name")}</Text>
            <Text style={styles.subtitle}>{t("explore.subtitle")}</Text>
          </View>

          <GlassSurface style={styles.glassSection} interactive>
            <Text style={styles.sectionTitle}>{t("explore.title")}</Text>
            <Text style={styles.sectionBody}>{t("app.tagline")}</Text>
            <View style={styles.badgeRow}>
              <Badge variant="solid" tone="accent">
                {t("explore.statusBeenThere")}
              </Badge>
              <Badge variant="soft" tone="neutral">
                {t("explore.statusWantToGo")}
              </Badge>
            </View>
            <Button
              variant="gradient"
              color={theme.colors.brand.gradientStart}
              gradientTo={theme.colors.brand.gradientEnd}
              pill
              onPress={handlePreviewToast}
            >
              {t("explore.ctaExplore")}
            </Button>
          </GlassSurface>

          <Card variant="elevated">
            <CardHeader>
              <CardTitle>{t("explore.mapReadyTitle")}</CardTitle>
              <CardDescription>{t("explore.mapReadyBody")}</CardDescription>
            </CardHeader>
            <CardContent>
              <Text style={styles.filterLabel}>{t("explore.filterLabel")}</Text>
              <ChipGroup
                options={filterOptions}
                value={selectedFilters}
                onValueChange={handleFilterChange}
                accent={theme.colors.brand.primary}
                variant="soft"
                scrollable
              />
            </CardContent>
          </Card>

          <GlassSurface style={styles.skeletonStack}>
            <Text style={styles.filterLabel}>{t("explore.skeletonLabel")}</Text>
            <Skeleton height={16} width="65%" radius="capsule" />
            <Skeleton height={12} width="92%" radius="capsule" />
            <Skeleton height={12} width="78%" radius="capsule" />
          </GlassSurface>
        </ScrollView>
      </GlassBackdrop>
    </View>
  );
}
