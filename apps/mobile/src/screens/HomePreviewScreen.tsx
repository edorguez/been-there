import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { UnistylesRuntime, useUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";

import { setAppLanguage, type SupportedLanguage } from "../i18n";
import {
  ACTIVE_BRAND_PRESET,
  BRAND_PRESETS,
  type BrandPresetName,
} from "../theme/brandPalette";
import { createThemes } from "../theme/tokens";
import { styles } from "./HomePreviewScreen.styles";

const PRESET_NAMES = Object.keys(BRAND_PRESETS) as BrandPresetName[];

export function HomePreviewScreen() {
  const { t, i18n } = useTranslation();
  const { rt } = useUnistyles();
  const [activePreset, setActivePreset] =
    useState<BrandPresetName>(ACTIVE_BRAND_PRESET);

  const mode = rt.themeName === "dark" ? "dark" : "light";
  const currentLang = (i18n.language as SupportedLanguage) || "en-US";

  const handleModeChange = (nextMode: "light" | "dark") => {
    UnistylesRuntime.setAdaptiveThemes(false);
    UnistylesRuntime.setTheme(nextMode);
  };

  const handlePresetChange = (preset: BrandPresetName) => {
    setActivePreset(preset);
    const updated = createThemes(preset, null);
    UnistylesRuntime.updateTheme("light", () => updated.light);
    UnistylesRuntime.updateTheme("dark", () => updated.dark);
  };

  const handleLanguageChange = (lang: SupportedLanguage) => {
    void setAppLanguage(lang);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.screen}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.badgeRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t("preview.badge")}</Text>
          </View>
          <Text style={styles.cityText}>{t("preview.cityLabel")}</Text>
        </View>
        <Text style={styles.title}>{t("app.name")}</Text>
        <Text style={styles.tagline}>{t("app.tagline")}</Text>
      </View>

      <View style={styles.glassCard}>
        <Text style={styles.cardTitle}>{t("preview.cardTitle")}</Text>
        <Text style={styles.cardBody}>{t("preview.cardBody")}</Text>
        <View style={styles.pillRow}>
          <View style={styles.statusBeenThere}>
            <Text style={styles.statusBeenThereText}>
              {t("preview.statusBeenThere")}
            </Text>
          </View>
          <View style={styles.statusWantToGo}>
            <Text style={styles.statusWantToGoText}>
              {t("preview.statusWantToGo")}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.controlsSection}>
        <Text style={styles.sectionLabel}>{t("preview.themeSection")}</Text>
        <View style={styles.pillRow}>
          {(["light", "dark"] as const).map((item) => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === item }}
              onPress={() => handleModeChange(item)}
              style={[styles.chip, mode === item && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, mode === item && styles.chipTextActive]}
              >
                {item === "light"
                  ? t("preview.lightMode")
                  : t("preview.darkMode")}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>{t("preview.languageSection")}</Text>
        <View style={styles.pillRow}>
          {(["es-419", "en-US"] as const).map((lang) => (
            <Pressable
              key={lang}
              accessibilityRole="button"
              accessibilityState={{ selected: currentLang === lang }}
              onPress={() => handleLanguageChange(lang)}
              style={[styles.chip, currentLang === lang && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  currentLang === lang && styles.chipTextActive,
                ]}
              >
                {lang === "es-419" ? "Español (LATAM)" : "English (US)"}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>{t("preview.paletteSection")}</Text>
        <View style={styles.pillRow}>
          {PRESET_NAMES.map((preset) => (
            <Pressable
              key={preset}
              accessibilityRole="button"
              accessibilityState={{ selected: activePreset === preset }}
              onPress={() => handlePresetChange(preset)}
              style={[
                styles.chip,
                activePreset === preset && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  activePreset === preset && styles.chipTextActive,
                ]}
              >
                {t(`preview.presets.${preset}`)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
