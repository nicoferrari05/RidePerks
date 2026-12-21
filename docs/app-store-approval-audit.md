# App Store submission audit — RidePerks and RidePerks Comercios

Audited 2026-12-16 · 0 HARD BLOCK · 3 LIKELY REJECTION · 7 RISK FLAG (2 fixed the same day)
Method: the `app-store-approval` skill (github.com/artbyjazi/app-store-approval,
MIT, read in full before use: its scans only read files) run against `mobile/`,
then every finding checked by hand. Guidelines in the skill were verified by its
author in August 2026; re-verify at
https://developer.apple.com/app-store/review/guidelines/ and
https://developer.apple.com/news/upcoming-requirements/ before sending.

**How to re-run:** download the skill's `app-store-approval/scripts/` folder to
a folder outside the repo, then `bash <that folder>/run_all.sh mobile` from the
repo root. The skill is built for native iOS projects: on Expo the native
project (`ios/`) is generated at build time, so its icon, launch screen,
version and Info.plist checks always come out "missing". Those were checked
here against the real config instead (`npx expo config --type introspect`).

## HARD BLOCK

None found.

The scan raised two, both settled by hand:

- *ITMS-90022, no app icon:* false alarm. Expo builds the icon from
  `mobile/assets/images/icon.png`, which is 1024 × 1024, RGB, no alpha.
- *ITMS-91061, Hermes without a privacy manifest:* can't be confirmed either
  way here (Hermes is downloaded during the build). Moved to RISK FLAG 1.

## LIKELY REJECTION

### 1. 2.1 — Catalog with one business, or "Próximamente"
**Evidence:** `rp_settings.catalog_live` is off in production; one affiliated
business (Auto Centro), whose contract is still unsigned.
**Why:** a reviewer who signs in and sees "Próximamente" or an almost empty
list rejects for an incomplete app (2.1), and possibly minimum functionality
(4.2).
**Fix:** real businesses with approved benefits, then Más → Catálogo on (#43).
Several businesses, not one.
**Source:** https://developer.apple.com/app-store/review/guidelines/#app-completeness

### 2. 2.1 — Demo accounts don't exist yet
**Evidence:** `docs/store-listing.md` has placeholders `[DRIVER_DEMO_EMAIL]`,
`[BUSINESS_DEMO_EMAIL]`, `[STAFF_DEMO_PIN]`.
**Why:** every screen is behind a sign-in. Without working credentials the
review stops at once. They must be permanent, reusable, reach the paid part
(an active membership that won't expire during review) and work on a cold
install.
**Fix:** the user creates them in production (#44): a verified driver with an
active membership marked as tester, a business owner, and a PIN.
**Source:** https://developer.apple.com/app-store/review/guidelines/#2.1

### 3. 3.1.1 — Membership paid with Yappy instead of In-App Purchase
**Evidence:** `mobile/src/app/settings/membership.tsx` (checkout with Yappy).
**Why:** 3.1.1 requires In-App Purchase to unlock features and names QR codes
as an unlock mechanism; the membership unlocks the benefit code. Our argument
is 3.1.3(e): the discounts are used in person, at physical businesses. That
is Apple's call, not ours.
**Fix:** keep the 3.1.3(e) paragraph in the review notes (`store-listing.md`).
If rejected, plan B: `lib/payments/app-payments.ts` `ios: false` (no build
needed; read its comment first). Last resort: IAP on iPhone only (15% with the
Small Business Program); the user decides.
**Source:** https://developer.apple.com/app-store/review/guidelines/#in-app-purchase

## RISK FLAG

### 1. ITMS-91061 — Hermes' privacy manifest
**Evidence:** Hermes (the JavaScript engine of React Native 0.88) is on
Apple's list of SDKs that must ship a signed privacy manifest. It's downloaded
during `pod install`, so it isn't on disk to check.
**Fix:** after the first EAS build, read Apple's email after the upload (it
names any SDK without a manifest). React Native has shipped it since 0.73, so
no problem is expected.
**Source:** https://developer.apple.com/support/third-party-SDK-requirements/

### 2. 4.3 — Both apps have the same icon
**Evidence:** `mobile/app.config.ts` gives both variants
`assets/images/icon.png`.
**Why:** two apps from one codebase with the same icon read as duplicates
(Apple 4.3; Google's repetitive content rule too). The review notes explain
the two purposes, but the icon is the first thing a reviewer sees.
**Fix:** a distinct icon for RidePerks Comercios with the brand book (#34):
same mark, another treatment (for example navy background, or a scan corner).
Set it per variant in `app.config.ts`.

### 3. 5.1.1 — Same permissions in both apps (fixed 2026-12-16)
**Evidence:** both apps carried the camera string ("escanear el código QR de
los conductores") and the location string, though the drivers' app never
opens the camera and Comercios never asks for location.
**Fix (done):** `mobile/app.config.ts` gives each app its own purpose
strings and blocks the unused Android permission (camera in the drivers'
app, location in Comercios). The iOS strings stay in both binaries because
the native modules are linked into both and Apple rejects an upload that
uses those APIs without one (ITMS-90683); each says the truth for its app.
Needs a new build.

### 4. App Transport Security (fixed 2026-12-16)
**Evidence:** Expo's default for the generated Info.plist can allow non-HTTPS
loads (`NSAllowsArbitraryLoads`), which reviewers ask to justify.
**Fix (done):** `mobile/app.json` now sets `NSAllowsArbitraryLoads: false`
(local network still allowed for development). Every server the app talks to
is HTTPS.

### 5. 4.2 — Minimum functionality
Native features exist and are real: camera scanning, haptics, secure storage,
push (iPhone), icon shortcuts, keep-awake and brightness on the code, print to
PDF, Liquid Glass tabs. No web views. Low risk once the catalog is live
(LIKELY REJECTION 1).

### 6. Age rating, 5-tier system and the social media question
The questionnaire changed (January 31, 2026: 4+, 9+, 13+, 16+, 18+;
September 2026: social media questions). Answers are drafted in
`store-listing.md` → Store questionnaires. Social media capabilities: **No**
(no feed, no messages between people). Expected rating: 4+.

### 7. Sign-in rate limits and Apple's network
**Evidence:** `lib/platform/login-core.ts`: 30 attempts per IP and 10 per
email per window.
**Why:** reviewers sign in from Apple's network and may retry after a
rejection. These limits are well above what a review uses; noted so nobody
lowers them before submitting.

## SUBMISSION ARTIFACTS

| Item | Status |
| --- | --- |
| Demo credentials in App Review Information | **MISSING — blocks review (2.1)** (#44) |
| Privacy policy URL live and linked in-app | Linked in-app (Cuenta → Privacidad, and at sign-up); URL `https://rideperks.app/privacidad` live |
| Terms of use linked in-app | Yes (Cuenta → Términos de uso, and at sign-up). No auto-renewing subscription, so 3.1.2's Description link isn't required |
| Support URL with contact method | `https://rideperks.app` (footer: Contáctanos). Check it's live and answered before sending |
| Account deletion in-app (5.1.1(v)) | Yes: Cuenta → Eliminar mi cuenta, deletes on the server; public page `/eliminar-cuenta` |
| Export compliance | `ITSAppUsesNonExemptEncryption: false` in `app.json` (HTTPS only) |
| Privacy manifest (app) | In `app.json`: no tracking; UserDefaults CA92.1, file timestamp C617.1, boot time 35F9.1 |
| Purpose strings | Camera, photos, location: each names the feature and the data, in Spanish |
| Version / build number | `1.0.1`; build number managed by EAS (`appVersionSource: remote`, `autoIncrement`) |
| Built with iOS 26 SDK / Xcode 26+ (ITMS-90725) | EAS's image for SDK 58 uses a current Xcode: confirm in the first build's log |
| App Privacy labels | Drafted in `store-listing.md` |
| Age rating questionnaire | Drafted in `store-listing.md`; answer in App Store Connect |
| Screenshots | Pending (#48, after the brand book); rules in `app-store-playbook.md` |
| Launch screen | Generated by Expo from the splash (`expo-splash-screen`), with the waves behind the logo (`mobile/plugins/with-splash-waves.js`) |

## Manual review checklist

- [ ] Screenshots and description match the shipped build (2.3)
- [ ] Working demo account in App Review notes; tested on a cold install (2.1)
- [ ] Age-rating questionnaire answered under the 5-tier system; social feeds
      force 13+ from Sept 2026
- [ ] App Privacy labels match the actual data flows and `PrivacyInfo.xcprivacy` (5.1.1)
- [ ] Support URL is live and contains a real contact method (1.5)
- [ ] Privacy policy URL is live, and also linked inside the app (5.1.1(i))
- [ ] Terms of Use (EULA) link is in the App Store **Description** field (3.1.2)
- [ ] Built with the iOS 26 SDK / Xcode 26+, including on CI (ITMS-90725)
- [ ] Purpose strings name the feature, the benefit, and the data type (5.1.1)
- [ ] The paywall shows title, duration, full renewal price as the most
      prominent price, what is provided, Terms, Privacy, and Restore (3.1.2)
- [ ] Icon and app name use no other developer's brand (4.1(c))
- [ ] Export compliance answered — TestFlight is not stuck on "Missing Compliance"
- [ ] Every IAP has a review screenshot and description
- [ ] Tested on a physical device, cold install, in Airplane Mode too

(The skill asks for this list in every report as it is. For RidePerks the
EULA and paywall items only apply if the membership moves to In-App
Purchase.)

---

This is not legal advice, and Apple's guidelines change. Re-run before each
submission.
