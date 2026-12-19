import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSignIn, useSignUp, useSSO } from "@clerk/clerk-expo";
import * as WebBrowser from "expo-web-browser";
import { useUnistyles } from "react-native-unistyles";

import { GlassSurface } from "@/components/GlassSurface";
import { HalftoneBackdrop } from "@/components/HalftoneBackdrop";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassBackdrop } from "@/components/ui/glass";
import { toast } from "@/components/ui/toast";
import { useAppAuth } from "@/features/auth/AuthProvider";
import { triggerImpactHaptic, triggerSelectionHaptic } from "@/lib/haptics";
import { styles } from "./sign-in.styles";

WebBrowser.maybeCompleteAuthSession();

function ClerkSignInForm({
  mode,
  onModeChange,
}: {
  mode: "sign-in" | "sign-up";
  onModeChange: (next: "sign-in" | "sign-up") => void;
}) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const { startSSOFlow } = useSSO();
  const { signIn, setActive: setSignInActive, isLoaded: signInLoaded } = useSignIn();
  const { signUp, setActive: setSignUpActive, isLoaded: signUpLoaded } = useSignUp();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleOAuth = async (strategy: "oauth_apple" | "oauth_google") => {
    setBusy(true);
    try {
      void triggerImpactHaptic();
      const { createdSessionId, setActive } = await startSSOFlow({ strategy });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        router.replace("/(tabs)");
      }
    } catch {
      toast.error(t("auth.errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      toast.error(t("auth.errorMissingFields"));
      return;
    }
    setBusy(true);
    try {
      void triggerImpactHaptic();
      if (mode === "sign-in") {
        if (!signInLoaded) return;
        const attempt = await signIn.create({
          identifier: email.trim(),
          password,
        });
        if (attempt.status === "complete" && attempt.createdSessionId) {
          await setSignInActive({ session: attempt.createdSessionId });
          router.replace("/(tabs)");
        } else {
          toast.error(t("auth.errorGeneric"));
        }
      } else {
        if (!signUpLoaded) return;
        await signUp.create({ emailAddress: email.trim(), password });
        await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
        setPendingVerification(true);
      }
    } catch {
      toast.error(t("auth.errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!signUpLoaded || !code.trim()) return;
    setBusy(true);
    try {
      const attempt = await signUp.attemptEmailAddressVerification({
        code: code.trim(),
      });
      if (attempt.status === "complete" && attempt.createdSessionId) {
        await setSignUpActive({ session: attempt.createdSessionId });
        router.replace("/(tabs)");
      } else {
        toast.error(t("auth.errorGeneric"));
      }
    } catch {
      toast.error(t("auth.errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <GlassSurface style={styles.card}>
      <View style={styles.socialStack}>
        <Button
          variant="primary"
          pill
          block
          disabled={busy}
          onPress={() => handleOAuth("oauth_apple")}
        >
          {t("auth.continueApple")}
        </Button>
        <Button
          variant="outline"
          pill
          block
          disabled={busy}
          onPress={() => handleOAuth("oauth_google")}
        >
          {t("auth.continueGoogle")}
        </Button>
      </View>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>{t("auth.orDivider")}</Text>
        <View style={styles.dividerLine} />
      </View>

      {pendingVerification ? (
        <View style={styles.socialStack}>
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder={t("auth.codePlaceholder")}
            placeholderTextColor={theme.colors.text.muted}
            keyboardType="number-pad"
            style={styles.input}
          />
          <Button
            variant="gradient"
            color={theme.colors.brand.gradientStart}
            gradientTo={theme.colors.brand.gradientEnd}
            pill
            block
            loading={busy}
            onPress={handleVerifyCode}
          >
            {t("auth.verifyButton")}
          </Button>
        </View>
      ) : (
        <View style={styles.socialStack}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder={t("auth.emailPlaceholder")}
            placeholderTextColor={theme.colors.text.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={t("auth.passwordPlaceholder")}
            placeholderTextColor={theme.colors.text.muted}
            secureTextEntry
            style={styles.input}
          />
          <Button
            variant="gradient"
            color={theme.colors.brand.gradientStart}
            gradientTo={theme.colors.brand.gradientEnd}
            pill
            block
            loading={busy}
            onPress={handleEmailSubmit}
          >
            {mode === "sign-in"
              ? t("auth.signInButton")
              : t("auth.signUpButton")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onPress={() => {
              void triggerSelectionHaptic();
              onModeChange(mode === "sign-in" ? "sign-up" : "sign-in");
            }}
          >
            {mode === "sign-in"
              ? t("auth.switchToSignUp")
              : t("auth.switchToSignIn")}
          </Button>
        </View>
      )}
    </GlassSurface>
  );
}

export default function SignInScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const { isConfigured } = useAppAuth();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");

  return (
    <View style={styles.root}>
      <GlassBackdrop>
        <HalftoneBackdrop />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <Badge variant="soft" tone="accent">
                {t("auth.badge")}
              </Badge>
              <Text style={styles.title}>
                {mode === "sign-in"
                  ? t("auth.titleSignIn")
                  : t("auth.titleSignUp")}
              </Text>
              <Text style={styles.subtitle}>{t("auth.subtitle")}</Text>
            </View>

            {isConfigured ? (
              <ClerkSignInForm mode={mode} onModeChange={setMode} />
            ) : (
              <GlassSurface style={styles.card}>
                <Text style={styles.noticeTitle}>
                  {t("auth.unconfiguredTitle")}
                </Text>
                <Text style={styles.noticeBody}>
                  {t("auth.unconfiguredBody")}
                </Text>
                <Button
                  variant="gradient"
                  color={theme.colors.brand.gradientStart}
                  gradientTo={theme.colors.brand.gradientEnd}
                  pill
                  block
                  onPress={() => {
                    void triggerImpactHaptic();
                    router.replace("/(tabs)");
                  }}
                >
                  {t("auth.continuePreview")}
                </Button>
              </GlassSurface>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </GlassBackdrop>
    </View>
  );
}
