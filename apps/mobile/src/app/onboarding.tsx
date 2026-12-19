import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassBackdrop } from "@/components/ui/glass";
import {
  DEFAULT_FALLBACK_CITY,
  setFallbackCity,
  setHasCompletedOnboarding,
} from "@/features/onboarding/onboardingStorage";
import {
  requestLocationPermission,
  requestTrackingPermission,
  type PermissionResultStatus,
} from "@/features/onboarding/permissions";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./onboarding.styles";

function SlideGlyph({ index, color }: { index: number; color: string }) {
  if (index === 0) {
    return (
      <Svg width={36} height={36} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.8} />
        <Circle cx={12} cy={12} r={4} stroke={color} strokeWidth={1.8} />
        <Circle cx={12} cy={12} r={1.4} fill={color} />
      </Svg>
    );
  }
  if (index === 1) {
    return (
      <Svg width={36} height={36} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 21C15.5 17.4 19 14.1 19 10A7 7 0 1 0 5 10C5 14.1 8.5 17.4 12 21Z"
          stroke={color}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        <Circle cx={12} cy={10} r={2.5} stroke={color} strokeWidth={1.8} />
      </Svg>
    );
  }
  return (
    <Svg width={36} height={36} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 7H20M7 12H17M10 17H14"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const TOTAL_STEPS = 4;

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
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
    [t]
  );

  const finishOnboarding = async () => {
    setBusy(true);
    try {
      await setHasCompletedOnboarding(true);
      void triggerImpactHaptic();
      router.replace("/(auth)/sign-in");
    } finally {
      setBusy(false);
    }
  };

  const handleNext = () => {
    void triggerSelectionHaptic();
    if (step < TOTAL_STEPS - 1) {
      setStep((prev) => prev + 1);
      return;
    }
    void finishOnboarding();
  };

  const handleSkip = () => {
    void triggerSelectionHaptic();
    void setFallbackCity(DEFAULT_FALLBACK_CITY);
    void finishOnboarding();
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
    isLocation: boolean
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
    <View style={styles.root}>
      <GlassBackdrop>
        <HalftoneBackdrop />
        <View
          style={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
          ]}
        >
          <View style={styles.topBar}>
            <Badge variant="soft" tone="accent">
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

          <View style={styles.centerArea}>
            {!isPermissionsStep ? (
              <Animated.View
                key={`slide-${step}`}
                entering={FadeInDown.springify().damping(18)}
                exiting={FadeOutUp.duration(160)}
              >
                <GlassSurface style={styles.card}>
                  <View style={styles.visualOrbit}>
                    <SlideGlyph
                      index={step}
                      color={theme.colors.brand.primary}
                    />
                  </View>
                  <Text style={styles.title}>{slides[step]?.title}</Text>
                  <Text style={styles.body}>{slides[step]?.body}</Text>
                </GlassSurface>
              </Animated.View>
            ) : (
              <Animated.View
                key="permissions-step"
                entering={FadeInDown.springify().damping(18)}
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

                <GlassSurface style={styles.permissionCard}>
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
                </GlassSurface>

                <GlassSurface style={styles.permissionCard}>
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
                    variant={trackingStatus === "granted" ? "soft" : "outline"}
                    size="sm"
                    pill
                    color={theme.colors.brand.primary}
                    onPress={handleRequestTracking}
                  >
                    {t("onboarding.permissions.trackingAction")}
                  </Button>
                </GlassSurface>
              </Animated.View>
            )}
          </View>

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
            <Button
              variant="gradient"
              color={theme.colors.brand.gradientStart}
              gradientTo={theme.colors.brand.gradientEnd}
              pill
              block
              loading={busy}
              onPress={handleNext}
            >
              {isPermissionsStep
                ? t("onboarding.getStarted")
                : t("onboarding.next")}
            </Button>
          </View>
        </View>
      </GlassBackdrop>
    </View>
  );
}
