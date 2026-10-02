# Selorg HSD Scanner App — Full Functionality Report

**Date:** 2026-09-18  
**Scope:** `selorg-hsd-app` (React Native) + `selorg-service/src/modules/hhd` (backend) + admin dashboard HSD pages

---

## Executive Summary

The HSD (Hand Scanner Device) app is the **most mature mobile app** in the Selorg ecosystem. The backend `hhd` module is substantially complete — far more so than the picker/rider modules — with real implementations for auth, orders, items, bags, racks, photos, tasks, dashboard, and user management.

The pre-existing `FRONTEND_BACKEND_GAP_ANALYSIS.md` identified 22 gaps; since that analysis was written, several critical ones have been fixed (tasks endpoints added, parseBagQR truncation bug fixed, email login wired, order ownership checks added, order state machine enforced). What remains are primarily **frontend wiring gaps** rather than backend stubs.

The single largest remaining blocker: **the pick flow never populates real order data**. `pickSlice` is seeded from `src/mock/` and `itemApi.listForOrder()` result is discarded — every picker screen from `OrderReceived` → `OrderComplete` renders the hardcoded mock order `ORD-2048` regardless of what the backend returns. All scanning, bag, and rack steps appear to succeed against real data only because Redux is already pre-loaded with mock items.

Admin dashboard HSD pages (Scanner, Bags, Picking Queue, Racks, Scan History) have real service wiring to the darkstore module which has real backends — these are substantially working.

---

## 1. HSD App — Architecture

| Component | Technology | Status |
|---|---|---|
| Framework | React Native 0.75.4 + TypeScript | Healthy |
| State | Redux Toolkit (`pickSlice`, `authSlice`, `deviceSlice`, `scannerSlice`) | Complete |
| API client | Custom fetch wrapper with JWT, auto-refresh, idempotency key support | Complete |
| Scanner | Camera-based + manual entry + USB HID simulator | Complete |
| Auth | Phone OTP (4-digit) + Email OTP via HHD auth module | Phone works; Email backend wired |
| Config | `USE_MOCK: false`, `USE_DUMMY_QR: false`, port 3333 | Live mode |
| Socket | `socketService` wired to `/hhd-socket.io` path | Stub — no server |

---

## 2. HSD App — Screen Inventory

| Screen | Route | UI Built | Real API? | Status |
|---|---|---|---|---|
| Login | Auth stack | Full — phone/email toggle | `POST /auth/send-otp` | Phone works; Email backend fixed |
| OTP | Auth stack | Full 4-digit keypad | `POST /auth/verify-otp` | Working |
| Home | Main tab | Full — operator card, available/active orders | `GET /dashboard` + `GET /orders/current` + `GET /orders/available` | Dashboard real; order pool real |
| OrderReceived | Stack | Full | `PUT /orders/:id/accept` | Backend real — **but Redux seeded from mock, real data ignored** |
| OrderOverview | Stack | Full — item list, bag rec, SLA | `GET /items/order/:orderId` | **Items never loaded into state** |
| BagScan | Stack | Full — scanner + manual | `POST /bags/scan` | Backend fixed (parseBagQR uses full QR); manual entry still skips API |
| ActivePick | Stack | Full — per-item scan loop | `POST /scanned-items` | Audit log only — **doesn't mutate item state** |
| CompletionScreen | Stack | Full — item summary | State from `pickSlice` | **Mock items only** |
| PhotoScreen | Stack | Camera UI exists | `POST /photos` + `PUT /photos/:id/verify` | **App sends JSON; backend needs multipart — always 400** |
| RackScan | Stack | Full — scanner + manual | `POST /racks/scan` | Backend works; manual entry skips API |
| OrderComplete | Stack | Full — 3 stat tiles | `GET /orders/:orderId/summary` | **Stat tiles show mock values — endpoint called but may 404** |
| Tasks | Tab | Full — toggle list | `GET /tasks` + `PUT /tasks/:taskId` | **Endpoints now exist** — real implementations added |
| Profile | Tab | Full — identity rows | `GET /users/profile` | Working (minor `_id→id` mismatch) |
| ProfileEdit | Stack | Full | `PUT /users/profile` | Working |

---

## 3. Backend HHD Module — API Status

**Base path:** `/api/v1/hhd`  
**Auth:** Dedicated `HHDUser` model, separate JWT, refresh tokens, real OTP flow

### Auth Endpoints

| Endpoint | Status | Notes |
|---|---|---|
| `POST /auth/send-otp` | Real — working | Phone path works; email path now implemented |
| `POST /auth/verify-otp` | Real — working | Auto-creates `HHDUser` on first login; returns `token + refreshToken` |
| `POST /auth/refresh` | Real — working | Token rotation with revocation |
| `GET /auth/me` | Real — working | Returns user without `sessionToken` leak |
| `POST /auth/logout` | Real — working | Revokes refresh token |

### Order Endpoints

| Endpoint | Status | Notes |
|---|---|---|
| `GET /orders/current` | Real — working | Returns active order + bag + items for caller |
| `GET /orders/available` | Real — working | Available pool for this operator's hub |
| `PUT /orders/:id/accept` | Real — working | Atomic claim with `claimHhdOrder()` |
| `PUT /orders/:id/status` | Real — working | State machine enforced via `assertOrderTransition` |
| `PUT /orders/assignorders/:id/status` | Real — working | Syncs both `HHDOrder` and `HHDAssignOrder` |
| `GET /orders/completed` | Real — working | Paginated history |
| `GET /orders/:id/summary` | Real — working | Returns `pickTimeSeconds`, `rack`, `vsTarget` |
| `POST /orders` | Real — working | Admin/supervisor order creation |

### Scan Endpoints

| Endpoint | Status | Notes |
|---|---|---|
| `POST /bags/scan` | Real — **parseBagQR fixed** | Full QR string used as `bagId`; ownership checked |
| `GET\|PUT /bags/:bagId` | Real — ownership checked | `bag.userId !== userId` → 403 |
| `POST /racks/scan` | Real — working | Completes order, writes to CompletedOrder, emits event |
| `GET /racks/available` | Real — working | |
| `POST /scanned-items` | Real — **audit log only** | Does NOT mutate `HHDItem.status` or validate barcode |
| `POST /items/scan` | Real — incomplete | Marks `status = scanned` but ignores `quantity`; no duplicate detection |
| `GET /items/order/:orderId` | Real — working | Returns items; `_id→id` serialization needed |
| `PUT /items/:itemId/not-found` | Real — working | Sets status; side effects (refund, inventory) still fake metadata |
| `GET /items/substitutes` | **Stub** | Always returns `[]` |

### Photo Endpoints

| Endpoint | Status | Notes |
|---|---|---|
| `POST /photos` | Real — **contract mismatch** | Backend requires `multipart/form-data`; app sends JSON → always 400 |
| `GET /photos/order/:id/bag/:bagId` | Real — working | |
| `PUT /photos/:id/verify` | Real — no ownership check | Any picker can verify any photo |

### User / Device / Task Endpoints

| Endpoint | Status | Notes |
|---|---|---|
| `GET\|PUT /users/profile` | Real — working | Minor `_id` vs `id` mismatch |
| `GET /users/employment` | Real — working | Returns `PickerUser.employment` or `{}` |
| `GET /users/contract` | Real — working | Returns `PickerUser.contract` or `{}` |
| `GET /users/linked-picker-profile` | Real — working | Returns `{linked, picker}` |
| `POST /users/heartbeat` | Real — working | Touches `HHDUser.lastLogin` every 30s |
| `GET /devices/current` | Real — **shape mismatch** | Returns `{deviceId, deviceAssigned}` but app expects `{deviceId, darkstore, shift}` |
| `GET /tasks` | **Real — recently added** | Paginated; sorted incomplete-first by priority |
| `PUT /tasks/:taskId` | **Real — recently added** | Maps `{done: boolean}` ↔ `TASK_STATUS` |

### Dashboard Endpoint

| Endpoint | Status | Notes |
|---|---|---|
| `GET /dashboard` | Real — substantially working | `todayCompleted` + `averagePickTimeSeconds` real; accuracy from `accuracyStats` (if populated); shift times still default to 09:00–17:00 |

---

## 4. Admin Dashboard — HSD-Related Pages

| Page | Route | Service | Endpoint Called | Backend Status |
|---|---|---|---|---|
| Scanner | `/scanner` | `useScannerDevices` + `useScannerFeed` | `GET /api/v1/darkstore/hsd/fleet` + `GET /api/v1/darkstore/hsd/logs` | Real — `DarkstoreDevice` collection |
| Scan History | `/scan-history` | `useScanHistory` | `GET /api/v1/darkstore/utilities/audit-logs` | Real — audit log collection |
| Picking Queue | `/picking` | `realPickingService.list()` | `GET /api/v1/admin/orders?status=confirmed` | Real — admin orders module |
| Bags | `/bags` | `realBagsService.list()` | `GET /api/v1/darkstore/packing/queue` | Real — `PackingOrder` collection |
| Racks | `/racks` | needs verification | Likely `/api/v1/darkstore/inventory/*` | Real route exists |
| Exceptions Triage | `/exceptions` | `realExceptionsService` | `GET /api/v1/admin/fraud/alerts` | Real — fraud alerts |

**Key gap:** Admin picking queue shows **customer orders** (`confirmed` status from admin orders module), not HHD device picks from `hhd_orders`. A supervisor watching the picking queue and a picker on the HSD device are tracking the same work through two different data paths with no cross-reference.

---

## 5. What Works End-to-End

| Flow | Status |
|---|---|
| HSD app — OTP auth (phone) | Working |
| HSD app — OTP auth (email) | Backend wired; frontend path works |
| HSD app — Dashboard home card | Working (shift times are defaults) |
| HSD app — Accept available order | Backend works; **Redux seeded from mock, real data not displayed** |
| HSD app — Bag scan (QR) | Working — parseBagQR fixed |
| HSD app — Rack scan | Working — completes order, writes CompletedOrder |
| HSD app — Tasks tab | Working — real data (tasks created by `reportIssue`) |
| HSD app — Profile view/edit | Working |
| HSD app — Device heartbeat | Working |
| Admin — Picking queue | Working — shows confirmed orders |
| Admin — Bags page | Working — packing queue |
| Admin — Scanner fleet page | Working — HSD device fleet |
| Admin — Scan history | Working — audit logs |
| Admin — Exceptions triage | Working |
| **HSD app — Active pick items** | **Broken — mock items only** |
| **HSD app — Photo proof** | **Broken — JSON vs multipart mismatch** |
| **HSD app — Item scanning advances state** | **Broken — audit log only** |

---

## 6. Critical Remaining Blockers (P0)

### B1 — Pick flow never loads real order/items `FE`
**File:** `src/hooks/usePickSession.ts` + `src/store/slices/pickSlice.ts`  
Every picker screen (`OrderReceived`, `ActivePick`, `CompletionScreen`) renders `ORD-2048` and 5 hardcoded lines from `src/mock/order.ts`. `itemApi.listForOrder()` is called in `startPicking()` but the result is never dispatched into `pickSlice`. This is a frontend wiring bug — the backend is ready.

### B2 — Photo upload always fails `FE+BE`
**File:** `src/services/api/photoApi.ts`  
`photoApi.upload()` sends JSON via `apiClient.post()`. Backend `POST /photos` requires `multipart/form-data` with field `photo`. Every upload returns `400 "Please upload a photo"`. PhotoScreen has no real camera capture either — it only sets `pick.photoTaken = true`.

### B3 — Item scanning is audit-only, no pick state mutation `BE`
**File:** `selorg-service/src/modules/hhd/hhd.scanneditem.controller.ts`  
`POST /scanned-items` logs the barcode but never validates it against the pick list, never increments `HHDItem.scannedQuantity`, and never advances `HHDItem.status`. Pick progress exists only in Redux and is lost on restart.

---

## 7. Security Issues

| # | Issue | Severity | File |
|---|---|---|---|
| S1 | JWT secret falls back to `''` when `JWT_SECRET` not set | Critical | `hhd.models.ts` + `hhd.auth.middleware.ts` |
| S2 | OTP echoed in response body when `NODE_ENV !== 'production'` | High | `hhd.auth.controller.ts` |
| S3 | No OTP throttle — 4-digit code is brute-forceable in ≤10000 requests | High | `hhd.auth.controller.ts` |
| S4 | `protect()` returns 404 for a deleted user (should be 401) | High | `hhd.auth.middleware.ts` |
| S5 | `PUT /photos/:photoId/verify` — no ownership check (any picker can verify any photo) | Medium | `hhd.photo.controller.ts` |
| S6 | `PUT /items/:itemId/not-found` — no order-ownership check | Medium | `hhd.item.controller.ts` |
| S7 | `HHDUser` auto-created for any valid mobile — no allow-list or approval gate | Medium | `hhd.auth.controller.ts` |
| S8 | `authorize()` called on only one route; picker/supervisor roles not enforced | Low | `hhd.routes.ts` |
| S9 | No device binding — token from any device is valid | Low | `hhd.auth.controller.ts` |

---

## 8. Schema / Data Gaps

| # | Model | Missing | Screens Affected |
|---|---|---|---|
| D1 | `HHDItem` | `crate`, `packSize` (gram), `mrp`, `expiryDate`, `scannedQuantity` | `ActivePick` product card, `OrderOverview` meta line |
| D2 | `HHDOrder` | `lineCount` + `unitCount` (only single `itemCount`) | `OrderAssignedCard` shows `units: 6, lines: 5` from mock |
| D3 | `HHDOrder` | `slaDueAt` ISO (only raw `targetTime` minutes) | `OrderAssignedCard` SLA label |
| D4 | `HHDOrder` | `recommendedBagSize` | BagScan copy: `"25L Medium 🟢"` |
| D5 | `HHDOrder` | Target rack + rider **before** scan | `RackScanScreen` shows target from mock |
| D6 | `HHDUser` | `shift` (real roster), `darkstore` (only free-text `warehouse`) | ProfileScreen rows, OperatorCard shift time |
| D7 | `HHDUser` | `accuracyStats.misScans`, `rescans`, `shortPicks` per scan | `accuracyPercent` defaults 100 with no scan history |
| D8 | `HHDPhoto` | `PHOTO_STATUS.REJECTED` unrepresentable (only boolean `verified`) | Photo rejection flow |
| D9 | `HHDTask` | `sub` vs `description` mismatch; `done: boolean` vs `TASK_STATUS` enum | `TaskRow` subtitle |
| D10 | `HHDRack` | `slot` display form (`"D1·S3"`) not returned | OrderComplete stat tile |

---

## 9. Validation Gaps (Backend)

- No `validate()` middleware on any HHD route — all validation is ad-hoc inline
- `zone` in `POST /orders` not checked against enum before save → 422 with raw Mongoose message
- `pickTime` in `POST /racks/scan` unvalidated — negative or absurd number written to order
- `batteryLevel` has no 0–100 range check
- `limit` on `GET /scanned-items` has no ceiling

---

## 10. Scorecard

| Layer | Total Features | Working E2E | Partial | Broken |
|---|---|---|---|---|
| HSD App screens | 14 | 5 (auth, tasks, profile, rack scan) | 6 (home, orders, bag scan) | 3 (active pick, photo, scan items) |
| Backend HHD endpoints | ~30 | ~22 | 4 | 4 (photo contract, item scan verdict, substitutes, device shape) |
| Admin dashboard HSD pages | 6 | 5 | 0 | 1 (picking queue is admin orders, not HHD orders) |

---

## 11. Priority Fix Order

**Day 1 — Unblock the core pick flow**
1. Wire `itemApi.listForOrder()` result into `pickSlice` on order accept
2. Dispatch `pickActions.setOrder()` and `pickActions.setItems()` from real data
3. Add `crate`, `packSize`, `mrp`, `expiryDate` to `HHDItem` schema

**Day 2 — Fix item scanning**
4. Make `POST /scanned-items` return a verdict + mutate `HHDItem.status`
5. Add `scannedQuantity` field to `HHDItem`
6. Add duplicate barcode detection

**Day 3 — Fix photo flow**
7. Add camera capture + multipart upload to `PhotoScreen`
8. Backend: return `{id, url, verified}` from `POST /photos`
9. Backend: accept base64 `dataUrl` as alternative to multipart

**Day 4 — Security hardening**
10. Fail fast if `JWT_SECRET` is unset
11. Remove OTP echo from non-prod response
12. Add per-identity OTP throttling and lockout
13. Fix `protect()` to return 401 (not 404) for deleted user

*Detailed fix list → `PENDING_FIXES.md`*
