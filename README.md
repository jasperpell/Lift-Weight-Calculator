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
# Building
## iOS production
```bash
eas build --platform ios --profile production
```
# Testing
## Expo CLI
```bash
npm start
```
This runs `npx expo start` and opens the Expo CLI.
## Expo CLI (iOS)
```bash
npx expo run:ios
```
This runs the app on the iOS simulator.
## Android local
```bash
npm run dev:android
```
# Submitting
## iOS latest production build
```bash
eas submit --platform ios --profile production --latest
```