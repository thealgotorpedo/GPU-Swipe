# Validation — November 30, 2026

Source: `GPU-Swipe-main-final.zip`, commit `0b7c947ab425e580fc8a4d1a25c12a69a8b552c9`. Prior mobile source: saved November 9 `gpu-mobile.zip`. The delivered backend and browser frontend are byte-for-byte unchanged from the final archive; the mobile application, root README section, and optional mobile CI workflow are the update.

## Completed checks

- Installed exact locked dependencies with `npm ci`; added SDK 54-compatible ImagePicker and ImageManipulator dependencies and updated the lockfile.
- `npm run check`: **16 passing mobile tests**, then **TypeScript passed**.
- Tests cover bearer headers, public password requests without stored auth, 204 deletion, expired tokens, duplicate ratings, malformed proxy responses, offline/timeouts, origin configuration, marketplace/inventory query differences, four-photo limits, base64 byte-size boundaries, reset-link parsing, filtering and currency conversion.
- `npm run export:android`: **passed**, Metro/Hermes production bundle, 610 modules.
- `npm run export:ios`: **passed**, Metro/Hermes production bundle, 612 modules.
- Both exports used `https://api.example.com` as a non-live build-time API configuration. No requests were made to that origin. Teammates must set their real origin before running/building.
- SDK dependency check against the installed bundled-native-module list reported dependencies up to date (offline check).
- Final repository's existing `gpu-backend` `npm test`: **29 passed**. This suite uses real HTTP routes with stubbed database/email boundaries; it is not a live MongoDB or email-delivery test.
- Archive integrity and preservation of the original backend/web sources checked before packaging.

## Still requires your environment

No Android/iOS emulator or physical phone, deployed API URL, database credentials, Expo build account, or Apple signing configuration was provided. Device rendering, image-library permissions/compression, secure session persistence, real two-user conversations, delivered reset emails, and actual signed APK/IPA installation were not tested here. A bundle export checks packaging; it does not replace those runtime checks.

## Device acceptance checklist

1. Use your real API origin and verify `/api/health` from the phone's browser. Start the app in a compatible SDK 54 runtime.
2. Register two accounts. Sign in, reopen the app to check session persistence, sign out, and verify account-local saved GPUs do not leak to the other account.
3. Create a listing with phone-library photos, browse/search as the other account, save/swipe, view every photo and public seller details, and submit one rating. Verify repeat/self ratings are blocked.
4. Start a private conversation, send and read on both accounts, propose/replace a meetup, accept/decline/withdraw with the correct participant, close the discussion, and confirm editing is blocked. Check unread counts after refresh/foregrounding.
5. Mark a listing sold, relist it, search active/past inventory, delete an active listing, and check that its conversations become archived and removable from the inbox.
6. Request a real recovery email, complete a reset using the web link or paste it into mobile, verify expired/replayed links fail, and verify the old session is rejected by the backend.
7. Build the preview APK using the team's EAS account and real preview API variable. Install it, stop Metro, and verify API operations still work. Check small screens, keyboard overlap, background/foreground transitions, slow requests, and airplane mode.

No GitHub push, cloud deployment, EAS account/project creation, signed native build, or store submission was performed.
