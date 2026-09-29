# HSD App E2E Test Report

Date: 22 Sep 2026  
App: `selorg-hsd-app-Ai` (`com.selorghsdscanner`) on Android emulator `emulator-5554`  
Backend: live HHD API `http://127.0.0.1:3333/api/v1/hhd` (`USE_MOCK: false`)  
Operator: HSD Automation Operator, mobile `9561057590`, user `6aaa88e2b8bafe384341a694`, device `HHD-07`  
Live order: `ORD-20260921-00042` (customer order in `customer_orders`, hub `DS-Adyar-01`)  
Harness: existing ADB + UIAutomator driver (`e2e/mobile/adb-driver.mjs`). Jest was not used. App source was not changed during the test.

A step is PASS only when the UI action, the API, and the Mongo business state agree. Scanner-open, a toast, or a navigation change alone is not a pass.

## Totals

| | Count |
|---|---|
| Screens discovered | 14 screens, 6 overlays |
| Screens tested | 14 |
| Unique checks | 53 |
| Passed | 39 |
| Failed | 5 |
| Blocked | 4 |
| Skipped | 5 |

The first automated pass recorded 51 rows (`test-results/hsd-e2e-results.json`: 25 pass, 6 fail, 18 blocked, 2 skipped). Several of those fails and blocks were harness stops (the home heading had scrolled off, the order-received screen has no tab bar, the debug log overlay stole footer taps). Those rows are not counted again below. Later runs finished the same live order. Final evidence is `test-results/hsd-e2e-scan.json` plus the database reads cited here.

## Screens discovered

Login, OTP, Home, Tasks, Profile, Profile edit, Order received, Bag scan, Order overview, Active pick, Completion, Photo, Rack scan, Order complete.

Overlays: manual entry, scan feedback, report-issue, pick-actions menu, session-expired, simulator panel (debug only).

Not in the app: notifications inbox, settings, quantity +/−. Quantity moves only by a successful scan or a not-found/issue action.

## Primary operator chain

`ORD-20260921-00042` was a real pending customer order (bag `SG-100042-A`, lines `S10` Papaya ×1 and `S258` Robusta Banana ×2).

| Step | Result | Backend after the step |
|---|---|---|
| Login with live OTP | PASS | Token issued, `GET /auth/me` 200 |
| Home shows the order from `GET /orders/available` | PASS | Customer status `confirmed` |
| Accept | PASS | HHD `received`, owner `6aaa88e2b8bafe384341a694`; gone from the available list |
| Second operator `9562582200` accept | PASS | HTTP 409 `ORDER_ALREADY_ASSIGNED` |
| Bag code `SG-100042-A` via manual entry | PASS | HHD `bag_scanned`, `bagId=SG-100042-A`; customer `getting-packed` |
| Start picking | PASS | HHD `picking` |
| Unknown code `NOT-A-SKU` | PASS | Both lines stayed `scannedQuantity` 0 |
| Scan `S10`, then `S10` again, then `S258` twice | PASS | `S10` 1/1 `scanned`; `S258` 2/2 `scanned`. Duplicate did not increase papaya |
| Confirm pick | PASS to photo, with a status defect | HHD already `completed` before the rack existed |
| Photo capture and verify | PASS | Rack screen opened, photo marked verified in the UI |
| Invalid rack `NOT-A-RACK` | PASS for the rack field | `rackLocation` stayed null |
| Rack `Rack-C4-Slot21 (HSD Operator)` | PASS | `rackLocation=Rack-C4-Slot21`, `riderName=HSD OPERATOR`, bag still `SG-100042-A` |
| Customer handover fields | PASS against current backend contract | `dispatchBay=Rack-C4-Slot21`, `riderStage=offered`, customer status remains `getting-packed` |
| Force-stop and relaunch | PASS | Still signed in. Home: “TODAY: 1 complete”, 16m 55s avg. `ORD-20260921-00042` is not offered again |

UI on the complete screen: “Order Complete / ORD-20260921-00042 handed to rack for pickup / C4·S21 / 3 units”.

## 1. Working functionality

- Phone OTP login against `POST /auth/send-otp` and `POST /auth/verify-otp`. Invalid OTP is rejected. Resend becomes available after the cooldown. A used OTP is rejected. Protected order calls without a token return 401.
- Home, tasks, and profile load from the live API. Available orders on screen match `GET /orders/available` and real `customer_orders` documents. No mock order such as ORD-2048 was shown.
- Accept is first-accept-wins. The accepting operator sees the order as current. A second operator gets 409 and does not take the ticket.
- Restart after accept returns to the in-progress order. Restart after completion keeps the session and does not put the finished order back in the pool.
- Bag scan accepts the customer package code `SG-100042-A` (not the seed code `BAG-25-M-4471`) and stores it on the HHD order.
- Product manual entry validates empty input (“Code is required.”). An unknown barcode is rejected and does not change quantities. A second scan of a finished unit does not increase `scannedQuantity`.
- Both live lines reached the requested quantities in `hhd_items`.
- Report-issue cannot be submitted for these lines because the bin is empty. The client shows “Bin is required.” and does not write a shortage.
- On a different live order, `PUT /items/:id/not-found` persisted `not_found` for `AUTO-MILK-1L` on `ORD-20260916-00001`.
- Unknown order accept returns 404. Bag scan without `qrCode` returns 422.
- Emulator camera shutter captured a bag photo. Verify advanced to rack scan.
- A malformed rack code did not write `rackLocation`. The free rack `Rack-C4-Slot21` did, and the customer document received that bay plus `riderStage=offered`.
- Pulling the bag-scan trigger on this emulator did not link a bag. The camera did not invent a successful scan.

## 2. Failed functionality

### F1. Login footer store does not match the operator

- Screen: Login
- Action: Read the footer after a real profile load
- Expected: Store and device match `GET /users/profile`
- Actual: Footer is fixed as “Device HHD-07 · Darkstore DS-BLR-04”. Profile `deviceId` is `HHD-07`. Profile `darkstore` and `warehouse` are null. Home shows “Picker · N/A”
- Endpoint: `GET /users/profile`
- Method: GET
- Payload: none
- Response: 200, `darkstore: null`
- Error: hardcoded seed copy
- Root cause: login footer uses the seed darkstore constant
- Severity: high
- Steps: sign in as `9561057590`, compare the login footer with Profile

### F2. Start Picking cannot be pressed again after Back

- Screen: Order overview
- Action: Start picking, Android back, tap START PICKING again
- Expected: Return to the active pick, or an idempotent success, without losing the order
- Actual: UI error “Cannot transition order from 'picking' to 'picking'”. The pick screen does not open from that button
- Endpoint: `PUT /orders/:orderId/status`
- Method: PUT
- Payload: `{ "status": "picking" }`
- Response: 409 `INVALID_TRANSITION`
- Root cause: `startPicking` always sends `picking`. Backend transitions allow `bag_scanned → picking` only. The button does not navigate when that call fails. Home “CONTINUE PICKING” does open Active Pick, which is how the run continued
- Severity: high
- Steps: accept, link bag, start picking, press back, tap START PICKING

### F3. Last picked line is labeled “Substitute suggested”

- Screen: Completion
- Action: Finish both units of `S258`
- Expected: Both lines show picked quantities. Banana is 2/2 scanned
- Actual: Papaya shows “Picked · 1 unit(s)”. Banana shows “Substitute suggested” even though Mongo has `scannedQuantity: 2`, `status: scanned`
- Endpoint: `POST /scanned-items` (earlier scans)
- Method: POST
- Payload: `{ barcodeData: "S258", orderId: "ORD-20260921-00042", ... }`
- Response: success verdict; database quantity is correct
- Root cause: `selectCompletionItems` hardcodes the last row’s status to “Substitute suggested”
- Severity: high (operators will think the last line was substituted)
- Steps: complete every unit, read the completion list before confirming

### F4. Order is marked completed before a rack exists

- Screen: Completion, then rack scan
- Action: CONFIRM → BAG PHOTO, then enter `NOT-A-RACK`
- Expected: HHD stays in a pre-rack status until a valid rack is stored. A bad rack must not complete the order
- Actual: Immediately after confirm, HHD `status` is `completed` and `rackLocation` is null. The invalid rack leaves it that way. A later valid rack does attach `Rack-C4-Slot21`, so this run still finished, but the order was already completed while the rack was empty
- Endpoint: `PUT /orders/assignorders/ORD-20260921-00042/status`
- Method: PUT
- Payload: `{ "status": "completed" }`
- Response: 200, then rack scan of `NOT-A-RACK` does not set a rack
- Root cause: confirm-to-photo sends `completed` before photo verification and rack assignment
- Severity: critical
- Steps: finish item scans, confirm, capture that status, submit an invalid rack, read `hhd_orders.rackLocation`

### F5. “READY FOR NEXT ORDER” and Android back do not leave Order Complete

- Screen: Order complete
- Action: Tap READY FOR NEXT ORDER (top and center of `complete-next`). Press Android back
- Expected: Home, with this order no longer in the pool
- Actual: The complete screen stayed up through both taps and hardware back. `useLockHardwareBack` is supposed to reset to Home on back
- Endpoint: none (local navigation)
- Method: n/a
- Payload: n/a
- Response: screen text unchanged, still “handed to rack for pickup / C4·S21”
- Root cause: not isolated. The button is exposed as clickable. The press and the back handler did not change the route in this session
- Severity: high
- Steps: finish rack placement, tap the footer button, press back. Evidence dump: `test-results/mobile-artifacts/2026-09-22T10-03-34-147Z-home-after-complete.xml`
- Recovery that did work: force-stop and relaunch opens Home, still authenticated, with today’s complete count at 1 and `ORD-20260921-00042` absent

## 3. Missing functionality

- No notifications inbox (HOME-09).
- No settings screen.
- No quantity stepper. Picked quantity only changes on a matching scan or an explicit not-found/issue.
- No accept confirmation dialog. ACCEPT calls the API immediately.
- Optical barcode decode cannot be completed on this emulator. There is no printed code in the camera frame. Manual entry is the operator fallback and is what was validated.
- OTP expiry (about 5 minutes) was not waited out. A used OTP is rejected, which was tested.
- Camera permission denial was not retested. Permission was already granted, and revoking it would have stopped the photo step.

## 4. Frontend issues

- F1 seed darkstore on the login footer.
- F3 hardcoded “Substitute suggested” on the last completion row.
- F5 complete-screen CTA and hardware back did not navigate.
- F2 overview does not reopen the pick after the status call fails.
- Manual entry placeholder still shows the seed example `BAG-25-M-4471`. The live package code is `SG-…`.
- Debug LogBox from unstable selectors (`selectNetChip`, `selectScannerBand`, `selectSyncChip`) covers the footer. Minimize leaves a bar over ACCEPT / MANUAL. Dismiss clears it. This is a debug-build blocker; release builds do not show LogBox, but the selector warnings are real.

## 5. Backend / API issues

- F2 `PUT /orders/:id/status` with `{status:"picking"}` returns 409 when the order is already `picking`.
- F4 `PUT /orders/assignorders/:orderId/status` with `{status:"completed"}` completes the HHD ticket before rack assignment.
- Customer status stays `getting-packed` after rack placement. `completeHandover` writes `dispatchBay` and `riderStage=offered` and sets status back to `getting-packed`. It does not move the customer order to `on-the-way`. That matches the current service. Rider pickup is a later transition.
- Named operator Ravi Kumar (`9900000011`) still has current order `DS-ORD-00009` in `photo_verified` (assigned 19 Sep 2026). `getCurrentOrder` returns the oldest active ticket, so that operator cannot be given a new current order until the seed ticket is finished.

## 6. Business-logic issues

- F4 is the main one: a failed or not-yet-done rack placement still leaves the HHD order `completed`.
- F3 shows a substitution that did not happen.
- Same-owner re-accept of a `received` order returns the existing ticket (no 409). A different operator gets 409. That split is implemented and was observed.
- Empty bin blocks issue reporting, so these live lines cannot record ITEM_MISSING from the sheet. Shortage on the primary order was not submitted, because that would have abandoned the full-quantity chain. The not-found API was proven on `ORD-20260916-00001`.

## 7. Scanner / camera issues

- Emulator optical scan is blocked. Auto camera mode also makes `uiautomator dump` fail (“could not get idle”). Tests used tap mode plus manual entry of the real item, bag, and rack codes.
- A scan is counted only when `POST /scanned-items` matches `itemCode` or crate and Mongo `scannedQuantity` changes. Unknown and duplicate codes did not.
- Camera permission was already granted. Denial was not retested, so the denied-permission copy was not exercised.
- Photo capture on the emulator camera succeeded (`VERIFY & CONTINUE` appeared, then the rack screen showed PHOTO VERIFIED).

## 8. Realtime / concurrency issues

- Two-operator accept conflict: 409, no stolen assignment. PASS.
- Duplicate product scan: no extra quantity. PASS.
- Duplicate completion and a second rack scan after success were not repeated, because the order was already completed with a rack.
- Socket events are registered on Home (`order:available`, `assignorder:assigned`, `order.created`, `order.confirmed`). A live push was not injected during the run. Home polling is what refreshed the pool after relaunch.
- Airplane-mode accept was not a valid result. The first attempt looked for the Home tab while the app was on Order Received, which has no tabs. Turning airplane mode on the emulator does not stop the PC from calling the API. No offline claim was proven.

## 9. Device / permission issues

- Debug LogBox stole taps on bottom buttons until every warning was dismissed.
- 16 KB page-size compatibility dialog appears on cold start (`libreact_devsupportjni.so`, `libreact_render_imagemanager.so` not aligned). OK dismisses it.
- Portrait 1080×2400 only. Landscape was not switched.
- Keyboard submit must be Enter. Escape closes the manual sheet.
- Android back from Active Pick correctly returns to the bag-linked overview. Android back from Order Complete did not leave the screen (F5).

## 10. Test-environment blockers

- No physical barcode or rack label in the emulator camera, so optical decode stays blocked.
- Debug LogBox and the minimized warning bar.
- `uiautomator` cannot dump while the camera decoder is in auto/scanning mode.
- Airplane mode on the emulator does not black-hole API calls made from the host.
- Ravi’s seed ticket `DS-ORD-00009` blocks that login from a fresh current order.
- OTP expiry window was not waited out.

## Login, orders, scanning, bag, rack, handover

| Area | Result |
|---|---|
| Login | Works for the live OTP user. Footer store is wrong (F1). Logout was not completed because Order Complete never returned to the tabs (F5). Relaunch stayed signed in |
| Orders | Live pool, accept, 409 conflict, 404 unknown order |
| Accept | Immediate API call, no confirm dialog. UI and `hhd_orders` agree |
| Product scan | Manual codes checked against the order. Quantities in Mongo match 1 and 2 |
| Quantity | Requested vs picked verified in `hhd_items`. No stepper. Excess scan does not increment |
| Shortage | Empty bin blocks the issue sheet. Not-found API works on another order |
| Bag | `SG-100042-A` stored on the HHD order and shown as BAG LINKED |
| Rack | Invalid code leaves `rackLocation` null. Valid code stores `Rack-C4-Slot21` |
| Rack placement | Order + bag + rack were all present after the valid scan |
| Completion | UI says complete and the HHD document is `completed`, but that status was set before the rack (F4) |
| Handover | `dispatchBay` and `riderStage=offered`. Customer status stays `getting-packed` |
| Realtime | Conflict 409 proven. Push update not injected |
| Network | Offline accept not proven |
| Mock data | Runtime `USE_MOCK` is false. Orders on screen came from the API. Seed strings remain in the login footer and the manual-entry placeholder |

## API map checked

| Action | Method | Path | Result |
|---|---|---|---|
| Send OTP | POST | `/auth/send-otp` | 200, OTP in `hhd_otps` |
| Verify OTP | POST | `/auth/verify-otp` | 200 with token; bad OTP rejected |
| Profile | GET | `/users/profile` | 200, darkstore null |
| Available orders | GET | `/orders/available` | 200, live ids |
| Accept | PUT | `/orders/:id/accept` | 200 owner set; other user 409; unknown 404 |
| Bag | POST | `/bags/scan` | 200 for `SG-100042-A`; missing `qrCode` 422 |
| Start picking | PUT | `/orders/:id/status` | 200 the first time; 409 the second |
| Item scan | POST | `/scanned-items` | success, reject, duplicate |
| Not found | PUT | `/items/:id/not-found` | 200 on the second order |
| Confirm pick | PUT | `/orders/assignorders/:id/status` | 200 and status `completed` before rack |
| Rack | POST | `/racks/scan` | invalid leaves rack null; valid sets `Rack-C4-Slot21` |
| Orders without token | GET | `/orders/available` | 401 |

## Evidence

- `test-results/hsd-e2e-results.json` — login, home, accept, 409, 404, 422, not-found
- `test-results/hsd-e2e-scan.json` — resume 409, scans, quantities, photo, rack, final documents
- `test-results/hsd-e2e-finish.json` — bag-linked overview and the back navigation
- UI dumps and screenshots under `test-results/mobile-artifacts/`
- Final Mongo read after relaunch: HHD `completed`, bag `SG-100042-A`, rack `Rack-C4-Slot21`, rider `HSD OPERATOR`; customer `getting-packed`, `dispatchBay=Rack-C4-Slot21`, `riderStage=offered`; items `S10` 1 scanned, `S258` 2 scanned

## Fixes applied after this report

The totals above are the original run. App and API code was changed afterward. `npx tsc --noEmit` in `selorg-hsd-app-Ai` passed. The HHD API on port 3333 was restarted with the new rules. The emulator was not connected, so these fixes were not re-run on a device.

| Report item | Fix |
|---|---|
| F1 login footer `DS-BLR-04` | Footer now says the device and darkstore load from the profile after sign-in. A null darkstore stays empty. |
| F2 start picking 409 | `PUT /orders/:id/status` with `picking` returns 200 when the order is already `picking`. The app reloads the lines and opens Active Pick. Scanned quantities are kept. |
| F3 “Substitute suggested” | Completion rows use each line’s real status and picked quantity. That label is only for a real substitution. |
| F4 completed before a rack | Confirm no longer sends `completed`. `PUT /orders/:id/status` and `PUT /orders/assignorders/:id/status` return 409 `RACK_REQUIRED` until `rackLocation` is already stored. An offline rack scan stays on the rack screen until the rack API succeeds. |
| F5 stuck on Order Complete | READY FOR NEXT ORDER and Android back reset the stack to Home. |
| Notifications inbox | Home and Profile open a list of that operator’s recent HHD orders from the dashboard API. |
| Settings | Settings stores tap or auto scan mode and shows the signed-in device and darkstore. |
| Quantity +/− | Plus submits the current item code through the scan API. Minus calls `PUT /items/:id/unscan` while the order is still being picked. |
| Accept confirmation | ACCEPT asks for confirmation before the order is claimed. |
| Empty bin blocks issue report | A missing bin is sent as `UNASSIGNED`. The server no longer requires `binId`. |
| Seed bag placeholder | Manual entry no longer suggests `BAG-25-M-4471`. |
| Selector LogBox | `selectNetChip`, `selectScannerBand`, and `selectSyncChip` are memoized. |
| Photo then rack resume | `photo_verified` and `rack_assigned` stay distinct. After photo verify the app resumes on rack scan. |

Left as they are, because they are not product defects:

- Optical barcode decode on this emulator still needs a printed code in the camera frame. Manual entry is the fallback.
- OTP expiry is already enforced. It was not waited out during the test.
- Camera-permission-denied copy is already in the photo and scanner views. Permission was already granted, so it was not retested.
- Customer status stays `getting-packed` after rack placement. `dispatchBay` and `riderStage=offered` are the handover fields. Rider pickup is a later transition.
- Ravi Kumar’s ticket `DS-ORD-00009` remains his current `photo_verified` order. It was not closed.
- The 16 KB page-size dialog comes from React Native’s prebuilt native libraries. OK dismisses it.
