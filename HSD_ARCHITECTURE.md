# HSD_ARCHITECTURE.md

Production architecture for the Selorg HSD Scanner React Native app.

## Stack

| Concern | Choice | Version |
|---|---|---|
| Runtime | **React Native CLI** (bare, not Expo) | 0.75.4 |
| Language | TypeScript (strict) | 5.x |
| React | react | 18.3.1 |
| Navigation | React Navigation — native-stack + bottom-tabs | 6.x |
| State | Redux Toolkit + react-redux | 2.x / 9.x |
| Persistence | `@react-native-async-storage/async-storage` | 2.x |
| Screens/Safe area | `react-native-screens`, `react-native-safe-area-context` | current |
| Networking | `fetch` wrapper (`services/api/client.ts`) | built-in |
| Realtime | Socket.IO client interface stub (`services/socket`) — swappable | — |
| Lint/format | ESLint (`@react-native/eslint-config`) + Prettier | current |
| Test | Jest + `react-test-renderer` (RN preset) | current |

No WebView, no RN-Web, no HTML rendering. All UI is native primitives.

## Folder structure

```
App.tsx                     Providers (Redux, SafeArea) + RootNavigator + RootOverlays
index.js                    AppRegistry entry
app.json                    RN app name
react-native.config.js      asset dirs
src/
  assets/
    images/selorg-logo.png  brand mark (extracted from prototype, byte-identical)
  theme/
    colors.ts               every hex from the prototype, semantically named
    typography.ts            families, sizes, weights, presets
    spacing.ts               4-based scale + screen paddings
    radius.ts                border-radius scale
    shadows.ts               button + card shadow presets (iOS + Android)
    animations.ts            durations/timings (650/900/950/1050/1500…)
    index.ts                 `theme` barrel
  constants/
    routes.ts               route-name string-literal enum
    config.ts               API base url, timeouts, feature flags, seed identifiers
  types/
    common.ts               shared unions
    auth.ts                 LoginMethod, AuthState, OtpPayload
    device.ts               NetworkStatus, SyncStatus, DeviceInfo
    hsd.ts                   ScanKind, ScanMode, ScanFeedback, ScannerState
    order.ts                 HsdOrder, HsdItem, PickItem, Bag, Rack, Task, CompletionItem
    navigation.ts            param lists for every navigator
  navigation/
    RootNavigator.tsx        auth gate → AuthNavigator | MainShell
    AuthNavigator.tsx        Login, Otp (native-stack)
    MainNavigator.tsx        Tabs + order-flow stack screens (native-stack)
    BottomTabNavigator.tsx   Home / Tasks / Profile with custom BottomNavBar
    MainShell.tsx            DeviceStatusStrip + OfflineBanner + SyncFailedToast + <MainNavigator/>
    navigationRef.ts         imperative nav for simulator + session expiry
  store/
    index.ts                 configureStore, RootState, AppDispatch
    hooks.ts                 typed useAppDispatch / useAppSelector
    slices/
      authSlice.ts           method, mobile, email, otp, status, operator
      deviceSlice.ts         network, pendingSync, syncing, syncFailed, battery, batteryLow, scannerAvailable, sessionExpired
      pickSlice.ts           order, items, itemIndex, scannedCount, scannedUnits, photoTaken, statuses
      scannerSlice.ts        scanning, scanMode, feedback, manualOpen, manualValue
      simSlice.ts            panelOpen (dev tool visibility)
    selectors/
      deviceSelectors.ts     derived chip labels/colors (mirrors prototype renderVals)
      pickSelectors.ts       current item, progress %, remaining, qty label
      scannerSelectors.ts    band label/colors, feedback style map
  services/
    api/
      client.ts              typed fetch: baseURL, auth header, timeout, error normalisation, retry
      authApi.ts             sendOtp, verifyOtp, me, logout
      orderApi.ts            pending, accept, setStatus, completePick
      bagApi.ts              scan
      itemApi.ts             listForOrder, scan, markNotFound, substitutes
      rackApi.ts             scan
      photoApi.ts            upload, verify
      taskApi.ts             list, update
      deviceApi.ts           current, heartbeat
      index.ts               barrel + `USE_MOCK` switch
    storage/
      storageService.ts      AsyncStorage get/set/remove/clear (typed keys)
    socket/
      socketService.ts       connect/disconnect/on — interface only, no-op impl by default
  mock/
    operator.ts              Ravi Kumar / HHD-07 / DS-BLR-04
    order.ts                 ORD-2048 + bag + rack
    items.ts                 the 5 pick lines (exact prototype data)
    tasks.ts                 4 checklist tasks
    delay.ts                 promise delay helper for realistic mock latency
  hooks/
    useAuth.ts               sendOtp gate, verify, signOut, forceSignOut, bootstrap
    useOtp.ts                keypad append/delete, dest label
    useScanner.ts            pull(), submitManual(), auto-cycle effect, timers, routing
    useDeviceStatus.ts       battery simulation, network, sync thunks
    usePickSession.ts        start, register scan, not-found, reset, advance
    useTasks.ts              list + toggle
    useProfile.ts            operator + device info
    useSimulator.ts          all sim actions bound to dispatch + nav
  utils/
    formatters.ts            currency (₹), percent, duration, mask helpers
    validators.ts            isValidMobile, isValidEmail, isOtpComplete
    dateUtils.ts             time-of-day, shift formatting
    helpers.ts               clamp, noop, range, cx-style style merge
  components/                (see HSD_COMPONENT_MAP.md — full inventory)
```

## Navigation model

The prototype is one imperative state machine. It maps cleanly to a stack:

```
RootNavigator (switch on auth.status)
├── unauthenticated → AuthNavigator (native-stack, no header)
│     ├── Login
│     └── Otp
└── authenticated → MainShell
      ├── DeviceStatusStrip  (persistent)
      ├── OfflineBanner       (conditional: network==='offline')
      ├── SyncFailedToast     (conditional: device.syncFailed)
      └── MainNavigator (native-stack, headerShown:false)
            ├── MainTabs (BottomTabNavigator, custom BottomNavBar)
            │     ├── Home
            │     ├── Tasks
            │     └── Profile
            ├── OrderReceived
            ├── OrderOverview
            ├── ActivePick
            ├── Completion
            ├── BagScan          (container, after the pick)
            ├── RackScan         (handover to packing)
            ├── Photo            (optional proof, not on the happy path)
            └── OrderComplete
```

- Bottom nav shows only on the three tab screens — exactly matching `showNav`. Order-flow screens are pushed above the tabs, hiding the bar.
- Back arrows (`‹`) call `navigation.goBack()`.
- Timed forward transitions (bag→overview 900 ms, last item→completion 950 ms, rack→complete 900 ms) run inside `useScanner`/`usePickSession` with the exact prototype delays, then `navigation.navigate(...)`.
- `navigationRef` gives the simulator and the session-expiry flow imperative control (`reset`, `navigate`).
- `OrderComplete → Home` uses `navigation.reset` back to `MainTabs` so the flow stack is cleared (prototype resets counters + returns to idle Home).

## State management

Redux Toolkit, five slices. Rationale: the prototype's `renderVals()` is a pure projection of one state object into ~90 derived view values — a textbook reducer + selectors case. Screens read via typed `useAppSelector`; all mutations go through slice actions or thunks. No API calls or business logic in components.

| Slice | Owns | Mirrors prototype state |
|---|---|---|
| `auth` | `method`,`mobile`,`email`,`otp`,`status`(`idle\|otpSent\|authenticated`),`operator` | `loginMethod`,`mobile`,`email`,`otp` |
| `device` | `network`,`pendingSync`,`syncing`,`syncFailed`,`battery`,`batteryLow`,`scannerAvailable`,`sessionExpired` | identical names |
| `pick` | `order`,`items`,`itemIndex`,`scannedCount`,`scannedUnits`,`photoTaken` | identical names |
| `scanner` | `scanning`,`scanMode`,`feedback`,`manualOpen`,`manualValue` | identical names |
| `sim` | `panelOpen` | (new — replaces always-visible side panel) |

Selectors in `store/selectors/` reproduce `renderVals()` derivations verbatim (chip labels/colours, band state, progress width, feedback style map, nav colours, dest label).

Thunks: `syncNow` (1500 ms → clear pending), `bootstrapAuth` (read token from storage on launch).

## Component architecture

- **Screen** = layout composition only. Reads selectors, calls hooks. No styling logic beyond layout.
- **Component** = pure presentation, props-driven, themed. No store access except a few container-ish chrome pieces (`DeviceStatusStrip`, `SyncFailedToast`, overlays) which subscribe directly for global state — deliberate, documented exceptions.
- **Hook** = screen behaviour: binds slice actions + navigation + mock API + timers. This is where the prototype's methods live now.
- **Service** = transport. `client.ts` builds requests; domain APIs expose typed functions; `index.ts` swaps mock ↔ real by `config.USE_MOCK`.
- **Selector** = derived view state.
- **Theme / utils** = pure.

## API-ready architecture

```
Screen → hook → services/api/<domain>Api → client.ts → (real HTTP)  ── config.USE_MOCK=false
                                        ↘ mock/*.ts + delay()      ── config.USE_MOCK=true  (default)
```

`client.ts` provides: `baseURL` from `config`, `Authorization: Bearer <token>` injection from storage, `AbortController` timeout (default 15 s), one retry on network error, and error normalisation to `{ status, code, message }`. Domain APIs are thin typed wrappers. Endpoints follow `design-source/uploads/backend-frontend-documentation/05-hhd-workflow.md` (`/api/v1/hhd/...`): `auth/send-otp`, `auth/verify-otp`, `auth/logout`, `auth/me`, `orders/status/pending`, `orders/:id/status`, `orders/assignorders/:id/status`, `bags/scan`, `items/order/:orderId`, `scanned-items`, `items/:id/not-found`, `racks/scan`, `photos`, `photos/:id/verify`, `tasks`, `devices/current`, `users/heartbeat`.

Default build runs fully on typed mock data (exact prototype values) so the app is runnable with zero backend.

## Authentication

`useAuth` + `authApi` + `storageService`:

- `sendOtp()` — validates (`validators.isValidMobile` / `isValidEmail`), calls `authApi.sendOtp`, sets `status:'otpSent'`, navigates to `Otp`.
- `verify()` — requires `otp.length === 4`, calls `authApi.verifyOtp`, stores `{token, operator}` in AsyncStorage, sets `status:'authenticated'` → `RootNavigator` swaps to `MainShell`.
- `bootstrapAuth()` (App launch) — reads stored token; if present, hydrates `auth` and skips login.
- `signOut()` — `authApi.logout`, `storageService.clear()`, `status:'idle'`.
- `forceSignOut()` — session-expiry path: clears token + `status:'idle'` but **keeps `pick` slice** (prototype: "your progress is saved").
- Protected navigation is structural: order-flow screens exist only inside `MainShell`.

## Mock data

`src/mock/*` holds the exact prototype constants (operator, ORD-2048, bag BAG-25-M-4471, rack Rack-D1-Slot3, the 5 pick lines with crate/grammage/mrp/expiry/bin/qty, 4 tasks). `delay(ms)` simulates latency. API `index.ts` `USE_MOCK` flag (from `config`, default `true`) selects mock vs real implementation per function.

## Theme

`src/theme` centralises every token extracted in `HSD_UI_AUDIT.md`. Nothing hard-codes a hex or size outside `theme`. Typography presets (`h1`=28/800, `h2`=22/800, `title`=20/800, `body`=15, `label`=12/700, `mono`, …) map the prototype's repeated inline styles.

## Assets

Single raster asset: `selorg-logo.png` (1024², extracted verbatim from the prototype bundle manifest, confirmed byte-identical to `SelorgScaner.png`). Referenced via `require('../assets/images/selorg-logo.png')`. All other "icons" in the prototype are Unicode glyphs (`‹ ⋯ ▢ ◎ ✓ ✕ ⧉ 🔦 ⌨ 📦 👝 ⏱ ⌂ ☑ ◔`) reproduced as `Text` — faithful to source, zero icon-font dependency. Animated laser/dot/pop reproduced with `Animated`.

## Environment configuration

`src/config/config.ts` reads from `react-native-config`-style constants (kept inline for the bare template) — `API_BASE_URL`, `WS_URL`, `USE_MOCK`, `REQUEST_TIMEOUT_MS`. Change `USE_MOCK` to `false` and set `API_BASE_URL` to go live. `constants/config.ts` re-exports plus seed identifiers.

## Build & run

```bash
npm install
npm start                 # Metro
npm run android           # requires Android SDK / emulator
npm run ios               # requires Xcode (macOS)
npm run tsc               # type-check (0 errors)
npm run lint              # ESLint (0 errors)
npm test                  # Jest
```

See the Final Report section of the delivery message for validation results on this machine.
