# HSD App — Pending Fixes for Team

**Date:** 2026-09-18  
**For:** Dev team sprint starting 2026-09-19

---

## How to read this file

- **P0** — Core flow broken. Fix first.
- **P1** — Feature exists but shows wrong/no data, or security hole.
- **P2** — Minor gap or polish.
- **FE** = HSD app (React Native) only
- **BE** = Backend (`selorg-service/src/modules/hhd`) only
- **BOTH** = Changes on both sides

---

## P0 — Core Flow Broken

### 1. Pick flow never loads real order data `FE`
**File:** `src/hooks/usePickSession.ts` + `src/store/slices/pickSlice.ts`  
**Problem:** `itemApi.listForOrder()` is called in `startPicking()` but the result is discarded. `pickSlice` is seeded from `src/mock/order.ts`. Every screen from `OrderReceived` → `OrderComplete` renders mock order `ORD-2048` with hardcoded items regardless of what the backend returns.

**Fix — `src/hooks/usePickSession.ts`:**
```ts
// In startPicking() — after accepting the order:
const items = await itemApi.listForOrder(orderId);
dispatch(pickActions.setItems(items));   // ← this line is missing
dispatch(pickActions.setOrder(order));   // ← verify this is also dispatched
```

**Fix — `src/store/slices/pickSlice.ts`:**
```ts
// Remove the mock seed from initialState:
// items: mockItems, ← remove this line
items: [],          // ← start empty; filled from real API
order: {            // ← start empty; filled from accept response
  id: '',
  ...
},
```

---

### 2. Photo upload always returns 400 `BOTH`
**File:** `src/services/api/photoApi.ts` + `selorg-service/src/modules/hhd/hhd.photo.controller.ts`  
**Problem:** `photoApi.upload()` sends JSON (`apiClient.post()`). The backend's Multer middleware requires `multipart/form-data` with a `photo` field. Every upload returns `400 "Please upload a photo"`. `PhotoScreen` also has no real camera integration — `capturePhoto()` only sets `pick.photoTaken = true`.

**Fix (BE) — `hhd.photo.controller.ts`:** Accept a `base64DataUrl` fallback alongside multipart:
```ts
// At top of uploadPhoto handler — before Multer file check:
const base64 = req.body?.base64DataUrl;
if (!req.file && !base64) {
  return next(new AppError('Please upload a photo or provide base64DataUrl', 400, 'NO_PHOTO'));
}
let filePath: string;
let fileUrl: string;
if (base64) {
  // strip prefix and write to disk
  const data = base64.replace(/^data:image\/\w+;base64,/, '');
  const buf = Buffer.from(data, 'base64');
  filePath = `${uploadDir}/hhd-${Date.now()}.jpg`;
  await fs.promises.writeFile(filePath, buf);
  fileUrl = filePath; // or S3 path
} else {
  filePath = req.file!.path;
  fileUrl = req.file!.path;
}
// then create HHDPhoto as before
// Return:
res.status(201).json(ResponseFormatter.success({ id: photo._id.toString(), url: fileUrl, verified: false }));
```

**Fix (FE) — `src/screens/order/PhotoScreen.tsx`:** Add real camera capture using `react-native-camera-kit` or `react-native-vision-camera` (already listed in `package.json`). Call `photoApi.upload({ uri, bagId, orderId })` using `apiClient.postForm()`.

---

### 3. Item scanning is audit-only — pick state never advances on server `BE`
**File:** `selorg-service/src/modules/hhd/hhd.scanneditem.controller.ts`  
**Problem:** `POST /scanned-items` logs a row in `hhd_scanned_items` but never validates the barcode against the pick list, never increments `HHDItem.scannedQuantity`, and never advances `HHDItem.status`. Pick progress is purely client-side.

**Fix — redirect scanner to `POST /items/scan` and extend it:**
```ts
// hhd.item.controller.ts — replace scanItem:
export async function scanItem(req, res, next) {
  const userId = req.hhdUser?.id;
  const { barcodeData, orderId, deviceId } = req.body;

  // 1. Find item by crate/itemCode
  const item = await HHDItem.findOne({ orderId, crate: barcodeData })
    || await HHDItem.findOne({ orderId, itemCode: barcodeData });
  if (!item) {
    return res.json(ResponseFormatter.success({ verdict: 'reject', message: 'Not in this order' }));
  }

  // 2. Duplicate detection
  if (item.scannedQuantity >= item.quantity) {
    return res.json(ResponseFormatter.success({ verdict: 'duplicate', item: mapItemView(item) }));
  }

  // 3. Advance state
  item.scannedQuantity = (item.scannedQuantity || 0) + 1;
  if (item.scannedQuantity >= item.quantity) {
    item.status = ITEM_STATUS.SCANNED;
  }
  item.scannedAt = new Date();
  await item.save();

  // 4. Transition order to picking if first scan
  const order = await HHDOrder.findOne({ orderId });
  if (order && order.status === ORDER_STATUS.BAG_SCANNED) {
    order.status = ORDER_STATUS.PICKING;
    if (!order.startedAt) order.startedAt = new Date();
    await order.save();
  }

  const remaining = await HHDItem.countDocuments({ orderId, status: { $nin: [ITEM_STATUS.SCANNED, ITEM_STATUS.NOT_FOUND, ITEM_STATUS.SUBSTITUTED] } });
  return res.json(ResponseFormatter.success({ verdict: 'success', item: mapItemView(item), remaining }));
}
```

**Fix (FE) — `src/services/scan/scanRunner.ts`:** Change `registerItemScan` to call `POST /items/scan` (not `POST /scanned-items`):
```ts
// scanRunner.ts — registerItemScan():
const result = await itemApi.scan({ barcodeData: item.crate ?? item.id, orderId, deviceId }, { idempotencyKey });
// handle result.verdict: 'success' | 'duplicate' | 'reject'
```

---

### 4. `HHDItem` missing key display fields `BE`
**File:** `selorg-service/src/modules/hhd/hhd.models.ts`  
**Problem:** `HHDItem` lacks `crate`, `packSize`, `mrp`, `expiryDate`, `scannedQuantity` — all of which the `ActivePick` screen renders from mock data.

**Fix — add to `HHDItem` schema:**
```ts
crate: { type: String },              // tote/crate id — also the barcode the HSD scans
packSize: { type: String },           // e.g. "500ml", "1kg"
mrp: { type: Number },
expiryDate: { type: Date },
scannedQuantity: { type: Number, default: 0 },
```

Also add to `mapItemView()`:
```ts
crate: item.crate ?? item.itemCode,
gram: item.packSize ?? null,
mrp: item.mrp ?? null,
expiry: item.expiryDate ? new Date(item.expiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : null,
qty: item.quantity,
bin: item.location,
```

---

## P1 — Security Holes and Missing Data

### 5. JWT secret falls back to empty string `BE`
**File:** `selorg-service/src/modules/hhd/hhd.models.ts` + `hhd.auth.middleware.ts`  
**Problem:** `process.env.JWT_SECRET || ''` — if the env var is unset, any token signed with `''` is valid.

**Fix:**
```ts
// hhd.models.ts — getSignedJwtToken()
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error('JWT_SECRET env var is required');
return jwt.sign({ id: this._id }, secret, { expiresIn: process.env.JWT_EXPIRE || '7d' });
```

---

### 6. OTP echoed in non-production response body `BE`
**File:** `selorg-service/src/modules/hhd/hhd.auth.controller.ts`  
**Problem:** `logDevOtp()` logs to console — that is acceptable. But anywhere the OTP is returned in the response body in non-prod, it allows auth bypass on staging/QA.

**Fix:** Ensure `sendOTP` response never includes `otp` in the JSON body regardless of environment. Only log to server console.

---

### 7. No OTP throttling — 4-digit code brute-forceable `BE`
**File:** `selorg-service/src/modules/hhd/hhd.otp.service.ts`  
**Problem:** `ensureCanSendOtp` only checks cooldown — there is no attempt counter for `verifyOTP`. 10000 requests can exhaust a 4-digit OTP in the 5-minute window.

**Fix — add attempt counter to `HHDOTP` model and `verifyOTP`:**
```ts
// In verifyOTP — after finding the OTP record:
if (otpRecord.attempts >= 5) {
  throw new AppError('Too many failed attempts. Request a new OTP.', 429, 'OTP_MAX_ATTEMPTS');
}
if (stored !== entered) {
  await HHDOtp.updateOne({ _id: otpRecord._id }, { $inc: { attempts: 1 } });
  return false;
}
// On success: delete or mark used
```

---

### 8. `protect()` returns 404 for deleted user — should be 401 `BE`
**File:** `selorg-service/src/modules/hhd/hhd.auth.middleware.ts`  
**Problem:** When `HHDUser.findById()` misses (deleted/deactivated user), middleware returns 404. The app cannot distinguish "session expired" from "resource not found", so `SessionExpiredModal` never triggers.

**Fix:**
```ts
// In protect middleware:
const user = await HHDUser.findById(decoded.id);
if (!user) {
  return next(new AppError('Session expired. Please sign in again.', 401, 'SESSION_EXPIRED'));
}
if (!user.isActive) {
  return next(new AppError('User account is inactive.', 403, 'USER_INACTIVE'));
}
```

---

### 9. Tasks endpoint — `Task.id` vs `_id` mismatch `BE`
**File:** `selorg-service/src/modules/hhd/hhd.mappers.ts` → `mapTaskView`  
**Problem:** Frontend `Task` declares `id: string`. If `mapTaskView` returns `_id` rather than `id`, `taskApi.update(task.id, ...)` calls `PUT /tasks/undefined/...` → CastError.

**Fix — `mapTaskView()`:**
```ts
export function mapTaskView(t: Record<string, unknown>) {
  return {
    id: String((t as any)._id ?? t.id ?? ''),
    title: String(t.title ?? ''),
    sub: String(t.description ?? t.sub ?? ''),
    done: t.status === TASK_STATUS.COMPLETED,
  };
}
```

---

### 10. `GET /devices/current` response shape mismatch `BE`
**File:** `selorg-service/src/modules/hhd/hhd.devices.controller.ts`  
**Problem:** Returns `{ deviceId, deviceAssigned }`. Frontend `DeviceInfo` = `{ deviceId, darkstore, shift }`.

**Fix:**
```ts
// In getCurrentDevice:
const user = await HHDUser.findById(userId).lean();
res.json(ResponseFormatter.success({
  deviceId: user?.deviceId ?? null,
  deviceAssigned: !!user?.deviceId,
  darkstore: user?.warehouse ?? null,
  shift: user?.shift ? { startTime: user.shift.startTime, endTime: user.shift.endTime } : null,
}));
```

---

### 11. Manual bag/rack entry never calls the API `FE`
**File:** `src/components/modals/ManualEntrySheet.tsx`  
**Problem:** When operator types a bag or rack code manually and taps submit, the code is fed to the same `useScanner` flow. However `submitManual()` only updates local Redux state and never sends `POST /bags/scan` or `POST /racks/scan`. The server never learns about the manual entry.

**Fix:** Ensure `scanRunner.registerBagScan()` / `registerRackScan()` are called from `ManualEntrySheet.onSubmit()` just as they are from a camera scan.

---

### 12. `GET /orders/:orderId/summary` — may return 404 mid-pick `BE`
**File:** `selorg-service/src/modules/hhd/hhd.order.controller.ts` → `getOrderSummary`  
**Problem:** `OrderCompleteScreen` calls `GET /orders/:orderId/summary`. The handler first checks `HHDCompletedOrder` (only exists after rack scan), then `HHDOrder`. The ownership guard: `if (!owner || owner !== userId) → 404` will 404 if the order is in `HHDCompletedOrder` with a valid owner that IS the caller — there's a logic inversion (`if (!owner || owner !== userId)` should be `if (owner && owner !== userId)`).

**Fix — `getOrderSummary` ownership check:**
```ts
// Both blocks have this bug — fix both:
// WRONG:
if (!owner || owner !== userId) { return next(404) }
// CORRECT:
if (owner && owner !== userId) { return next(new AppError('Access denied', 403, 'ACCESS_DENIED')) }
if (!owner) { return next(new AppError('Order not found', 404, 'NOT_FOUND')) }
```

---

### 13. `PUT /photos/:photoId/verify` — no ownership check `BE`
**File:** `selorg-service/src/modules/hhd/hhd.photo.controller.ts` → `verifyPhoto`  
**Problem:** Any authenticated picker can verify any photo ID.

**Fix:**
```ts
const photo = await HHDPhoto.findById(photoId);
if (!photo) return next(new AppError('Photo not found', 404, 'NOT_FOUND'));
if (String(photo.uploadedBy) !== userId) {
  return next(new AppError('Access denied', 403, 'ACCESS_DENIED'));
}
```

---

## P2 — Minor Gaps and Polish

### 14. `accuracyPercent` defaults to 100 with no scan history `BE`
**File:** `selorg-service/src/modules/hhd/hhd.dashboard.controller.ts`  
**Problem:** `accuracyPercent` is computed from `HHDUser.accuracyStats.successfulUnits` etc. But these fields are never incremented anywhere in the codebase — so it always computes 100/0 → 100.

**Fix:** Increment `accuracyStats.misScans` in `scanItem` when a barcode is rejected. Increment `accuracyStats.successfulUnits` on a successful scan.

---

### 15. Shift times always show 09:00–17:00 `BE`
**File:** `selorg-service/src/modules/hhd/hhd.dashboard.controller.ts`  
**Problem:** Dashboard uses `user.shift || { startTime: '09:00', endTime: '17:00', ... }`. `HHDUser.shift` is never populated by any endpoint — the field exists but nothing writes to it.

**Fix (short-term):** Let admin or supervisor set shift via `PUT /users/profile` (already accepts a `shift` object). Document that roster management populates this field.

---

### 16. `GET /items/substitutes` always returns `[]` `BE`
**File:** `selorg-service/src/modules/hhd/hhd.item.controller.ts`  
**Problem:** Comment in code says *"Stub: return empty list"*. The `CompletionScreen` labels the last item "Substitute suggested" when a substitute was picked.

**Fix (minimum viable):** Query `Product` model (from catalog) for items in the same category with available stock at the same darkstore. Return top 3.

---

### 17. Admin dashboard picking queue shows wrong data `FE+BE`
**File:** `selorg-admin-dashboard/src/services/darkstore/pickingService.real.ts`  
**Problem:** The admin picking queue calls `/api/v1/admin/orders?status=confirmed` — this shows **customer orders** in confirmed state, not HHD device in-progress picks from `hhd_orders`. A supervisor on the admin dashboard has no visibility into what the HSD devices are actually picking right now.

**Fix (BE):** Add `GET /api/v1/darkstore/hsd/active-picks` that queries `HHDOrder` where `status IN [received, bag_scanned, picking, photo_verified]` and joins with `HHDUser` for operator name and `HHDBag` for bag info.

**Fix (FE):** Add a second data source to the Picking Queue page or a new "HSD Live" tab that calls the above endpoint.

---

### 18. Response envelope inconsistency `BE`
**File:** Various HHD controllers  
**Problem:** Some controllers return `ResponseFormatter.success(data)` correctly, but some hand-roll `{ success: true, count, total, page, pages, data }` instead of using `ResponseFormatter.paginated()`. List pagination metadata lands as siblings of `data`, invisible to callers using standard envelope typings.

**Fix:** Replace all hand-rolled paginated responses with `ResponseFormatter.paginated(data, total, page, limit, message)`.

---

### 19. Zone derivation in rack scan unsafe `BE`
**File:** `selorg-service/src/modules/hhd/hhd.rack.controller.ts`  
**Problem:** `deriveZoneFromRackIdentifier` produces `"Zone " + rackIdentifier[0]`. For `Rack-12-Slot3` this gives `"Zone 1"`, which is not in the `ZONE` enum → 422 on save.

**Fix:**
```ts
function deriveZoneFromRackIdentifier(id: string): string {
  const firstChar = id[0]?.toUpperCase();
  const validZones = ['A', 'B', 'C', 'D'];
  return validZones.includes(firstChar) ? `Zone ${firstChar}` : 'Zone A';
}
```

---

### 20. `pickTime` units are mixed (minutes in rack scan, seconds in dashboard) `BE`
**File:** `hhd.rack.controller.ts` writes `pickTime` in minutes + `pickTimeSeconds`. `hhd.dashboard.controller.ts` reads `pickTime` and multiplies by 60. This works but is fragile.

**Fix:** Canonicalize on seconds everywhere. Remove the minutes field from the order schema or mark it deprecated.

---

## Quick Reference — File Locations

| Fix # | File to change |
|---|---|
| 1 | `src/hooks/usePickSession.ts` + `src/store/slices/pickSlice.ts` |
| 2 | `src/screens/order/PhotoScreen.tsx` + `hhd.photo.controller.ts` |
| 3 | `src/services/scan/scanRunner.ts` + `hhd.item.controller.ts` |
| 4 | `selorg-service/src/modules/hhd/hhd.models.ts` + `hhd.mappers.ts` |
| 5 | `hhd.models.ts` + `hhd.auth.middleware.ts` |
| 6 | `hhd.auth.controller.ts` |
| 7 | `hhd.otp.service.ts` |
| 8 | `hhd.auth.middleware.ts` |
| 9 | `hhd.mappers.ts` → `mapTaskView` |
| 10 | `hhd.devices.controller.ts` |
| 11 | `src/components/modals/ManualEntrySheet.tsx` |
| 12 | `hhd.order.controller.ts` → `getOrderSummary` |
| 13 | `hhd.photo.controller.ts` → `verifyPhoto` |
| 14 | `hhd.dashboard.controller.ts` + `hhd.item.controller.ts` |
| 15 | `hhd.dashboard.controller.ts` |
| 16 | `hhd.item.controller.ts` → `getSubstitutes` |
| 17 | `selorg-admin-dashboard/src/services/darkstore/pickingService.real.ts` + BE new endpoint |
| 18 | All HHD controllers using hand-rolled pagination |
| 19 | `hhd.rack.controller.ts` → `deriveZoneFromRackIdentifier` |
| 20 | `hhd.rack.controller.ts` + `hhd.dashboard.controller.ts` |

---

## Suggested Team Split

| Developer | Owns |
|---|---|
| FE Dev (HSD) | Fix #1 (pick flow wiring — critical P0), Fix #11 (manual entry API call), Fix #2 FE side (camera capture + multipart upload) |
| BE Dev 1 | Fix #3 (item scan verdict + state mutation), Fix #4 (schema fields), Fix #2 BE side (photo base64 fallback) |
| BE Dev 2 | Fix #5 (JWT secret), Fix #6 (OTP echo), Fix #7 (OTP throttle), Fix #8 (protect 401) |
| BE Dev 3 | Fix #12 (order summary ownership), Fix #13 (photo verify ownership), Fix #9 (task id mapping), Fix #10 (device shape) |
| Admin FE Dev | Fix #17 (HSD live picks in picking queue) |

---

*Full functionality analysis → `FUNCTIONALITY_REPORT.md`*
