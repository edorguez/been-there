import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";

import enUS from "./locales/en-US.json";
import es419 from "./locales/es-419.json";

export const SUPPORTED_LANGUAGES = ["en-US", "es-419"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const resources = {
  "en-US": { translation: enUS },
  "es-419": { translation: es419 },
} as const;

export function detectInitialLanguage(): SupportedLanguage {
  const locales = Localization.getLocales();
  const primaryCode = locales[0]?.languageCode?.toLowerCase();
  if (primaryCode === "es") {
    return "es-419";
  }
  return "en-US";
}

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: detectInitialLanguage(),
  fallbackLng: "en-US",
  interpolation: {
    escapeValue: false,
  },
  showSupportNotice: false,
  compatibilityJSON: "v4",
});

export async function setAppLanguage(lang: SupportedLanguage): Promise<void> {
  await i18n.changeLanguage(lang);
}

export default i18n;
