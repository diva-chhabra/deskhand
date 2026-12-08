# Deskhand mobile app

The iPhone and Android app for Deskhand, built with Expo (React Native) and Expo Router. It talks to the Deskhand backend (the `deskhand` web project) through its `/api/v1` API.

**How it works:** a client describes a task. The app shows the developer we recommend, with the reasons, plus every other developer who can do it, each with an hourly rate, skills and reviews. The client picks one. The developer accepts, delivers a pull request, and is paid when the client approves it.

## Run it

You need Node 20 or newer, and the backend running first.

```bash
# 1. Backend (in the deskhand folder)
npm install && cp .env.example .env && npm run setup && npm run dev   # http://localhost:3000

# 2. App (in this folder)
npm install
cp .env.example .env      # set EXPO_PUBLIC_API_URL, see below
npx expo start
```

Then press `i` for the iOS simulator, `a` for the Android emulator, `w` for the browser, or scan the QR code with the **Expo Go** app on your phone.

**Pointing the app at the backend (`EXPO_PUBLIC_API_URL` in `.env`):**

| Running the app on | Use |
| --- | --- |
| iOS simulator or web | `http://localhost:3000` |
| Android emulator | `http://10.0.2.2:3000` |
| Your own phone (Expo Go) | `http://<your computer's LAN IP>:3000`, e.g. `http://192.168.1.20:3000`. Phone and computer must be on the same Wi-Fi. |

Restart `npx expo start` after changing `.env`.

**Demo accounts** (any name; the email decides the account):

- `client@demo.dev`: a client with one task waiting for a developer to be chosen and one PR to review
- `maya@demo.dev`, `lucas@demo.dev`, `priya@demo.dev`, `tom@demo.dev`, `sam@demo.dev`, `aisha@demo.dev`, `hana@demo.dev`: developers with different rates, stacks and review histories

## Screens

| Screen | File |
| --- | --- |
| Sign in / sign up (developers set rate, headline, stacks) | `src/app/login.tsx` |
| Home: client task list and catalog, or developer offers, work and earnings | `src/app/home.tsx` |
| Describe a task (the brief) | `src/app/post.tsx` |
| Task: choose a developer, accept or decline, submit PR, review, approve, chat, rate | `src/app/task/[id].tsx` |
| Developer profile with reviews, and "Hire for this task" | `src/app/developer/[id].tsx` |
| Edit your developer profile and rate | `src/app/profile.tsx` |

Shared code lives in `src/lib` (API client, sign-in storage, formatting) and `src/components` (UI kit, developer cards). Sign-in tokens are kept in the device keychain or keystore via `expo-secure-store`.

## Publishing to the App Store and Google Play

Use EAS (Expo's build service), so you don't need Xcode or Android Studio locally:

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform all      # cloud builds for iOS and Android
npx eas-cli@latest submit --platform ios     # needs an Apple Developer account ($99/year)
npx eas-cli@latest submit --platform android # needs a Google Play developer account ($25 one-off)
```

Before submitting: set `EXPO_PUBLIC_API_URL` to your deployed backend (HTTPS), replace the placeholder icons in `assets/`, and check the bundle IDs in `app.json` (`dev.deskhand.app`).

## Checks

```bash
npm run typecheck
npx expo export --platform all   # confirms iOS, Android and web bundles build
```

## Not built yet

- Push notifications (new offer, PR submitted, approved)
- Real payments (the backend's escrow is simulated; see the backend README for Stripe Connect)
- Real sign-in (demo email login; swap for Auth.js on the backend)
- Photos on developer profiles, and filters or sorting on the "others" list
