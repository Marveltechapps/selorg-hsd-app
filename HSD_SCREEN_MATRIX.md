# HSD_SCREEN_MATRIX.md

Every HTML screen/overlay → RN screen/component. Zero intentionally skipped.

## Screens

| HTML screen (`data-screen-label`) | `screen` key | RN component | Route name | Nav container | UI elements | Implemented | Interactions | Implemented |
|---|---|---|---|---|---|---|---|---|
| Login | `login` | `LoginScreen` | `Login` | AuthStack | 12 | 12 | 4 | 4 |
| OTP | `otp` | `OtpScreen` | `Otp` | AuthStack | 9 | 9 | 4 | 4 |
| Home | `home` | `HomeScreen` | `Home` | MainTabs | 8 | 8 | 4 | 4 |
| Order received | `orderReceived` | `OrderReceivedScreen` | `OrderReceived` | MainStack | 11 | 11 | 1 | 1 |
| Bag scan | `bagScan` | `BagScanScreen` | `BagScan` | MainStack | 13 | 13 | 5 | 5 |
| Order overview | `orderOverview` | `OrderOverviewScreen` | `OrderOverview` | MainStack | 10 | 10 | 2 | 2 |
| Active pick | `pick` | `ActivePickScreen` | `ActivePick` | MainStack | 18 | 18 | 5 | 5 |
| Completion | `completion` | `CompletionScreen` | `Completion` | MainStack | 8 | 8 | 1 | 1 |
| Photo inside bag | `photo` | `PhotoScreen` | `Photo` | MainStack | 7 | 7 | 3 | 3 |
| Scan rack QR | `rack` | `RackScanScreen` | `RackScan` | MainStack | 11 | 11 | 3 | 3 |
| Order complete | `orderComplete` | `OrderCompleteScreen` | `OrderComplete` | MainStack | 8 | 8 | 1 | 1 |
| Tasks | `tasks` | `TasksScreen` | `Tasks` | MainTabs | 6 | 6 | 1 | 1 |
| Profile | `profile` | `ProfileScreen` | `Profile` | MainTabs | 8 | 8 | 1 | 1 |
| Profile edit | — | `ProfileEditScreen` | `ProfileEdit` | MainStack | 8 | 8 | 2 | 2 |

## Global chrome & overlays

| HTML element | RN component | Rendered by | Elements | Implemented | Interactions | Implemented |
|---|---|---|---|---|---|---|
| Device status strip | `DeviceStatusStrip` | `MainShell` (wraps Main navigator) | 6 | 6 | 0 | 0 |
| Offline banner | `OfflineBanner` | `MainShell` | 1 | 1 | 0 | 0 |
| Sync-failed toast | `SyncFailedToast` | `MainShell` | 2 | 2 | 1 (RETRY) | 1 |
| Bottom nav | `BottomTabNavigator` + `BottomNavBar` | MainTabs | 3 | 3 | 3 | 3 |
| Scan feedback overlay | `ScanFeedbackOverlay` | `RootOverlays` (above NavigationContainer) | 6 | 6 | 1 (RETRY/auto) | 1 |
| Manual entry sheet | `ManualEntrySheet` | `RootOverlays` | 6 | 6 | 4 | 4 |
| Session expired modal | `SessionExpiredModal` | `RootOverlays` | 4 | 4 | 1 | 1 |
| Simulator panel | `SimulatorPanel` + `SimulatorFab` | `RootOverlays` (`__DEV__` only, toggleable) | 21 | 21 | 19 | 19 |
| Phone notch (web-only frame) | — | N/A on device (real status bar) | — | n/a | — | — |
| Simulator side-panel layout | folded into `SimulatorPanel` slide-over | — | — | — | — | — |

## Navigation flows

| # | Flow | Trigger | Implemented |
|---|------|---------|-------------|
| 1 | Login → Otp | SEND OTP (valid) | ✅ |
| 2 | Otp → Login | ‹ Change number | ✅ |
| 3 | Otp → Home (auth) | VERIFY & CONTINUE (4 digits) | ✅ |
| 4 | Home → OrderReceived | View 1 pending order | ✅ |
| 5 | OrderReceived → BagScan | ACCEPT & START PICKING | ✅ |
| 6 | BagScan → OrderReceived | ‹ back | ✅ |
| 7 | BagScan → OrderOverview | successful bag scan / manual code (900ms) | ✅ |
| 8 | OrderOverview → BagScan | ‹ back | ✅ |
| 9 | OrderOverview → ActivePick | START PICKING | ✅ |
| 10 | ActivePick → OrderOverview | ‹ back | ✅ |
| 11 | ActivePick → Completion | last item scanned / not-found on last (950ms) | ✅ |
| 12 | Completion → Photo | CONFIRM → BAG PHOTO | ✅ |
| 13 | Photo → Completion | ‹ back | ✅ |
| 14 | Photo → RackScan | VERIFY & CONTINUE (photo taken) | ✅ |
| 15 | RackScan → OrderComplete | successful rack scan / manual code (900ms) | ✅ |
| 16 | OrderComplete → Home | READY FOR NEXT ORDER | ✅ |
| 17 | Home ↔ Tasks ↔ Profile | bottom nav | ✅ |
| 18 | Profile → Login | SIGN OUT | ✅ |
| 18b | Profile → ProfileEdit → Profile | EDIT / SAVE | ✅ |
| 19 | Any → Login | Session expired → SIGN IN AGAIN | ✅ |
| 20 | Sim: jump Home / BagScan / ActivePick / RackScan | simulator buttons | ✅ |

## Totals

- HTML screens: **13** → RN screens: **14** (100% HTML + ProfileEdit)
- HTML overlays/chrome: **8** → RN components: **8** (100%)
- Navigation flows: **21** → implemented: **21** (100%)
- Intentionally skipped: **0**
