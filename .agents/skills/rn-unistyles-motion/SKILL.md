---
name: rn-unistyles-motion
description: >-
  Guides Expo React Native mobile development for been-there using react-native-unistyles v3
  (*.styles.ts), single-variable brand palette tokens, Reanimated motion, Apple Maps + Airbnb
  UI craft, i18next (es-419 / en-US), and Unity LevelPlay banners. Use when working in apps/mobile/.
---

# React Native + Unistyles v3 + Motion Craft Skill

## Styling & Single-Variable Brand Theme
- **NO TailwindCSS, NO `.scss` files.** Use **`react-native-unistyles` v3** exclusively.
- Every component separates its styles into a colocated **`ComponentName.styles.ts`** file using `StyleSheet.create((theme, rt) => ({ ... }))`.
- **Single-Variable Brand Palette:** Never hardcode brand accent hex colors in components or `*.styles.ts`. Always consume semantic tokens (`theme.colors.brand.*`, `theme.colors.background.*`, `theme.colors.text.*`) derived from `ACTIVE_BRAND_PRESET` in `src/theme/brandPalette.ts`.
- Support **Light and Dark modes** seamlessly from Day 1.

## Anti-Generic "Designer" UI & Motion Standards
- Combine **Airbnb editorial warmth** (crisp photography, generous spacing, rounded cards, subtle elevation) with **Apple Maps tactile glass** (`expo-blur` translucent surfaces, 3-detent `@gorhom/bottom-sheet`, crisp SF-style typography hierarchy).
- Use `react-native-reanimated` spring animations (avoid jarring instant state pops) and calibrated `expo-haptics` on pin taps, filter selections, and "Pick for Us" roulette reveals.
- Never show empty blank screens: provide thoughtful animated skeletons and illustrated empty states.

## Maps, i18n & Unity LevelPlay Compliance
- **Maps:** `react-native-maps` (Apple Maps on iOS, Google Maps on Android). Center on GPS city on launch; gracefully fall back to manual city selection (Caracas default) if permission denied.
- **i18n:** Zero hardcoded copy in JSX. Add every key to both `src/i18n/locales/en-US.json` and `src/i18n/locales/es-419.json`.
- **Ads (Unity LevelPlay):** Render banners exclusively via `AdBannerSlot`. Collapse cleanly on offline/no-fill and **never overlap** Apple Maps or Google Maps legal logos/attributions. Respect iOS ATT (`expo-tracking-transparency`).

## Verification Checklist
1. `pnpm --filter mobile typecheck`
2. `pnpm --filter mobile lint`
3. `pnpm --filter mobile test`
