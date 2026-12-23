import { Screen } from "@/components/Screen";
import React, { useMemo, useState } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Animated, {
  FadeInDown,
  useReducedMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CityScene } from "@/features/onboarding/CityScene";
import { useUnistyles } from "react-native-unistyles";

import { SolidCard } from "@/components/SolidCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassBackdrop } from "@/components/ui/glass";
import {
  DEFAULT_FALLBACK_CITY,
  setFallbackCity,
  completeOnboarding,
} from "@/features/onboarding/onboardingStorage";
import {
  requestLocationPermission,
  requestTrackingPermission,
  type PermissionResultStatus,
} from "@/features/onboarding/permissions";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./OnboardingScreen.styles";

const TOTAL_STEPS = 4;

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const reduced = useReducedMotion();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [locationStatus, setLocationStatus] =
    useState<PermissionResultStatus | null>(null);
  const [trackingStatus, setTrackingStatus] =
    useState<PermissionResultStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const slides = useMemo(
    () => [
      {
        title: t("onboarding.slides.radarTitle"),
        body: t("onboarding.slides.radarBody"),
      },
      {
        title: t("onboarding.slides.captureTitle"),
        body: t("onboarding.slides.captureBody"),
      },
      {
        title: t("onboarding.slides.tonightTitle"),
        body: t("onboarding.slides.tonightBody"),
      },
    ],
    [t],
  );

  const finishOnboarding = async () => {
    setBusy(true);
    try {
      await completeOnboarding();
      void triggerImpactHaptic();
      router.replace("/(auth)/sign-in");
    } finally {
      setBusy(false);
    }
  };

  const handleNext = () => {
    void triggerSelectionHaptic();
    if (step < TOTAL_STEPS - 1) {
      setStep(step + 1);
      return;
    }
    void finishOnboarding();
  };

  const handleSkip = () => {
    void triggerSelectionHaptic();
    setStep(TOTAL_STEPS - 1);
  };

  const handleRequestLocation = async () => {
    void triggerImpactHaptic();
    const status = await requestLocationPermission();
    setLocationStatus(status);
    if (status !== "granted") {
      await setFallbackCity(DEFAULT_FALLBACK_CITY);
    }
  };

  const handleRequestTracking = async () => {
    void triggerImpactHaptic();
    const status = await requestTrackingPermission();
    setTrackingStatus(status);
  };

  const renderPermissionBadge = (
    status: PermissionResultStatus | null,
    isLocation: boolean,
  ) => {
    if (!status) {
      return null;
    }
    if (status === "granted") {
      return (
        <Badge variant="soft" tone="success">
          {t("onboarding.permissions.statusGranted")}
        </Badge>
      );
    }
    if (status === "unavailable") {
      return (
        <Badge variant="soft" tone="neutral">
          {t("onboarding.permissions.statusUnavailable")}
        </Badge>
      );
    }
    return (
      <Badge variant="soft" tone="warning">
        {isLocation
          ? t("onboarding.permissions.statusDenied")
          : t("onboarding.permissions.statusDeniedGeneric")}
      </Badge>
    );
  };

  const isPermissionsStep = step === TOTAL_STEPS - 1;

  return (
    <Screen>
      <GlassBackdrop>
        <View
          style={[
            styles.content,
            {
              paddingTop: insets.top + theme.spacing.sm,
              paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
            },
          ]}
        >
          <View style={styles.topBar}>
            <Badge variant="soft" color={theme.colors.brand.primary}>
              {isPermissionsStep
                ? t("onboarding.permissions.badge")
                : t("onboarding.stepBadge", {
                    current: step + 1,
                    total: TOTAL_STEPS,
                  })}
            </Badge>
            {!isPermissionsStep && (
              <Button variant="ghost" size="sm" onPress={handleSkip}>
                {t("onboarding.skip")}
              </Button>
            )}
          </View>

          <ScrollView key={step} contentContainerStyle={styles.centerArea}>
            {!isPermissionsStep ? (
              <Animated.View
                entering={reduced ? undefined : FadeInDown.duration(280)}
                style={styles.card}
              >
                <CityScene step={step} />
                <Text style={styles.title}>{slides[step]?.title}</Text>
                <Text style={styles.body}>{slides[step]?.body}</Text>
              </Animated.View>
            ) : (
              <Animated.View
                key="permissions-step"
                entering={
                  reduced ? undefined : FadeInDown.springify().damping(18)
                }
                style={{ gap: theme.spacing.md }}
              >
                <View style={{ gap: theme.spacing.xs }}>
                  <Text style={styles.title}>
                    {t("onboarding.permissions.title")}
                  </Text>
                  <Text style={styles.body}>
                    {t("onboarding.permissions.subtitle")}
                  </Text>
                </View>

                <SolidCard style={styles.permissionCard}>
                  <View style={styles.permissionHeader}>
                    <Text style={styles.permissionTitle}>
                      {t("onboarding.permissions.locationTitle")}
                    </Text>
                    {renderPermissionBadge(locationStatus, true)}
                  </View>
                  <Text style={styles.permissionBody}>
                    {t("onboarding.permissions.locationBody")}
                  </Text>
                  <Button
                    variant={locationStatus === "granted" ? "soft" : "outline"}
                    size="sm"
                    pill
                    color={theme.colors.brand.primary}
                    onPress={handleRequestLocation}
                  >
                    {t("onboarding.permissions.locationAction")}
                  </Button>
                </SolidCard>

                {Platform.OS === "ios" && (
                  <SolidCard style={styles.permissionCard}>
                    <View style={styles.permissionHeader}>
                      <Text style={styles.permissionTitle}>
                        {t("onboarding.permissions.trackingTitle")}
                      </Text>
                      {renderPermissionBadge(trackingStatus, false)}
                    </View>
                    <Text style={styles.permissionBody}>
                      {t("onboarding.permissions.trackingBody")}
                    </Text>
                    <Button
                      variant={
                        trackingStatus === "granted" ? "soft" : "outline"
                      }
                      size="sm"
                      pill
                      color={theme.colors.brand.primary}
                      onPress={handleRequestTracking}
                    >
                      {t("onboarding.permissions.trackingAction")}
                    </Button>
                  </SolidCard>
                )}
              </Animated.View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <View style={styles.dotsRow}>
              {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.dot,
                    idx === step ? styles.dotActive : styles.dotInactive,
                  ]}
                />
              ))}
            </View>
            <Button variant="primary" block loading={busy} onPress={handleNext}>
              {isPermissionsStep
                ? t("onboarding.getStarted")
                : t("onboarding.next")}
            </Button>
          </View>
        </View>
      </GlassBackdrop>
    </Screen>
  );
}
