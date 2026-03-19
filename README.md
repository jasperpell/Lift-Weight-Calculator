# PlateCalc — Barbell Plate Calculator

A mobile app that helps weightlifters quickly determine which weight plates to load on a barbell to reach a target weight. Built with Expo (React Native).

## Features

- Calculate plate combinations for both kg and lb
- Manage your own plate inventory
- Visual barbell plate arrangement
- Dark theme with glass/blur effects
- Haptic feedback on interactions
- State persisted across app sessions

---

## Prerequisites

Before you begin, make sure you have the following installed:

- [Node.js](https://nodejs.org/) (v18 or later recommended)
- [npm](https://www.npmjs.com/) (comes with Node.js)
- [Git](https://git-scm.com/)
- [Visual Studio Code](https://code.visualstudio.com/)
- [Expo Go](https://expo.dev/go) app on your iOS or Android device (for testing on a physical device)

---

## VS Code Setup

### Recommended Extensions

Install the following extensions for the best development experience:

| Extension | VS Code Marketplace ID |
|---|---|
| **ESLint** | `dbaeumer.vscode-eslint` |
| **Prettier - Code formatter** | `esbenp.prettier-vscode` |
| **TypeScript** (built-in, keep updated) | `ms-vscode.vscode-typescript-next` |
| **React Native Tools** | `msjsdiag.vscode-react-native` |
| **Expo Tools** | `expo.vscode-expo-tools` |
| **GitLens** | `eamodio.gitlens` |

You can install them all at once by running in your terminal:

```bash
code --install-extension dbaeumer.vscode-eslint
code --install-extension esbenp.prettier-vscode
code --install-extension msjsdiag.vscode-react-native
code --install-extension expo.vscode-expo-tools
code --install-extension eamodio.gitlens
```

### Workspace Settings

Create a `.vscode/settings.json` file in the project root (if it doesn't exist) with the following content to enable auto-formatting and linting on save:

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "typescript.tsdk": "node_modules/typescript/lib"
}
```

---

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Baggins5066/Lift-Weight-Calculator.git
cd Lift-Weight-Calculator
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Start the Development Server

```bash
npm start
```

This runs `npx expo start` and opens the Expo CLI. From here you can:

- Press **`i`** to open in the iOS Simulator (requires Xcode on macOS)
- Press **`a`** to open in an Android Emulator (requires Android Studio)
- Press **`w`** to open in a web browser
- Scan the QR code with the **Expo Go** app on your phone to test on a physical device

---

## Available Scripts

| Script | Command | Description |
|---|---|---|
| `start` | `npm start` | Start the Expo development server |
| `expo:dev` | `npm run expo:dev` | Start Expo configured for Replit (sets proxy env vars) |
| `server:dev` | `npm run server:dev` | Start the Express backend with live TypeScript reload |
| `expo:static:build` | `npm run expo:static:build` | Build the Expo web static output |
| `server:build` | `npm run server:build` | Bundle the server with esbuild for production |
| `db:push` | `npm run db:push` | Push the Drizzle ORM schema to the database |
| `lint` | `npm run lint` | Run the Expo ESLint linter |
| `lint:fix` | `npm run lint:fix` | Run ESLint and auto-fix issues |

---

## Project Structure

```
.
├── app/                  # Expo Router file-based routing
│   └── (tabs)/           # Tab layout screens
│       ├── index.tsx     # Main calculator screen
│       └── inventory.tsx # Plate inventory management
├── assets/               # Images, fonts, and other static assets
├── components/           # Reusable React Native components
├── constants/            # App-wide constants (colors, etc.)
├── context/              # React Context providers (calculator state)
├── lib/                  # Core logic (calculator algorithm, query client)
├── scripts/              # Build and utility scripts
├── server/               # Express.js backend
├── shared/               # Shared types and database schema (Drizzle ORM)
├── app.json              # Expo app configuration
├── babel.config.js       # Babel configuration
├── drizzle.config.ts     # Drizzle ORM configuration
├── metro.config.js       # Metro bundler configuration
├── package.json          # Project dependencies and scripts
└── tsconfig.json         # TypeScript configuration
```

---

## Environment Variables

The following environment variables are used in the project:

| Variable | Description |
|---|---|
| `EXPO_PUBLIC_DOMAIN` | Base URL for API requests from the Expo app |
| `REPLIT_DEV_DOMAIN` | Replit dev domain used for the Expo dev proxy setup |
| `DATABASE_URL` | PostgreSQL connection string for the Drizzle ORM backend |

For local development, you typically only need `DATABASE_URL` if you are working on backend/database features. The calculator itself runs entirely client-side with no backend dependency.

---

## Tech Stack

- **Framework**: [Expo](https://expo.dev/) ~54 / React Native 0.81
- **Language**: TypeScript
- **Routing**: [expo-router](https://expo.github.io/router/)
- **State**: React Context + [AsyncStorage](https://react-native-async-storage.github.io/async-storage/)
- **Animations**: [react-native-reanimated](https://docs.swmansion.com/react-native-reanimated/)
- **UI**: Custom dark theme with `expo-blur`, `expo-linear-gradient`, `expo-glass-effect`
- **Backend**: [Express.js](https://expressjs.com/) (scaffold for future features)
- **Database**: [PostgreSQL](https://www.postgresql.org/) via [Drizzle ORM](https://orm.drizzle.team/)
