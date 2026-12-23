# Been There mobile design

The city map, saved photos and illustrations carry the visual detail. Use a quiet solid canvas behind text and forms. A light neutral separates white cards from the page without a pattern. Dark mode uses a lighter opaque card on a navy canvas.

## Color and surface decisions

| Role | Light | Dark |
| --- | --- | --- |
| Screen | `#F7F8FA` | `#0B1220` |
| Cards, dialogs and toasts | `#FFFFFF` | `#1D293B` |
| Primary action | `#0B3D91` | `#29C1F2` |
| Selected place | `#EEF6FF` | `#173852` |
| Illustration and info highlight | `#00A3D9` | `#29C1F2` |
| Secondary accent | `#FF5CAE` | `#FF7AC0` |

Use the semantic colors derived from the single fixed `ACTIVE_BRAND_PRESET` in `brandPalette.ts`. Deep blue supports white button labels. Dark mode uses dark text on cyan. Reserve red for destructive actions and errors. Pixel art belongs in the avatar picker. The logo is unchanged.

- `Screen` provides the canvas. `SolidCard` composes ExpoKit Card for sign-in, permission prompts, lists, place details, editing, imports, Settings and standalone dialogs. Explore place cards use opaque fills even when selected.
- Keep native glass for the tab bar, map controls and sheet shells. The flat page behind tabs produces subtler blur. Keep the backdrop for Android and respect system Reduce Transparency. Preserve all three sheet heights, map attribution and ad clearance. Opaque mood chips keep map labels from competing with their text.
- ExpoKit toasts inherit the opaque popover color. Keep their entrance, swipe dismissal, glow and status icons. Info reads cyan directly from the fixed brand palette because ExpoKit sync replaces the kit color definitions. Success uses green and errors use red.
- Expo Router files re-export feature screens. Keep styles next to those components outside the route directory to prevent spurious routes.

## First launch

Three SVG scenes show a Caracas map, a saved café and the Tonight wheel. The café card includes a bundled generated photograph of a fictional venue so the walkthrough works offline. Reanimated stages the foreground and sparkles. Reduce Motion shows the final scene immediately. Keep actions reachable below scrollable text. Skip jumps to the permissions step. Location is optional with Caracas fallback. Only iOS shows tracking. Completion is persisted independently of the chosen city, account and session. Returning users cannot reset the walkthrough from Settings.

## Settings

Appearance and language follow the device until explicitly selected. Persist the choices in native SecureStore or web local storage with an in-memory fallback. Keep English and Latin American Spanish labels in sync. The profile uses Clerk's display name, username or email and a circular avatar. The ExpoKit picker contains 18 pixel illustrations. Done stores the stable ID in Clerk user metadata. Treat this as untrusted display data and only render IDs found in the bundled catalog. Cancel discards the draft. No file, camera or remote avatar input is available.

Language and appearance use stacked ExpoKit dialog actions with primary-colored labels. Omit the flex style for stacked buttons. Passing `null` directly to a native Pressable crashes Unistyles 3.9.1.

Log out clears the local place cache and ends the session. Account deletion requires separate destructive confirmation. The client reports a request only after HTTP 202. Failure before acceptance keeps the user signed in.

## Deletion operations

Apply migration 00003 and configure the API with PostgreSQL, the correct Clerk instance's server secret and the S3-compatible bucket used for uploads. Without the deletion service the API returns 503. Keep these credentials on the server. Use a disposable account and a separate test bucket for end-to-end checks.

1. Authenticated `DELETE /v1/me` uses only the verified internal and Clerk IDs. A single SQL statement deletes the owner, cascades personal records and records the cleanup job. During cleanup an insert trigger prevents lazy provisioning by an old token. A repeated authenticated delete returns 202.
2. The API process checks the PostgreSQL queue every five seconds. A row lease covers two minutes. A failed attempt or restart leaves the row eligible for retry. The first stage calls [Clerk account deletion](https://clerk.com/docs/reference/backend-api/2026-11-18/tag/users/DELETE/users/%7Buser_id%7D). A missing identity counts as already removed.
3. After a 20-minute grace period for outstanding 15-minute upload URLs and short-lived sessions, the worker sweeps the exact `users/<uuid>/` storage prefix including unattached uploads. Only successful cleanup removes the queue record. Use short-lived Clerk session tokens. Monitor repeated cleanup errors and outstanding rows after configuration changes. Redis entries expire under the existing cache policy. Backups follow the deployment retention policy.

## Regression checks

Check light and dark Settings, both languages, large type, screen reader labels, reduced motion, OS transparency preferences, returning sessions and direct onboarding links. Exercise picker cancel and save, offline errors, logout and sign-in with a second account. Verify no session can read another account's saved places. Check that failed cleanup retries and that sign-out cannot trigger the tutorial. Verify the map in every sheet position with and without ads.
