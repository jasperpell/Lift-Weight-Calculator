<p align="center">
  <img src="assets/images/splash-icon.png" alt="The Barbell Calculator app icon" width="128" />
</p>

# The Barbell Calculator

A free, no-ads iPhone app that shows which plates to load for a target barbell weight, and estimates a one-rep max.

[![Download on the App Store](https://tools.applemediaservices.com/api/badges/download-on-the-app-store/black/en-us?size=250x83)](https://apps.apple.com/us/app/the-barbell-calculator/id6760909735)

**Version 1.0.4** · Health & Fitness · English · iPhone, iOS 16.4 or later · © 2026 Aiden Pell

Version 1.0 shipped on the US App Store on May 1, 2026. The current listing is 1.0.4, the same version as `app.json` and `package.json` (iOS build number 10). That release adds saved plate combinations for different gyms.

## Screenshots

<p align="center">
  <a href="assets/screenshots/barbell.webp"><img src="assets/screenshots/barbell.webp" alt="Barbell tab showing the plates needed to load 200 lb" width="32%" /></a>
  <a href="assets/screenshots/pr.webp"><img src="assets/screenshots/pr.webp" alt="PR tab estimating a 168 lb one-rep max from 135 lb for 8 reps" width="32%" /></a>
  <a href="assets/screenshots/inventory.webp"><img src="assets/screenshots/inventory.webp" alt="Inventory tab showing editable counts for each plate weight" width="32%" /></a>
</p>

## What it does

Type a target weight and the app shows which plates go on each side of the bar, using the plates you actually have. When the target cannot be made exactly, it shows the closest weight that inventory can reach. A second tab estimates a one-rep max from a weight and a rep count.

The App Store listing describes it as free, with no ads and no account. Bar weight, inventories, presets, and appearance are stored on the phone.

## Features

- Per-side plate breakdown and a bar graphic
- An editable plate inventory, with its own list for kilograms and for pounds
- Named inventory presets for different gyms and bars
- A custom bar weight (defaults are 20 kg and 45 lb)
- The closest achievable weight when the target cannot be loaded exactly
- A one-rep-max estimate. You choose any of six formulas — Epley, Brzycki, Lombardi, O'Conner, Lander, and Mayhew — and the number shown is their average
- Plate colors: Rainbow, Gradient, or Solid
- Light and dark appearance
- Haptic feedback on presses

## Tech stack

- [Expo SDK 57](https://expo.dev) and [Expo Router](https://docs.expo.dev/router/introduction/), React Native 0.86, React 19
- TypeScript in strict mode
- React Context for calculator state, persisted with AsyncStorage
- `@expo/ui` SwiftUI numeric text on iOS, and `@expo/ui` community bottom sheets
- `react-native-reanimated` and `expo-haptics`
- Inter, from `@expo-google-fonts/inter`
- EAS Build and EAS Update (`eas.json`, `expo-updates`)
- `expo-observe`, configured in the root layout, and the `expo-insights` dependency
- Express 5, for the web and static-hosting path

`app.json` enables the React Native New Architecture and the React compiler experiment. The iOS bundle identifier is `app.replit.barbellcalculator`. The Android package is `com.barbellcalculator.app`.

## Architecture

Plate loading and one-rep-max math are pure functions in `lib/calculator.ts`. Loading is a greedy pass: subtract the bar, split what remains in half, then take the heaviest plates the inventory still has. A result that needs more than 10 plates per side is rejected. The one-rep-max helpers implement the six formulas above and average the ones that are turned on.

`context/calculator-context.tsx` holds the session: unit, target, bar weight, inventories, presets, appearance, plate colors, and PR settings. It persists that state with AsyncStorage under `platecalc_state_v2`, and migrates the older `platecalc_state_v1` key. `lib/storage-state.ts` repairs saved inventories and preset lists when stored data is malformed.

Screens are Expo Router routes:

| Route | Tab | Role |
| --- | --- | --- |
| `app/(tabs)/index.tsx` | Barbell | Target weight, plate list, and bar graphic |
| `app/(tabs)/pr.tsx` | PR | Weight, reps, and estimated one-rep max |
| `app/(tabs)/inventory.tsx` | Inventory | Plate counts and presets |

Where liquid glass is available, the tab bar uses Expo Router native tabs. Otherwise it uses the JavaScript tab layout. Settings and the plate picker are bottom sheets.

`components/AnimatedNumber.tsx` draws the large figures. On iOS that is a SwiftUI `Text` with a numeric content transition. On other platforms it is a React Native `Text`. `components/BarbellVisual.tsx` draws the loaded bar.

`server/` is a separate Node process. It serves a landing page, a static Expo web build, and `GET /api/health`. Plate math stays on the device in `lib/calculator.ts`. Host checks for the landing page live in `server/host-validation.ts`.

`modules/lift-calculator-native` is an Expo module scaffold: TypeScript entry files and the Expo template license. App screens calculate with `lib/calculator.ts`. Generated `ios/` and `android/` projects are gitignored and created locally by Expo prebuild or `expo run`.

## Run it locally

GitHub Actions uses Node 22. Local iOS builds need Xcode.

```bash
git clone https://github.com/jasperpell/Lift-Weight-Calculator.git
cd Lift-Weight-Calculator
npm install
npm start
```

`npm start` runs `npx expo start`. The app depends on `expo-dev-client`, so a simulator run is a development build:

```bash
npm run ios
```

That script is `expo run:ios`.

The Android device script is written for Windows and Android Studio:

```bash
npm run dev:android
```

It runs `scripts/setup-android.ps1`, then `npx expo run:android --device`.

### Checks

```bash
npm test
npm run typecheck
npm run lint
```

`npm test` runs the Node test runner, through `tsx`, on `lib/`, `constants/`, `hooks/`, and `server/tests/`. [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs those three commands plus `npm run server:build` on Node 22 for pull requests and for pushes to `main`.

### Store builds

Store binaries are built with EAS. Signing credentials stay in the Expo account.

```bash
eas build --platform ios --profile production
eas submit --platform ios --profile production --latest
```

`eas.json` also has a `development` profile (internal distribution, Android APK) and an Android production profile. The shipped product is the iPhone app on the US App Store.

## Privacy

The App Store privacy label says the app may collect Identifiers, Usage Data, and Diagnostics, and that this data is not linked to identity. `app/_layout.tsx` configures `expo-observe` with the Expo Router integration, and `app.json` sets an EAS Update URL for this Expo project. `expo-insights` is a dependency. The app has no account system. Calculator state is stored on the device with AsyncStorage.

## How it was built

Aiden Pell designed the product and shipped it. The App Store seller is Aiden Jasper Pell.

Implementation was AI-assisted. Commits in this history are from Aiden (git author Jasper Pell), GitHub Copilot's coding agent, the Replit agent in early March 2026, and one Cursor agent commit that rebuilt the iOS icon from `assets/icon/app-icon.svg`. The old Replit project files (`.replit`, `replit.md`) were removed in later commits.

## License

This project is licensed under the [MIT License](LICENSE). The Expo module scaffold retains its [original MIT license and copyright notice](modules/lift-calculator-native/LICENSE).
