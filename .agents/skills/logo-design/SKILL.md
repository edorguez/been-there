---
name: logo-design
description: >-
  Guides brand identity, geometric SVG logo creation, and iOS/Android Expo app icon
  export for been-there (inspired by kaankiziltug/logo-design-skill). Use when designing
  or refining the been-there logo, adaptive icons, or splash screen assets.
---

# Logo & App Icon Design Skill (`been-there`)

Inspired by `kaankiziltug/logo-design-skill`, create crisp, timeless geometric marks that work at every scale (16px favicon -> 1024px App Store icon).

## Design Principles for `been-there`
- **Visual Metaphor:** Blend a clean **map pin / location beacon** with a **check / stamp / compass spark** representing *"I've been here and loved it."*
- **Simplicity:** Maximum 2–3 geometric primitives; must stay instantly recognizable in monochrome and at 29x29px iOS Settings size.
- **Color Alignment:** Pull primary fill/accent directly from `ACTIVE_BRAND_PRESET` (default warm editorial terracotta `#D95D39` & amber `#F0A202`), plus light and dark monochrome variants.

## Required Deliverables (`apps/mobile/assets/`)
1. `logo-master.svg` — Clean vector source on a 1024×1024 grid with explicit safe-zone padding (≥18% margin for Android Adaptive Icon circular/squircle masking).
2. `icon.png` (1024×1024, no alpha transparency for iOS App Store).
3. `android-icon-foreground.png` & `android-icon-background.png` (1024×1024 transparent PNGs for Android Adaptive Icon) configured in `app.json` (or `app.config.ts`).
4. `splash-icon.png` & `favicon.png` (for future web app).

## Verification
- Inspect rendered PNGs visually at 1024px, 128px, and 32px sizes on both light and dark backgrounds.
- Confirm `app.json` (or `app.config.ts`) references all generated assets cleanly.
