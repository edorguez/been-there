---
description: Expo React Native, Unistyles v3, single-variable brand theme, animation, i18n, and Unity LevelPlay rules for apps/mobile/.
---

# Mobile Rules (`apps/mobile/`)

- Build screens and controls with ExpoKit Pro. Bind `KitProvider` to Unistyles and use the Map → Explore example for discovery.
- **Styling (`react-native-unistyles` v3):** Never use TailwindCSS or `.scss`. Every component places its styles in a colocated `ComponentName.styles.ts` file using `StyleSheet.create((theme, rt) => ({ ... }))`.
- **Single-Variable Brand Palette:** Never hardcode brand accent hex colors outside `src/theme/brandPalette.ts`. Changing `ACTIVE_BRAND_PRESET` (or its seed hex) must re-theme the entire app cleanly in both Light and Dark modes.
- **i18n (`es-419` / `en-US`):** Zero hardcoded user-facing copy in components. Every string must exist in both `src/i18n/locales/en-US.json` and `src/i18n/locales/es-419.json`.
- **Motion & Craft:** Use `react-native-reanimated` springs, ExpoKit Glass with accessible fallbacks, and calibrated `expo-haptics` — avoid flat generic layouts.
- **Maps & Ads Compliance:** Never place Unity LevelPlay banners over map tile attribution. Always render banners via `AdBannerSlot` with graceful offline/no-fill collapse and respect iOS ATT.
