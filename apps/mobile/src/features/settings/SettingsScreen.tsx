import { Screen } from "@/components/Screen";
import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useUser } from "@clerk/clerk-expo";
import { useTranslation } from "react-i18next";
import { UnistylesRuntime, useUnistyles } from "react-native-unistyles";
import { GlassBackdrop } from "@/components/ui/glass";
import { SolidCard } from "@/components/SolidCard";
import { AvatarPicker } from "@/components/ui/avatar-picker";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { AdBannerSlot } from "@/components/ads/AdBannerSlot";
import { useAppAuth } from "@/features/auth/AuthProvider";
import { ProfileHeader } from "@/features/settings/ProfileHeader";
import { SettingsRow } from "@/features/settings/SettingsRow";
import { defaultOfflineCache } from "@/features/offline/offlineCache";
import { getAvatar } from "@/lib/avatars/catalog";
import { createMobileApiClient } from "@/lib/apiClient";
import { setAppLanguage } from "@/i18n";
import { triggerSelectionHaptic } from "@/lib/haptics";
import { writeItem } from "@/lib/preferences";
import { styles } from "./SettingsScreen.styles";

type Panel = "appearance" | "language" | "avatar" | "logout" | "delete";
export default function SettingsScreen() {
  const { user } = useUser();
  const { signOut, getToken } = useAppAuth();
  const { theme } = useUnistyles();
  const { t, i18n } = useTranslation();
  const saved = user?.unsafeMetadata.avatarId;
  const avatar =
    typeof saved === "string" && getAvatar(saved) ? saved : "pixel-02";
  const [draft, setDraft] = useState(avatar);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState("");
  const open = (next: Panel) => {
    setDraft(avatar);
    setPanel(next);
    setError("");
    void triggerSelectionHaptic();
  };
  const deleting = panel === "delete";
  const appearance = t("settings.appearanceSection"),
    language = t("settings.languageSection");
  const labels = {
    appearance,
    language,
    avatar: t("settings.change"),
    logout: t("settings.signOut"),
    delete: t("settings.delete"),
  };
  const light = t("settings.lightMode"),
    dark = t("settings.darkMode"),
    en = t("settings.english"),
    es = t("settings.spanish");
  const options =
    panel === "appearance"
      ? [light, dark]
      : panel === "language"
        ? [en, es]
        : null;
  const confirm = async () => {
    let accepted = false;
    try {
      if (panel === "avatar") {
        if (!user) return false;
        await user.update({
          unsafeMetadata: { ...user.unsafeMetadata, avatarId: draft },
        });
      } else if (panel === "logout" || deleting) {
        if (deleting) {
          const { response } =
            await createMobileApiClient(getToken).DELETE("/v1/me");
          if (response.status !== 202) {
            setError(t("settings.deleteFailed"));
            return false;
          }
          accepted = true;
        }
        defaultOfflineCache.clear();
        await signOut();
        toast.success(
          t(deleting ? "settings.deleted" : "settings.signOutDone"),
        );
      }
      return true;
    } catch {
      setError(
        t(
          accepted
            ? "settings.logoutFailed"
            : deleting
              ? "settings.deleteFailed"
              : "settings.failed",
        ),
      );
      return false;
    }
  };
  return (
    <Screen>
      <GlassBackdrop>
        <ScrollView contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>
            {t("settings.title")}
          </Text>
          <ProfileHeader
            id={avatar}
            name={
              user?.fullName ||
              user?.username ||
              user?.primaryEmailAddress?.emailAddress ||
              t("settings.profile")
            }
            onEdit={() => open("avatar")}
          />
          <SolidCard gap={0} padding={0}>
            <View style={styles.group}>
              <SettingsRow
                icon="appearance"
                title={appearance}
                value={theme.mode === "light" ? light : dark}
                onPress={() => open("appearance")}
              />
              <SettingsRow
                divider
                icon="language"
                title={language}
                value={i18n.language === "es-419" ? es : en}
                onPress={() => open("language")}
              />
            </View>
          </SolidCard>
          <SolidCard gap={0} padding={0}>
            <View style={styles.group}>
              <SettingsRow
                icon="logout"
                title={labels.logout}
                onPress={() => open("logout")}
              />
              <SettingsRow
                divider
                icon="delete"
                title={labels.delete}
                onPress={() => open("delete")}
              />
            </View>
          </SolidCard>
          <AdBannerSlot placement="settings" />
        </ScrollView>
        <Dialog
          accent={theme.colors.brand.primary}
          open={panel !== null}
          onOpenChange={(v) => {
            if (!v) setPanel(null);
          }}
          title={panel ? labels[panel] : undefined}
          description={
            deleting
              ? t("settings.warning")
              : panel === "logout"
                ? t("settings.logoutPrompt")
                : undefined
          }
          variant={deleting ? "destructive" : "default"}
          error={error || undefined}
          actions={
            options
              ? [
                  ...options.map((label, i) => ({
                    label,
                    onPress: async () => {
                      if (panel === "appearance") {
                        UnistylesRuntime.setAdaptiveThemes(false);
                        const mode = i === 0 ? "light" : "dark";
                        UnistylesRuntime.setTheme(mode);
                        await writeItem("beenthere.mode", mode);
                      } else {
                        const lang = i === 0 ? "en-US" : "es-419";
                        await setAppLanguage(lang);
                        await writeItem("beenthere.language", lang);
                      }
                    },
                  })),
                  { label: t("kit.cancel"), role: "cancel" as const },
                ]
              : undefined
          }
          confirmLabel={
            panel === "avatar"
              ? t("kit.done")
              : deleting
                ? labels.delete
                : labels.logout
          }
          cancelLabel={t("kit.cancel")}
          onConfirm={confirm}
        >
          {panel === "avatar" && (
            <View style={styles.picker}>
              <AvatarPicker
                label={labels.avatar}
                selectedAvatar={draft}
                onSelect={setDraft}
              />
            </View>
          )}
        </Dialog>
      </GlassBackdrop>
    </Screen>
  );
}
