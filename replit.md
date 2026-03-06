# PlateCalc — replit.md

## Overview

PlateCalc is a barbell plate calculator mobile app built with Expo (React Native). It helps weightlifters quickly determine which weight plates to load on a barbell to reach a target weight. The app supports both kg and lb units, allows users to manage their own plate inventory, and visualizes the plate arrangement on a barbell graphic.

The project runs as a full-stack application:
- **Mobile/Web frontend**: Expo + React Native with file-based routing via expo-router
- **Backend**: Express.js API server (Node.js)
- **Database**: PostgreSQL via Drizzle ORM (schema exists; currently minimal — only a users table)

The core calculator logic is entirely client-side in `lib/calculator.ts`. The backend is mostly a scaffold for future server-side features.

---

## User Preferences

Preferred communication style: Simple, everyday language.

---

## System Architecture

### Frontend (Expo / React Native)

- **Framework**: Expo SDK ~54, React Native 0.81, React 19
- **Routing**: `expo-router` with file-based routing under `app/`. Uses a tab layout (`app/(tabs)/`) with two tabs:
  - `index.tsx` — main calculator screen
  - `inventory.tsx` — plate inventory management
- **State Management**: React Context (`context/calculator-context.tsx`) holds all calculator state (unit, inputMode, targetWeight, barWeight, inventory, computed result). State is persisted to device storage via `AsyncStorage` under the key `platecalc_state_v1`.
- **Data Fetching**: TanStack React Query (`@tanstack/react-query`) is set up in `lib/query-client.ts` for any future API calls. The `apiRequest` helper builds URLs using `EXPO_PUBLIC_DOMAIN` env var.
- **UI Style**: Dark theme, iOS-first aesthetic with glass/blur effects (`expo-blur`, `expo-glass-effect`, `expo-linear-gradient`). Colors are centralized in `constants/colors.ts`.
- **Animations**: `react-native-reanimated` for entrance/layout animations.
- **Haptics**: `expo-haptics` for tactile feedback on interactions.
- **Fonts**: Inter font family via `@expo-google-fonts/inter`.
- **Platform handling**: Components explicitly handle iOS, Android, and web differences (blur effects, tab bar backgrounds, keyboard handling).

### Core Calculator Logic (`lib/calculator.ts`)

- Pure TypeScript functions — no server dependency.
- `calculate(targetTotal, barWeight, inventory)` runs a greedy algorithm: subtracts bar weight, divides remaining weight by 2 (per side), then greedily assigns the largest plates available.
- Returns `CalculationResult` with success status, per-side weight, total weight, plate breakdown, and leftover (unloadable) weight.
- Default plate inventories for both kg and lb are provided, along with bar presets.
- Plate colors are mapped by weight value (matching standard competition color conventions).

### Backend (Express.js)

- Entry point: `server/index.ts` — sets up CORS (allowing Replit dev domains and localhost), serves the Express app.
- Routes: `server/routes.ts` — placeholder; no API routes implemented yet. All routes should be prefixed with `/api`.
- Storage: `server/storage.ts` — `IStorage` interface with `MemStorage` (in-memory) implementation. Designed to be swapped for a database-backed implementation.
- The server also serves a static landing page (`server/templates/landing-page.html`) as a Replit deployment entry point.

### Database

- **ORM**: Drizzle ORM with PostgreSQL dialect.
- **Schema** (`shared/schema.ts`): Single `users` table with `id` (UUID), `username`, and `password` fields.
- **Validation**: `drizzle-zod` generates Zod schemas from the Drizzle table definitions.
- **Migrations**: Output to `./migrations/` directory; `drizzle-kit push` used for schema sync.
- Currently the database is not actively used by the app — calculator state is stored locally on-device via AsyncStorage.

### Build & Dev Workflow

- `npm run expo:dev` — starts Expo dev server configured for Replit (sets `REPLIT_DEV_DOMAIN` env vars for proxy).
- `npm run server:dev` — starts Express backend with `tsx` (TypeScript execution).
- `npm run expo:static:build` — builds Expo web static output via `scripts/build.js` (spawns Metro bundler).
- `npm run server:build` — bundles server with `esbuild` for production.
- `npm run db:push` — pushes Drizzle schema to the database.

---

## External Dependencies

| Dependency | Purpose |
|---|---|
| **PostgreSQL** | Relational database (provisioned via `DATABASE_URL` env var) |
| **Drizzle ORM + drizzle-kit** | Type-safe SQL ORM and schema migration tool |
| **drizzle-zod** | Auto-generates Zod validation schemas from Drizzle table definitions |
| **TanStack React Query** | Server state management and API data fetching |
| **AsyncStorage** | On-device persistent storage for calculator preferences and inventory |
| **expo-blur** | iOS/Android native blur effects for glass UI |
| **expo-linear-gradient** | Gradient backgrounds |
| **expo-glass-effect** | Native liquid glass effect (iOS 26+) |
| **expo-haptics** | Haptic feedback |
| **expo-image-picker** | Image selection (available but not yet wired into current screens) |
| **expo-location** | Location access (available but not yet wired) |
| **react-native-reanimated** | Animations and layout transitions |
| **react-native-gesture-handler** | Gesture handling |
| **react-native-keyboard-controller** | Keyboard-aware scroll views |
| **react-native-svg** | SVG rendering |
| **@expo-google-fonts/inter** | Inter font family |
| **express** | Node.js HTTP server framework |
| **esbuild** | Server-side TypeScript bundling for production |
| **patch-package** | Post-install patches to node_modules |