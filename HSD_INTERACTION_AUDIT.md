# HSD_INTERACTION_AUDIT.md

Every interactive element in the prototype, its handler, and its effect.
Source: `DCLogic` component methods in `HSD Scanner.dc.html` (lines 545–866).

Legend for RN mapping:
- **Pressable** = `components/buttons/*` or a bare `Pressable`
- **nav** = `navigation.navigate(...)` / `navigation.goBack()`
- **dispatch** = Redux Toolkit action (`store/slices/*`)

---

## Login screen

| HTML control | Handler | What happens | RN implementation | Result |
|--------------|---------|--------------|-------------------|--------|
| `📱 PHONE` button | `methodPhone()` | `loginMethod = 'phone'` | `Pressable` → `dispatch(setLoginMethod('phone'))` | Phone input shown, tab highlighted |
| `✉ EMAIL` button | `methodEmail()` | `loginMethod = 'email'` | `Pressable` → `dispatch(setLoginMethod('email'))` | Email input shown |
| Mobile `<input type=tel>` | `onMobile(e)` | value → strip `[^0-9 ]`, slice 12 | `TextField` `keyboardType="number-pad"` `onChangeText` → `dispatch(setMobile(...))` | Controlled value; `canSend` recomputed |
| Email `<input type=email>` | `onEmail(e)` | slice 60 | `TextField` `keyboardType="email-address"` autoCapitalize=none | Controlled value |
| `SEND OTP` button | `sendOtp()` | if `canSend()` → `otp=''`, `go('otp')` | `PrimaryButton disabled={!canSend}` → `useOtp().sendOtp()` → `authApi.sendOtp` (mock) → `nav('Otp')` | Navigate to OTP; guard blocks invalid |

`canSend()` — phone: `mobile.replace(/\D/g,'').length >= 10`; email: `/.+@.+\..+/.test(email)`.

## OTP screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `‹ Change number` | `toLogin()` | `go('login')` | `Pressable` → `nav.goBack()` | Back to Login |
| Keypad `1`–`9` | `otp1..otp9` → `otpAppend(d)` | append if `otp.length < 4` | `KeypadButton` → `dispatch(appendOtp(d))` | Digit box fills, border turns green |
| Keypad `0` | `otp0` → `otpAppend('0')` | same | same | |
| `⌫` | `otpDel()` | `otp.slice(0,-1)` | `KeypadButton` → `dispatch(deleteOtp())` | Last digit removed |
| `VERIFY & CONTINUE` | `verifyOtp()` | if `otp.length>=4` → `go('home')` | `PrimaryButton disabled={otp.length<4}` → `useOtp().verify()` → `authApi.verifyOtp` (mock) → `dispatch(setAuthed)` → root swaps to Main | Enter authenticated app at Home |

## Home screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `View 1 pending order →` | `toReceived()` | reset `itemIndex/scannedCount/scannedUnits/photoTaken = 0/false`; `go('orderReceived')` | `PrimaryButton` (dashed variant) → `dispatch(resetPick())` + `nav('OrderReceived')` | Navigate to Order received |
| Bottom nav `HOME` | `toHome()` | `go('home')` | Tab press (already on Home) | no-op / scroll top |
| Bottom nav `TASKS` | `toTasks()` | `go('tasks')` | Tab press | Tasks tab |
| Bottom nav `PROFILE` | `toProfile()` | `go('profile')` | Tab press | Profile tab |

## Order received screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `ACCEPT & START PICKING` | `toBag()` | `go('bagScan')` | `PrimaryButton` → `orderApi.accept(orderId)` (mock) → `nav('BagScan')` | Bag scan screen |

## Bag scan screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `‹` back | `toReceived()` | `go('orderReceived')` | `nav.goBack()` | Order received |
| Viewport tap | `triggerScan` → `trigger()` → `doScan('success')` | see **Scan engine** | `Pressable` → `useScanner().pull()` | Feedback overlay, then advance |
| `◉ PULL TRIGGER — SCAN BAG` | `triggerScan` | same as viewport | `PrimaryButton` | same |
| `🔦 LIGHT` | none | inert (visual only) | `SecondaryButton` toggles local `torch` bool (visual) | Toggles highlight; no flow effect (matches HTML no-op) |
| `⌨ MANUAL` | `openManual()` | `manualOpen=true`, `manualValue=''` | `Pressable` → `dispatch(openManual())` | Manual entry sheet opens |

Success on bag scan → `showFeedback('success','Bag linked','BAG-25-M-4471 · 25L Medium')`, then `setTimeout(900)` → `go('orderOverview')`.

## Order overview screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `‹` back | `toBag()` | `go('bagScan')` | `nav.goBack()` | Bag scan |
| `START PICKING →` | `startPicking()` | reset counters; `go('pick')` | `PrimaryButton` → `orderApi.setStatus(id,'picking')` (mock) → `dispatch(startPick())` → `nav('ActivePick')` | Active pick |

## Active pick screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `‹` back | `toOverview()` | `go('orderOverview')` | `nav.goBack()` | Order overview |
| `⋯` | none | inert | `Pressable` (no-op, matches HTML) | — |
| Viewport tap | `triggerScan` | scan current item | `useScanner().pull()` | Confirm feedback; qty++ |
| `◉ SCAN ITEM (n/q)` | `triggerScan` | same | `PrimaryButton` | same |
| `✕ NOT FOUND` | `notFound()` | feedback "Marked not found"; advance item or → `completion` if last | `DangerButton` → `itemApi.markNotFound(id)` (mock) → `dispatch(markNotFound())` | Item flagged, advance |
| Auto-cycle (no control) | `componentDidMount` interval 1500ms → `trigger()` when `scanMode==='auto'` & idle & `screen==='pick'` | auto scans | `useScanner` `useEffect` interval identical guards | Hands-free picking |

`registerItemScan()`: `scannedCount++`, `scannedUnits++`; offline → `pendingSync++` and feedback kind `queued`. When `scannedCount >= item.qty`: if last item → `setTimeout(950)` → `go('completion')`; else `itemIndex++`, `scannedCount=0`.

## Completion screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `CONFIRM → BAG PHOTO` | `toPhoto()` | `photoTaken=false`; `go('photo')` | `PrimaryButton` → `orderApi.completePick(id)` (mock) → `nav('Photo')` | Photo screen |

## Photo inside bag screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `‹` back | `toCompletion()` | `go('completion')` | `nav.goBack()` | Completion |
| Capture area tap | `capturePhoto()` | `photoTaken=true` | `Pressable` → `dispatch(capturePhoto())` (+ `photoApi.upload` mock) | `✓ PHOTO CAPTURED`, CTA turns green |
| `{photoBtnLabel}` CTA | `photoContinue()` | if `photoTaken` → `go('rack')` | `PrimaryButton disabled={!photoTaken}` → `photoApi.verify()` (mock) → `nav('RackScan')` | Rack scan |

## Rack scan screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| Viewport tap | `triggerScan` | scan rack QR | `useScanner().pull()` | Feedback then complete |
| `◉ SCAN RACK QR` | `triggerScan` | same | `PrimaryButton` | same |
| `⌨ ENTER RACK CODE MANUALLY` | `openManual()` | open sheet (title "Enter rack code") | `Pressable` → `dispatch(openManual())` | Sheet |

Success → `showFeedback('success','Rack assigned','Rack-D1-Slot3 · Ravi Kumar')`, `setTimeout(900)` → `go('orderComplete')`. RN also calls `rackApi.scan({qrCode,orderId})` (mock).

## Order complete screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `READY FOR NEXT ORDER` | `readyNext()` | reset counters + `photoTaken`; `go('home')` | `PrimaryButton` → `dispatch(resetPick())` → `nav.popToTop()` / reset to Tabs | Home, idle waiting state |

## Tasks screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| Task rows | none (display only) | — | `TaskRow` — `onPress` toggles `done` locally via `useTasks` (progressive enhancement; HTML is static) + `taskApi.update` mock | Checkbox toggles |

## Profile screen

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `SIGN OUT` | `signOut()` | `go('login')` | `DangerButton` → `useAuth().signOut()` → `authApi.logout` (mock) → clear storage → root swaps to Auth | Back to Login |

## Bottom nav (persistent on home/tasks/profile)

| Tab | Handler | RN |
|-----|---------|----|
| `⌂ HOME` | `toHome()` | `BottomTabNavigator` → `Home` |
| `☑ TASKS` | `toTasks()` | → `Tasks` |
| `◔ PROFILE` | `toProfile()` | → `Profile` |

Active color `#2E7D32`, inactive `#9CA3AF`.

## Scan feedback overlay

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `RETRY SCAN` (dup/error/reject only) | `dismissFb()` | `clearTimeout`; `feedback=null` | `PrimaryButton` → `dispatch(dismissFeedback())` | Overlay closes, back to scan viewport |
| (auto success/queued) | `showFeedback` sets `setTimeout(1050)` → `feedback=null` | auto-dismiss | `useScanner` schedules timeout | Overlay fades, flow continues |

## Manual entry bottom sheet

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| Scrim tap | `closeManual()` | `manualOpen=false` | `Pressable` overlay → `dispatch(closeManual())` | Sheet closes |
| Input | `onManual(e)` | `toUpperCase`, slice 32 | `TextField` autoCapitalize=characters → `dispatch(setManualValue(...))` | Controlled |
| `CANCEL` | `closeManual()` | close | `SecondaryButton` | Close |
| `CONFIRM CODE` | `submitManual()` | if value: close; route by `screen` — bag→`orderOverview` (feedback "Bag linked"), rack→`orderComplete` (feedback "Rack assigned"), pick→`registerItemScan()` | `PrimaryButton disabled={!value.trim()}` → `useScanner().submitManual(value)` | Same routing as a successful scan |

## Session expired modal

| HTML control | Handler | What happens | RN | Result |
|--------------|---------|--------------|----|--------|
| `SIGN IN AGAIN` | `resumeSession()` | `sessionExpired=false`, `screen='login'`, `feedback=null` | `PrimaryButton` → `dispatch(clearSession())` + `useAuth().forceSignOut()` → root → Auth/Login | Login screen, pick progress retained in store |

## Simulator panel

| HTML control | Handler | Effect | RN |
|--------------|---------|--------|----|
| `✓ Good` | `simGood()` → `doScan('success')` | success outcome on current scan screen | `dispatch(simScan('success'))` via `useSimulator` |
| `✕ Invalid` | `simInvalid()` → `doScan('error')` | error feedback | `simScan('error')` |
| `⧉ Duplicate` | `simDuplicate()` → `doScan('duplicate')` | duplicate feedback | `simScan('duplicate')` |
| `! Reject` | `simReject()` → `doScan('reject')` | reject feedback | `simScan('reject')` |
| `Tap to scan` | `modeTap()` | `scanMode='tap'` | `dispatch(setScanMode('tap'))` |
| `Auto-cycle` | `modeAuto()` | `scanMode='auto'` | `dispatch(setScanMode('auto'))` |
| `Go offline/online` | `toggleNet()` | flip `network` | `dispatch(toggleNetwork())` |
| `Sync now` | `syncNow()` | if `pendingSync`: `syncing=true` 1500ms → `pendingSync=0` | `dispatch(syncNow())` thunk |
| `Fail sync` | `failSync()` | `syncFailed=true`, `pendingSync = pendingSync||3` | `dispatch(failSync())` |
| `+ Queue` | `addPending()` | `pendingSync++`, `syncFailed=false` | `dispatch(addPending())` |
| `Low battery` | `lowBattery()` | toggle `battery` 82↔9, `batteryLow` | `dispatch(toggleLowBattery())` |
| `Scanner off/on` | `toggleScanner()` | flip `scannerAvailable`, `scanning=false` | `dispatch(toggleScanner())` |
| `Expire session` | `expireSession()` | `sessionExpired=true` | `dispatch(expireSession())` |
| `Home` | `toHome()` | jump | `nav` reset to Tabs/Home |
| `Bag scan` | `toBag()` | jump | `nav('BagScan')` |
| `Active pick` | `jumpPick()` | reset counters, jump | `dispatch(startPick())` + `nav('ActivePick')` |
| `Rack scan` | `jumpRack()` | jump | `nav('RackScan')` |

## Scan engine (`doScan` → `resolveScan`)

1. Guard: only on `bagScan`/`pick`/`rack`; abort if `feedback` already showing.
2. If `!scannerAvailable` → immediate `error` feedback "Scanner offline".
3. Else `scanning=true`, `setTimeout(650)` → `resolveScan(kind)`:
   - `error` → feedback "Unreadable barcode" (dismissable)
   - `duplicate` → feedback "Already scanned" (dismissable)
   - `reject` → feedback "Rejected by server" (dismissable)
   - `success` → per screen: bagScan → "Bag linked" +900ms→overview; rack → "Rack assigned" +900ms→complete; pick → `registerItemScan()`
4. `showFeedback`: success/queued auto-dismiss after 1050ms; others wait for RETRY.

Timers to replicate exactly: `650` (scan resolve), `900` (bag/rack → next screen), `950` (last item → completion), `1050` (auto feedback dismiss), `1500` (auto-cycle interval AND sync-now duration).
