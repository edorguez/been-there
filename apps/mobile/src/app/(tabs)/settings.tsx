import React, { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { UnistylesRuntime, useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { AdBannerSlot } from "@/components/ads/AdBannerSlot";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { GlassBackdrop } from "@/components/ui/glass";
import { toast } from "@/components/ui/toast";
import { useAppAuth } from "@/features/auth/AuthProvider";
import { resetOnboardingState } from "@/features/onboarding/onboardingStorage";
import { setAppLanguage, type SupportedLanguage } from "@/i18n";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import {
  ACTIVE_BRAND_PRESET,
  BRAND_PRESETS,
  type BrandPresetName,
} from "@/theme/brandPalette";
import { createThemes } from "@/theme/tokens";
import { useReducedTransparency } from "@/theme/useReducedTransparency";
import { styles } from "./settings.styles";

const PRESET_NAMES = Object.keys(BRAND_PRESETS) as BrandPresetName[];

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { theme, rt } = useUnistyles();
  const { isSignedIn, signOut } = useAppAuth();
  const { isReducedTransparency, setOverride } = useReducedTransparency();
  const [activePreset, setActivePreset] =
    useState<BrandPresetName>(ACTIVE_BRAND_PRESET);

  const mode = rt.themeName === "dark" ? "dark" : "light";
  const currentLang = (i18n.language as SupportedLanguage) || "en-US";

  const modeOptions = useMemo(
    () => [
      { value: "light", label: t("settings.lightMode") },
      { value: "dark", label: t("settings.darkMode") },
    ],
    [t]
  );

  const languageOptions = useMemo(
    () => [
      { value: "es-419", label: "Español (LATAM)" },
      { value: "en-US", label: "English (US)" },
    ],
    []
  );

  const presetOptions = useMemo(
    () =>
      PRESET_NAMES.map((preset) => ({
        value: preset,
        label: t(`preview.presets.${preset}`),
      })),
    [t]
  );

  const transparencyOptions = useMemo(
    () => [
      { value: "normal", label: t("settings.glassNormal") },
      { value: "reduced", label: t("settings.glassReduced") },
    ],
    [t]
  );

  const handleModeChange = (next: string[]) => {
    const selected = next[0];
    if (selected !== "light" && selected !== "dark") {
      return;
    }
    void triggerSelectionHaptic();
    UnistylesRuntime.setAdaptiveThemes(false);
    UnistylesRuntime.setTheme(selected);
  };

  const handleLanguageChange = (next: string[]) => {
    const selected = next[0];
    if (selected !== "es-419" && selected !== "en-US") {
      return;
    }
    void triggerSelectionHaptic();
    void setAppLanguage(selected);
  };

  const handlePresetChange = (next: string[]) => {
    const selected = next[0] as BrandPresetName | undefined;
    if (!selected || !(selected in BRAND_PRESETS)) {
      return;
    }
    void triggerSelectionHaptic();
    setActivePreset(selected);
    const updated = createThemes(selected, null);
    UnistylesRuntime.updateTheme("light", () => updated.light);
    UnistylesRuntime.updateTheme("dark", () => updated.dark);
  };

  const handleTransparencyChange = (next: string[]) => {
    const selected = next[0];
    if (selected !== "normal" && selected !== "reduced") {
      return;
    }
    void triggerSelectionHaptic();
    setOverride(selected === "reduced");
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
            <Text style={styles.title}>{t("settings.title")}</Text>
            <Text style={styles.subtitle}>{t("settings.subtitle")}</Text>
          </View>

          <GlassSurface style={styles.section}>
            <Text style={styles.sectionLabel}>
              {t("settings.appearanceSection")}
            </Text>
            <ChipGroup
              options={modeOptions}
              value={[mode]}
              deselectable={false}
              onValueChange={handleModeChange}
              accent={theme.colors.brand.primary}
              variant="soft"
            />
          </GlassSurface>

          <GlassSurface style={styles.section}>
            <Text style={styles.sectionLabel}>
              {t("settings.languageSection")}
            </Text>
            <ChipGroup
              options={languageOptions}
              value={[currentLang]}
              deselectable={false}
              onValueChange={handleLanguageChange}
              accent={theme.colors.brand.primary}
              variant="soft"
            />
          </GlassSurface>

          <GlassSurface style={styles.section}>
            <Text style={styles.sectionLabel}>
              {t("settings.paletteSection")}
            </Text>
            <ChipGroup
              options={presetOptions}
              value={[activePreset]}
              deselectable={false}
              onValueChange={handlePresetChange}
              accent={theme.colors.brand.primary}
              variant="soft"
            />
          </GlassSurface>

          <GlassSurface style={styles.section}>
            <Text style={styles.sectionLabel}>
              {t("settings.accessibilitySection")}
            </Text>
            <ChipGroup
              options={transparencyOptions}
              value={[isReducedTransparency ? "reduced" : "normal"]}
              deselectable={false}
              onValueChange={handleTransparencyChange}
              accent={theme.colors.brand.primary}
              variant="soft"
            />
            <Text style={styles.hint}>{t("settings.reducedHint")}</Text>
          </GlassSurface>

          <GlassSurface style={styles.section}>
            <Text style={styles.sectionLabel}>
              {t("settings.accountSection")}
            </Text>
            <Button
              variant="outline"
              pill
              color={theme.colors.brand.primary}
              onPress={async () => {
                void triggerImpactHaptic();
                await resetOnboardingState();
                router.replace("/onboarding");
              }}
            >
              {t("settings.replayOnboarding")}
            </Button>
            {isSignedIn && (
              <Button
                variant="destructive"
                pill
                onPress={async () => {
                  void triggerImpactHaptic();
                  await signOut();
                  toast.success(t("settings.signOutDone"));
                  router.replace("/(auth)/sign-in");
                }}
              >
                {t("settings.signOut")}
              </Button>
            )}
          </GlassSurface>

          <AdBannerSlot placement="settings" />
        </ScrollView>
      </GlassBackdrop>
    </View>
  );
}
