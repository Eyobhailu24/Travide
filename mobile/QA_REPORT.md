# Mobile QA report — 30 December 2026

The mobile logic and API checks below passed after the fixes. This is not a claim that every feature has passed a physical-device acceptance test. No iPhone/Android device or emulator was available to control in this session, and the website/admin UI was not tested.

## Results

| Check | Result | Evidence |
| --- | --- | --- |
| Mobile transport, forms, hooks, navigation and state | 50 passed | `tests/mobile-features.test.cjs`, `tests/mobile-workflows.test.cjs` |
| Mobile backend workflows | 18 passed | `../backend/tests/test_mobile_workflows.py` |
| Billing regression checks | 18 passed | `../backend/tests/test_billing.py` |
| Supported social-provider protocol/configuration checks | 7 passed | `../backend/tests/test_social_providers.py` |
| Media-storage integration/error checks | 4 passed | `../backend/tests/test_media_storage.py` |
| Running backend and connected database | 25 passed | `scripts/check-local-api.cjs` |
| Mobile TypeScript | Passed | Direct `tsc --noEmit --incremental false` |
| iOS JavaScript production export | Passed | 1,120 modules, 31 assets in the combined export |
| Android JavaScript production export | Passed | 1,117 modules, 31 assets in the combined export |

Totals: **97 offline checks and 25 connected-API checks passed**. Bundle exports check JavaScript and asset resolution; they do not compile native projects or exercise native SDKs. The export explicitly disables bytecode for this diagnostic check. Normal release builds should keep Hermes bytecode enabled.

## Data used and cleanup

- Connected checks used the already-running backend at `http://127.0.0.1:8000`. No database connection string or dotenv file was opened.
- Three temporary accounts were created across the initial diagnostic and follow-up runs. Their display names began with `[TEST] Mobile QA`, their addresses used `travide.invalid`, and their phone number used the reserved fictional `202-555-0199` range. Credentials were generated in memory, never printed or saved.
- The checks changed only those accounts' own profile, language, notification preferences, password and sessions. Each completed run used the account's own delete endpoint to deactivate/anonymize it and revoke its sessions. Historical inactive rows remain according to the application's account-deletion policy.
- No test account was verified or assigned a passenger/staff role in the connected database. No test routes, reviews, subscriptions or payments were published there. This avoided exposing synthetic travel information or triggering citywide broadcasts.
- Route, terminal, review, report, trial, paid-access and approval fixtures used an isolated in-memory database. Route names such as `[TEST] Tulu Dimtu`, `[TEST] Lebu` and `[TEST] Piassa`, their coordinates and fares are synthetic test inputs, not verified Addis Ababa travel advice.
- The connected home/offer checks read the public app payload and published price without changing either. Maps, identity, payment, R2, email and push-provider requests were not initiated by these checks.

## Feature coverage

| Area | Verified behavior | Remaining device/provider check |
| --- | --- | --- |
| Signup and sign-in | Connected signup/login/logout, language/profile persistence, revoked tokens and account deletion; duplicate-tap handling | Keyboard/autofill and interruption behavior on physical phones |
| Contact verification | Both channels verified with stub delivery; passenger permission assigned; trial does not restart; one account-ready event | Actual SMS/email delivery and code entry |
| Passwords | Connected password change and session revocation; legacy current password; reset-code rejection and single-use reset | Device password-manager behavior |
| Access gates | Verification, trial, expired and paid states; first screen and profile-back fallback; server search restrictions | Cold launch and resume on physical devices |
| Home | Connected appearance/sponsor payload; saved recent destinations and corrupt-storage recovery | Sponsor-image rendering, real layouts and scrolling |
| Destination search | Endpoint changes cancel stale searches; Google failure retains local stop matches; subscription errors refresh access | Real GPS, permission dialogs, Places autocomplete and map-pin selection |
| Journeys | Direct taxi, roadside segment fares, designated bus stops, one/two transfers, transfer limits, unavailable locations and empty results | Live Google walking estimates, real field-verified paths and map rendering |
| Guider routes | Draft creation/edit/submit, stale-version rejection, corrections/resubmission, approved baseline visibility and permissions | Camera/library interaction and recording an actual route |
| Photos and terminals | Binary upload transport, invalid/oversized image rejection, ownership; standalone-terminal capture and approval | Real R2 write/read, camera permissions and terminal-photo clarity |
| Reviews and reports | Create/edit/withdraw reviews, ownership checks and reporting using isolated fixtures | Native screen interaction and long-list scrolling |
| Notifications | Approval queues one update per passenger; inbox ownership/read/unread/dismiss; connected preference persistence; deferred links; native failure handling | APNs/FCM/Expo push, actual email delivery and native notification taps |
| Subscription | Connected published offer; trial/paid gates; checkout creation, recovery, cancellation, failed verification and duplicate taps with stub providers | Hosted Chapa checkout and sandbox native purchase/restore on a supported build |
| Supported social login | Supported-provider protocol/configuration regression checks; cancelled linking does not show success | Real Google/Facebook/Telegram browser round trips and installed-app callbacks |
| Theme and languages | Light/dark palettes, contrast fallback, English/Amharic/Oromo catalogs, interpolation and guest-language persistence | Visual review and translation review by native speakers |
| Floating navigation | Four tabs, selection, keyboard hiding, safe-area/large-text inset calculations and back fallback | Pixel/layout comparison on iPhone and Android |
| Seasonal backgrounds | Bounded particles; background/Reduce Motion pause and listener cleanup | Visual animation quality and measured frame rate on physical devices |

The hook tests execute the application's actual TypeScript with explicit stand-ins for React/native/provider dependencies. They are behavioral checks, not screenshots or a native rendering engine. Paid-state fixtures and provider stubs do not represent real payment transactions.

## Fixes included

1. Start the trial at signup. Contact verification independently grants passenger access and queues the account-ready event once. Legacy profiles without a start date use their profile creation date; existing non-null trial dates are preserved.
2. Allow an existing eight-character password to be authenticated for a password change. New passwords still require at least ten characters on both the mobile form and backend.
3. Reject malformed, null or primitive success responses with a controlled error instead of sending missing data to screens. Keep the request timeout active while reading the response body and preserve explicit caller cancellation.
4. Clear a revoked session during refresh while retaining a session across temporary connection failures. Stale refresh failures cannot clear a different active token.
5. Prevent rapid duplicate sign-in and profile-action submissions. Cancelling provider linking no longer reports a successful link.
6. Prevent a late stored-language read or out-of-order storage writes from overriding the user's guest-language choice.
7. Catch rejected native notification SDK promises during response restoration and logout cleanup.
8. Add Amharic/Oromo strings for the new mobile response/linking messages.

These changes require no database migration. Reload the mobile application to load the updated JavaScript. The running backend picked up the signup change during the connected checks; deployments without reload must restart their backend.

## Repeat the checks

From `mobile/`:

```powershell
npm run test:logic
npm run typecheck
npm run check:bundles
```

The bundle script uses a temporary Expo home, synthetic configuration, disabled dotenv/telemetry/network access, and verified temporary-directory cleanup. It does not install packages or use existing Expo credentials.

For an explicit repeat against the running local backend and its connected database:

```powershell
npm run check:local-api -- http://127.0.0.1:8000
```

That last command intentionally creates and deletes a labelled temporary account. It accepts only a loopback HTTP origin and prints check names/statuses, never credentials or server payloads. A connection interruption may require checking cleanup before retrying.

From `backend/`, the workflow check is isolated and does not use the configured database:

```powershell
.\.venv\Scripts\python.exe -I -B tests\test_mobile_workflows.py
```

## Remaining acceptance work

Physical iPhone/Android walkthroughs, screenshot comparison, performance measurement, live Maps/Places/walking, provider OAuth callbacks, R2 uploads, email/SMS/push delivery, and sandbox Chapa/store purchases remain **unverified**. Native-store billing and native push must also be exercised in a build containing their native modules; the tested Expo-preview fallback deliberately disables unavailable native purchases/push. No real charge, storefront credential, cloud setting or dependency installation was used in this session.

## Map picker and sponsor carousel update — 31 December 2026

- The picker now checks the required native Google Maps view as well as the platform's configuration-presence flag. It mounts after modal presentation and nonzero layout measurement, fills the map container explicitly, waits for `onMapLoaded`, and supports timeout/retry. Missing SDK/configuration is explained instead of leaving an unsupported view blank. Guider/result maps use the same runtime check.
- Google authorization and physical-device tile rendering remain unverified. No real key or environment file was read. Follow [GOOGLE_MAPS_SETUP.md](GOOGLE_MAPS_SETUP.md) for the exact iOS/Android variables, SDK restrictions, bundle/package IDs and rebuild requirements.
- Sponsors use full-card cover images, overlaid localized copy, image-error fallback, horizontal snapping and hidden scrollbars. Position dots are bounded to seven. A virtualized list renders two cards initially with a three-viewport window; dots update when scrolling settles, with no autoplay or per-frame React updates.
- The new public sponsor feed returns bounded cursor pages of active campaigns, including more than three sponsors. The existing three-item home payload stays compatible with older clients. Feed requests cancel on blur, refresh on focus/foreground, deduplicate pages and support retry. Sponsor photos use ETag/conditional requests with a cache duration capped by campaign expiry and 60 seconds. No real sponsor data was created, edited or deleted in this update.
- Focused checks passed: **64 mobile logic checks** (including 14 new map/carousel checks), **6 public sponsor API/cache checks**, **17 backend CRUD regression checks**, mobile TypeScript and Ruff. Both offline native JavaScript exports passed again: iOS 1,127 modules and Android 1,124 modules. These are JavaScript exports, not native binaries or physical-device UI tests.
- No new dependencies or database migration are required. Restart the backend if it does not reload code automatically, and reload the mobile app. If the runtime reports missing Google Maps native support, install a compatible native Travide build; a Metro reload cannot add that SDK.
