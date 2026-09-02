# Selorg HSD Scanner — React Native CLI

Native React Native (CLI + TypeScript) port of the Selorg HSD Scanner handheld
picking app. The provided HTML prototype (`design-source/`) is the source of
truth; this app reproduces every screen, card, button, overlay, state and
interaction natively.

## Requirements

- Node ≥ 18
- JDK 17, Android SDK + an emulator/device (for Android)
- Xcode + CocoaPods (for iOS, macOS only)
- React Native CLI env — see https://reactnative.dev/docs/environment-setup

## Setup

```bash
npm install
# iOS only:
cd ios && pod install && cd ..
```

The app ships with **typed mock data** and runs with **no backend**
(`src/config/config.ts` → `USE_MOCK: true`). Point it at a real HHD API by
setting `USE_MOCK: false` and `API_BASE_URL`.

## Run

```bash
npm start           # Metro bundler
npm run android     # build + launch Android
npm run ios         # build + launch iOS
```

## Validate

```bash
npm run tsc         # TypeScript — 0 errors
npm run lint        # ESLint — 0 errors
npm test            # Jest
```

## Docs

| File | Contents |
|------|----------|
| `HSD_UI_AUDIT.md` | Every screen, element, token, state |
| `HSD_INTERACTION_AUDIT.md` | Every interactive element → handler → result |
| `HSD_SCREEN_MATRIX.md` | HTML screen → RN screen mapping, coverage |
| `HSD_COMPONENT_MAP.md` | HTML/CSS → RN primitive & component mapping |
| `HSD_ARCHITECTURE.md` | Folders, navigation, state, services, theme |

## Structure

```
App.tsx                 Providers + NavigationContainer + RootOverlays
src/
  theme/                Design system (colours, type, spacing, shadows, timings)
  navigation/           Root / Auth / Main / Tabs + persistent MainShell chrome
  store/                Redux Toolkit slices + selectors (mirrors prototype state)
  services/             api/ (mock ↔ real), storage/, socket/, scan/ (scan engine)
  hooks/                Screen behaviour (useAuth, useScanner, usePickSession, …)
  screens/              13 screens (auth / home / order / tasks / profile)
  components/           common, buttons, inputs, headers, banners, cards,
                        scanner, feedback, modals, sim, navigation
  mock/                 Exact prototype data (ORD-2048, 5 pick lines, tasks…)
  types/  utils/  config/  constants/
```

## The simulator

The prototype's simulator side-panel is preserved as a `__DEV__`-only slide-over,
opened with the 🛠 floating button (bottom-right). It drives scan outcomes,
scan mode, network/sync, device state and screen jumps.
