# HSD_COMPONENT_MAP.md

HTML/CSS constructs → native React Native equivalents used in this project.

## Primitive mapping

| HTML / CSS | RN equivalent | Notes |
|---|---|---|
| `<div>` | `View` | |
| `<div style="display:flex">` | `View` (`flexDirection:'column'` default → set `'row'` explicitly) | RN default axis differs from web |
| `<span>` / text node | `Text` | all text must be inside `Text` |
| `<button sc-camel-on-click>` | `Pressable` (via `buttons/*`) | `android_ripple` + opacity feedback |
| `<input type=tel/email/text>` | `TextInput` (via `inputs/TextField`) | `keyboardType`, `inputMode`, `maxLength`, controlled `value` |
| `<img src>` | `Image` with `require()` | logo bundled at `src/assets/images/selorg-logo.png` |
| `gap` | `gap` prop (RN 0.71+, supported in 0.75) | used directly |
| `box-shadow` | `theme.shadows.*` → iOS `shadowColor/Offset/Opacity/Radius` + Android `elevation` | two presets: `button`, `card` |
| `border-radius` | `borderRadius` | token scale in `theme.radius` |
| `position:absolute; inset:0` | `StyleSheet.absoluteFill` / explicit `top/right/bottom/left:0` | overlays |
| `@keyframes` | `Animated` loops in dedicated hooks/components | `hsdLaser`→`ScannerViewport`, `hsdBlink`→`PulsingDot`, `hsdPop`→`PopIn` |
| `repeating-linear-gradient` (hatch thumb) | `HatchThumbnail` — striped `View`s (no gradient dep) | visual stand-in identical in intent |
| `linear-gradient` (laser line) | solid `#48BB78` bar + shadow + animated `translateY` | |
| CSS `:hover` | n/a (touch) — pressed state via `Pressable` style fn | |
| media query / fixed 390px frame | `SafeAreaView` + fl\:1 fluid layout + `useWindowDimensions` where needed | device frame dropped; real screen used |
| `overflow:auto` list | `ScrollView` (short static lists) / `FlatList` (pick list, completion, tasks, overview) | |
| `z-index` | render order + `elevation` on Android + `zIndex` style | overlay stack: feedback 50 < nav < sheet 65 < session 70 |

## Component inventory

### `components/buttons/`
| Component | HTML source | Props |
|---|---|---|
| `PrimaryButton` | green h56–58 CTA w/ shadow (`SEND OTP`, `START PICKING`, …) | `label`, `onPress`, `disabled`, `variant?: 'solid'\|'dashed'`, `size?` |
| `SecondaryButton` | 2px-border white button (`🔦 LIGHT`, `CANCEL`, `ENTER RACK CODE MANUALLY`) | `label`, `icon?`, `onPress` |
| `DangerButton` | red-tint outline (`SIGN OUT`, `✕ NOT FOUND`) | `label`, `onPress`, `size?` |
| `KeypadButton` | OTP digit / `⌫` key | `label`, `onPress`, `muted?` |
| `SegmentedControl` | login method toggle + sim scan-mode toggle | `options`, `value`, `onChange` |
| `IconTextButton` | back `‹`, `‹ Change number`, `⋯` | `glyph`, `label?`, `onPress` |

### `components/inputs/`
| Component | HTML source |
|---|---|
| `TextField` | bordered input box w/ prefix slot (`+91`, `✉`) |
| `OtpBoxes` | 4 border boxes reflecting `otp` string |
| `NumericKeypad` | 3×4 OTP keypad grid |

### `components/headers/`
| Component | HTML source |
|---|---|
| `DeviceStatusStrip` | dark persistent strip (logo, device id, battery, sync chip, net chip) |
| `SubHeader` | white in-flow header w/ back `‹` + order code + meta + right slot (bagScan, overview, pick, photo) |
| `SuccessHeader` | green-tint banner (`✅ ALL ITEMS PICKED`, `✅ PHOTO VERIFIED`) |

### `components/banners/`
| Component | HTML source |
|---|---|
| `OfflineBanner` | amber "Working offline …" |
| `SyncFailedToast` | red strip + RETRY |

### `components/cards/`
| Component | HTML source |
|---|---|
| `OperatorCard` | Home operator summary + stat row |
| `OrderAssignedCard` | Order received order card (code, units, ZONE/SLA tiles, bag rec) |
| `BagLinkedChip` | green `👝 BAG-… linked` chip |
| `PickListRow` | overview list row (thumb, name, meta, bin, qty) |
| `ProductCard` | active-pick product card (thumb, name, grammage/mrp/expiry) |
| `QtyBinCard` | active-pick qty + bin card |
| `CompletionRow` | completion list row (icon, name, status, tag) |
| `StatsCard` | order-complete 3-stat card / home stat row |
| `InfoListCard` | profile device/darkstore/shift rows |
| `TaskRow` | task checkbox row |

### `components/scanner/`
| Component | HTML source |
|---|---|
| `ScannerViewport` | dark viewport, corner brackets, laser anim, idle prompt, tap-to-scan. `size?: 'lg'\|'sm'` |
| `ScannerBand` | status band (ready/scanning/unavailable) + mode/progress right text |
| `HatchThumbnail` | striped placeholder image block |

### `components/feedback/`
| Component | HTML source |
|---|---|
| `ScanFeedbackOverlay` | full-bleed colored result overlay |
| `EmptyState` | Home "WAITING FOR ORDER…" + generic reusable empty |
| `LoadingState` | spinner + label (data screens) |
| `ErrorState` | error + retry (data screens) |
| `PulsingDot` | animated status/live dot (`hsdBlink`) |
| `PopIn` | scale-in wrapper (`hsdPop`) |

### `components/modals/`
| Component | HTML source |
|---|---|
| `ManualEntrySheet` | bottom sheet manual code entry |
| `SessionExpiredModal` | centered session-expired dialog |
| `BottomSheet` | generic slide-up primitive (scrim + panel + handle) — used by ManualEntrySheet |

### `components/navigation/`
| Component | HTML source |
|---|---|
| `BottomNavBar` | custom tab bar passed to `BottomTabNavigator` (`⌂ HOME`, `☑ TASKS`, `◔ PROFILE`) |

### `components/sim/`
| Component | HTML source |
|---|---|
| `SimulatorPanel` | full sim control panel as a right-side slide-over |
| `SimulatorFab` | floating toggle button (`__DEV__` only) |
| `SimButton` / `SimGroup` | grid buttons + labelled groups |

### `components/common/`
| Component | Purpose |
|---|---|
| `Screen` | `SafeAreaView` + bg + optional scroll wrapper |
| `AppText` | `Text` bound to theme (family, color) |
| `Spacer` / `FlexSpacer` | `flex:1` filler used before footers |
| `Divider` | 1–2px `#E2E8F0` rule |
