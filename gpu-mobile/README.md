# GPU Swipe mobile — final-repo update

React Native + Expo frontend matching the final GPU Swipe repository dated November 28, 2026 (archive commit `0b7c947ab425e580fc8a4d1a25c12a69a8b552c9`). Uses the site's slate background, emerald/teal accents, dark cards, public-profile fields, and final API routes. It is a native application, not a website embedded in a WebView.

## What to add to your GitHub repository

Put this entire **`gpu-mobile/` directory beside `gpu-backend/` and `gpu-frontend/`**. Include `App.tsx`, `index.ts`, `src/`, `tests/`, `package.json`, **`package-lock.json`**, `app.json`, `eas.json`, `tsconfig.json`, `.env.example`, `.gitignore`, and these instructions. The optional root `.github/workflows/mobile.yml` checks the mobile project on pushes and pull requests. The root README in this deliverable adds a mobile setup section.

Do not upload `node_modules/`, `.expo/`, `dist/`, your real `.env`, signing keys, or credentials. APKs can be shared through a GitHub Release or Expo's build link rather than committed into source control. No backend or web source changes are needed for this mobile update.

From your existing repository root:

```sh
git add gpu-mobile .github/workflows/mobile.yml README.md
git commit -m "Update native mobile app for final GPU Swipe frontend and API"
git push
```

Copy the updated files into your actual Git checkout before running these commands. This deliverable is a ZIP, not a Git checkout, and has not been pushed for you.

## Run from a fresh clone

Install Node.js 22 LTS (or a compatible newer Node; minimum 20.19.4), npm, and an **Expo SDK 54 compatible native runtime**.

```sh
git clone YOUR-TEAM-REPOSITORY-URL
cd YOUR-REPOSITORY/gpu-mobile
npm ci
cp .env.example .env
```

Edit `.env`:

```dotenv
EXPO_PUBLIC_API_URL=https://YOUR-GPU-SWIPE-HOSTNAME
```

Use the **backend's reachable origin without `/api`**, not a GitHub URL, not the Expo server address, and not the frontend's port 8000 unless it also proxies `/api`. For a deployed same-origin site this can be the site's public HTTPS origin. Confirm that `https://YOUR-GPU-SWIPE-HOSTNAME/api/health` returns JSON. Teammates can share this public origin; they do not need MongoDB credentials, JWT secrets, or email keys on their phones.

```sh
npx expo start --clear
```

Keep the computer and phone on the same network for Metro, or use `npx expo start --tunnel` for the Metro connection. Open the QR code in a compatible Expo Go installation, or use a compatible development build. A modern store-installed Expo Go may not support this project's SDK 54. Android users can obtain the matching Expo Go version from https://expo.dev/go. Physical iPhones generally require a development/internal build when an older SDK is used. Do not upgrade Expo alone; React Native and native dependencies must be upgraded together. See https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/.

For a native development build, install `expo-dev-client` with `npx expo install expo-dev-client`, build with Android Studio/Xcode or your team's EAS development profile, then use `npx expo start --dev-client`. The provided `preview` profile below is a standalone release build and does not require Expo Go or Metro.

On Windows, copy `.env.example` to `.env` using the file manager or `Copy-Item .env.example .env` in PowerShell.

## Standalone Android APK for teammates / professor

The included `eas.json` has a `preview` profile producing an internally distributed **APK**. It is a build configuration, not an already-built APK.

1. In `gpu-mobile`, run `npx eas-cli@latest login`, then `npx eas-cli@latest build:configure` to associate the project with your team's Expo account/project. Commit any resulting public project ID in `app.json` and retain the included preview profile in `eas.json`.
2. In the Expo project's **preview** environment, define `EXPO_PUBLIC_API_URL` with your real public backend origin. Values prefixed with `EXPO_PUBLIC_` are bundled into the app; do not put secrets there.
3. Run:

   ```sh
   npx eas-cli@latest build --platform android --profile preview
   ```

4. Share the finished APK/build link. Teammates install it on Android and log in. Your backend and MongoDB must remain online, but your computer and Expo development server can be off.

Use a team-owned unique Android package / iOS bundle identifier in `app.json` before distributing under a different app identity. iOS internal distribution requires Apple's signing/device provisioning setup; an APK cannot run on iPhone. Production store submission and signing are separate from this source update.

Changing the API origin requires rebuilding a standalone app (or publishing an update through a separately configured compatible update service). No Expo account, EAS project, signing keys, or public deployment were created by this update.

References: https://docs.expo.dev/build-reference/apk/ and https://docs.expo.dev/eas/environment-variables/usage/.

## Backend prerequisites

The final supplied backend is reused unchanged. It binds to `127.0.0.1:3000`, so physical phones need a reachable HTTPS reverse proxy or a separate API tunnel. A tunnel for Expo/Metro does **not** expose your Express API. An HTTPS production deployment is the simplest shared setup. Set the reverse proxy's request limit to at least 6 MB for listing photos.

For local API work, configure and start `gpu-backend` as described in the repository root README. Access its loopback port through your proxy/tunnel and put that origin in the mobile `.env`. Never use `localhost` as a physical phone's address. No backend listen-address change is bundled here.

Password email requires the backend's `RESEND_API_KEY`, verified `RESET_EMAIL_FROM`, and `FRONTEND_URL`. The existing backend sends a **website** reset link. It can be opened in a browser or pasted into the app's "I have a reset link" screen. The app also handles `gpuswipe://reset-password?token=...` in a native build; the backend does not automatically send that scheme, and universal/app links have not been configured.

## Included behavior

- Login/register, SecureStore bearer sessions, logout and expired-session handling.
- Final dark design; model search and server pagination; optional manufacturer filters on the current page.
- Browse cards and native swipe/pass/save. Saved snapshots are per-account, device-local; uploaded image data is not duplicated in local snapshots. Opening details retrieves current photos/status.
- Listing details, multi-photo display, hardware specs, public seller profile/contact details, rating summary and final one-time rating submission.
- Create a listing with up to four images: native photo-library selection, JPEG conversion/compression, preview/removal, or an HTTPS photo URL. Matches the backend's 1 MB per-photo limit.
- Own active/past listings, search, pagination, mark sold, relist, and confirmation before deleting an active listing.
- Read/edit public profile fields; published contact details can be cleared.
- Private inbox, unread counts, message history, send/read, close discussion, and remove closed/archived threads from your inbox.
- Start/reopen discussions from listing details. Propose/replace/accept/decline/withdraw meetup locations; respect closed/archived threads and participant roles.
- Inbox/thread refresh every ten seconds while foregrounded, plus manual refresh. This is polling, not push notifications.
- Password reset email request and in-app reset-link entry.

The app does not process payments. There is no server-synced favorites endpoint, offline marketplace sync, or push notification service in the supplied backend. Sold/removed saved snapshots are rechecked when details are opened.

## Check and build

```sh
npm run check
npm run export:android
npm run export:ios
```

Exports validate JavaScript/Hermes bundles; they are **not signed APK/IPA files**. See `VALIDATION.md` for checks actually completed and the remaining device/live-server checks.

## API mapping

| Action | Final API |
| --- | --- |
| Auth | `POST /api/login`, `POST /api/register` |
| Recovery | `POST /api/password/forgot`, `POST /api/password/reset` |
| Marketplace | `GET /api/listings?model=...&page=...` |
| Inventory | `GET /api/listings?mine=true&status=active-or-sold&search=...&page=...` |
| Create/details/delete | `POST /api/listings`, `GET /api/listings/:id`, `DELETE /api/listings/:id` |
| Status | `PATCH /api/listings/:id/status` |
| Rating | `GET/POST /api/listings/:id/rating` |
| Public profile | `GET/PATCH /api/profile` |
| Inbox/start/thread/delete | `GET/POST /api/conversations`, `GET/DELETE /api/conversations/:id` |
| Message history/send/read | `GET/POST /api/conversations/:id/messages`, `PATCH /api/conversations/:id/read` |
| Close | `PATCH /api/conversations/:id/close` |
| Meetup proposals | `GET/POST /api/conversations/:id/meetups` |
| Meetup response | `POST /api/conversations/:id/meetups/:suggestionId/accept-or-decline`, `DELETE /api/conversations/:id/meetups/:suggestionId` |
