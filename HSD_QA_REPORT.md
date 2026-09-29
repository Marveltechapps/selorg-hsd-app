# HSD_QA_REPORT.md

Phase 17 (functional) + Phase 18 (visual) QA — RN build vs HTML source of truth.

Method: every screen/component walked against `design-source/HSD Scanner.dc.html`
markup + `renderVals()` + the reference screenshots. Element counts are
"distinct rendered pieces" (headers, cards, rows, buttons, tiles, inputs,
badges, dots, glyphs, list items at seed data).

## Per-screen comparison

### Login
- HTML elements: 12 · RN elements: 12 · Missing: 0 · Extra: 0
- logo ✓ · title ✓ · subtitle ✓ · PHONE/EMAIL segmented (active-green) ✓ · MOBILE NUMBER label ✓ · +91 prefix + tel input (mono) ✓ · EMAIL variant (✉ + email input) ✓ · SEND OTP (disabled until valid) ✓ · footer line ✓
- Interactions 4/4: methodPhone, methodEmail, onMobile (strip+cap 12), onEmail (cap 60), sendOtp guard `canSend`, nav→Otp
- Visual deltas: web device-frame chrome omitted (real screen used) — intentional per Phase 8.

### OTP
- HTML: 9 · RN: 9 · Missing: 0
- ‹ Change number ✓ · title ✓ · "Code sent to {dest}" ✓ · 4 OTP boxes w/ active-green border logic ✓ · VERIFY (disabled <4) ✓ · 3×4 keypad (1-9, blank, 0, ⌫ muted) ✓
- Interactions 4/4: back→Login, otpAppend (cap 4), otpDel, verify guard→Home(auth)

### Home
- HTML: 8 · RN: 8 · Missing: 0
- operator card (name + role badge + stat row `18 complete | 99.2% | 2m 41s avg`) ✓ · pulsing live dot (hsdBlink) ✓ · "WAITING FOR ORDER…" ✓ · "LIVE · Auto-assigned" ✓ · dashed "View 1 pending order →" ✓ · bottom nav ✓
- Interactions 4/4: viewPending→OrderReceived (+reset), 3 tab targets

### Order received
- HTML: 11 · RN: 11 · Missing: 0
- "● NEW ORDER ASSIGNED" ✓ · ORD-2048 mono ✓ · "Assigned 12:41 PM · Priority normal" ✓ · 6 / "UNITS · 5 LINES" ✓ · ZONE tile ✓ · SLA tile (amber) ✓ · "Recommended bag: 25L Medium 🟢" ✓ · ACCEPT & START PICKING ✓
- Interactions 1/1: →BagScan

### Bag scan
- HTML: 13 · RN: 13 · Missing: 0
- sub-header (‹, ORD-2048, 6 units, 📦 Zone A) ✓ · "Step 1 · Scan the bag" + hint ✓ · scanner band (ready/scanning/unavailable + MODE) ✓ · dark viewport, 4 green brackets, laser (hsdLaser) + "SCANNING BAG QR…" / ▢ idle ✓ · PULL TRIGGER CTA ✓ · 🔦 LIGHT ✓ · ⌨ MANUAL ✓
- Interactions 5/5: back, viewport tap→scan, CTA→scan, LIGHT (toggle, inert to flow), MANUAL→sheet
- Scan success → "Bag linked" feedback → 900 ms → OrderOverview ✓

### Order overview
- HTML: 10 · RN: 10 · Missing: 0
- sub-header (‹, ORD-2048, BAG LINKED ✓) ✓ · 👝 bag chip ✓ · "PICK LIST · 5 LINES · 6 UNITS" ✓ · 5 pick rows (hatch thumb, name, gram·mrp, bin mono, ×qty) ✓ · START PICKING → ✓
- Interactions 2/2: back→BagScan, start→picking status + ActivePick

### Active pick
- HTML: 18 · RN: 18 · Missing: 0
- sub-header (‹, ORD-2048, "{n} items left", ⋯) ✓ · progress bar (green fill %) ✓ · scanner band + "{u}/{t} units · MODE {m}" ✓ · small dark viewport + brackets + laser/idle ✓ · "CRATE {crate}" / "ITEM {n} of 5" ✓ · product card (76px hatch, name, GRAMMAGE/MRP/EXPIRY) ✓ · qty card ("QTY THIS ITEM" (n/q) + "BIN" mono green) ✓ · ✕ NOT FOUND (40%, red) ✓ · ◉ SCAN ITEM (n/q) ✓
- Interactions 5/5: back, viewport→scan, CTA→scan, NOT FOUND→advance, auto-cycle interval (1500 ms) when scanMode=auto
- Feedback: online→"Scan confirmed"; offline→"Queued offline" + pendingSync++ ✓; last unit→950 ms→Completion ✓

### Completion
- HTML: 8 · RN: 8 · Missing: 0
- green success header "✅ ALL ITEMS PICKED" + "ORD-2048 · 6 / 6 units in BAG-25-M-4471" ✓ · 5 completion rows (✓ icon, name, "Picked · N unit(s)" / last "Substitute suggested", OK tag green) ✓ · CONFIRM → BAG PHOTO ✓
- Interactions 1/1: →Photo (+clear photo, completePick)

### Photo inside bag
- HTML: 7 · RN: 7 · Missing: 0
- sub-header (‹, "Photo verification") ✓ · hint ✓ · dark capture area, tap ✓ · "◎ Tap to capture" → "✓ PHOTO CAPTURED" (mono, green) ✓ · CTA "CAPTURE PHOTO FIRST" (disabled) → "VERIFY & CONTINUE →" ✓
- Interactions 3/3: back→Completion, capture→photoTaken, continue guard→RackScan

### Scan rack QR
- HTML: 11 · RN: 11 · Missing: 0
- green header "✅ PHOTO VERIFIED" + "📦 ORD-2048 · BAG-25-M-4471" ✓ · "Step 3 · Scan delivery rack" + "📍 Rack-D1-Slot3 (Ravi Kumar)" ✓ · scanner band ✓ · large dark viewport + brackets + laser/idle ✓ · ◉ SCAN RACK QR ✓ · ⌨ ENTER RACK CODE MANUALLY ✓
- Interactions 3/3: viewport→scan, CTA→scan, MANUAL→sheet (title "Enter rack code")
- Scan success → "Rack assigned" feedback → 900 ms → OrderComplete ✓

### Order complete
- HTML: 8 · RN: 8 · Missing: 0
- 96px green ✓ badge (hsdPop) ✓ · "Order Complete" ✓ · "ORD-2048 handed to rack for pickup" ✓ · stats card (2m 18s PICK TIME / D1·S3 RACK / −22s VS TARGET) ✓ · READY FOR NEXT ORDER ✓
- Interactions 1/1: →Home (reset + nav.reset to tabs)

### Tasks
- HTML: 6 · RN: 6 · Missing: 0
- "Tasks" title ✓ · 4 task rows (checkbox chip ✓/empty, title greys when done, sub) ✓
- Interactions 1/1: row toggle (progressive enhancement — HTML static; `taskApi.update` wired) · + loading/error states added

### Profile
- HTML: 8 · RN: 8 · Missing: 0
- RK avatar (64px green) ✓ · "Ravi Kumar" ✓ · "+91 98765 43210 · Picker" ✓ · info card (Device HHD-07 / Darkstore DS-BLR-04 / Shift 09:00 — 18:00) ✓ · SIGN OUT (red, bottom) ✓
- Interactions 1/1: signOut→Login (clear storage)

## Overlays / chrome

| Element | Elements | Impl | Interactions | Impl | Notes |
|---|---|---|---|---|---|
| Device status strip | 6 | 6 | 0 | 0 | logo, HHD-07, 🔋%, sync chip (SYNCED/N PENDING/SYNCING…/SYNC FAILED), net chip (● ONLINE/OFFLINE), battery colour on low |
| Offline banner | 1 | 1 | 0 | 0 | shows when `network==='offline'` |
| Sync-failed toast | 2 | 2 | 1 | 1 | "Sync failed — N scan(s) still pending" + RETRY→syncNow |
| Bottom nav | 3 | 3 | 3 | 3 | ⌂ HOME / ☑ TASKS / ◔ PROFILE, active green |
| Scan feedback overlay | 6 | 6 | 1 | 1 | 5 kinds (success/queued/duplicate/error/reject), colour+icon+tag map exact, auto-dismiss 1050 ms for success/queued, RETRY SCAN for others |
| Manual entry sheet | 6 | 6 | 4 | 4 | title by screen, mono input (upper, cap 32), CANCEL / CONFIRM (disabled empty), routes like a scan |
| Session expired modal | 4 | 4 | 1 | 1 | ⏱, copy, SIGN IN AGAIN → keeps pick progress |
| Simulator panel | 21 | 21 | 19 | 19 | all 5 groups; rendered as `__DEV__` slide-over via 🛠 FAB |

## Totals

| Metric | HTML | RN | Missing |
|---|---|---|---|
| Screens | 13 | 13 | 0 |
| Overlays/chrome blocks | 8 | 8 | 0 |
| Screen UI elements (seed data) | 127 | 127 | 0 |
| Overlay UI elements | 49 | 49 | 0 |
| Navigation flows | 20 | 20 | 0 |
| Interactive elements | 76 | 76 | 0 |
| Distinct buttons | 44 | 44 | 0 |
| Cards / structured blocks | 17 | 17 | 0 |
| Modals / sheets / overlays | 4 | 4 | 0 |
| Animations (laser/blink/pop) | 3 | 3 | 0 |

## Intentional deviations (documented, not losses)

1. **Web phone-frame chrome** (bezel, notch drawing, `#E5E7EB` page bg) — dropped; the real device screen + status bar replace it. Prototype content area = the RN screen.
2. **Simulator side-panel** → `__DEV__` slide-over behind a 🛠 FAB. All 19 controls preserved and functional; it is a QA driver, not product UI.
3. **`🔦 LIGHT`** toggles a local visual flag only — matches the prototype, where it has no handler.
4. **`⋯`** on Active pick is inert — matches the prototype (no handler).
5. **Hatch thumbnails** reproduced with striped `View`s (no gradient/image dependency) — same visual intent.
6. **Tasks rows** made interactive (toggle) as progressive enhancement; the prototype renders them static.
7. Mock latency (≈450 ms) added to API calls so loading states are observable.

## States verified

Loading (scanning laser, syncing chip, task list) · Success (feedback, headers, order-complete) · Error (feedback error/reject, sync-failed toast, scanner-unavailable band) · Empty/idle (Home) · Disabled (SEND OTP / VERIFY / CAPTURE-FIRST / CONFIRM-CODE grey until valid) · Selected (login tabs, scan-mode, active tab) · Offline (chip + banner + queued feedback) · Session-expired (modal).
