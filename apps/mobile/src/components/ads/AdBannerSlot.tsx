import React, { useEffect, useMemo } from "react";
import { Platform, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { resolveAdBannerConfig } from "./adBannerConfig";
import { styles } from "./AdBannerSlot.styles";

export interface AdBannerSlotProps {
  /** Collapse gracefully when offline (zero blank gaps). */
  isOffline?: boolean;
  /** Collapse gracefully when LevelPlay reports no-fill. */
  noFill?: boolean;
  /** Placement identifier for analytics/compliance audits. */
  placement: "explore-sheet" | "settings";
  /** Reports rendered height (0 when collapsed) so maps keep attribution clear. */
  onHeightChange?: (height: number) => void;
}

/**
 * Single reusable Unity LevelPlay banner slot.
 * Strictly placed outside map tile provider attribution zones and collapses to 0pt
 * on web, offline, no-fill, or unconfigured environments.
 */
export function AdBannerSlot({
  isOffline = false,
  noFill = false,
  placement,
  onHeightChange,
}: AdBannerSlotProps) {
  const { t } = useTranslation();

  const config = useMemo(
    () => resolveAdBannerConfig(Platform.OS, undefined, isOffline || noFill),
    [isOffline, noFill]
  );

  useEffect(() => {
    onHeightChange?.(config.enabled ? config.height : 0);
  }, [config.enabled, config.height, onHeightChange]);

  if (!config.enabled) {
    return null;
  }

  return (
    <View
      style={styles.slot}
      accessible
      accessibilityLabel={t("ads.bannerLabel")}
      testID={`ad-banner-${placement}`}
    >
      <Text style={styles.label}>{t("ads.sponsored")}</Text>
      <Text style={styles.unitText} numberOfLines={1}>
        {t("ads.bannerLabel")}
      </Text>
    </View>
  );
}
