# HSD_UI_AUDIT.md

Complete UI audit of the provided HSD Scanner prototype.

## Source files inspected

| File | Type | Role |
|------|------|------|
| `design-source/HSD Scanner Prototype.html` | Bundled self-extracting HTML | Runtime prototype. Contains a base64 `__bundler/template` payload (the real markup) + `__bundler/manifest` (assets) + `dc-runtime` script. |
| `design-source/HSD Scanner.dc.html` | Claude Design Canvas source | Byte-identical markup + `DCLogic` component class. **This is the canonical source of truth.** |
| `design-source/support.js` | `dc-runtime` (generated) | Template engine (`sc-if`, `sc-for`, `sc-camel-on-click`, `{{ }}` bindings). Not app code. |
| `design-source/SelorgScaner.png` / manifest `a6d7118d-…` | PNG (1024×1024) | Selorg brand mark — green circle + white barcode. Used as app logo + status-strip logo. Byte-identical to the manifest image. |
| `design-source/screenshots/*.png` | Reference renders | Login, OTP, Active pick, Error state. Used for visual QA. |
| `design-source/uploads/**` | Backend/API docs | Context only (HHD workflow, endpoints). Not UI truth. |

The prototype is a **single-component finite state machine** (`class Component extends DCLogic`). One `screen` string in state selects which `<sc-if>` block renders. There is **no router** and **no multi-file structure** — every screen, overlay and the simulator live in one 869-line document.

## Design props (prototype configuration)

| Prop | Editor | Default | Purpose |
|------|--------|---------|---------|
| `defaultScanMode` | enum `tap` \| `auto` | `tap` | Initial scan mode |
| `showSimPanel` | boolean | `true` | Show the simulator control panel |
| `startOffline` | boolean | `false` | Boot with `network: 'offline'` |

## Global chrome (persistent, above the screen body)

Rendered on every screen **except** `login` and `otp` (`showChrome = !(screen==='login'||screen==='otp')`).

| # | Element | Detail | State binding |
|---|---------|--------|---------------|
| 1 | **Notch** | 150×26 black pill, top-center, `z-index:60` | static |
| 2 | **Device status strip** | dark `#101828` bar, `padding:30px 16px 10px` | `showChrome` |
| 2a | Logo | 20×20 rounded, `selorg-logo.png` | static |
| 2b | Device ID | `HHD-07`, 13px/700 | `deviceId` |
| 2c | Battery label | `🔋{battery}%`, mono 11px | `battery`, color `batteryColor` (`#F87171` low / `#94A3B8` normal) |
| 2d | Sync chip | `SYNCED` / `{n} PENDING` / `SYNCING…` / `SYNC FAILED` | `syncLabel` + `syncBg` + `syncColor` |
| 2e | Network chip | dot + `ONLINE` / `OFFLINE` | `netLabel` + `netBg` + `netColor` |
| 3 | **Offline banner** | amber `#FEF3C7`, "Working offline · scans are queued…" | `showOfflineBanner` = `!online && chrome` |
| 4 | **Sync-failed toast** | red strip, "Sync failed — {n} scan(s) still pending" + **RETRY** button | `syncFailed` |
| 5 | **Bottom nav** | 3 tabs Home / Tasks / Profile, white, `border-top:2px #E2E8F0` | `showNav` = screen ∈ {home,tasks,profile} |

## Screens

### 1. Login — `data-screen-label="Login"` · `screen: 'login'`

| Slot | Element |
|------|---------|
| Header | none (no chrome) |
| Logo | 60×60 rounded-16 `selorg-logo.png` |
| Title | `HSD Scanner` 28px/800 |
| Subtitle | `Sign in to your handheld device` 15px `#6B7280` |
| Method toggle | segmented control in `#F1F5F9` pill — **📱 PHONE** / **✉ EMAIL** buttons. Active = green `#2E7D32` bg + white text. |
| Phone input (`methodIsPhone`) | label `MOBILE NUMBER`; box: 2px border, h56, `+91` prefix + `<input type=tel inputmode=numeric>` mono 19px, placeholder `98765 43210` |
| Email input (`methodIsEmail`) | label `EMAIL ADDRESS`; box: `✉` + `<input type=email>` mono 17px, placeholder `you@selorg.in` |
| CTA | **SEND OTP** — full-width h56 green, shadow |
| Spacer | `flex:1` |
| Footer | `Device HHD-07 · Darkstore DS-BLR-04` 11px `#9CA3AF` centered |

Inputs: mobile stripped to `[0-9 ]`, max 12 chars. Email sliced to 60. `canSend` = phone digits ≥ 10 OR email matches `/.+@.+\..+/`. `sendOtp` no-ops unless `canSend`.

### 2. OTP — `screen: 'otp'`

| Slot | Element |
|------|---------|
| Back | **‹ Change number** text button → `login` |
| Title | `Verify OTP` 28/800 |
| Subtitle | `Code sent to {otpDest}` (`+91 {mobile or ·····}` or `{email or 'your email'}`) |
| OTP display | 4 boxes, h64, 2px border. Border green when filled/active else `#E2E8F0`. Shows `otpD0..3`. |
| CTA | **VERIFY & CONTINUE** h56; bg green when `otp.length>=4` else `#CBD5E1` |
| Keypad | 3×4 grid: `1‑9`, empty cell, `0`, `⌫`. Each h52, 2px border. |

`otpAppend` caps at 4 digits. `verifyOtp` no-ops unless length ≥ 4 → `home`.

### 3. Home — `screen: 'home'` · bottom nav visible

| Slot | Element |
|------|---------|
| Operator card | white, 2px border, radius16 — name `Ravi Kumar` 16/700; role badge `Picker · Zone A` (green tint). Row: `TODAY: 18 complete │ 99.2% │ 2m 41s avg` 12px `#6B7280`. |
| Live idle block | centered: pulsing green dot 16px (`hsdBlink`); `WAITING FOR<br>ORDER…` 30/800; `LIVE · Auto-assigned` 14px green |
| CTA | dashed-border button **View 1 pending order →** → `orderReceived` |

### 4. Order received — `screen: 'orderReceived'`

| Slot | Element |
|------|---------|
| Eyebrow | `● NEW ORDER ASSIGNED` 13/800 green |
| Order card | `ORD-2048` 24/800 mono green; `Assigned 12:41 PM · Priority normal`; right: `6` / `UNITS · 5 LINES`. Two tiles: `ZONE → Zone A · Fresh`, `SLA → 8 min left` (amber). Line: `Recommended bag: 25L Medium 🟢`. |
| Spacer | `flex:1` |
| CTA | **ACCEPT & START PICKING** h58 green → `bagScan` (resets `itemIndex/scannedCount/scannedUnits/photoTaken`) |

### 5. Bag scan — `screen: 'bagScan'`

| Slot | Element |
|------|---------|
| Sub-header | **‹** → `orderReceived` · `ORD-2048` mono green · `6 units` · right `📦 Zone A` |
| Title | `Step 1 · Scan the bag` 22/800 + `Grab a 25L Medium bag and scan its QR` |
| Scanner band | dot + `{bandLabel}` (`SCANNER READY` / `SCANNING…` / `SCANNER UNAVAILABLE`) · right `MODE · {TAP\|AUTO}`. bg/text from `bandBg`/`bandColor`. |
| Viewport | dark `#0B0F19` rounded-20, 4 green corner brackets. **Tap → `triggerScan`.** `scanning`: laser line (`hsdLaser`) + `SCANNING BAG QR…`. else: `▢` + `Point at bag QR · tap to scan`. |
| Footer | **◉ PULL TRIGGER — SCAN BAG** h58 green (→ `triggerScan`). Row: **🔦 LIGHT** (inert), **⌨ MANUAL** (→ `openManual`). |

Success → feedback "Bag linked · BAG-25-M-4471 · 25L Medium" then after 900ms → `orderOverview`.

### 6. Order overview — `screen: 'orderOverview'`

| Slot | Element |
|------|---------|
| Sub-header | **‹** → `bagScan` · `ORD-2048` · right `BAG LINKED ✓` green |
| Bag chip | green tint: `👝 BAG-25-M-4471 · 25L Medium linked to order` |
| List label | `PICK LIST · 5 LINES · 6 UNITS` |
| Pick list | `sc-for overviewItems` (5 rows): 44×44 hatch thumbnail; `{name}`; `{gram · mrp}`; right `{bin}` mono + `×{qty}` |
| CTA | **START PICKING →** h58 green → `pick` (resets counters) |

### 7. Active pick — `screen: 'pick'`

| Slot | Element |
|------|---------|
| Sub-header | **‹** → `orderOverview` · `ORD-2048` · `{remaining} items left` · right **⋯** (inert) |
| Progress bar | h6, green fill `width: {progressWidth}` (`scannedUnits/total*100%`) |
| Scanner band | dot + `{bandLabel}` · right `{scannedUnits}/{total} units · MODE {mode}` |
| Viewport | h150 dark, corner brackets, tap → `triggerScan`; `SCANNING ITEM…` / `▢ Point at item barcode · tap to scan` |
| Position row | `CRATE {curCrate}` · `ITEM {n} of 5` |
| Product card | 76×76 hatch thumb + `{curName}` 22/800. Divider row: `{curGram}` GRAMMAGE · `{curMrp}` MRP · `{curExpiry}` EXPIRY |
| Qty card | `QTY THIS ITEM` → `({scannedCount}/{qty})`; `BIN` → `{curBin}` mono green |
| Footer | **✕ NOT FOUND** (40% width, red) → `notFound`; **◉ SCAN ITEM ({n}/{q})** green → `triggerScan` |

Auto mode: `componentDidMount` interval every 1500ms calls `trigger()` while `screen==='pick'` and idle. Each successful scan increments; when `scannedCount>=qty` advances item; after last item → `completion` (950ms). Offline scan → `queued` feedback + `pendingSync++`.

### 8. Completion — `screen: 'completion'`

| Slot | Element |
|------|---------|
| Success header | green tint: `✅ ALL ITEMS PICKED` + `ORD-2048 · 6 / 6 units in BAG-25-M-4471` |
| List | `sc-for completionItems` (5): `{icon}` `{name}` / `{status}` (`Picked · N unit(s)` or `Substitute suggested` for last) · right `{tag}` (`OK` green) |
| CTA | **CONFIRM → BAG PHOTO** h58 green → `photo` (resets `photoTaken`) |

### 9. Photo inside bag — `screen: 'photo'`

| Slot | Element |
|------|---------|
| Sub-header | **‹** → `completion` · `Photo verification` |
| Hint | `Photograph the items inside the bag before handoff` |
| Capture area | dark rounded-20, tap → `capturePhoto`. `photoTaken`: `✓ PHOTO CAPTURED` green. else: `◎ Tap to capture`. |
| CTA | `{photoBtnLabel}` — `CAPTURE PHOTO FIRST` (grey, inert) → after capture `VERIFY & CONTINUE →` (green) → `rack` |

### 10. Scan rack QR — `screen: 'rack'`

| Slot | Element |
|------|---------|
| Verified header | green tint: `✅ PHOTO VERIFIED` + `📦 ORD-2048 · BAG-25-M-4471` |
| Title | `Step 3 · Scan delivery rack` + `📍 Rack-D1-Slot3 (Ravi Kumar)` |
| Scanner band | same pattern |
| Viewport | large dark, brackets, tap → `triggerScan`; `SCANNING RACK QR…` / `▢ Align rack QR · tap to scan` |
| Footer | **◉ SCAN RACK QR** green → `triggerScan`; **⌨ ENTER RACK CODE MANUALLY** → `openManual` |

Success → feedback "Rack assigned · Rack-D1-Slot3 · Ravi Kumar" then 900ms → `orderComplete`.

### 11. Order complete — `screen: 'orderComplete'`

| Slot | Element |
|------|---------|
| Check badge | 96px green circle `✓` (`hsdPop` animation) |
| Title | `Order Complete` 26/800 |
| Subtitle | `ORD-2048 handed to rack for pickup` |
| Stats card | `2m 18s` PICK TIME · `D1·S3` RACK · `−22s` VS TARGET (green) |
| CTA | **READY FOR NEXT ORDER** h58 green → `home` (resets counters) |

### 12. Tasks — `screen: 'tasks'` · bottom nav visible

| Slot | Element |
|------|---------|
| Title | `Tasks` 22/800 |
| List | `sc-for tasks` (4): checkbox chip (`✓` green if done / empty grey), `{title}` (grey strike-ish if done) / `{sub}`. Items: `Sanitise scan station / Start of shift` (done), `Restock 25L bag rack / Zone A` (done), `Report crate CR-1183 damage / Pending`, `Battery swap at 15% / When prompted`. |

### 13. Profile — `screen: 'profile'` · bottom nav visible

| Slot | Element |
|------|---------|
| Identity | 64×64 green rounded-18 avatar `RK`; `Ravi Kumar` 20/800; `+91 98765 43210 · Picker` |
| Info list | white card, 3 rows: `Device → HHD-07`, `Darkstore → DS-BLR-04`, `Shift → 09:00 — 18:00` |
| CTA | **SIGN OUT** red outline, `margin-top:auto` → `login` |

## Overlays / modals / sheets

### A. Scan feedback overlay — `feedbackVisible`

Full-bleed absolute (`inset:0`, `z-index:50`). Colored bg from `fbMap[kind]`. 104px circle icon (`hsdPop`), tag (`CONFIRMED`/`QUEUED OFFLINE`/`CHECK`/`FAILED`/`REJECTED`), title, detail (max-width 280).

| kind | bg | border/icon color | icon | tag | dismissable |
|------|-----|------|------|-----|------|
| `success` | `#ECFDF5` | `#48BB78` | `✓` | CONFIRMED | auto (1050ms) |
| `queued` | `#EFF6FF` | `#3B82F6` | `⧖` | QUEUED OFFLINE | auto (1050ms) |
| `duplicate` | `#FFFBEB` | `#F59E0B` | `⧉` | CHECK | **RETRY SCAN** button |
| `error` | `#FEF2F2` | `#EF4444` | `✕` | FAILED | **RETRY SCAN** button |
| `reject` | `#FEF2F2` | `#B91C1C` | `!` | REJECTED | **RETRY SCAN** button |

Auto variants show `◉ ready for next scan…`. Also used by `notFound` (→ `duplicate` style "Marked not found") and manual submit.

### B. Manual entry bottom sheet — `manualOpen`

Scrim `rgba(11,15,25,.6)` bottom-anchored. White sheet, top radius 24, grab handle. Title `{manualTitle}` (`Enter rack code` / `Enter item barcode` / `Enter bag code` by screen). Hint `Type the code printed under the barcode`. Input: 2px green border, mono, `toUpperCase`, max 32, placeholder `e.g. BAG-25-M-4471`. Buttons: **CANCEL** (34% width) / **CONFIRM CODE** (green when non-empty). Submit routes by current screen (bag→overview, rack→complete, pick→registerItemScan).

### C. Session expired modal — `sessionExpired`

Scrim `rgba(11,15,25,.72)`, centered card. `⏱` 44px; `Session expired` 20/800; body text; **SIGN IN AGAIN** green → resets to `login`.

## Simulator panel — `showSim` (`props.showSimPanel !== false`)

Dark `#101828` rounded-22 side panel (`flex:0 0 288px`). Dev/QA driver — reproduced in RN as a toggleable dev panel.

| Group | Controls |
|-------|----------|
| Header | green dot + `SIMULATOR` + description |
| SCAN OUTCOME | **✓ Good** (`simGood`), **✕ Invalid** (`simInvalid`), **⧉ Duplicate** (`simDuplicate`), **! Reject** (`simReject`) |
| SCAN MODE | **Tap to scan** (`modeTap`), **Auto-cycle** (`modeAuto`) — active = green |
| NETWORK & SYNC | **Go offline/online** (`toggleNet`, label `netBtnLabel`), **Sync now** (`syncNow`), **Fail sync** (`failSync`), **+ Queue** (`addPending`) |
| DEVICE STATE | **Low battery** (`lowBattery`, toggles 82↔9), **Scanner off/on** (`toggleScanner`, label `scannerBtnLabel`), **Expire session** (`expireSession`) |
| JUMP TO SCREEN | **Home** (`toHome`), **Bag scan** (`toBag`), **Active pick** (`jumpPick`), **Rack scan** (`jumpRack`) |

## Design tokens (extracted verbatim)

| Token | Value |
|-------|-------|
| Brand green | `#2E7D32` (primary), `#1B5E20` (hover/press), `#166534` (dark text on tint), `rgba(46,125,50,.06/.1/.12)` tints |
| Accent green | `#48BB78` (success/live), `#86EFAC`, `#A7D3A9`, `#ECFDF5` |
| Ink | `#1A1A1A` text, `#6B7280` secondary, `#9CA3AF` / `#94A3B8` tertiary, `#64748B` |
| Surfaces | `#F8FAFC` screen bg, `#fff` cards, `#F1F5F9` inset, `#EEF2F7`/`#E2E8F0` hatch, `#E5E7EB` page bg |
| Dark | `#0B0F19` viewport/phone, `#101828` status strip / sim, `#1E293B` sim buttons, `#334155` sim borders |
| Danger | `#EF4444`, `#B91C1C`, `#991B1B`, `#7F1D1D`, `#F87171`, `#FCA5A5`, `#FEF2F2` |
| Warning | `#F59E0B`, `#FCD34D`, `#92400E`, `#FEF3C7`, `#FFFBEB` |
| Info (offline queue) | `#3B82F6`, `#93C5FD`, `#1E40AF`, `#EFF6FF` |
| Border | `#E2E8F0` (2px is the standard card/input border), `#CBD5E1` (disabled) |
| Radius | 9 (tab), 10–12 (chips/tiles), 12–14 (buttons/inputs), 16 (cards), 18 (avatar), 20 (viewport), 24 (sheet), 42/52 (phone), 50% (circles) |
| Font | `Arial, Helvetica, sans-serif`; mono `Consolas, monospace` (codes, numbers) |
| Weights | 600, 700, 800 (800 is the workhorse for headings/buttons) |
| Sizes | 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 22, 24, 26, 28, 30 |
| Shadow (button) | `0 8px 20px -6px rgba(46,125,50,.45)` |
| Shadow (card) | `0 4px 14px -8px rgba(0,0,0,.15)` |
| Animations | `hsdLaser` (scan line), `hsdBlink` (status dot / live dot), `hsdPop` (feedback + success badge), `hsdPulse`, `hsdSweep` (defined, unused in markup) |
| Device frame | outer 414×868 `#0B0F19` r52 pad12; inner 390×844 `#F8FAFC` r42 |

## State variables (complete)

`screen`, `scanning`, `network` (`online`/`offline`), `pendingSync`, `syncing`, `syncFailed`, `battery`, `batteryLow`, `scannerAvailable`, `sessionExpired`, `scanMode` (`tap`/`auto`), `itemIndex`, `scannedCount`, `scannedUnits`, `photoTaken`, `feedback` (`{kind,title,detail}` | null), `loginMethod` (`phone`/`email`), `mobile`, `email`, `otp`, `manualOpen`, `manualValue`.

Derived: `showChrome`, `showOfflineBanner`, `showNav`, `bandLabel/Bg/Color`, `syncLabel/Bg/Color`, `netLabel/Bg/Color`, `batteryColor`, `progressWidth`, `progressLabel`, `remainingLabel`, `qtyLabel`, current-item fields, feedback style map, completion list, tasks list, nav colors.

## Data (hard-coded in prototype → moved to `src/mock`)

Pick list (`this.items`):

| name | crate | gram | mrp | expiry | bin | qty |
|------|-------|------|-----|--------|-----|-----|
| Amul Gold Milk | CR-1183 | 500 ml | ₹34 | 12 Sep | A3-04 | 2 |
| Tata Salt | CR-1207 | 1 kg | ₹28 | — | B1-11 | 1 |
| Aashirvaad Atta | CR-0994 | 5 kg | ₹255 | 02 Nov | C2-07 | 1 |
| Fortune Oil | CR-1450 | 1 L | ₹145 | 18 Dec | C4-02 | 1 |
| Nescafe Classic | CR-1622 | 50 g | ₹170 | 30 Jun | D2-09 | 1 |

Total 6 units. Order `ORD-2048`, bag `BAG-25-M-4471` (25L Medium), rack `Rack-D1-Slot3 (Ravi Kumar)`, operator `Ravi Kumar / +91 98765 43210 / Picker / Zone A`, device `HHD-07`, darkstore `DS-BLR-04`, shift `09:00 — 18:00`, home stats `18 complete / 99.2% / 2m 41s avg`, complete stats `2m 18s / D1·S3 / −22s`.

## States coverage checklist

| State type | Present in HTML | Where |
|------------|-----------------|-------|
| Loading | Yes | `scanning` (viewport laser), `syncing` (chip) |
| Success | Yes | feedback `success`/`queued`, completion header, order-complete screen, `BAG LINKED ✓`, `PHOTO VERIFIED` |
| Error | Yes | feedback `error`/`reject`, sync-failed toast, scanner-unavailable band |
| Empty / idle | Yes | Home "WAITING FOR ORDER…" |
| Disabled | Yes | SEND OTP / VERIFY / CAPTURE-FIRST / CONFIRM-CODE (grey `#CBD5E1` until valid) |
| Selected | Yes | login method tabs, scan-mode buttons, bottom-nav active color |
| Offline | Yes | network chip, offline banner, `queued` feedback |
| Expanded/collapsed | No | — |
| Pagination / infinite scroll | No | lists are short `sc-for`, plain scroll |
| Toast | Yes | sync-failed strip |
| Badge | Yes | role badge, sync/net chips, `OK` tag, SLA amber |
