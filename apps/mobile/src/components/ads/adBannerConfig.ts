export const LEVELPLAY_BANNER_HEIGHT = 50;

export type SupportedAdPlatform = "ios" | "android" | "web" | "macos" | "windows";

export interface AdBannerEnv {
  iosAppKey?: string;
  androidAppKey?: string;
  iosBannerUnitId?: string;
  androidBannerUnitId?: string;
}

export interface AdBannerConfig {
  enabled: boolean;
  appKey: string | null;
  adUnitId: string | null;
  height: number;
}

function isRealValue(value?: string): value is string {
  if (!value) {
    return false;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.includes("replace_me");
}

/**
 * Resolves Unity LevelPlay banner readiness safely.
 * Returns enabled=false & height=0 on web, offline, or when env keys are placeholders,
 * guaranteeing zero blank gaps in the UI.
 */
export function resolveAdBannerConfig(
  platform: SupportedAdPlatform,
  env: AdBannerEnv = {
    iosAppKey: process.env.EXPO_PUBLIC_LEVELPLAY_APP_KEY_IOS,
    androidAppKey: process.env.EXPO_PUBLIC_LEVELPLAY_APP_KEY_ANDROID,
    iosBannerUnitId: process.env.EXPO_PUBLIC_LEVELPLAY_BANNER_AD_UNIT_IOS,
    androidBannerUnitId: process.env.EXPO_PUBLIC_LEVELPLAY_BANNER_AD_UNIT_ANDROID,
  },
  isOffline = false
): AdBannerConfig {
  if (isOffline || (platform !== "ios" && platform !== "android")) {
    return { enabled: false, appKey: null, adUnitId: null, height: 0 };
  }

  const appKey = platform === "ios" ? env.iosAppKey : env.androidAppKey;
  const adUnitId =
    platform === "ios" ? env.iosBannerUnitId : env.androidBannerUnitId;

  if (!isRealValue(appKey) || !isRealValue(adUnitId)) {
    return { enabled: false, appKey: null, adUnitId: null, height: 0 };
  }

  return {
    enabled: true,
    appKey: appKey.trim(),
    adUnitId: adUnitId.trim(),
    height: LEVELPLAY_BANNER_HEIGHT,
  };
}
