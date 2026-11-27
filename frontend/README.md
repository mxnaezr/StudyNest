# StudyNest Mobile (Expo)

The `frontend/` directory has been migrated from the Vite + React DOM starter to **Expo + React Native + Expo Router**. The backend service folders in the repository are unchanged.

## Requirements

- Node.js 22.13 or newer
- npm
- Expo Go or an Android/iOS simulator

## Run the app

```bash
cd frontend
npm install
npx expo install --fix
npm run start
```

Then scan the QR code with Expo Go, or press `a` for Android / `i` for iOS.

For web preview:

```bash
npm run web
```

## API configuration

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_BASE_URL`.

- Android emulator: `http://10.0.2.2:<backend-port>`
- iOS simulator: `http://localhost:<backend-port>`
- Physical phone: `http://<your-computer-LAN-IP>:<backend-port>`

The API helper is in `lib/api.ts`. Service-specific base URLs and endpoints should be added after confirming each backend service's port and route definitions.

## Project structure

```text
frontend/
├── app/                 # Expo Router screens
├── components/          # Reusable native UI components
├── constants/           # Theme tokens
├── lib/                 # API client and helpers
├── assets/              # App assets
├── app.json
├── babel.config.js
├── package.json
└── tsconfig.json
```

## Notes

- Screens are built with React Native primitives (`View`, `Text`, `Pressable`, `ScrollView`, etc.), not HTML elements.
- `legacy-vite/` keeps the original Vite starter files for reference; they are no longer part of the app entry point.
- The current screen is a native Expo starter shell, not a claim that every Figma screen has been recreated. Add the remaining Figma frames as routes under `app/`.
- Expo SDK 58 is used as the current stable SDK baseline. Run `npx expo install --fix` after dependency installation to align native package versions.
