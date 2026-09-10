# Frontend ↔ Backend Gap Analysis — Selorg HSD Scanner

**New frontend:** `Selorg HSD-app V1.3` — React Native CLI 0.75.4 + TypeScript, Redux Toolkit, React Navigation.
**Existing backend:** `selorg-service` — Express + TypeScript + Mongoose, module `src/modules/hhd`, mounted at `/api/v1/hhd` (`src/app.ts:206`).
**Frontend base URL:** `http://localhost:3333/api/v1/hhd` (`src/config/config.ts`), `USE_MOCK: false`.

Scope: **HSD app only.** Customer / picker / rider / admin modules are referenced only where the HHD module already reads from them (`PickerUser`, `PickerDevice`).

---

## Executive Summary

The existing backend already ships a dedicated `hhd` module whose route surface was clearly built for this device family. **26 of the 28 HTTP endpoints the new frontend calls already exist** — the frontend is not talking to a missing API surface, it is talking to an API surface whose *payload shapes, business logic and ownership rules do not yet match what the screens render*.

Headline findings:

1. **Only two endpoints are genuinely absent:** `GET /tasks` and `PUT /tasks/:taskId`. The `HHDTask` Mongoose model already exists (`hhd.models.ts`) and is already written to by `POST /pick/report-issue`, but no router is mounted for it. The Tasks tab therefore renders mock data permanently.
2. **The pick flow never reaches the database.** `pickSlice` is seeded from `src/mock/` and **no code path ever dispatches `setOrder` or `setItems`**. `itemApi.listForOrder()` is awaited in `usePickSession.startPicking()` and its result is discarded. Every screen from `OrderReceived` → `OrderComplete` renders `ORD-2048` / 5 hard-coded lines regardless of what the backend returns. This is the single largest blocker: it is a frontend wiring gap *and* a backend contract gap (the backend cannot currently return the shape the screens need).
3. **Item scanning does not advance server-side state.** The scanner posts to `POST /scanned-items` (a barcode audit log). The endpoint that actually mutates `HHDItem.status` — `POST /items/scan` — is never called. Pick progress is therefore purely client-side and is lost on app restart.
4. **`HHDItem` and `HHDOrder` are missing most of the fields the UI displays** — crate id, pack size, MRP, expiry, bin, unit-vs-line counts, SLA, recommended bag, target rack/rider. This is a schema gap, not just a serialisation gap.
5. **Email login has no backend at all.** `LoginScreen` offers a PHONE / EMAIL segmented control and `authApi` sends `email` in the body; `hhd.auth.controller.ts` reads only `mobile`/`mobileNumber` and ignores `email` entirely. Choosing EMAIL produces a 400.
6. **Two known backend defects will break the happy path in production:**
   - `parseBagQR()` derives `bagId` from only the first two dash segments, so `BAG-25-M-4471` becomes `BAG-25`. Because `bagId` is `unique`, **the second 25 L bag ever scanned returns 409**.
   - `getDashboard()` looks for active orders with `status: { $in: ['assigned','picking'] }`, but `'assigned'` is not a member of `ORDER_STATUS`, so that branch is dead.
7. **Authorization is weak across the module.** `authorize()` is applied only to the admin link route. Ownership (`userId`) is not checked on `GET /orders/:orderId` (explicit fallback to any user's order), `GET|PUT /bags/:bagId`, `PUT /items/:itemId*`, `PUT /photos/:photoId/verify`, or `PUT /orders/assignorders/:orderId/status`.
8. **No request validation layer.** The repo has `middleware/validate.middleware.ts` and per-module `*.validation.ts` files; the `hhd` module uses **neither**. All validation is ad-hoc `if (!x)` inside controllers.
9. **No realtime channel exists.** The frontend's `socketService` is configured for `WS_PATH: '/hhd-socket.io'`, but `src/server.ts` creates a bare `http.createServer(app)` with no Socket.IO server. The frontend implementation is currently a no-op stub, so this is *not* a blocker today — it is required only when auto-assignment goes live.

**Verdict:** reuse the `hhd` module. Do not build a new one. The work is ~2 new endpoints, ~14 contract/logic modifications, and 5 schema extensions.

---

## Existing APIs That Can Be Reused

Endpoints that already satisfy the frontend as written, with no change required.

| Endpoint | Frontend caller | Why it is compatible |
|---|---|---|
| `POST /api/v1/hhd/auth/send-otp` | `authApi.sendOtp` (phone path only) | Accepts `{ mobile }`, normalises to the last 10 digits, stores a 4-digit OTP in `hhd_otps` with TTL. Frontend sends `mobile` and ignores the response body beyond success. |
| `POST /api/v1/hhd/auth/verify-otp` | `authApi.verifyOtp` (phone path only) | Returns `data: { token, user }`; the client unwraps the `{success,data}` envelope so `res.token` / `res.user` resolve correctly. 4-digit OTP matches `authSlice`'s 4-box keypad. Auto-creates the `HHDUser` on first login. |
| `POST /api/v1/hhd/auth/logout` | `authApi.logout` | Stateless 200; frontend clears local storage itself. |
| `GET /api/v1/hhd/auth/me` | `authApi.me` (defined, not currently invoked) | Returns the full `HHDUser`; `mapBackendUser` reads `mobile`, `name`, `role`, `warehouse`, `deviceId` — all present. |
| `POST /api/v1/hhd/users/heartbeat` | `deviceApi.heartbeat` (30 s interval, `AppInit.tsx`) | Accepts an empty body, touches `HHDUser.lastLogin` and `PickerUser.lastSeenAt`, returns `{ lastSeenAt, linked, hsdDeviceOnline }`. Frontend discards the body. |
| `POST /api/v1/hhd/users/heartbeat` (with body) | `userApi.heartbeat({deviceId, batteryLevel})` (defined, not invoked) | Both optional fields are already handled; `batteryLevel` is persisted to `PickerUser`. |
| `PUT /api/v1/hhd/users/profile` | `userApi.updateProfile` (defined, not invoked) | Accepts exactly the 5 fields the frontend sends (`name`, `email`, `warehouse`, `mobile`, `deviceId`). |
| `GET /api/v1/hhd/users/employment` | `userApi.getEmployment` (defined, not invoked) | Frontend types the payload as an open `Record<string, unknown>`; the controller returns `PickerUser.employment` or `{}`. |
| `GET /api/v1/hhd/users/contract` | `userApi.getContract` (defined, not invoked) | Same open-record contract. |
| `GET /api/v1/hhd/users/linked-picker-profile` | `userApi.getLinkedPickerProfile` (defined, not invoked) | Returns `{ linked, picker }` — an exact match for the `LinkedPickerProfile` interface, including the `linked:false, picker:null` empty case. |
| `PUT /api/v1/hhd/bags/:bagId` | `bagApi.update` (defined, not invoked) | Accepts `{ status, photoUrl }`; `BAG_STATUS` covers the values the app would send. |

> **Note on "defined, not invoked":** several `services/api/*` methods exist in the frontend but no screen or hook calls them yet (`authApi.me`, `orderApi.pending`, `bagApi.update`, `itemApi.substitutes`, `deviceApi.current`, and four of the five `userApi` methods). They are documented because they are part of the shipped frontend service layer and will be wired up as the screens are connected — but they are **not** evidence of a live requirement today.

---

## APIs That Need Modification

### 1. `POST /auth/send-otp` and `POST /auth/verify-otp` — email login unsupported — `MODIFY`

`LoginScreen.tsx` renders a `SegmentedControl` with `📱 PHONE` / `✉ EMAIL`; `authSlice.method` drives it; `authApi` puts `email` in both request bodies. The controller destructures only `{ mobile, mobileNumber }` / `{ mobile, mobileNumber, otp, enteredOTP, deviceId }`. With `method: 'email'` the request body has `mobile: ""`, so the backend returns `400 "Please provide a mobile number"`. `HHDUser` already has an `email` field and `services/email.service.ts` exists at platform level.

**Required:** accept `email` as an alternative identity on both endpoints; look up / create `HHDUser` by email; key the `hhd_otps` record on a generic `identifier` rather than `mobile`.

### 2. `POST /auth/verify-otp` — response omits `deviceId` — `MODIFY`

`authApi.mapBackendUser()` reads `user.deviceId` to populate `Operator.deviceId`, which `OperatorCard` renders on the Home screen. The verify response projects only `id, mobile, name, role, email, warehouse` — `deviceId` is set on the user document in the same handler but not returned, so the operator card shows `N/A` until the dashboard call lands.

**Required:** add `deviceId` (and ideally `isActive`, `lastLogin`) to the `verify-otp` user projection.

### 3. `GET /users/profile` — `_id` vs `id` — `MODIFY`

`UserProfile` (frontend) declares `id: string`. The controller returns the raw lean `HHDUser`, i.e. `_id`. `useProfile` does not read `id` today, so nothing visibly breaks — but the declared contract is wrong and will break the moment the id is used.

**Required:** serialise `_id` → `id` (a shared `toClient()` mapper for the whole module is the clean fix, since `/auth/me`, `/orders/*`, `/items/*`, `/bags/*`, `/racks/*` and `/photos/*` all leak `_id`, `__v`, `createdAt`, `updatedAt`).

### 4. `GET /devices/current` — wrong shape — `MODIFY`

Frontend `DeviceInfo` = `{ deviceId, darkstore, shift }`. Backend returns `{ deviceId: string|null, deviceAssigned: boolean }`. `darkstore` and `shift` are not returned by any endpoint (the dashboard hard-codes shift; `HHDUser.warehouse` is the closest thing to a darkstore).

**Required:** return `{ deviceId, deviceAssigned, darkstore, shift: { startTime, endTime } }`, sourcing `darkstore` from `HHDUser.warehouse` / `PickerUser` and `shift` from real roster data (see Data Gaps).

### 5. `GET /orders/status/:status` — response shape ≠ `HsdOrder` — `MODIFY`

`orderApi.pending()` is typed `Promise<HsdOrder[]>`. `HsdOrder` requires `id, assignedAt, priority, units, lines, zone, slaLabel, recommendedBag, status, bag{code,size}, rack{code,slot,rider}`. `HHDOrder` provides `orderId, zone, priority, status, itemCount, targetTime, pickTime, bagId, rackLocation, riderName, riderId, startedAt, completedAt`. Missing or mismatched: `id`↔`orderId`, `assignedAt`, `units` vs `lines` (only one `itemCount`), `slaLabel`, `recommendedBag`, nested `bag` and `rack` objects.

**Required:** a view-model projection for the device (see `GET /orders/current` under New APIs — the cleaner solution is a dedicated endpoint rather than reshaping the generic list).

### 6. `PUT /orders/:orderId/status` — no state machine, no assignment, no ownership repair — `MODIFY` + `BACKEND LOGIC`

Called three ways by the frontend: `accept()` → `received`, `startPicking()` → `picking`, and (indirectly) the scan runner's local transitions. Issues:

- The handler queries `HHDOrder.findOne({ orderId, userId })`. Because no endpoint assigns an order to the logged-in picker, a freshly-created order belonging to nobody returns **404** for every device. The frontend swallows this (`catch {}`), which is why the flow *appears* to work against mock state.
- Any string is accepted for `status`; there is no transition guard (`picking` → `received` is allowed, `completed` can be set before any item is scanned).
- `ORDER_STATUS` includes `photo_verified`, `rack_assigned` and `handed_off`, but the frontend's `HsdOrderStatus` union is `pending | received | bag_scanned | picking | completed` only. The three extra backend states are unreachable from the app.

**Required:** enforce a transition table, return `409` on an illegal transition, and check ownership explicitly with a distinct `403`.

### 7. `PUT /orders/assignorders/:orderId/status` — wrong data store, no ownership check — `MODIFY`

`orderApi.completePick()` (the "CONFIRM → BAG PHOTO" button) writes to the raw `assignorders` collection via `mongoose.connection.collection('assignorders')`, while every other step of the same flow writes to `hhd_orders`. The two stores are never reconciled. The handler also performs **no `userId` filter at all** — any authenticated picker can complete any order id in the system.

**Required:** decide on one source of truth for the device pick flow (recommendation: `hhd_orders`, with `assignorders` synchronised by an event listener), and add an ownership check.

### 8. `GET /items/order/:orderId` — field mapping to `PickItem` — `MODIFY` + `DATA GAP`

`PickItem` = `{ id, name, crate, gram, mrp, expiry, bin, qty, status }`. `HHDItem` = `{ _id, orderId, itemCode, name, quantity, category, status, substituteItemCode, scannedAt, location, notes }`.

| Frontend field | Backend source | Verdict |
|---|---|---|
| `id` | `_id` | rename |
| `name` | `name` | OK |
| `crate` | — | **missing** (UI: `CRATE {item.crate}` on ActivePick; also used as the scanned barcode) |
| `gram` | — | **missing** (UI: `"500 ml"`, OrderOverview meta line) |
| `mrp` | — | **missing** (UI: `"₹34"`) |
| `expiry` | — | **missing** (UI: `"12 Sep"`) |
| `bin` | `location` | rename |
| `qty` | `quantity` | rename |
| `status` | `status` | enum superset — see below |

`HsdItemStatus` = `pending | scanned | not_found | substituted | completed`. `ITEM_STATUS` adds `found`; `ITEM_STATUS_EXTENDED` (written by `reportIssue`) adds `picked, short, on_hold, reassigned`. A `reportIssue` call sets `HHDItem.status` to `short`/`reassigned`, which the frontend cannot render.

### 9. `POST /scanned-items` — audit log only — `MODIFY` + `BACKEND LOGIC`

`scanRunner.registerItemScan()` posts `{ barcodeData: item.crate, orderId, deviceId }`. `createScannedItem` inserts into `hhd_scanned_items` and returns the row. It does **not**: validate the barcode against the order's pick list, reject a duplicate scan, decrement remaining quantity, or update `HHDItem.status`.

Critically, the frontend's own feedback overlay already distinguishes `success` / `duplicate` / `reject` outcomes — those are currently produced only by the simulator panel, never by the server. The `reject` copy literally reads *"Rejected by server"*.

**Required:** either (a) point the scanner at `POST /items/scan` and extend that handler, or (b) make `POST /scanned-items` return a resolution verdict. Option (a) is cleaner — see the API contract.

### 10. `POST /items/scan` — exists but is not usable as-is — `MODIFY`

Takes `{ orderId, itemCode }`, sets `status = scanned` and `scannedAt`. Problems for this frontend: it ignores `quantity` (a 2-unit line is marked complete after 1 scan), has no duplicate detection, does not return remaining-unit counters, and does not transition the parent order to `picking`.

### 11. `PUT /items/:itemId/not-found` — id type + stubbed side effects — `MODIFY` + `BACKEND LOGIC`

`scanRunner.notFound()` calls `itemApi.markNotFound(item.id)`. With mock data `item.id` is `"itm-1"`, which is not a valid ObjectId → Mongoose `CastError` → `400 "Invalid value provided"`. Once items come from the API this resolves itself *only if* `id` is the serialised `_id` (see gap 8).

The response `meta` block is hard-coded: `refundFlagged: false, inventoryAdjusted: false, catalogSyncEmitted: false`. No refund is raised, no inventory is adjusted, and no catalog event is emitted — the fields advertise behaviour that does not exist.

### 12. `GET /items/substitutes` — stub — `BACKEND LOGIC`

The controller's own comment says *"Stub: return empty list until substitution service is wired in"*. It always returns `[]`. `selectCompletionItems` labels the last line *"Substitute suggested"* and `markItemNotFound` accepts a `substituteSku`, so the UI is built for substitutions that the backend cannot supply.

### 13. `POST /bags/scan` — `bagId` parsing defect + response shape — `MODIFY` (defect: **P0**)

```
parseBagQR('BAG-25-M-4471')
  → parts = ['BAG','25','M','4471']
  → bagId = 'BAG-25'             // only parts[0] + parts[1]
  → size  = 'M', code = '4471'   // `code` is computed and then discarded
```

`HHDBag.bagId` is `unique: true`. The first 25 L bag inserts `BAG-25`; **every subsequent 25 L bag returns `409 CONFLICT`** with *"Bag BAG-25 has already been scanned for order …"*. The same collision applies to every bag family.

Response shape also mismatches: frontend `Bag` = `{ code, size }` where `size` is a human label (`"25L Medium"`); backend returns the full `HHDBag` with `bagId` and `size: "M"`.

**Required:** use the full QR string as the bag identity, keep the parsed size as a separate field, add a human-readable `sizeLabel`, and return `{ code, size, sizeLabel, status, orderId }`.

### 14. `POST /racks/scan` — response shape + it silently completes the order — `MODIFY`

Frontend `Rack` = `{ code, slot, rider }`. Backend returns the full `HHDRack` (`rackCode`, `rackIdentifier`, `slotNumber`, `location`, `zone`, `isAvailable`, `currentOrderId`, `riderName`, `riderId`, `assignedAt`). `slot` (`"D1·S3"`) is not returned in any form.

More importantly, `scanRack` does far more than assign a rack: it sets the order to `completed`, computes `pickTime`, copies the order into `hhd_completed_orders`, and **hard-deletes it from `hhd_orders`**. The frontend, meanwhile, treats the rack scan as a UI step and separately called `completePick` two screens earlier. The result is two different completion paths writing to two different collections.

The auto-created rack path also derives `zone` as `"Zone " + rackIdentifier[0]` — for `Rack-D1-Slot3` that gives `"Zone D"`, which is coincidentally valid; for `Rack-12-Slot3` it produces `"Zone 1"`, which is not in the `ZONE` enum.

### 15. `POST /photos` — multipart vs JSON — `MODIFY` (**P0**)

The route is `photoRouter.post('/', upload.single('photo'), uploadPhoto)` — Multer disk storage, `image/*` only, 10 MB cap — and the controller returns `400 "Please upload a photo"` when `req.file` is absent.

`photoApi.upload()` sends **`application/json`** with `{ uri?, bagId, orderId }` through `apiClient.post`. It never sends a file (`PhotoScreen` has no camera integration — `capturePhoto()` only flips `pick.photoTaken` to `true`; the frontend's own comment says *"Real impl would send multipart/form-data"*). Every upload therefore returns 400, silently swallowed by `.catch(() => {})`.

Return shape also mismatches: `photoApi.upload` is typed `Promise<{id: string}>`; the controller returns the `HHDPhoto` document with `_id`. So in `usePickSession.verifyPhoto()`, `const {id} = await photoApi.upload(...)` yields `undefined`, and `photoApi.verify(undefined)` calls `PUT /photos/undefined/verify` → CastError → 400.

**Required:** the frontend must add real capture + multipart upload (out of scope for this document), and the backend must return `{ id, url, verified }`. Optionally accept a base64 `dataUrl` body as a fallback for devices without a file-system path.

### 16. `PUT /photos/:photoId/verify` — no ownership, no rejection path — `MODIFY`

Marks any photo id verified for any authenticated user. `PHOTO_STATUS` defines `pending | verified | rejected`, but `HHDPhoto` stores only a boolean `verified` — the `rejected` state is unrepresentable.

### 17. `GET /dashboard` — contract matches, data is synthetic — `BACKEND LOGIC`

This is the one endpoint whose JSON shape is an exact match for the frontend interface (`DashboardData`), field for field. The problem is the values:

| Field | Backend behaviour | Frontend usage |
|---|---|---|
| `statistics.accuracyPercent` | **hard-coded `100`** | `OperatorCard` "accuracy" tile |
| `statistics.todayCompleted` | real (counts `hhd_completed_orders` today) | ✔ |
| `statistics.averagePickTimeSeconds` | real | ✔ |
| `statistics.slaCompliance` | real, but counts orders with no `targetTime` as compliant | not rendered today |
| `goals.dailyTarget/shiftTarget/type` | **hard-coded 50 / 25 / "orders"** | not rendered today |
| `shift.*` | **hard-coded 09:00–17:00, break 12:00–12:30** | `HomeScreen` renders `"09:00 — 17:00"` |
| `status.current` | queries `status ∈ ['assigned','picking']`; **`'assigned'` is not in `ORDER_STATUS`** — dead branch | not rendered today |
| `status.assignmentMode` / `connectionStatus` | **hard-coded `'auto'` / `'online'`** | not rendered today |
| `notifications` | **hard-coded `[]`** | not rendered today |

### 18. Envelope inconsistency across the whole `hhd` module — `MODIFY` (P2)

Every other module uses `ResponseFormatter` and returns `{ success, message, data, error, pagination, timestamp }`. The `hhd` controllers hand-roll `res.status(200).json({ success: true, count, total, page, pages, data })`. Because the object already carries `success`, `apiEnvelopeMiddleware` passes it through untouched — so list metadata sits as **siblings of `data`, not inside `pagination`**.

The frontend's `client.ts` unwraps `data` when `success === true`, so it works — but `count/total/page/pages` are unreachable to any caller that uses the standard envelope typings.

---

## New APIs Required

### N1. `GET /api/v1/hhd/tasks` — **P1**

`useTasks()` calls `taskApi.list()` on mount of the Tasks tab. There is **no `/tasks` router** in `hhd.routes.ts`. The request 404s, `useTasks` catches, sets `status: 'error'`, and — because `tasks` is initialised to `mockTasks` and is therefore non-empty — the error state is never shown and four mock rows render as if they were real.

The `HHDTask` model already exists and is already populated in production by `POST /pick/report-issue` (which creates *"Bin Audit Required"* / *"Bin Correction Required"* tasks). Those tasks are currently write-only — nothing can read them back.

### N2. `PUT /api/v1/hhd/tasks/:taskId` — **P1**

`useTasks().toggle()` optimistically flips `done` locally then calls `taskApi.update(id, {done})`. No route exists. Note the enum mismatch: the frontend `Task` model is boolean `done`; `TASK_STATUS` is `pending | in_progress | completed | cancelled`.

### N3. `GET /api/v1/hhd/orders/current` — **P0**

The frontend has no way to load the order it is picking. `HomeScreen.viewPending()` calls `accept()` on the *mock* order id and navigates. There is no endpoint that returns "the order assigned to me, in the shape the screens render". This is the endpoint that makes the entire pick flow real. Deriving it by reshaping `GET /orders/status/pending` is possible but couples the device view model to a generic list; a dedicated endpoint is cleaner and lets the backend fold in bag recommendation, SLA and target rack in one round trip.

### N4. `GET /api/v1/hhd/orders/:orderId/summary` — **P2**

`OrderCompleteScreen` renders three stat tiles — `PICK TIME` (`"2m 18s"`), `RACK` (`"D1·S3"`), `VS TARGET` (`"−22s"`) — sourced entirely from `mock/order.ts:mockCompleteStats`. `HHDCompletedOrder` stores `pickTime`, `targetTime`, `rackLocation`, `startedAt` and `completedAt`, so every input exists; only the read endpoint is missing.

### N5. Socket.IO namespace `/hhd-socket.io` — **P3**

`config.WS_URL` / `config.WS_PATH` are set and `socketService.connect(token)` is called on both login and session rehydration. The implementation is an explicit no-op stub (its comment names the expected event `assignorder:assigned`). `src/server.ts` runs `http.createServer(app)` with no Socket.IO attached. Not blocking today — required only when auto-assignment must push orders to idle devices instead of the app polling.

### N6. `POST /api/v1/hhd/auth/refresh` — **P2**

`SessionExpiredModal` and `deviceSlice.sessionExpired` exist for expiry handling, and `useAuth.forceSignOut()` deliberately preserves pick progress while dropping credentials. There is no refresh endpoint — `JWT_EXPIRE` defaults to `7d` and expiry means a full re-OTP mid-shift. (Frontend side note: `client.ts` throws on 401 but nothing dispatches `expireSession`, so the modal is currently only reachable from the simulator.)

### N7. `POST /api/v1/hhd/sync/batch` — **P3 / optional**

`deviceSlice` tracks `pendingSync`, `syncing`, `syncFailed`; `scanRunner` increments `pendingSync` when `device.network === 'offline'`; `OfflineBanner` and `SyncFailedToast` render it. But `useDeviceStatus.syncNow()` is a **1500 ms `setTimeout` that clears the counter** — nothing is queued to disk and nothing is replayed. There is no real offline queue to flush, so this endpoint is only required if offline picking becomes a genuine requirement. Documented so it is not mistaken for existing behaviour.

---

## Backend Logic Gaps

APIs that exist but whose business logic cannot support the frontend.

| # | Gap | Location | Impact | Priority |
|---|---|---|---|---|
| L1 | **No order assignment.** Nothing sets `HHDOrder.userId` to the logged-in picker except `POST /orders` (create). Every `findOne({orderId, userId})` therefore 404s for orders created by any other path. | `hhd.order.controller.ts` | Pick flow cannot start against real data | P0 |
| L2 | **Bag id collision** — `parseBagQR` truncates to `BAG-25`, and `bagId` is unique. Second bag of any size → 409. | `hhd.bag.controller.ts:8` | Blocks bag scan in production | P0 |
| L3 | **Scans do not mutate pick state.** `POST /scanned-items` only logs; `POST /items/scan` is never called and ignores `quantity`. | `hhd.scanneditem.controller.ts`, `hhd.item.controller.ts` | Progress lost on restart; no server-side truth | P0 |
| L4 | **No scan verdict.** No duplicate detection, no "not in this order" rejection. The UI's `duplicate` / `reject` overlays are simulator-only. | `hhd.scanneditem.controller.ts` | Mis-picks not caught | P1 |
| L5 | **No order state machine.** Any status accepted in any order. | `hhd.order.controller.ts:105` | Corrupt order lifecycle | P1 |
| L6 | **Two completion paths.** `PUT /orders/assignorders/:id/status` writes `assignorders`; `POST /racks/scan` completes `hhd_orders` and hard-deletes the row. Never reconciled. | `hhd.order.controller.ts:200`, `hhd.rack.controller.ts:38` | Divergent order state | P1 |
| L7 | **`accuracyPercent` hard-coded to 100.** No mis-pick / rescan / substitution counters are recorded anywhere, so it cannot be computed from current data. | `hhd.dashboard.controller.ts:120` | Home screen shows a fabricated metric | P1 |
| L8 | **Dead `status.current` branch** — `$in: ['assigned','picking']`; `'assigned'` ∉ `ORDER_STATUS`. | `hhd.dashboard.controller.ts:96` | `status` is `'waiting'` even mid-pick | P2 |
| L9 | **Shift and goals hard-coded** (09:00–17:00, 50/25 orders). No roster or target data model exists. | `hhd.dashboard.controller.ts:106` | Home screen shift is fiction | P2 |
| L10 | **Substitution service is a stub** — always `[]`. | `hhd.item.controller.ts:50` | "Substitute suggested" UI is unbacked | P2 |
| L11 | **`markItemNotFound` side effects are fake** — `refundFlagged`, `inventoryAdjusted`, `catalogSyncEmitted` always `false`; nothing is emitted on `eventBus`. | `hhd.item.controller.ts:70` | No refund/inventory correction | P2 |
| L12 | **SLA compliance counts unmeasurable orders as compliant** (`if (!order.targetTime …) slaCompliantOrders++`). | `hhd.dashboard.controller.ts:65` | Inflated metric | P3 |
| L13 | **Rack zone derivation is unsafe** — `"Zone " + rackIdentifier[0]` can produce values outside the `ZONE` enum, failing the save on numeric rack ids. | `hhd.rack.controller.ts:56` | 422 on some rack QRs | P2 |
| L14 | **OTP echoed in the response** whenever `NODE_ENV !== 'production'` (`...(isDev && { otp })`). | `hhd.auth.controller.ts:60` | Auth bypass in any non-prod env | P1 |
| L15 | **No OTP attempt throttling or lockout.** `admin-login-lockout.ts` exists for admins; the HHD module has none — only the global `/api/v1` IP rate limit. | `hhd.auth.controller.ts` | Brute-force on a 4-digit OTP | P1 |
| L16 | **`verifyOTP` fuzzy fallback** — after an exact match fails it re-scans the last 5 OTPs and matches on `parseInt` equality, so `"0123"` matches a stored `"123"`. | `hhd.otp.service.ts:78` | Weakened OTP integrity | P2 |
| L17 | **No photo → order gating.** Nothing requires a verified photo before rack assignment; the sequence is enforced only by frontend navigation. | `hhd.rack.controller.ts` | Handoff without proof | P2 |
| L18 | **`POST /orders` accepts an unvalidated `zone`.** A value outside the `ZONE` enum fails at `save()` → 422 from the generic handler rather than a clear 400. | `hhd.order.controller.ts:56` | Poor error contract | P3 |

---

## Database / Model Gaps

| # | Model | Missing / mismatched | Needed by | Class | Priority |
|---|---|---|---|---|---|
| D1 | `HHDItem` | `crate` (crate/tote id) | `ActivePick` → `CRATE {item.crate}`; also the value the scanner submits as `barcodeData` | DATA GAP | P0 |
| D2 | `HHDItem` | `packSize` (→ `gram`, e.g. `"500 ml"`) | `ProductCard`, `OrderOverview` meta line | DATA GAP | P0 |
| D3 | `HHDItem` | `mrp` | `ProductCard`, `OrderOverview` meta line | DATA GAP | P0 |
| D4 | `HHDItem` | `expiryDate` (→ `expiry`, e.g. `"12 Sep"`) | `ProductCard` | DATA GAP | P0 |
| D5 | `HHDItem` | `location` exists but is generic; the UI expects a bin code (`"A3-04"`) and `reportIssue` overwrites it with a bin id | `QtyBinCard` | MODIFY | P1 |
| D6 | `HHDItem` | `scannedQuantity` — only a terminal `status` exists, so partial progress on a multi-unit line (`qty: 2`) cannot be persisted | `pickSlice.scannedCount`, `selectQtyLabel` | DATA GAP | P0 |
| D7 | `HHDOrder` | `itemCount` is a single number; the UI shows **both** `lines` (5) and `units` (6) | `OrderAssignedCard`, `OrderOverview` header, `Completion` subtitle | DATA GAP | P0 |
| D8 | `HHDOrder` | `assignedAt` (UI: `"12:41 PM"`). `createdAt` ≠ assignment time once assignment exists. | `OrderAssignedCard` | DATA GAP | P1 |
| D9 | `HHDOrder` | `slaDueAt` (UI derives `"8 min left"`). Only `targetTime` (minutes, no anchor) exists. | `OrderAssignedCard` | DATA GAP | P1 |
| D10 | `HHDOrder` | `recommendedBagSize` (UI: `"25L Medium 🟢"`) | `OrderAssignedCard`, `BagScan` copy | DATA GAP | P1 |
| D11 | `HHDOrder` | target rack + rider **before** the scan. `rackLocation`/`riderName` are only written *after* `POST /racks/scan`, yet `RackScanScreen` displays `📍 {rack.code} ({rack.rider})` as the target. | `RackScan` | DATA GAP | P1 |
| D12 | `HHDOrder` | `priority` enum is `low\|medium\|high\|urgent`; the frontend's mock value is the free string `"normal"` and `OrderAssignedCard` renders it verbatim | `OrderAssignedCard` | MODIFY | P2 |
| D13 | `HHDOrder.zone` | enum `Zone A..D`; the UI renders a composite `"Zone A · Fresh"` (zone + category) | `OrderAssignedCard`, `BagScan` header | MODIFY | P2 |
| D14 | `HHDBag` | `sizeLabel` — parsed `size` is `"M"`, the UI shows `"25L Medium"` | `BagLinkedChip`, scan feedback | DATA GAP | P1 |
| D15 | `HHDBag.bagId` | `unique: true` on a truncated identifier (see L2) | bag scan | MODIFY | P0 |
| D16 | `HHDRack` | `slot` display form (`"D1·S3"`). `slotNumber` and `rackIdentifier` exist; the composite label does not. | `OrderComplete` stat tile | MODIFY | P2 |
| D17 | `HHDPhoto` | boolean `verified` only — `PHOTO_STATUS.REJECTED` is unrepresentable | photo rejection flow | DATA GAP | P3 |
| D18 | `HHDUser` | no `shift` / roster, no `darkstore` (only free-text `warehouse`), no `zone` | `ProfileScreen` rows, `OperatorCard` | DATA GAP | P2 |
| D19 | — | **no accuracy source data** — no counter for mis-scans, rescans, substitutions or short-picks | `accuracyPercent` (L7) | DATA GAP | P1 |
| D20 | `HHDTask` | `description` vs frontend `sub`; `status` enum vs frontend boolean `done`; no `dueDate` rendering | `TaskRow` | MODIFY | P1 |
| D21 | `HHDOrder` / `HHDCompletedOrder` | duplicate schemas kept in sync by hand; the rack scan copies fields one by one and hard-deletes the source, so an aborted copy loses the order | order history | MODIFY | P2 |
| D22 | `assignorders` | accessed as a **raw collection** with no Mongoose model, schema or index guarantees | `orderApi.completePick` | MODIFY | P2 |

---

## Authentication & Authorization Gaps

| # | Gap | Detail | Priority |
|---|---|---|---|
| A1 | **Email login has no backend** | `LoginScreen` offers EMAIL; `sendOTP`/`verifyOTPHandler` read only `mobile`/`mobileNumber`. Returns 400. | P1 |
| A2 | **OTP returned in the response body** | `...(isDev && { otp })` when `NODE_ENV !== 'production'` — any staging/QA deployment leaks the code. | P1 |
| A3 | **No OTP throttle / lockout** | No per-mobile attempt counter, no resend cooldown (`/auth/resend-otp` just re-invokes `sendOTP`). A 4-digit OTP with a 5-minute TTL is brute-forceable under the global IP rate limit alone. | P1 |
| A4 | **`protect()` returns 404, not 401, for a deleted user** | `HHDUser.findById` miss → `AppError('User not found', 404)`. The client cannot distinguish "session dead" from "resource missing", so `SessionExpiredModal` can never trigger correctly. | P1 |
| A5 | **No refresh token** | `JWT_EXPIRE` defaults to `7d`; expiry forces a full re-OTP. No revocation on logout (`logout` only logs). | P2 |
| A6 | **No role enforcement on device routes** | `authorize()` is used **once**, on `/admin/picker-users/:id/link`. A `supervisor` or `admin` token can drive the full picker flow; a `picker` token can reach everything a supervisor can. | P2 |
| A7 | **IDOR: `GET /orders/:orderId`** | Explicit fallback — `if (!order) order = await HHDOrder.findOne({ orderId })` — deliberately drops the `userId` filter. Any picker can read any order and its full item list. | P1 |
| A8 | **IDOR: `PUT /orders/assignorders/:orderId/status`** | No `userId` filter at all. Any picker can complete any order. | P1 |
| A9 | **IDOR: `GET\|PUT /bags/:bagId`** | Looked up by `bagId` only. | P2 |
| A10 | **IDOR: `PUT /items/:itemId`, `PUT /items/:itemId/not-found`** | `findById` with no order-ownership check. | P2 |
| A11 | **IDOR: `PUT /photos/:photoId/verify`** | `findById`, no owner check — and the picker self-verifies their own proof photo with no supervisor step. | P2 |
| A12 | **`GET /scanned-items` accepts an arbitrary `userId` query param** | Any authenticated device can read any other operator's scan history. | P2 |
| A13 | **`HHDUser` auto-creation on first OTP verify** | Anyone who can receive an SMS on a valid 10-digit number becomes an active `picker`. There is no allow-list, no admin approval, and no `isActive` check anywhere in `protect()` — a deactivated user's existing token keeps working. | P1 |
| A14 | **JWT signed with `process.env.JWT_SECRET \|\| ''`** | Falls back to an empty secret if the env var is unset, in both `hhd.models.ts:getSignedJwtToken` and `hhd.auth.middleware.ts`. | P1 |
| A15 | **No device binding** | `deviceId` is accepted from the client on verify and heartbeat and is never validated against `PickerDevice`. A token works from any device. | P3 |

---

## Validation Gaps

The repo has a validation layer (`middleware/validate.middleware.ts`, plus `*.validation.ts` per module). **The `hhd` module imports neither.** All 28 handlers validate inline or not at all.

| # | Endpoint | Gap | Priority |
|---|---|---|---|
| V1 | all | No schema validation middleware; no `validate(...)` on any hhd route | P1 |
| V2 | `POST /auth/send-otp` | Accepts any 10 digits; `HHDUser.mobile` requires `^[6-9]\d{9}$`, so a `1`–`5` prefix passes OTP send and then **fails at user creation on verify** → 422 with a raw Mongoose message. | P1 |
| V3 | `POST /auth/verify-otp` | `deviceId` unvalidated (any string, any length). | P3 |
| V4 | `POST /orders` | `zone` not checked against `ZONE`; `itemCount` not checked (`min: 1` only at save); `items[]` inserted with `insertMany` and **no per-item validation** — arbitrary keys land in `hhd_items`. | P1 |
| V5 | `PUT /orders/:orderId/status` | `status` accepted as any string and cast (`as typeof order.status`); only Mongoose enum validation at save. No transition guard. | P1 |
| V6 | `PUT /orders/assignorders/:orderId/status` | `status` only checked for truthiness — any string is written to the raw collection with no enum at all. | P1 |
| V7 | `PUT /items/:itemId`, `/not-found` | `itemId` not checked as an ObjectId → `CastError` → generic `400 "Invalid value provided"`. `notes` has no length cap. | P2 |
| V8 | `POST /scanned-items` | `barcodeType` defaults to `'other'` on any unknown value; `metadata` is `Schema.Types.Mixed` with no size cap — unbounded client-controlled storage. | P2 |
| V9 | `POST /bags/scan` | Format check is `parts.length >= 2` — `"A-B"` is accepted as a valid bag QR. | P1 |
| V10 | `POST /racks/scan` | Regex is strict (good), but `pickTime` is unvalidated (a negative or absurd number is written straight to the order). | P2 |
| V11 | `POST /photos` | Only `image/*` MIME (client-supplied) and a 10 MB cap; no magic-byte check, no dimension limits, files written to a local disk path from `UPLOAD_DIR` rather than S3 (`services/s3.service.ts` exists and is unused here). | P1 |
| V12 | `POST /users/heartbeat` | `batteryLevel` has no `0–100` range check; `deviceId` unbounded. | P3 |
| V13 | `GET /scanned-items` | `startDate`/`endDate` passed to `new Date()` with no parse check → `Invalid Date` silently produces an empty result; `limit` has no ceiling (`limit=100000` is accepted). | P2 |
| V14 | `POST /pick/report-issue` | `issueType` **is** validated against the enum (good); `binId`, `sku` and `notes` are not sanitised or length-capped. | P3 |

---

## Request / Response Mismatches (consolidated)

| Frontend expects | Backend returns | Endpoint |
|---|---|---|
| `UserProfile.id` | `_id` | `GET /users/profile`, `GET /auth/me` |
| `Operator.deviceId` from verify | not projected | `POST /auth/verify-otp` |
| `DeviceInfo {deviceId, darkstore, shift}` | `{deviceId, deviceAssigned}` | `GET /devices/current` |
| `HsdOrder {id, assignedAt, units, lines, slaLabel, recommendedBag, bag{}, rack{}}` | `HHDOrder {orderId, itemCount, targetTime, bagId, rackLocation, riderName}` | `GET /orders/status/:status` |
| `PickItem {id, crate, gram, mrp, expiry, bin, qty}` | `HHDItem {_id, itemCode, quantity, location}` (no crate/gram/mrp/expiry) | `GET /items/order/:orderId` |
| `Bag {code, size:"25L Medium"}` | `HHDBag {bagId:"BAG-25", size:"M"}` | `POST /bags/scan` |
| `Rack {code, slot:"D1·S3", rider}` | `HHDRack {rackCode, slotNumber, riderName}` | `POST /racks/scan` |
| `{id: string}` from photo upload | `HHDPhoto` with `_id` | `POST /photos` |
| `application/json` body | `multipart/form-data` with field `photo` | `POST /photos` |
| `Task {id, title, sub, done}` | *(endpoint does not exist)*; `HHDTask {_id, title, description, status}` | `GET /tasks` |
| `{accepted: true}` | full `HHDScannedItem` | `POST /scanned-items` |
| `{status: 'not_found'}` | `{data: HHDItem, meta: {...}}` | `PUT /items/:itemId/not-found` |
| `{ok: true}` | full `HHDBag` | `PUT /bags/:bagId` |
| `{verified: true}` | full `HHDPhoto` | `PUT /photos/:photoId/verify` |

> The looser return-shape mismatches (`{ok:true}` vs a document) are harmless — the frontend discards those bodies. They are listed for contract accuracy, not as defects.

---

## Pagination / Search / Filter / Sort Support

| Capability | Frontend need | Backend state | Result |
|---|---|---|---|
| Pagination — orders | none (single active order) | `GET /orders` supports `page`/`limit`; `GET /orders/status/:status` and `/orders/completed` do not | `OK` today; add pagination to the status routes before any history screen |
| Pagination — tasks | none today (short list, unbounded `FlatList`) | endpoint missing | `NEW API` — include `page`/`limit` from day one |
| Pagination — scanned items | none | `GET /scanned-items` supports `page`/`limit` with **no max `limit`** | `MODIFY` — cap `limit` at 100 |
| Pagination envelope | none | `count/total/page/pages` returned as siblings of `data` instead of the platform `pagination` object | `MODIFY` (P2) |
| Search | **none** — no search input exists on any screen | n/a | `OK` |
| Filter | `GET /items/order/:orderId?status=` supported but the frontend never sends it | supported | `OK` |
| Sort | none — every list is fixed-order (`items` by `createdAt: 1`, orders by `createdAt: -1`) | fixed | `OK` |

---

## Status / Enum Support

| Enum | Frontend | Backend | Result |
|---|---|---|---|
| Order status | `pending, received, bag_scanned, picking, completed` | `+ photo_verified, rack_assigned, handed_off` | `MODIFY` — backend superset; the three extra states are never produced by the device flow and never rendered. Either drop them or map them into the frontend union. |
| Item status | `pending, scanned, not_found, substituted, completed` | `ITEM_STATUS` adds `found`; `ITEM_STATUS_EXTENDED` (written by `reportIssue`) adds `picked, short, on_hold, reassigned` | `MODIFY` — **`reportIssue` writes `short`/`reassigned` into `HHDItem.status`, values the frontend cannot render.** |
| Bag status | not modelled (frontend `Bag` has no status) | `scanned, in_use, photo_taken, completed` | `OK` |
| Task status | boolean `done` | `pending, in_progress, completed, cancelled` | `MODIFY` — map `completed → done:true`, everything else `false`; `in_progress`/`cancelled` are lossy. |
| Order priority | free string (`"normal"` in mock) | `low, medium, high, urgent` | `MODIFY` — `"normal"` is not a backend value. |
| Zone | free string (`"Zone A · Fresh"`) | `Zone A..Zone D` | `MODIFY` |
| Photo status | boolean `photoTaken` (client-side) | boolean `verified`; `PHOTO_STATUS` enum defined but unused | `MODIFY` |
| Scan feedback kind | `success, error, duplicate, reject, queued` | **no server-side equivalent** | `BACKEND LOGIC` — the scan endpoint must return a verdict (see L4). |
| Barcode type | not sent | `qr, ean13, ean8, code128, code39, upc, other` | `OK` (defaults to `other`) |
| Pick issue type | **not used by the frontend** — no screen calls `POST /pick/report-issue` | `ITEM_DAMAGED, ITEM_MISSING, ITEM_EXPIRED, WRONG_ITEM` | `OK` — backend capability with no frontend consumer yet |

---

## Date / Time Requirements

| Field | Frontend renders | Backend provides | Action |
|---|---|---|---|
| `order.assignedAt` | `"12:41 PM"` — a **pre-formatted display string** | `createdAt` ISO date | Return ISO; format in the frontend. `src/utils/dateUtils.ts` exists for this. |
| `order.slaLabel` | `"8 min left"` — a **derived countdown string** | `targetTime` (minutes, no anchor) | Add `slaDueAt` (ISO) and derive the label client-side so it stays live. |
| `shift` | `"09:00 — 17:00"` | hard-coded strings in the dashboard | Return real roster times; keep `HH:mm` strings or move to ISO. |
| `avgTime` | `"2m 41s avg"` | `averagePickTimeSeconds` (number) | `OK` — `dashboardApi.formatStats()` already formats it. |
| `item.expiry` | `"12 Sep"` | **not stored** | Add `expiryDate` (ISO); format client-side. |
| `completeStats.pickTime` | `"2m 18s"` | `pickTime` in **minutes** on the order, **seconds** in the dashboard | Unify on seconds — the mixed units are a live inconsistency (`hhd.rack.controller.ts` writes minutes; `hhd.dashboard.controller.ts` multiplies by 60 to compensate). |
| All timestamps | — | ISO 8601 UTC via Mongoose `timestamps` | `OK` — but no timezone is declared anywhere; the dashboard's `startOfDay` uses **server local time**, which will mis-bucket "today" for a device in a different zone. |

---

## Empty / Null / Default Values

| Case | Frontend behaviour | Backend behaviour | Result |
|---|---|---|---|
| No linked picker | `LinkedPickerProfile {linked:false, picker:null}` | returns exactly that | `OK` |
| No device assigned | not handled (`DeviceInfo.deviceId` is non-nullable) | returns `deviceId: null` | `MODIFY` — make `deviceId` nullable in the frontend type or return `"N/A"` |
| No employment/contract | open `Record` | returns `{}` | `OK` |
| Empty task list | `FlatList` renders nothing; no empty state is wired for Tasks | endpoint missing | `NEW API` — return `data: []`; note the frontend has no Tasks empty state |
| No pending order | `HomeScreen` always shows `"View 1 pending order →"` — **hard-coded count** | `GET /orders/status/pending` would return `[]` | `MODIFY` — frontend must render the real count; backend must supply it |
| `user.name` unset | `mapBackendUser` falls back to `'Operator'`; `useProfile` keeps the previous value | returns `null` | `OK` |
| `user.warehouse` unset | falls back to `'N/A'` | returns `null` | `OK` |
| Zero completed orders | `todayComplete: 0` renders as `0` | `slaCompliance` defaults to **100** when nothing is completed | `MODIFY` — 100 % SLA on zero orders is misleading; return `null` |
| `notifications` | typed `unknown[]`, never rendered | always `[]` | `OK` |
| `nextOrderETA` / `queuePosition` | typed `null` (literally) | always `null` | `OK` |

---

## Error Handling

The frontend's `client.ts` reads:

```
code    = data?.error?.appCode ?? data?.code ?? 'http_error'
message = data?.message ?? data?.error?.message ?? `Request failed (${status})`
```

`ResponseFormatter.error()` produces `{ success:false, message, error:{ code, appCode, title, message, detail, details } }` — **compatible**. Gaps:

| # | Gap | Priority |
|---|---|---|
| E1 | The hand-rolled 400/500 responses in `hhd.auth.controller.ts` set `error` to a **string** (`error: 'Mobile number is required'`), not an object. `apiEnvelopeMiddleware` re-normalises them, so `appCode` is lost for every auth error — the client falls back to `'http_error'` and cannot branch on the failure reason. | P1 |
| E2 | Session expiry is indistinguishable from a missing resource (see A4 — `protect()` returns 404). | P1 |
| E3 | The frontend retries **once** on `network`/`timeout` for **every** method including POST/PUT — `POST /bags/scan` and `POST /scanned-items` are not idempotent, so a timed-out-but-successful scan double-writes. The platform supports an `Idempotency-Key` header (`picker.idempotency.ts`, allow-listed in CORS) which the `hhd` module does not use. | P1 |
| E4 | The 15 s client timeout vs the 10 s internal OTP-verify race means a slow verify can surface as a client `timeout` **and** then be retried, consuming the OTP. | P2 |
| E5 | No `Retry-After` handling on 429 in the client (the header is CORS-exposed by the server but unused). | P3 |
| E6 | Every scan/order/photo error in `scanRunner` and `usePickSession` is swallowed with `.catch(() => {})`. Server rejections are invisible to the operator — this is why the contract mismatches above are silent today. (Frontend-side, but it is why backend errors must carry a stable `appCode` to be actionable.) | P1 |

---

## Frontend ↔ Backend Compatibility Matrix

| Frontend Feature | Frontend Requirement | Existing Backend | Result | Required Action | Priority |
|---|---|---|---|---|---|
| Login — phone OTP send | `POST /auth/send-otp {mobile}` | `hhd.auth.controller.sendOTP` | `OK` | none | — |
| Login — email OTP | `POST /auth/send-otp {email}` | reads `mobile` only | `MODIFY` | Accept `email` as an identity; key OTP on a generic identifier | P1 |
| Login — OTP verify | `POST /auth/verify-otp {mobile,otp}` → `{token,user}` | `verifyOTPHandler` | `OK` | none | — |
| Login — verify returns device | `user.deviceId` | not projected | `MODIFY` | Add `deviceId` to the user projection | P2 |
| Login — mobile prefix | ≥10 digits accepted client-side | `^[6-9]\d{9}$` enforced only at user save | `MODIFY` | Validate the prefix at send-otp; return 400 not 422 | P1 |
| Login — OTP security | 4-digit code | OTP echoed in non-prod; no lockout; fuzzy `parseInt` match | `BACKEND LOGIC` | Remove the echo, add per-identity throttle + lockout, exact-match only | P1 |
| Session — token storage | `Bearer` from AsyncStorage | `protect()` verifies JWT | `OK` | none | — |
| Session — expiry signal | 401 → `SessionExpiredModal` | returns **404** for a missing user | `MODIFY` | Return 401 + `appCode: SESSION_EXPIRED` | P1 |
| Session — refresh | `forceSignOut` preserves pick state | no refresh endpoint | `NEW API` | `POST /auth/refresh` | P2 |
| Session — deactivated user | — | `protect()` never checks `isActive` | `BACKEND LOGIC` | Reject inactive users | P1 |
| Logout | `POST /auth/logout` | stateless 200 | `OK` | none (add token revocation with N6) | — |
| Home — operator card | name, deviceId, darkstore, shift | `GET /dashboard` + `GET /users/profile` | `MODIFY` | Return real `shift`/`darkstore`; see D18 | P2 |
| Home — today completed | `statistics.todayCompleted` | real count | `OK` | none | — |
| Home — avg pick time | `statistics.averagePickTimeSeconds` | real | `OK` | Unify pickTime units (min vs sec) | P2 |
| Home — accuracy | `statistics.accuracyPercent` | **hard-coded 100** | `BACKEND LOGIC` + `DATA GAP` | Record mis-pick/rescan/substitution counters and compute | P1 |
| Home — pending order count | `"View 1 pending order →"` (hard-coded) | `GET /orders/status/pending` returns a list | `MODIFY` | Frontend must bind the count; backend must return an accurate list | P1 |
| Home — waiting/assigned state | `status.current` | dead `'assigned'` branch | `BACKEND LOGIC` | Use real `ORDER_STATUS` values | P2 |
| Order — load the assigned order | full `HsdOrder` view model | nothing returns this shape | `NEW API` | `GET /orders/current` | **P0** |
| Order — assignment to a picker | order must belong to the device user | only `POST /orders` sets `userId` | `BACKEND LOGIC` | Add assignment (auto or supervisor-driven) | **P0** |
| Order — accept | `PUT /orders/:id/status {received}` | exists; 404s without assignment | `MODIFY` | Depends on assignment; add a transition guard | P0 |
| Order — units vs lines | `units: 6`, `lines: 5` | single `itemCount` | `DATA GAP` | Add `lineCount` + `unitCount` | P0 |
| Order — assigned time | `"12:41 PM"` | `createdAt` only | `DATA GAP` | Add `assignedAt` | P1 |
| Order — SLA label | `"8 min left"` | `targetTime` minutes, no anchor | `DATA GAP` | Add `slaDueAt` ISO | P1 |
| Order — recommended bag | `"25L Medium 🟢"` | not stored | `DATA GAP` | Add `recommendedBagSize` | P1 |
| Order — priority chip | free string `"normal"` | enum `low\|medium\|high\|urgent` | `MODIFY` | Align on the backend enum | P2 |
| Bag scan | `POST /bags/scan {qrCode,orderId}` | exists but **truncates the id → 409 on the 2nd bag** | `MODIFY` (defect) | Use the full QR as identity; add `sizeLabel` | **P0** |
| Bag scan — response | `Bag {code,size}` | full `HHDBag` (`bagId`,`size:"M"`) | `MODIFY` | Return `{code, sizeLabel, size, status}` | P1 |
| Bag — manual entry | `submitManual()` accepts a typed code | — | `MODIFY` | Frontend does **not** call the API on manual entry — the server never learns the bag | P1 |
| Pick list — load items | `PickItem[]` | `HHDItem[]`, 4 UI fields missing | `MODIFY` + `DATA GAP` | Add `crate`,`packSize`,`mrp`,`expiryDate`; map `location→bin`, `quantity→qty`, `_id→id` | **P0** |
| Pick list — never populated | `setItems` never dispatched | n/a | `MODIFY` (frontend) | Wire `itemApi.listForOrder` into `pickSlice` | **P0** |
| Item scan — register | `POST /scanned-items` | audit log only | `BACKEND LOGIC` | Return a verdict and mutate item state (or switch to `POST /items/scan`) | **P0** |
| Item scan — multi-unit lines | `scannedCount` of `qty` | no `scannedQuantity` field | `DATA GAP` | Add `scannedQuantity` to `HHDItem` | P0 |
| Item scan — duplicate detection | `duplicate` overlay | none | `BACKEND LOGIC` | Detect a re-scanned unit | P1 |
| Item scan — wrong-order rejection | `reject` overlay ("Rejected by server") | none | `BACKEND LOGIC` | Reject barcodes not on the pick list | P1 |
| Item — not found | `PUT /items/:itemId/not-found` | exists; id-type mismatch; fake side effects | `MODIFY` + `BACKEND LOGIC` | Accept the serialised id; wire refund/inventory events | P1 |
| Item — substitutes | `GET /items/substitutes` | **stub returning `[]`** | `BACKEND LOGIC` | Implement the substitution service | P2 |
| Completion — item summary | `selectCompletionItems` labels the last row "Substitute suggested" unconditionally | no summary endpoint | `MODIFY` (frontend) + `NEW API` | Derive from real item statuses | P2 |
| Completion — confirm | `PUT /orders/assignorders/:id/status {completed}` | raw collection, **no ownership check** | `MODIFY` | Point at `hhd_orders`; add an ownership check | P1 |
| Photo — capture | camera → file | Multer `upload.single('photo')` | `MODIFY` | Frontend must add capture + multipart; backend should also accept base64 | **P0** |
| Photo — upload contract | JSON `{uri,bagId,orderId}` → `{id}` | multipart → `HHDPhoto` with `_id` | `MODIFY` | Return `{id,url,verified}`; 400 today on every call | **P0** |
| Photo — verify | `PUT /photos/:photoId/verify` | exists; `photoId` is `undefined` today | `MODIFY` | Fix upstream `{id}`; add an ownership check | P1 |
| Photo — storage | — | local disk via `UPLOAD_DIR` | `MODIFY` | Use `services/s3.service.ts` like the rest of the platform | P2 |
| Rack scan | `POST /racks/scan {qrCode,orderId}` | exists; QR format matches | `MODIFY` | Response shape + it also completes/deletes the order | P1 |
| Rack — target before scan | `RackScan` shows `📍 {code} ({rider})` | rack is only known **after** the scan | `DATA GAP` | Return the target rack/rider on `GET /orders/current` | P1 |
| Rack — manual entry | `submitManual()` typed code | — | `MODIFY` | Frontend does not call the API on manual entry | P1 |
| Order complete — stats | `pickTime`, `rack`, `vsTarget` from **mock** | `HHDCompletedOrder` has the inputs | `NEW API` | `GET /orders/:orderId/summary` | P2 |
| Tasks — list | `GET /tasks` | **no route** (model exists) | `NEW API` | Mount a tasks router | P1 |
| Tasks — toggle | `PUT /tasks/:id {done}` | **no route** | `NEW API` | Map `done` ↔ `TASK_STATUS` | P1 |
| Tasks — auto-generated | — | `reportIssue` creates `HHDTask` rows nothing can read | `NEW API` | The same router closes this loop | P1 |
| Profile — identity rows | device / darkstore / shift / role | `GET /users/profile` (`_id`, no shift/darkstore) | `MODIFY` | `_id→id`; add darkstore + shift | P2 |
| Profile — sign out | `POST /auth/logout` | 200 | `OK` | none | — |
| Device — current device | `GET /devices/current` → `{deviceId,darkstore,shift}` | `{deviceId,deviceAssigned}` | `MODIFY` | Extend the payload | P2 |
| Device — heartbeat | `POST /users/heartbeat` every 30 s | exists | `OK` | none | — |
| Device — battery reporting | `deviceSlice.battery` tracked locally; `userApi.heartbeat` supports it but is not called | backend accepts `batteryLevel` | `OK` | Frontend should send it | P3 |
| Offline queue | `pendingSync` counter + banners | no batch sync endpoint | `NEW API` (optional) | Only if offline picking is a real requirement — the frontend currently simulates it | P3 |
| Realtime order push | `socketService` + `/hhd-socket.io` | **no Socket.IO server** | `NEW API` | Attach Socket.IO; emit `assignorder:assigned` | P3 |
| Report pick issue | *(no screen calls it)* | `POST /pick/report-issue` fully implemented | `OK` | Backend capability awaiting a frontend consumer | P3 |
| Response envelope | unwraps `{success,data}` | hand-rolled `{success,count,total,page,pages,data}` | `MODIFY` | Use `ResponseFormatter` across the module | P2 |
| Error codes | branches on `error.appCode` | auth errors send `error` as a **string** — `appCode` lost | `MODIFY` | Use `AppError` consistently in the auth controller | P1 |
| Request validation | — | **no validation middleware on any hhd route** | `MODIFY` | Add `hhd.validation.ts` + `validate()` | P1 |
| Idempotency | client retries POST/PUT once on timeout | `Idempotency-Key` supported platform-wide, unused in hhd | `MODIFY` | Honour `Idempotency-Key` on scan/bag/rack/photo/status writes | P1 |
| Authorization — roles | picker only | `authorize()` used once | `MODIFY` | Enforce `picker`/`supervisor` per route | P2 |
| Authorization — ownership | operator sees only their own work | IDOR on orders, bags, items, photos, scanned-items | `MODIFY` | Add `userId` scoping everywhere | P1 |

---

## Final Backend Implementation Checklist

### P0 — Blocking (the new frontend cannot function against real data)

- [ ] **Extend `HHDItem`**: add `crate`, `packSize`, `mrp`, `expiryDate`, `scannedQuantity`; confirm `location` is the bin code.
- [ ] **Extend `HHDOrder`**: add `lineCount` + `unitCount` (replacing the ambiguous `itemCount`), `assignedAt`, `slaDueAt`, `recommendedBagSize`, `targetRackCode`, `targetRiderName`.
- [ ] **Build `GET /orders/current`** returning the complete device view model (order + bag + target rack + items).
- [ ] **Implement order assignment** — a supervisor or auto-dispatch path that sets `HHDOrder.userId`. Without it every ownership-scoped query 404s.
- [ ] **Fix `parseBagQR`** — use the full QR string as `bagId`; keep the parsed size separately. (Existing `hhd_bags` rows will need a migration/cleanup.)
- [ ] **Make item scanning authoritative** — one endpoint that validates the barcode against the pick list, detects duplicates, increments `scannedQuantity`, transitions `HHDItem.status`, advances `HHDOrder.status`, and returns `{ verdict, item, orderProgress }`.
- [ ] **Fix `POST /photos`** — return `{ id, url, verified }`; accept a base64 `dataUrl` fallback alongside multipart.
- [ ] Serialise `_id → id` and strip `__v` on every `hhd` response.

### P1 — Required (the frontend works but with wrong data, silent failures or security holes)

- [ ] Add `GET /tasks` and `PUT /tasks/:taskId` (map `done` ↔ `TASK_STATUS`), with `page`/`limit`.
- [ ] Support email as a login identity on send-otp / verify-otp, or remove the EMAIL tab from the frontend.
- [ ] Remove the OTP echo from the non-production response.
- [ ] Add per-identity OTP throttling, a resend cooldown, and attempt lockout.
- [ ] Remove the `parseInt` fuzzy fallback in `verifyOTP` — exact string match only.
- [ ] Change `protect()` to return **401 + `appCode: SESSION_EXPIRED`** (not 404) and to reject `isActive: false` users.
- [ ] Fail fast at boot when `JWT_SECRET` is unset (both `hhd.models.ts` and `hhd.auth.middleware.ts` currently fall back to `''`).
- [ ] Close the IDORs: scope by `userId` on `GET /orders/:orderId` (remove the fallback), `PUT /orders/assignorders/:orderId/status`, `GET|PUT /bags/:bagId`, `PUT /items/:itemId*`, `PUT /photos/:photoId/verify`; ignore the client-supplied `userId` on `GET /scanned-items`.
- [ ] Add an order state machine with 409 on illegal transitions.
- [ ] Resolve the dual completion path — one source of truth (recommend `hhd_orders`, sync `assignorders` via `eventBus`).
- [ ] Record accuracy inputs (mis-scans, rescans, substitutions, short-picks) and compute `accuracyPercent` from them.
- [ ] Add `hhd.validation.ts` and apply `validate()` to every route — starting with `status`, `zone`, `itemId`, `pickTime`, `batteryLevel`, `limit`, and the bag QR format.
- [ ] Validate the mobile prefix at send-otp so a bad number fails with 400 there, not 422 at verify.
- [ ] Use `AppError` in `hhd.auth.controller.ts` so `appCode` survives the envelope.
- [ ] Honour `Idempotency-Key` on `POST /bags/scan`, the item-scan endpoint, `POST /racks/scan`, `POST /photos` and the order-status writes (the client retries POST/PUT once on timeout).
- [ ] Wire `markItemNotFound` to real refund / inventory / catalog events, or remove the misleading `meta` flags.
- [ ] Return `deviceId` in the verify-otp user projection.

### P2 — Important

- [ ] `POST /auth/refresh` + token revocation on logout.
- [ ] `GET /orders/:orderId/summary` for the Order Complete stat tiles.
- [ ] Extend `GET /devices/current` with `darkstore` and `shift`.
- [ ] Model shift/roster and per-operator goals; stop hard-coding them in the dashboard.
- [ ] Fix the dead `'assigned'` branch in `getDashboard`.
- [ ] Unify `pickTime` units (seconds everywhere) across `hhd.rack.controller.ts` and `hhd.dashboard.controller.ts`.
- [ ] Return `null` (not `100`) for `slaCompliance` when zero orders completed; stop counting orders with no `targetTime` as compliant.
- [ ] Implement the substitution service behind `GET /items/substitutes`.
- [ ] Add `sizeLabel` to `HHDBag`; add a `slot` display label to the rack response.
- [ ] Guard rack zone derivation against non-`A–D` identifiers.
- [ ] Move photo storage to `services/s3.service.ts`.
- [ ] Enforce roles with `authorize()` on device vs supervisor routes.
- [ ] Migrate the module to `ResponseFormatter` / `ResponseFormatter.paginated` so list metadata lands in `pagination`.
- [ ] Reconcile item-status enums — either stop writing `short`/`reassigned` into `HHDItem.status` or extend the frontend union.
- [ ] Align `priority` (`"normal"` is not a backend enum value) and `zone` (composite `"Zone A · Fresh"` display string).
- [ ] Give `assignorders` a real Mongoose model instead of raw collection access.
- [ ] Cap `limit` on `GET /scanned-items`; validate `startDate`/`endDate`.

### P3 — Optional

- [ ] Socket.IO server at `/hhd-socket.io` emitting `assignorder:assigned` (requires the frontend stub to be implemented too).
- [ ] `POST /sync/batch` for a real offline queue (requires frontend persistence first).
- [ ] Add `rejected` to the photo status model.
- [ ] Bind tokens to a registered `PickerDevice`.
- [ ] Declare an explicit timezone for the dashboard's "today" bucketing.
- [ ] Cap `HHDScannedItem.metadata` size.
- [ ] Range-check `batteryLevel`.
- [ ] Consider collapsing `HHDCompletedOrder` into `HHDOrder` with a status flag, to remove the hand-maintained duplicate schema and the destructive copy-then-delete in the rack scan.

---

## Appendix — Source References

**Frontend**

- API layer: `src/services/api/{client,authApi,orderApi,itemApi,bagApi,rackApi,photoApi,taskApi,userApi,deviceApi,dashboardApi}.ts`
- Config: `src/config/config.ts`, `src/constants/config.ts`
- State: `src/store/slices/{auth,pick,device,scanner}Slice.ts`, `src/store/selectors/pickSelectors.ts`
- Behaviour: `src/hooks/{useAuth,useProfile,useTasks,usePickSession,useScanner}.ts`, `src/services/scan/scanRunner.ts`, `src/app/AppInit.tsx`
- Types: `src/types/{auth,order,device,hsd,common}.ts`
- Screens: `src/screens/{auth,home,order,tasks,profile}/*.tsx`

**Backend**

- Routes: `src/modules/hhd/hhd.routes.ts` (mounted `src/app.ts:206`)
- Controllers: `src/modules/hhd/hhd.{auth,order,item,bag,rack,photo,user,dashboard,devices,scanneditem,pick,admin}.controller.ts`
- Models / enums: `src/modules/hhd/hhd.models.ts`, `src/modules/hhd/hhd.constants.ts`
- Auth: `src/modules/hhd/hhd.auth.middleware.ts`, `src/modules/hhd/hhd.otp.service.ts`
- Cross-module reads: `src/modules/picker/picker.models.ts` (`PickerUser.hhdUserId`, `PickerDevice`)
- Platform: `src/utils/response.ts`, `src/middleware/error.middleware.ts`, `src/middleware/validate.middleware.ts`
