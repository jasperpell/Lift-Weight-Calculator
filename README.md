[View on App Store](https://apps.apple.com/us/app/the-barbell-calculator/id6760909735)

# Setup

## 1. Clone the Repository

```bash
git clone https://github.com/Baggins5066/Lift-Weight-Calculator.git
cd Lift-Weight-Calculator
```

## 2. Install Dependencies

```bash
npm install
```

# Development

## Expo CLI

```bash
npm start
```

This runs `npx expo start` and opens the Expo CLI.

## Android (local device)

```bash
npm run dev:android
```

On Windows, this runs the Android setup script first, then builds and installs on a connected device.

## Static web server (optional)

The Express server serves the static Expo web build and landing page for deployment:

```bash
npm run expo:static:build
npm run server:dev
```

Set `DEPLOYMENT_DOMAIN` (or legacy `REPLIT_DEV_DOMAIN`) to the hostname allowed to serve the landing page in production.

# Quality checks

```bash
npm test        # unit tests
npm run typecheck
npm run lint
```

# Building

## iOS production

```bash
eas build --platform ios --profile production
```

# Submitting

## iOS latest production build

```bash
eas submit --platform ios --profile production --latest
```
