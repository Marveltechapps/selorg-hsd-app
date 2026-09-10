# API Contract — Selorg HSD Scanner (new frontend → `selorg-service`)

This contract covers **only** the APIs the new HSD frontend actually uses. Every entry was derived by reading the frontend's `src/services/api/*`, hooks, store and screens, then compared against the existing `src/modules/hhd` routes, controllers and models in `selorg-service`.

- **Base URL:** `{API_BASE_URL}` = `http://localhost:3333/api/v1/hhd` (`src/config/config.ts`)
- **Transport:** JSON over HTTP/1.1, except `POST /photos` (multipart)
- **Client timeout:** 15 000 ms, **one automatic retry** on network error or timeout — for *all* methods (`src/services/api/client.ts`)
- **Auth header:** `Authorization: Bearer <jwt>` — attached automatically when a token exists in AsyncStorage (`@hsd/token`)
- **Envelope:** the client unwraps `{ success: true, data }` and returns `data`. Errors are read as `data.error.appCode ?? data.code` and `data.message ?? data.error.message`.

## Status legend

| Status | Meaning |
|---|---|
| `EXISTING` | The existing backend endpoint can be used by the frontend as-is. |
| `MODIFY_REQUIRED` | The endpoint exists but its contract, data or business logic must change. |
| `NEW` | No suitable endpoint exists; one must be built. |

## Index

| # | API | Method | Endpoint | Status |
|---|---|---|---|---|
| 1 | Send OTP | POST | `/auth/send-otp` | `MODIFY_REQUIRED` |
| 2 | Resend OTP | POST | `/auth/resend-otp` | `MODIFY_REQUIRED` |
| 3 | Verify OTP | POST | `/auth/verify-otp` | `MODIFY_REQUIRED` |
| 4 | Current user | GET | `/auth/me` | `EXISTING` |
| 5 | Logout | POST | `/auth/logout` | `EXISTING` |
| 6 | Refresh session | POST | `/auth/refresh` | `NEW` |
| 7 | Dashboard | GET | `/dashboard` | `MODIFY_REQUIRED` |
| 8 | Get profile | GET | `/users/profile` | `MODIFY_REQUIRED` |
| 9 | Update profile | PUT | `/users/profile` | `EXISTING` |
| 10 | Employment | GET | `/users/employment` | `EXISTING` |
| 11 | Contract | GET | `/users/contract` | `EXISTING` |
| 12 | Linked picker profile | GET | `/users/linked-picker-profile` | `EXISTING` |
| 13 | Heartbeat | POST | `/users/heartbeat` | `EXISTING` |
| 14 | Current device | GET | `/devices/current` | `MODIFY_REQUIRED` |
| 15 | Current assigned order | GET | `/orders/current` | `NEW` |
| 16 | Orders by status | GET | `/orders/status/:status` | `MODIFY_REQUIRED` |
| 17 | Update order status | PUT | `/orders/:orderId/status` | `MODIFY_REQUIRED` |
| 18 | Complete assigned order | PUT | `/orders/assignorders/:orderId/status` | `MODIFY_REQUIRED` |
| 19 | Order summary | GET | `/orders/:orderId/summary` | `NEW` |
| 20 | Order items | GET | `/items/order/:orderId` | `MODIFY_REQUIRED` |
| 21 | Register item scan | POST | `/items/scan` | `MODIFY_REQUIRED` |
| 22 | Log scanned barcode | POST | `/scanned-items` | `MODIFY_REQUIRED` |
| 23 | Mark item not found | PUT | `/items/:itemId/not-found` | `MODIFY_REQUIRED` |
| 24 | Substitute suggestions | GET | `/items/substitutes` | `MODIFY_REQUIRED` |
| 25 | Scan bag | POST | `/bags/scan` | `MODIFY_REQUIRED` |
| 26 | Update bag | PUT | `/bags/:bagId` | `EXISTING` |
| 27 | Scan rack | POST | `/racks/scan` | `MODIFY_REQUIRED` |
| 28 | Upload bag photo | POST | `/photos` | `MODIFY_REQUIRED` |
| 29 | Verify bag photo | PUT | `/photos/:photoId/verify` | `MODIFY_REQUIRED` |
| 30 | List tasks | GET | `/tasks` | `NEW` |
| 31 | Update task | PUT | `/tasks/:taskId` | `NEW` |

Endpoints that exist in `hhd.routes.ts` but are **not used by this frontend** and are therefore out of scope: `GET /orders`, `POST /orders`, `GET /orders/:orderId`, `GET /orders/completed`, `GET /orders/assignorders/status/:status`, `PUT /items/:itemId`, `GET /bags/:bagId`, `GET /racks/available`, `GET /racks/:rackCode`, `GET /photos/order/:orderId/bag/:bagId`, `GET /scanned-items`, `GET /scanned-items/:id`, `POST /pick/report-issue`, `PUT /admin/picker-users/:pickerUserId/link`.

---

## Shared conventions

### Success envelope

```json
{
  "success": true,
  "message": "Success",
  "data": { },
  "error": null,
  "pagination": null,
  "timestamp": "2026-09-04T07:12:33.184Z"
}
```

The client returns `data` to the caller. `message`, `error`, `pagination` and `timestamp` are discarded.

### Error envelope

```json
{
  "success": false,
  "message": "Order not found with id of ORD-2048",
  "data": null,
  "error": {
    "code": 404,
    "appCode": "ORDER_NOT_FOUND",
    "title": "Not Found",
    "message": "Order not found with id of ORD-2048",
    "detail": "Order not found with id of ORD-2048",
    "details": null
  },
  "pagination": null,
  "timestamp": "2026-09-04T07:12:33.184Z"
}
```

`error.appCode` is the machine-readable code the client branches on. **Every endpoint below must set it** — several existing `hhd` handlers do not, which is called out per-endpoint.

### Pagination envelope (required for list endpoints)

```json
{
  "success": true,
  "data": [ ],
  "pagination": { "total": 42, "page": 1, "limit": 20, "pages": 3, "hasNextPage": true, "hasPrevPage": false }
}
```

The `hhd` module currently emits `{ success, count, total, page, pages, data }` instead. New endpoints must use `ResponseFormatter.paginated`.

### Standard headers

| Header | Direction | Notes |
|---|---|---|
| `Content-Type: application/json` | → | Set by the client on every request (including GET). |
| `Authorization: Bearer <jwt>` | → | Present whenever a token is stored. **Not sent** on send-otp / verify-otp. |
| `Idempotency-Key: <uuid>` | → | **Required for all non-idempotent writes** — the client retries POST/PUT once on timeout. CORS-allowed; not yet honoured by the `hhd` module. |
| `X-Request-ID` | ← → | Echoed back by the server for correlation. |
| `Retry-After` | ← | On 429. Not consumed by the client today. |

### Global error codes

| HTTP | `appCode` | When |
|---|---|---|
| 400 | `BAD_REQUEST` / `VALIDATION_ERROR` | Missing or malformed input |
| 401 | `AUTH_REQUIRED` | Missing / malformed / invalid token |
| 401 | `SESSION_EXPIRED` | Token expired or the user no longer exists (**new** — today this is a 404) |
| 403 | `ACCESS_DENIED` | Authenticated but not the owner / wrong role |
| 404 | `NOT_FOUND` | Resource missing |
| 409 | `CONFLICT` | Duplicate / illegal state transition |
| 422 | — | Mongoose validation failure (should be converted to 400 + `VALIDATION_ERROR`) |
| 429 | — | Rate limit (`{RATE_LIMIT_WINDOW_MS}` / `{RATE_LIMIT_MAX_REQUESTS}` per IP across `/api/v1`) |
| 500 | — | Unhandled |
| 503 | — | Database unavailable |

---

# 1. Send OTP

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/auth/LoginScreen.tsx`
- **Component:** `PrimaryButton` "SEND OTP" → `useAuth().sendOtp(navigation)` → `authApi.sendOtp()`
- **User action:** Operator enters a mobile number (or email) and taps SEND OTP; on success the app navigates to the OTP screen.
- **Why needed:** Sole entry point to the app. Delivers the 4-digit code the OTP keypad collects.

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/auth/send-otp` |
| **Authentication** | None (public) |
| **Authorization** | None |
| **Headers** | `Content-Type: application/json` |
| **Path params** | — |
| **Query params** | — |

### Body

```json
{ "mobile": "9876543210", "email": "" }
```

The frontend always sends both keys; the unused one is an empty string (`authApi.sendOtp` forwards `payload.mobile` and `payload.email` verbatim from `authSlice`).

| Field | Type | Required | Validation |
|---|---|---|---|
| `mobile` | `string` | Required when `method = 'phone'` | Digits, spaces allowed. Server normalises to the **last 10 digits**. Must match `^[6-9]\d{9}$` after normalisation. Reject all-zeros. |
| `email` | `string` | Required when `method = 'email'` | RFC-ish; the frontend gate is `/.+@.+\..+/`, max 60 chars. **Not yet supported by the backend.** |

Exactly one of `mobile` / `email` must be non-empty.

## Response

**`200 OK`**

```json
{
  "success": true,
  "message": "OTP sent successfully",
  "data": { "mobile": "9876543210", "expiresInSeconds": 300 }
}
```

| Field | Type | Required | Nullable |
|---|---|---|---|
| `data.mobile` | `string` | yes (phone flow) | no |
| `data.email` | `string` | yes (email flow) | no |
| `data.expiresInSeconds` | `number` | recommended | no |

The frontend ignores the body entirely (`authApi.sendOtp` returns a synthetic `{sent: true}`); only the HTTP status matters.

**`data.otp` must never be present.** The current implementation includes it whenever `NODE_ENV !== 'production'`.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Neither identity supplied, malformed mobile, or a prefix outside `6–9` |
| 429 | `RATE_LIMITED` | Too many OTP requests for this identity (**to add**) |
| 500 | `OTP_STORE_FAILED` | OTP could not be persisted |
| 503 | — | Database unavailable |

## Existing Backend Comparison

**Current contract** (`hhd.auth.controller.ts:sendOTP`):

- Reads `{ mobile, mobileNumber }`; **`email` is ignored.**
- Normalises to the last 10 digits; rejects non-10-digit and all-zero values. Does **not** enforce the `[6-9]` prefix that `HHDUser.mobile` requires, so a `5xxxxxxxxx` number passes here and then fails with a 422 at verify.
- Returns `{ success, message, data: { mobile, otp? } }` — **`otp` is echoed whenever `NODE_ENV !== 'production'`.**
- Errors are hand-rolled `res.status(400).json({ success:false, message, error: "<string>" })`. Because `error` is a string, `apiEnvelopeMiddleware` rebuilds the envelope and **`appCode` is lost**.
- `sendSmsOtp()` is a stub that only logs — no SMS is dispatched, even though `src/services/sms.service.ts` exists platform-wide.

**Frontend expected contract:** as documented above.

**Exact mismatch**

1. `email` accepted and ignored → the EMAIL tab always 400s.
2. Mobile prefix validated too late (422 at verify instead of 400 at send).
3. OTP leaked in the response body in every non-production environment.
4. No per-identity throttle, resend cooldown or lockout.
5. Errors carry no `appCode`.
6. No real SMS delivery.

**Required change**

- Accept `email` as an alternative identity; key `hhd_otps` on a generic `identifier` + `channel` (`sms` | `email`) instead of `mobile`.
- Validate `^[6-9]\d{9}$` at send-otp; return 400 `VALIDATION_ERROR`.
- Drop the `otp` field from the response unconditionally.
- Add per-identity rate limiting (e.g. 5 sends / hour, 30 s resend cooldown).
- Replace inline `res.status(...).json(...)` with `AppError` so `appCode` survives.
- Wire `sms.service.ts` / `email.service.ts` for real delivery.

---

# 2. Resend OTP

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/auth/OtpScreen.tsx`
- **Component:** none yet — the OTP screen currently offers only "‹ Change number" (`navigation.goBack()`), which re-invokes **send-otp**.
- **User action:** operator returns to Login and re-sends.
- **Why needed:** documented because the route exists and because the OTP screen is the natural place for a Resend affordance. The frontend does not call it today.

## Request

Identical to **Send OTP** — `POST /api/v1/hhd/auth/resend-otp`, same body, same validation, no auth.

## Response

Identical to **Send OTP**.

## Error Responses

Identical to **Send OTP**, plus:

| HTTP | `appCode` | Case |
|---|---|---|
| 429 | `RESEND_COOLDOWN` | Resend requested inside the cooldown window (**to add**) |

## Existing Backend Comparison

**Current contract:** `resendOTP` is `return sendOTP(req, res, next)` — a literal alias with **no cooldown, no attempt counter and no distinction from a first send**. It inherits every issue from Send OTP.

**Required change:** the same fixes as Send OTP, plus a cooldown window and an incrementing resend counter per identity.

---

# 3. Verify OTP

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/auth/OtpScreen.tsx`
- **Component:** `PrimaryButton` "VERIFY & CONTINUE" → `useAuth().verify()` → `authApi.verifyOtp()`
- **User action:** operator enters 4 digits on `NumericKeypad`; on success the token and mapped `Operator` are written to AsyncStorage (`@hsd/token`, `@hsd/operator`), `socketService.connect(token)` runs and `authSlice` flips to `authenticated`.
- **Why needed:** issues the JWT used by every other call, and supplies the operator identity rendered on Home and Profile.

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/auth/verify-otp` |
| **Authentication** | None (public) |
| **Authorization** | None |
| **Headers** | `Content-Type: application/json` |

### Body

```json
{ "mobile": "9876543210", "email": "", "otp": "4821" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `mobile` | `string` | one of mobile/email | Normalised to last 10 digits; `^[6-9]\d{9}$` |
| `email` | `string` | one of mobile/email | **Not yet supported** |
| `otp` | `string` | yes | Exactly `^\d{4}$`. The keypad cannot produce anything else. |
| `deviceId` | `string` | optional | Accepted by the backend; **the frontend does not send it** |

## Response

**`200 OK`**

```json
{
  "success": true,
  "message": "OTP verified successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "66d0f1c2e4b0a1f2c3d4e5f6",
      "mobile": "9876543210",
      "name": "Ravi Kumar",
      "role": "picker",
      "email": null,
      "warehouse": "DS-BLR-04",
      "deviceId": "HHD-07"
    }
  }
}
```

| Field | Type | Required | Nullable | Consumed by |
|---|---|---|---|---|
| `token` | `string` (JWT) | yes | no | `storageService`, `Authorization` header |
| `user.id` | `string` | yes | no | — |
| `user.mobile` | `string` | yes | no | `Operator.phone` (formatted `+91 98765 43210`) |
| `user.name` | `string` | yes | **yes** | `Operator.name` + `initials`; `null` → `"Operator"` |
| `user.role` | `string` | yes | no | `Operator.role` (capitalised) |
| `user.email` | `string` | yes | **yes** | not rendered |
| `user.warehouse` | `string` | yes | **yes** | `Operator.zone` **and** `Operator.darkstore`; `null` → `"N/A"` |
| `user.deviceId` | `string` | **must be added** | **yes** | `Operator.deviceId`; `null` → `"N/A"` |

`authApi.mapBackendUser()` fills the remaining `Operator` fields with placeholders (`shift: 'N/A'`, `todayComplete: 0`, `accuracy: 'N/A'`, `avgTime: 'N/A'`) until the dashboard call lands.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing identity, missing OTP, non-4-digit OTP, bad mobile format |
| 400 | `OTP_INVALID` | OTP wrong, expired or already used |
| 403 | `USER_INACTIVE` | `HHDUser.isActive === false` (**to add**) |
| 429 | `RATE_LIMITED` | Too many verify attempts (**to add**) |
| 500 | `OTP_VERIFY_FAILED` | Internal verification failure or 10 s timeout |
| 503 | — | Database unavailable |

## Existing Backend Comparison

**Current contract** (`hhd.auth.controller.ts:verifyOTPHandler`):

- Accepts `{ mobile | mobileNumber, otp | enteredOTP, deviceId }`; `email` ignored.
- Validates 10 digits, non-zero, `^\d{4}$` OTP.
- Calls `verifyOTP()` under a 10 s `Promise.race`.
- Finds **or creates** the `HHDUser` (`role` defaults to `picker`, `isActive: true`), sets `lastLogin`, stores `deviceId` when supplied, then signs a JWT with `{ id }` and `JWT_EXPIRE` (default `7d`).
- Returns `data: { token, user: { id, mobile, name, role, email, warehouse } }` — the same field names the frontend reads, so the shape is already right.

**Frontend expected contract:** as above.

**Exact mismatch**

1. `deviceId` is written to the user but **not returned**, so `Operator.deviceId` is `"N/A"` until the dashboard responds.
2. `email` identity unsupported.
3. `isActive` is never checked — a deactivated operator can log in.
4. Auto-creation with no allow-list: any 10-digit number that receives an SMS becomes an active picker.
5. `verifyOTP()`'s fallback matches on `parseInt` equality, so `"0123"` matches a stored `"123"`.
6. Errors carry no `appCode` (`error` sent as a string).
7. A `1`–`5` prefixed mobile reaches `HHDUser.create()` and fails Mongoose validation → 422 with a raw schema message.

**Required change**

- Add `deviceId` (and optionally `isActive`, `lastLogin`) to the user projection.
- Support the email identity.
- Reject `isActive: false` with 403 `USER_INACTIVE`.
- Gate auto-creation behind an operator allow-list or admin pre-registration.
- Remove the `parseInt` fallback in `hhd.otp.service.ts` — exact string comparison only.
- Convert every hand-rolled error to `AppError` with an `appCode`.
- Cap verify attempts per identity; invalidate the OTP after N failures.

---

# 4. Current User

## Status

`EXISTING`

## Frontend Usage

- **Component:** `authApi.me()` in `src/services/api/authApi.ts`
- **User action:** none yet — **defined but not currently invoked.** `useAuth.bootstrap()` rehydrates the operator from AsyncStorage rather than re-fetching.
- **Why needed:** the intended session-rehydration source once the frontend stops trusting cached operator data.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/auth/me` |
| **Authentication** | Required — `Authorization: Bearer <jwt>` |
| **Authorization** | Any authenticated HHD user |
| **Headers** | `Content-Type: application/json` |
| **Path / query params** | — |
| **Body** | — |

## Response

**`200 OK`**

```json
{
  "success": true,
  "data": {
    "_id": "66d0f1c2e4b0a1f2c3d4e5f6",
    "mobile": "9876543210",
    "name": "Ravi Kumar",
    "email": null,
    "warehouse": "DS-BLR-04",
    "role": "picker",
    "isActive": true,
    "deviceId": "HHD-07",
    "lastLogin": "2026-09-04T06:55:10.221Z",
    "createdAt": "2026-08-01T09:12:00.000Z",
    "updatedAt": "2026-09-04T06:55:10.221Z"
  }
}
```

`mapBackendUser()` reads `mobile`, `name`, `role`, `warehouse`, `deviceId` — all present. `password` is excluded by `.select('-password')`.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing or invalid bearer token |
| 404 | `NOT_FOUND` | User row deleted — **should be 401 `SESSION_EXPIRED`** (see §Session below) |

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/auth/me` → `hhd.auth.controller.getMe`, guarded by `protect`.

**Why compatible:** returns the full lean `HHDUser` minus `password`. Every field `mapBackendUser` reads is present, and the frontend's `BackendUser` interface already declares `_id?` alongside `id?`, so the un-serialised Mongo id is tolerated.

*Improvement (not blocking):* serialise `_id → id` and drop `__v`/`createdAt`/`updatedAt` for consistency with the rest of the platform.

---

# 5. Logout

## Status

`EXISTING`

## Frontend Usage

- **Page:** `src/screens/profile/ProfileScreen.tsx`
- **Component:** `DangerButton` "SIGN OUT" → `useAuth().signOut()` → `authApi.logout()`
- **User action:** operator signs out at end of shift.
- **Why needed:** server-side session close. The frontend clears AsyncStorage, disconnects the socket and resets `auth`, `device` and `scanner` slices regardless of the result (the call is wrapped in `try {} catch {}`).

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/auth/logout` |
| **Authentication** | Required |
| **Authorization** | Any authenticated HHD user |
| **Body** | none (the client sends `undefined`, so no body is serialised) |

## Response

**`200 OK`**

```json
{ "success": true, "message": "Logged out successfully", "data": null }
```

The frontend ignores the body.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token — swallowed by the client |

## Existing Backend Comparison

**Existing endpoint:** `POST /api/v1/hhd/auth/logout` → `hhd.auth.controller.logout`, guarded by `protect`.

**Why compatible:** returns 200 with a message. The frontend needs nothing more.

*Note:* the handler only writes a log line — the JWT stays valid until it expires. Token revocation should land with **§6 Refresh Session**.

---

# 6. Refresh Session

## Status

`NEW`

## Frontend Usage

- **Component:** `src/components/modals/SessionExpiredModal.tsx`, `deviceSlice.sessionExpired`, `useAuth().forceSignOut()`
- **User action:** JWT expires mid-shift; the app should recover without discarding pick progress — `forceSignOut()` deliberately clears credentials only and leaves `pickSlice` intact.
- **Why needed:** `JWT_EXPIRE` defaults to `7d` and there is no renewal path, so expiry forces a full re-OTP on the shop floor. The expiry UI already exists; the API to satisfy it does not.

> Frontend caveat: `client.ts` throws on 401 but no code path currently dispatches `expireSession()`, so the modal is only reachable from the simulator. Wiring that up is frontend work; the endpoint below is the backend half.

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/auth/refresh` |
| **Authentication** | Refresh token in the body (the access token may be expired) |
| **Authorization** | Token must belong to an `isActive` HHD user |
| **Headers** | `Content-Type: application/json` |

### Body

```json
{ "refreshToken": "d41d8cd98f00b204e9800998ecf8427e...", "deviceId": "HHD-07" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `refreshToken` | `string` | yes | Opaque; must be unexpired, unrevoked and bound to this user |
| `deviceId` | `string` | optional | Must match the device the refresh token was issued to, if binding is enabled |

## Response

**`200 OK`**

```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "9f8e7d6c5b4a...",
    "expiresInSeconds": 43200
  }
}
```

| Field | Type | Required | Nullable |
|---|---|---|---|
| `token` | `string` | yes | no |
| `refreshToken` | `string` | yes (rotated on each use) | no |
| `expiresInSeconds` | `number` | yes | no |

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `refreshToken` missing |
| 401 | `REFRESH_TOKEN_INVALID` | Unknown, expired, revoked or reused token |
| 403 | `USER_INACTIVE` | Operator deactivated since issue |

## Existing Backend Comparison

**Why existing APIs cannot satisfy the frontend:** no refresh endpoint exists anywhere in `hhd.routes.ts`. `verify-otp` is the only token source and it requires a fresh OTP round trip. `logout` performs no revocation, so there is no token store to build on.

**Proposed contract:** as above. Requires a `hhd_refresh_tokens` collection (`userId`, `tokenHash`, `deviceId`, `expiresAt`, `revokedAt`, `replacedBy`) with rotation-on-use and reuse detection. `verify-otp` must additionally return `refreshToken` + `expiresInSeconds`, and `logout` must revoke the presented refresh token.

---

# 7. Dashboard

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/home/HomeScreen.tsx`
- **Component:** `OperatorCard` — fed by `dashboardApi.get()` + `dashboardApi.formatStats()` in a mount effect
- **User action:** implicit, on every Home render.
- **Why needed:** the only source of the operator's live stats tiles — today's completed count, accuracy, average pick time — plus the device id and shift window.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/dashboard` |
| **Authentication** | Required |
| **Authorization** | Any authenticated HHD user (own data only) |
| **Path / query params** | — |
| **Body** | — |

## Response

**`200 OK`**

```json
{
  "success": true,
  "data": {
    "user":   { "name": "Ravi Kumar", "deviceId": "HHD-07", "role": "picker" },
    "goals":  { "dailyTarget": 50, "shiftTarget": 25, "type": "orders" },
    "statistics": {
      "todayCompleted": 18,
      "accuracyPercent": 99,
      "averagePickTimeSeconds": 161,
      "slaCompliance": 96
    },
    "status": {
      "current": "waiting",
      "assignmentMode": "auto",
      "connectionStatus": "online",
      "nextOrderETA": null,
      "queuePosition": null
    },
    "shift": {
      "startTime": "09:00",
      "endTime": "17:00",
      "hoursWorked": 4,
      "remainingTime": 4,
      "breakScheduled": "12:00-12:30"
    },
    "notifications": []
  }
}
```

| Field | Type | Required | Nullable | Rendered as |
|---|---|---|---|---|
| `user.name` | `string` | yes | no | not read (profile wins) |
| `user.deviceId` | `string` | yes | no | `Operator.deviceId` |
| `user.role` | `string` | yes | no | not read here |
| `goals.dailyTarget` | `number` | yes | no | not rendered today |
| `goals.shiftTarget` | `number` | yes | no | not rendered today |
| `goals.type` | `string` | yes | no | not rendered today |
| `statistics.todayCompleted` | `number` | yes | no | `Operator.todayComplete` |
| `statistics.accuracyPercent` | `number` | yes | no | `` `${n}%` `` |
| `statistics.averagePickTimeSeconds` | `number` | yes | no | `"2m 41s avg"`, or `"N/A"` when `0` |
| `statistics.slaCompliance` | `number` | yes | **should be nullable** | not rendered today |
| `status.current` | `string` | yes | no | not rendered today |
| `status.assignmentMode` | `string` | yes | no | not rendered today |
| `status.connectionStatus` | `string` | yes | no | not rendered today |
| `status.nextOrderETA` | `null` | yes | yes | typed `null` in the frontend |
| `status.queuePosition` | `null` | yes | yes | typed `null` in the frontend |
| `shift.startTime` / `endTime` | `string` `HH:mm` | yes | no | `"09:00 — 17:00"` |
| `shift.hoursWorked` / `remainingTime` | `number` | yes | no | not rendered today |
| `shift.breakScheduled` | `string` | yes | no | not rendered today |
| `notifications` | `array` | yes | no | typed `unknown[]`, not rendered |

The interface is `DashboardData` in `src/services/api/dashboardApi.ts`. **Every field is required** — the frontend does not guard against missing keys.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 404 | `NOT_FOUND` | User row missing |
| 503 | — | Database unavailable |

Errors are swallowed by `HomeScreen`'s `.catch(() => {})`; the card falls back to the profile / auth operator.

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/dashboard` → `hhd.dashboard.controller.getDashboard`.

**Current contract:** field-for-field identical to the frontend interface — **this is the one endpoint whose shape already matches exactly.** The problem is the values:

| Field | Current backend behaviour |
|---|---|
| `statistics.todayCompleted` | Real — counts `hhd_completed_orders` where `completedAt` falls inside server-local today |
| `statistics.averagePickTimeSeconds` | Real — derived from `startedAt`/`completedAt`, falling back to `pickTime × 60` |
| `statistics.accuracyPercent` | **Hard-coded `100`** |
| `statistics.slaCompliance` | Real, but orders lacking `targetTime`/`startedAt`/`completedAt` are counted as **compliant**, and the value is `100` when zero orders completed |
| `goals.*` | **Hard-coded** `50 / 25 / "orders"` |
| `shift.*` | **Hard-coded** `09:00`–`17:00`, break `12:00-12:30`; `hoursWorked`/`remainingTime` derived from the server's local hour |
| `status.current` | Queries `status ∈ ['assigned','picking']` — **`'assigned'` is not in `ORDER_STATUS`**, so the branch is dead and the value is always `"waiting"` |
| `status.assignmentMode` / `connectionStatus` | **Hard-coded** `"auto"` / `"online"` |
| `notifications` | **Hard-coded** `[]` |

**Exact mismatch:** the JSON contract is correct; the data behind five of its branches is synthetic, and one branch is unreachable.

**Required change**

1. Compute `accuracyPercent` from real signals — this needs new data (mis-scan / rescan / substitution / short-pick counters; see the Gap Analysis, D19).
2. Replace `$in: ['assigned','picking']` with real `ORDER_STATUS` values (`received`, `bag_scanned`, `picking`).
3. Source `shift` from a roster model and `goals` from per-operator targets.
4. Return `slaCompliance: null` when `todayCompleted === 0`; stop counting unmeasurable orders as compliant.
5. Report `connectionStatus` from heartbeat recency rather than a literal.
6. Bucket "today" against an explicit store timezone instead of server local time.
7. Unify `pickTime` units — `hhd.rack.controller.ts` writes **minutes**, this controller multiplies by 60 to compensate.

---

# 8. Get Profile

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/profile/ProfileScreen.tsx` (and indirectly `HomeScreen` via `useProfile`)
- **Component:** `useProfile()` mount effect → `userApi.getProfile({sync: true})` → `InfoListCard` rows (Device / Darkstore / Shift / Role) + the identity block
- **User action:** implicit, whenever Profile or Home mounts.
- **Why needed:** authoritative operator identity; `sync: true` doubles as a presence ping.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/users/profile?sync=1` |
| **Authentication** | Required |
| **Authorization** | Own profile only |
| **Path params** | — |

### Query params

| Param | Type | Required | Values | Effect |
|---|---|---|---|---|
| `sync` | `string` | optional | `"1"` \| `"true"` | Touches `lastLogin` to mark presence. The frontend always sends `sync=1`. |

## Response

**`200 OK`**

```json
{
  "success": true,
  "data": {
    "id": "66d0f1c2e4b0a1f2c3d4e5f6",
    "mobile": "9876543210",
    "name": "Ravi Kumar",
    "email": null,
    "warehouse": "DS-BLR-04",
    "role": "picker",
    "deviceId": "HHD-07",
    "isActive": true,
    "lastLogin": "2026-09-04T06:55:10.221Z"
  }
}
```

| Field | Type | Required | Nullable | Rendered as |
|---|---|---|---|---|
| `id` | `string` | yes | no | — (declared in `UserProfile`) |
| `mobile` | `string` | yes | no | `Operator.phone` |
| `name` | `string` | yes | **yes** | identity heading; `null` keeps the previous value |
| `email` | `string` | yes | **yes** | not rendered |
| `warehouse` | `string` | yes | **yes** | `Darkstore` row |
| `role` | `string` | yes | no | `Role` row (capitalised) |
| `deviceId` | `string` | yes | **yes** | `Device` row |
| `isActive` | `boolean` | yes | no | not rendered |
| `lastLogin` | `string` ISO | yes | **yes** | not rendered |

`useProfile` only reads `name`, `deviceId` and `warehouse`, merging them into the cached `Operator` and leaving the rest untouched.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 404 | `NOT_FOUND` | User row deleted (should be 401 `SESSION_EXPIRED`) |

Swallowed by `useProfile`'s `.catch(() => {})` — the cached operator persists.

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/users/profile` → `hhd.user.controller.getProfile`.

**Current contract:** returns the raw lean `HHDUser` minus `password` — i.e. `_id`, `mobile`, `name`, `email`, `warehouse`, `role`, `password`-less, `isActive`, `deviceId`, `lastLogin`, `createdAt`, `updatedAt`, `__v`. `sync=1|true` updates `lastLogin`.

**Frontend expected contract:** `UserProfile` with `id: string`.

**Exact mismatch**

1. `_id` vs `id` — the declared frontend field never resolves. Nothing reads it today, so the failure is latent.
2. `createdAt` / `updatedAt` / `__v` leak.
3. `shift` and a real `darkstore` are absent — the Profile screen's `Shift` row falls back to the auth-time placeholder `"N/A"` (or, on Home, to the dashboard's hard-coded window).

**Required change**

- Serialise `_id → id`, strip `__v` and the timestamps.
- Add `shift: { startTime, endTime }` and a resolved `darkstore` (from `PickerUser` / roster) so the Profile rows stop showing `"N/A"`.

---

# 9. Update Profile

## Status

`EXISTING`

## Frontend Usage

- **Component:** `userApi.updateProfile()` in `src/services/api/userApi.ts`
- **User action:** none — **defined but not currently invoked.** No screen offers profile editing.
- **Why needed:** part of the shipped service layer, ready for an edit-profile screen.

## Request

| | |
|---|---|
| **Method** | `PUT` |
| **Endpoint** | `/api/v1/hhd/users/profile` |
| **Authentication** | Required |
| **Authorization** | Own profile only |
| **Headers** | `Content-Type: application/json` |

### Body

```json
{ "name": "Ravi Kumar", "email": "ravi@selorg.in", "warehouse": "DS-BLR-04", "deviceId": "HHD-07" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `name` | `string` | optional | trimmed |
| `email` | `string` | optional | lowercased, trimmed |
| `warehouse` | `string` | optional | trimmed |
| `mobile` | `string` | optional | `^[6-9]\d{9}$`, unique — **changing it changes the login identity** |
| `deviceId` | `string` | optional | — |

All five are optional; only supplied keys are applied (`if (x !== undefined)`).

## Response

**`200 OK`** — the updated user, same shape as §8.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 404 | `NOT_FOUND` | User row missing |
| 409 | `CONFLICT` | `mobile` already taken (Mongo duplicate key → 409 via the error middleware) |
| 422 | — | `mobile` fails the schema regex |

## Existing Backend Comparison

**Existing endpoint:** `PUT /api/v1/hhd/users/profile` → `hhd.user.controller.updateProfile`.

**Why compatible:** accepts exactly the five fields the frontend's `patch` type declares, applies only the supplied ones, and returns the saved document. The `_id`/`id` note from §8 applies but is not blocking.

*Note:* allowing `mobile` to be self-edited lets an operator move their login identity with no OTP re-verification. Worth gating before this endpoint is wired to a UI.

---

# 10. Employment Details

## Status

`EXISTING`

## Frontend Usage

- **Component:** `userApi.getEmployment()` — **defined but not currently invoked.**
- **Why needed:** intended for an expanded Profile screen (joining date, role, shift type, employer).

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/users/employment` |
| **Authentication** | Required |
| **Authorization** | Own record only |

## Response

**`200 OK`**

```json
{
  "success": true,
  "data": {
    "joiningDate": "2025-06-01T00:00:00.000Z",
    "role": "Picker",
    "shiftType": "Day",
    "employerName": "Selorg",
    "employeeId": "EMP-1183",
    "department": "Fulfilment"
  }
}
```

Returns `{}` when no `PickerUser` is linked. The frontend types this as `Record<string, unknown>`, so any shape is accepted.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/users/employment` → `hhd.user.controller.getEmployment`, reading `PickerUser.employment` via `hhdUserId`.

**Why compatible:** the frontend's `UserEmployment` is an open index signature. `{}` for an unlinked user is a valid response under that type.

---

# 11. Contract Details

## Status

`EXISTING`

## Frontend Usage

- **Component:** `userApi.getContract()` — **defined but not currently invoked.**
- **Why needed:** intended for the same expanded Profile screen.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/users/contract` |
| **Authentication** | Required |
| **Authorization** | Own record only |

## Response

**`200 OK`**

```json
{
  "success": true,
  "data": {
    "legalName": "Ravi Kumar",
    "contractStartDate": "2025-06-01T00:00:00.000Z",
    "documentId": "DOC-4471"
  }
}
```

Returns `{}` when no `PickerUser` is linked.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/users/contract` → `hhd.user.controller.getContract`, reading `PickerUser.contractInfo`.

**Why compatible:** same open-record contract as §10.

---

# 12. Linked Picker Profile

## Status

`EXISTING`

## Frontend Usage

- **Component:** `userApi.getLinkedPickerProfile()` — **defined but not currently invoked.**
- **Why needed:** surfaces the operator's photo and picker-side status on the device once the Profile screen is expanded.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/users/linked-picker-profile` |
| **Authentication** | Required |
| **Authorization** | Own link only |

## Response

**`200 OK`** — linked:

```json
{
  "success": true,
  "data": {
    "linked": true,
    "picker": {
      "name": "Ravi Kumar",
      "email": "ravi@selorg.in",
      "phone": "9876543210",
      "status": "ACTIVE",
      "photoUri": "https://cdn.selorg.in/pickers/rk.jpg"
    }
  }
}
```

**`200 OK`** — not linked:

```json
{ "success": true, "data": { "linked": false, "picker": null } }
```

| Field | Type | Required | Nullable |
|---|---|---|---|
| `linked` | `boolean` | yes | no |
| `picker` | `object` | yes | **yes** (`null` when unlinked) |
| `picker.name` / `email` / `phone` / `status` / `photoUri` | `string` | optional | yes |

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/users/linked-picker-profile` → `hhd.user.controller.getLinkedPickerProfile`.

**Why compatible:** an exact structural match for `LinkedPickerProfile`, including the `{linked:false, picker:null}` empty case the frontend explicitly handles. The controller selects `name email phone status locationType contractInfo employment photoUri` — a superset of the five fields the frontend declares, which is safe.

---

# 13. Heartbeat

## Status

`EXISTING`

## Frontend Usage

- **Page:** app-wide — `src/app/AppInit.tsx`
- **Component:** `deviceApi.heartbeat()` immediately after authentication, then every `HEARTBEAT_INTERVAL_MS` (30 000 ms). `userApi.heartbeat({deviceId, batteryLevel})` also exists but is **not currently invoked**.
- **User action:** none — background presence.
- **Why needed:** keeps `PickerUser.lastSeenAt` fresh so the operator stays eligible for auto-assignment.

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/users/heartbeat` |
| **Authentication** | Required |
| **Authorization** | Own record only |
| **Headers** | `Content-Type: application/json` |

### Body

`deviceApi.heartbeat()` sends **no body**. `userApi.heartbeat()` sends:

```json
{ "deviceId": "HHD-07", "batteryLevel": 82 }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `deviceId` | `string` | optional | trimmed; persisted to `HHDUser.deviceId` |
| `batteryLevel` | `number` | optional | **should be** `0 ≤ n ≤ 100` — not currently range-checked |

## Response

**`200 OK`** — linked picker:

```json
{
  "success": true,
  "data": { "lastSeenAt": "2026-09-04T07:01:00.000Z", "linked": true, "deviceId": "HHD-07", "hsdDeviceOnline": false }
}
```

**`200 OK`** — no linked picker:

```json
{
  "success": true,
  "message": "No picker account for this mobile; heartbeat recorded on HHD only",
  "data": { "lastSeenAt": null, "linked": false, "hsdDeviceOnline": false }
}
```

The frontend discards the body in both cases.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token — swallowed by the client |
| 404 | `NOT_FOUND` | User row missing |
| 429 | — | Global IP rate limit (30 s cadence is well inside it) |

## Existing Backend Comparison

**Existing endpoint:** `POST /api/v1/hhd/users/heartbeat` → `hhd.user.controller.postHeartbeat`.

**Why compatible:** both optional fields are already handled, an absent body is fine, and the unlinked-picker branch returns 200 rather than an error — which matches the frontend's fire-and-forget usage exactly.

*Minor:* `batteryLevel` should be range-checked, and the frontend should switch to `userApi.heartbeat()` so the battery level it already tracks in `deviceSlice` actually reaches the server.

---

# 14. Current Device

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Component:** `deviceApi.current()` in `src/services/api/deviceApi.ts` — **defined but not currently invoked.** `DeviceStatusStrip` renders `SEED.deviceId` / `SEED.darkstore` constants.
- **Why needed:** the intended source of the device id, darkstore and shift shown in the persistent status strip and on Profile.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/devices/current` |
| **Authentication** | Required |
| **Authorization** | Own device assignment only |

## Response

**`200 OK`** — target contract:

```json
{
  "success": true,
  "data": {
    "deviceId": "HHD-07",
    "deviceAssigned": true,
    "darkstore": "DS-BLR-04",
    "shift": { "startTime": "09:00", "endTime": "18:00" }
  }
}
```

| Field | Type | Required | Nullable | Maps to |
|---|---|---|---|---|
| `deviceId` | `string` | yes | **yes** (unassigned) | `DeviceInfo.deviceId` |
| `deviceAssigned` | `boolean` | yes | no | — |
| `darkstore` | `string` | **must be added** | yes | `DeviceInfo.darkstore` |
| `shift.startTime` / `endTime` | `string` `HH:mm` | **must be added** | yes | `DeviceInfo.shift` (`"09:00 — 18:00"`) |

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token (the controller currently returns a bare `{success:false, message:'Unauthorized'}` with no `appCode`) |

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/devices/current` → `hhd.devices.controller.getCurrentDevice`.

**Current contract:**

```json
{ "success": true, "data": { "deviceId": "HHD-07", "deviceAssigned": true } }
```

Resolution chain: `HHDUser → PickerUser (hhdUserId) → PickerDevice (assignedTo, status: 'assigned')`. Returns `{ deviceId: null, deviceAssigned: false }` when either link is missing.

**Frontend expected contract:** `DeviceInfo = { deviceId: string; darkstore: string; shift: string }` — all three **non-nullable**.

**Exact mismatch**

1. `darkstore` and `shift` are absent from the response.
2. `deviceId` can be `null`, but `DeviceInfo.deviceId` is declared non-nullable.
3. The 401 path bypasses `AppError`, so no `appCode` reaches the client.

**Required change**

- Add `darkstore` (from `HHDUser.warehouse` or the resolved `PickerUser` store) and `shift` (from roster data).
- Either make `deviceId` nullable in the frontend type or return `"N/A"`.
- Route the unauthorised path through `AppError(..., 401, 'AUTH_REQUIRED')`.

---

# 15. Current Assigned Order

## Status

`NEW`

## Frontend Usage

- **Pages:** `HomeScreen` (pending-order CTA) → `OrderReceivedScreen` → `BagScanScreen` → `OrderOverviewScreen` → `ActivePickScreen` → `CompletionScreen` → `PhotoScreen` → `RackScanScreen` → `OrderCompleteScreen`
- **Components:** `OrderAssignedCard`, `BagLinkedChip`, `PickListRow`, `ProductCard`, `QtyBinCard`, `SubHeader`
- **User action:** taps "View 1 pending order →"; every subsequent screen reads `pickSlice.order` and `pickSlice.items`.
- **Why needed:** **this is the endpoint that makes the pick flow real.** `pickSlice` is currently initialised from `src/mock/order.ts` and `src/mock/items.ts`, and `setOrder` / `setItems` are never dispatched. No existing endpoint returns the composite shape the eight order screens render.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/orders/current` |
| **Authentication** | Required |
| **Authorization** | `picker` role; returns only the caller's own assignment |
| **Headers** | `Content-Type: application/json` |
| **Path params** | — |

### Query params

| Param | Type | Required | Default | Effect |
|---|---|---|---|---|
| `includeItems` | `boolean` | optional | `true` | Include the pick list inline, saving a second round trip |

## Response

**`200 OK`** — an order is assigned:

```json
{
  "success": true,
  "data": {
    "order": {
      "id": "ORD-2048",
      "status": "received",
      "priority": "high",
      "zone": "Zone A",
      "zoneLabel": "Zone A · Fresh",
      "lines": 5,
      "units": 6,
      "assignedAt": "2026-09-04T07:11:00.000Z",
      "slaDueAt": "2026-09-04T07:19:00.000Z",
      "targetTimeSeconds": 480,
      "recommendedBagSize": "25L Medium",
      "bag": { "code": "BAG-25-M-4471", "size": "M", "sizeLabel": "25L Medium", "status": "scanned" },
      "rack": { "code": "Rack-D1-Slot3", "slot": "D1·S3", "rider": "Ravi Kumar", "riderId": "RID-118" }
    },
    "items": [
      {
        "id": "66d0f2a1e4b0a1f2c3d4e601",
        "name": "Amul Gold Milk",
        "itemCode": "SKU-88213",
        "crate": "CR-1183",
        "packSize": "500 ml",
        "mrp": 34,
        "expiryDate": "2026-09-12T00:00:00.000Z",
        "bin": "A3-04",
        "qty": 2,
        "scannedQty": 0,
        "status": "pending",
        "category": "Fresh"
      }
    ]
  }
}
```

**`200 OK`** — nothing assigned:

```json
{ "success": true, "data": { "order": null, "items": [] } }
```

### Field reference — `order`

| Field | Type | Required | Nullable | Rendered by |
|---|---|---|---|---|
| `id` | `string` | yes | no | `SubHeader`, every screen title |
| `status` | enum `pending\|received\|bag_scanned\|picking\|completed` | yes | no | `pickSlice.order.status` |
| `priority` | enum `low\|medium\|high\|urgent` | yes | no | `OrderAssignedCard` priority chip |
| `zone` | enum `Zone A..Zone D` | yes | no | filtering |
| `zoneLabel` | `string` | yes | no | `OrderAssignedCard` (`"Zone A · Fresh"`) |
| `lines` | `number` | yes | no | `"PICK LIST · 5 LINES"` |
| `units` | `number` | yes | no | `"6 UNITS"`, `SubHeader` meta, `Completion` subtitle |
| `assignedAt` | `string` ISO 8601 | yes | no | formatted client-side to `"12:41 PM"` |
| `slaDueAt` | `string` ISO 8601 | yes | **yes** | drives the live `"8 min left"` countdown |
| `targetTimeSeconds` | `number` | yes | yes | vs-target maths on `OrderComplete` |
| `recommendedBagSize` | `string` | yes | yes | `OrderAssignedCard`, `BagScan` copy |
| `bag` | `object` | yes | **yes** (before the bag scan) | `BagLinkedChip`, `Completion`, `RackScan` |
| `bag.code` | `string` | yes | no | `Bag.code` |
| `bag.size` | `string` | yes | yes | raw parsed size |
| `bag.sizeLabel` | `string` | yes | no | `Bag.size` — the human label the UI shows |
| `bag.status` | enum `scanned\|in_use\|photo_taken\|completed` | yes | no | — |
| `rack` | `object` | yes | **yes** | `RackScanScreen` target line, `OrderComplete` |
| `rack.code` | `string` | yes | no | `Rack.code` |
| `rack.slot` | `string` | yes | no | `Rack.slot` (`"D1·S3"`) |
| `rack.rider` | `string` | yes | no | `Rack.rider` |
| `rack.riderId` | `string` | optional | yes | — |

### Field reference — `items[]`

| Field | Type | Required | Nullable | Rendered by |
|---|---|---|---|---|
| `id` | `string` | yes | no | `PickItem.id`; must be the value accepted by `PUT /items/:itemId/not-found` |
| `name` | `string` | yes | no | `ProductCard`, `PickListRow`, `CompletionRow` |
| `itemCode` | `string` | yes | no | SKU for substitutes / issue reporting |
| `crate` | `string` | yes | yes | `"CRATE CR-1183"`; also the barcode the scanner submits |
| `packSize` | `string` | yes | yes | `PickItem.gram` (`"500 ml"`) |
| `mrp` | `number` | yes | yes | `PickItem.mrp` — the frontend renders `"₹34"`, so it currently expects a **pre-formatted string**; returning a number requires a one-line frontend formatter |
| `expiryDate` | `string` ISO | yes | **yes** | `PickItem.expiry` (`"12 Sep"`, `"—"` when null) |
| `bin` | `string` | yes | yes | `QtyBinCard`, `PickListRow` |
| `qty` | `number` | yes | no | `PickItem.qty`, `selectQtyLabel`, `totalUnits` |
| `scannedQty` | `number` | yes | no | `pickSlice.scannedCount` on resume |
| `status` | enum `pending\|scanned\|not_found\|substituted\|completed` | yes | no | `PickItem.status` |
| `category` | enum `Fresh\|Snacks\|Grocery\|Care` | optional | yes | not rendered today |

> **Enum constraint:** `status` must be restricted to the frontend's `HsdItemStatus` union. `POST /pick/report-issue` currently writes `short` / `reassigned` / `on_hold` / `picked` into `HHDItem.status`; those must be mapped (e.g. `short → not_found`, `reassigned → pending`) before serialisation, or the frontend renders an unknown state.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 401 | `SESSION_EXPIRED` | Token expired |
| 403 | `ACCESS_DENIED` | Caller is not a picker |
| 503 | — | Database unavailable |

No 404 — "nothing assigned" is a `200` with `order: null`, so the Home screen can render its waiting state without treating it as a failure.

## Existing Backend Comparison

**Why existing APIs cannot satisfy the frontend**

- `GET /orders/status/pending` returns raw `HHDOrder` documents: `orderId`, `zone`, `priority`, `status`, `itemCount`, `targetTime`, `pickTime`, `bagId`, `rackLocation`, `riderName`, `riderId`, `startedAt`, `completedAt`. It has **no** `assignedAt`, no `lines` vs `units` split, no `slaDueAt`, no `recommendedBagSize`, and no nested `bag` / `rack` objects.
- `GET /orders/:orderId` returns `{ order, items }` — structurally the closest existing endpoint — but the fields inside are still the raw schema, the item documents lack `crate` / `packSize` / `mrp` / `expiryDate` / `scannedQty` entirely, and the handler **deliberately drops the ownership filter** (`if (!order) order = await HHDOrder.findOne({ orderId })`), so it cannot be exposed to a device as-is.
- `GET /items/order/:orderId` covers only the items half and shares the same missing fields.
- Nothing anywhere resolves "the order currently assigned to *me*" — `HHDOrder.userId` is only ever set by `POST /orders`.

**Proposed endpoint contract:** as documented above.

**Expected request:** `GET /orders/current` with a bearer token; no body.

**Expected response:** `{ order, items }` or `{ order: null, items: [] }`.

**Expected errors:** 401 / 403 / 503 only.

**Backend prerequisites (see the Gap Analysis)**

- `HHDItem`: add `crate`, `packSize`, `mrp`, `expiryDate`, `scannedQuantity`.
- `HHDOrder`: add `lineCount`, `unitCount`, `assignedAt`, `slaDueAt`, `recommendedBagSize`, `targetRackCode`, `targetRiderName`.
- An assignment mechanism that populates `HHDOrder.userId`.

---

# 16. Orders By Status

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Component:** `orderApi.pending()` in `src/services/api/orderApi.ts` — **defined but not currently invoked.**
- **Page (intended):** `HomeScreen`, whose CTA reads `"View 1 pending order →"` with a **hard-coded count**.
- **Why needed:** supplies the real pending-order count and list once Home stops hard-coding `1`.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/orders/status/:status` |
| **Authentication** | Required |
| **Authorization** | Own orders only (`userId` scoped) |

### Path params

| Param | Type | Required | Values |
|---|---|---|---|
| `status` | `string` | yes | `pending \| received \| bag_scanned \| picking \| completed` (backend also permits `photo_verified`, `rack_assigned`, `handed_off`) |

### Query params

| Param | Type | Required | Default | Notes |
|---|---|---|---|---|
| `page` | `number` | optional | `1` | **Not currently supported** on this route |
| `limit` | `number` | optional | `20`, max `100` | **Not currently supported** on this route |

## Response

**`200 OK`** — target contract (same order shape as §15):

```json
{
  "success": true,
  "data": [
    {
      "id": "ORD-2048",
      "status": "pending",
      "priority": "high",
      "zone": "Zone A",
      "zoneLabel": "Zone A · Fresh",
      "lines": 5,
      "units": 6,
      "assignedAt": "2026-09-04T07:11:00.000Z",
      "slaDueAt": "2026-09-04T07:19:00.000Z",
      "recommendedBagSize": "25L Medium",
      "bag": null,
      "rack": { "code": "Rack-D1-Slot3", "slot": "D1·S3", "rider": "Ravi Kumar" }
    }
  ],
  "pagination": { "total": 1, "page": 1, "limit": 20, "pages": 1, "hasNextPage": false, "hasPrevPage": false }
}
```

Empty result: `data: []` with `pagination.total: 0` — **not** a 404.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `status` outside the enum (**to add** — currently any string is queried, silently returning `[]`) |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/orders/status/:status` → `hhd.order.controller.getOrdersByStatus`.

**Current contract:**

```json
{ "success": true, "count": 1, "data": [ { "_id": "...", "orderId": "ORD-2048", "userId": "...", "zone": "Zone A", "priority": "high", "status": "pending", "itemCount": 6, "targetTime": 8, "createdAt": "...", "updatedAt": "...", "__v": 0 } ] }
```

Correctly scoped by `userId`, sorted `createdAt: -1`. No pagination. No status-enum validation.

**Frontend expected contract:** `HsdOrder[]` — see §15 for the full field list.

**Exact mismatch**

1. `orderId` → `id`.
2. `itemCount` is a single number; the UI needs both `lines` (5) and `units` (6).
3. `assignedAt`, `slaLabel`/`slaDueAt`, `recommendedBag` are absent.
4. `bag` and `rack` are flat scalars (`bagId`, `rackLocation`, `riderName`), not the nested objects the frontend types declare.
5. `_id`, `userId`, `__v`, `createdAt`, `updatedAt` leak.
6. `count` sits beside `data` instead of a `pagination` object; no `page`/`limit`.
7. An invalid `:status` returns an empty list rather than a 400.

**Required change:** project through the same view-model mapper as §15, add `page`/`limit` with `ResponseFormatter.paginated`, and validate `:status` against `ORDER_STATUS`.

---

# 17. Update Order Status

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Pages:** `HomeScreen` (accept), `OrderOverviewScreen` (start picking)
- **Components:** `usePickSession().accept()` → `orderApi.accept()` → `{status:'received'}`; `usePickSession().startPicking()` → `orderApi.setStatus()` → `{status:'picking'}`
- **User action:** "View 1 pending order →" and "START PICKING →".
- **Why needed:** records that the operator has taken the order and begun picking, and starts the pick-time clock server-side.

## Request

| | |
|---|---|
| **Method** | `PUT` |
| **Endpoint** | `/api/v1/hhd/orders/:orderId/status` |
| **Authentication** | Required |
| **Authorization** | Order must be assigned to the caller |
| **Headers** | `Content-Type: application/json`, `Idempotency-Key: <uuid>` (**to add** — the client retries on timeout) |

### Path params

| Param | Type | Required | Validation |
|---|---|---|---|
| `orderId` | `string` | yes | Business order id (e.g. `ORD-2048`), **not** a Mongo `_id` |

### Body

```json
{ "status": "picking" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `status` | enum | yes | `pending\|received\|bag_scanned\|picking\|completed` — must be a legal transition from the current state |
| `bagId` | `string` | optional | not sent by this frontend |
| `rackLocation` | `string` | optional | not sent by this frontend |
| `riderName` / `riderId` | `string` | optional | not sent by this frontend |
| `pickTime` | `number` | optional | not sent by this frontend |
| `priority` | enum | optional | not sent by this frontend |

The frontend sends **only** `status`.

### Required transitions

| From | Allowed to |
|---|---|
| `pending` | `received` |
| `received` | `bag_scanned`, `pending` (release) |
| `bag_scanned` | `picking` |
| `picking` | `completed` |
| `completed` | — (terminal) |

## Response

**`200 OK`** — the updated order in the §15 `order` shape:

```json
{ "success": true, "data": { "id": "ORD-2048", "status": "picking", "startedAt": "2026-09-04T07:12:40.000Z" } }
```

The frontend's declared return types (`{accepted: true}` / `{status}`) are synthetic — the real body is discarded — so any superset is acceptable.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `status` missing or outside the enum |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Order belongs to another operator |
| 404 | `NOT_FOUND` | No such order |
| 409 | `INVALID_TRANSITION` | Illegal state change (**to add**) |

All of these are currently swallowed by `usePickSession`'s `catch {}` — which is why the 404 described below is invisible today.

## Existing Backend Comparison

**Existing endpoint:** `PUT /api/v1/hhd/orders/:orderId/status` → `hhd.order.controller.updateOrderStatus`.

**Current contract:**

- Looks up `HHDOrder.findOne({ orderId, userId })`; 404 `NOT_FOUND` on a miss.
- Applies any supplied field; `status` is cast with `as (typeof order.status)` with **no enum check** at the controller layer.
- Sets `startedAt` on the first `picking`, `completedAt` on `completed`.
- Returns the raw saved document.

**Frontend expected contract:** as above.

**Exact mismatch**

1. **404 for every order in practice** — no code path assigns `userId`, so `{orderId, userId}` never matches an order the device did not itself create.
2. Ownership failure is reported as 404, not 403 — the client cannot distinguish "not yours" from "does not exist".
3. No transition guard: `completed` can be set before a single scan; `picking → received` is accepted.
4. Backend accepts `photo_verified` / `rack_assigned` / `handed_off`, which the frontend union cannot represent.
5. Raw document returned (`_id`, `userId`, `__v`).
6. No `Idempotency-Key` handling, while the client retries PUT once on timeout.

**Required change:** add assignment (prerequisite), validate `status` against the transition table with 409 on violation, return 403 for ownership failures, honour `Idempotency-Key`, and project through the view-model mapper.

---

# 18. Complete Assigned Order

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/order/CompletionScreen.tsx`
- **Component:** `PrimaryButton` "CONFIRM → BAG PHOTO" → `usePickSession().confirmToPhoto()` → `orderApi.completePick()`
- **User action:** operator confirms all items are picked and moves to photo verification.
- **Why needed:** marks the pick phase complete before proof-of-pack.

## Request

| | |
|---|---|
| **Method** | `PUT` |
| **Endpoint** | `/api/v1/hhd/orders/assignorders/:orderId/status` |
| **Authentication** | Required |
| **Authorization** | Order must be assigned to the caller — **not enforced today** |
| **Headers** | `Content-Type: application/json`, `Idempotency-Key: <uuid>` (**to add**) |

### Path params

| Param | Type | Required | Validation |
|---|---|---|---|
| `orderId` | `string` | yes | Business order id |

### Body

```json
{ "status": "completed" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `status` | enum | yes | Must be a member of `ORDER_STATUS`. **Currently only checked for truthiness.** |

## Response

**`200 OK`**

```json
{
  "success": true,
  "message": "AssignOrder status updated to completed",
  "data": { "id": "ORD-2048", "status": "completed", "completedAt": "2026-09-04T07:18:02.000Z" }
}
```

The frontend discards the body (its declared type is a synthetic `{status:'completed'}`).

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `BAD_REQUEST` | `status` missing |
| 400 | `VALIDATION_ERROR` | `status` outside the enum (**to add**) |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Order belongs to another operator (**to add**) |
| 404 | `NOT_FOUND` | No such order |
| 409 | `INVALID_TRANSITION` | Not all items resolved (**to add**) |

## Existing Backend Comparison

**Existing endpoint:** `PUT /api/v1/hhd/orders/assignorders/:orderId/status` → `hhd.order.controller.updateAssignOrderStatus`.

**Current contract:**

- Operates on the **raw `assignorders` collection** via `mongoose.connection.collection('assignorders')` — no Mongoose model, no schema, no enum.
- `findOne({ orderId })` with **no `userId` filter whatsoever**.
- Writes `{ status, updatedAt }`, plus `completedAt` when `status === 'completed'`.
- Returns the re-fetched raw document.

**Frontend expected contract:** as above.

**Exact mismatch**

1. **Wrong data store.** Every other step of this flow (`accept`, `startPicking`, item scans, bag scan, rack scan) reads and writes `hhd_orders`. This one endpoint writes `assignorders`. The two are never reconciled, so the order is "completed" in one store and still `picking` in the other.
2. **No ownership check** — any authenticated picker can complete any order id in the system (IDOR).
3. No enum validation on `status`.
4. No completeness guard — the call succeeds even if items are still `pending`.
5. Raw document returned (`_id`, `userId`, `__v`).

**Required change**

- Point this at `hhd_orders` (recommended) and keep `assignorders` in sync through `eventBus`, **or** give `assignorders` a real Mongoose model and make it the single source of truth. Do not leave both.
- Add a `userId` ownership filter and return 403 on mismatch.
- Validate `status` against `ORDER_STATUS`.
- Reject the transition (409) unless every `HHDItem` for the order is `scanned`, `not_found` or `substituted`.
- Honour `Idempotency-Key`.

---

# 19. Order Summary

## Status

`NEW`

## Frontend Usage

- **Page:** `src/screens/order/OrderCompleteScreen.tsx`
- **Component:** `StatsCard` — three tiles: `PICK TIME`, `RACK`, `VS TARGET`
- **User action:** implicit, on the final screen of the flow.
- **Why needed:** those three tiles read `mockCompleteStats` from `src/mock/order.ts` (`"2m 18s"`, `"D1·S3"`, `"−22s"`) — hard-coded values shown to the operator as if they were their own performance.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/orders/:orderId/summary` |
| **Authentication** | Required |
| **Authorization** | Order must belong to the caller |

### Path params

| Param | Type | Required | Validation |
|---|---|---|---|
| `orderId` | `string` | yes | Business order id |

## Response

**`200 OK`**

```json
{
  "success": true,
  "data": {
    "orderId": "ORD-2048",
    "pickTimeSeconds": 138,
    "targetTimeSeconds": 160,
    "varianceSeconds": -22,
    "rack": { "code": "Rack-D1-Slot3", "slot": "D1·S3", "rider": "Ravi Kumar" },
    "bag": { "code": "BAG-25-M-4471", "sizeLabel": "25L Medium" },
    "units": 6,
    "lines": 5,
    "itemsPicked": 5,
    "itemsNotFound": 0,
    "itemsSubstituted": 0,
    "startedAt": "2026-09-04T07:12:40.000Z",
    "completedAt": "2026-09-04T07:14:58.000Z"
  }
}
```

| Field | Type | Required | Nullable | Rendered as |
|---|---|---|---|---|
| `pickTimeSeconds` | `number` | yes | no | `PICK TIME` → `"2m 18s"` |
| `targetTimeSeconds` | `number` | yes | **yes** | — |
| `varianceSeconds` | `number` | yes | **yes** | `VS TARGET` → `"−22s"`; negative = ahead of target |
| `rack.slot` | `string` | yes | no | `RACK` → `"D1·S3"` |
| `rack.code` / `rack.rider` | `string` | yes | yes | — |
| `bag.code` / `bag.sizeLabel` | `string` | yes | yes | — |
| `units` / `lines` | `number` | yes | no | — |
| `itemsPicked` / `itemsNotFound` / `itemsSubstituted` | `number` | yes | no | could replace `selectCompletionItems`' hard-coded labels |
| `startedAt` / `completedAt` | `string` ISO | yes | yes | — |

**Units:** seconds throughout. `HHDOrder.pickTime` is currently stored in **minutes** by `hhd.rack.controller.ts` while `hhd.dashboard.controller.ts` treats it as minutes-to-seconds; this endpoint must normalise.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Order belongs to another operator |
| 404 | `NOT_FOUND` | Order not found in `hhd_orders` or `hhd_completed_orders` |

## Existing Backend Comparison

**Why existing APIs cannot satisfy the frontend**

- `GET /orders/completed` returns the caller's **entire** completed history with no per-order lookup and no variance computation; the frontend would have to fetch and scan the whole list.
- `GET /orders/:orderId` reads `hhd_orders` — but `POST /racks/scan` **hard-deletes the order from `hhd_orders`** after copying it to `hhd_completed_orders`, so by the time `OrderCompleteScreen` renders, that endpoint 404s for the order just finished.
- Neither computes `varianceSeconds`, and neither returns the `"D1·S3"` slot label.

**Proposed contract:** as above.

**Expected request:** `GET /orders/ORD-2048/summary`, bearer token, no body.

**Expected response:** the summary object.

**Expected errors:** 401 / 403 / 404.

**Implementation note:** read `hhd_completed_orders` first, fall back to `hhd_orders`; derive `varianceSeconds = pickTimeSeconds − targetTimeSeconds`; build `slot` as `` `${rackIdentifier}·S${slotNumber}` ``; aggregate the item counts from `hhd_items`.

---

# 20. Order Items

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Pages:** `OrderOverviewScreen` (pick list), `ActivePickScreen` (current item), `CompletionScreen` (summary rows)
- **Component:** `usePickSession().startPicking()` → `itemApi.listForOrder(orderId)`
- **User action:** "START PICKING →".
- **Why needed:** the pick list itself — product name, crate, pack size, MRP, expiry, bin and quantity for every line.

> **Live behaviour:** `startPicking()` awaits this call and **discards the result** — `pickSlice.setItems` is never dispatched, so the screens render `mockItems` regardless. Wiring it up is frontend work; the contract below is what it must return when that happens.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/items/order/:orderId` |
| **Authentication** | Required |
| **Authorization** | Order must belong to the caller (**not enforced today**) |

### Path params

| Param | Type | Required |
|---|---|---|
| `orderId` | `string` | yes |

### Query params

| Param | Type | Required | Values | Notes |
|---|---|---|---|---|
| `status` | `string` | optional | any `ITEM_STATUS` | Supported by the backend; **the frontend never sends it** |

## Response

**`200 OK`** — target contract (the `items[]` shape from §15):

```json
{
  "success": true,
  "data": [
    {
      "id": "66d0f2a1e4b0a1f2c3d4e601",
      "name": "Amul Gold Milk",
      "itemCode": "SKU-88213",
      "crate": "CR-1183",
      "packSize": "500 ml",
      "mrp": 34,
      "expiryDate": "2026-09-12T00:00:00.000Z",
      "bin": "A3-04",
      "qty": 2,
      "scannedQty": 0,
      "status": "pending",
      "category": "Fresh"
    }
  ]
}
```

Sorted by `createdAt` ascending — this is the pick order the operator walks. Empty order → `data: []`.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Order belongs to another operator (**to add**) |
| 404 | `NOT_FOUND` | Order does not exist (**to add** — currently returns `[]`) |

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/items/order/:orderId` → `hhd.item.controller.getOrderItems`.

**Current contract:**

```json
{ "success": true, "count": 5, "data": [ { "_id": "...", "orderId": "ORD-2048", "itemCode": "SKU-88213", "name": "Amul Gold Milk", "quantity": 2, "category": "Fresh", "status": "pending", "substituteItemCode": null, "location": "A3-04", "notes": null, "createdAt": "...", "updatedAt": "...", "__v": 0 } ] }
```

**Frontend expected contract:** `PickItem[]`.

**Exact mismatch**

| Frontend field | Backend | Gap |
|---|---|---|
| `id` | `_id` | rename |
| `name` | `name` | ✔ |
| `crate` | — | **field does not exist in `HHDItem`** |
| `gram` | — | **field does not exist** (`packSize`) |
| `mrp` | — | **field does not exist** |
| `expiry` | — | **field does not exist** (`expiryDate`) |
| `bin` | `location` | rename — and `reportIssue` overwrites `location` with a bin id, so semantics must be pinned down |
| `qty` | `quantity` | rename |
| `status` | `status` | backend enum is a superset; `reportIssue` writes `short`/`reassigned`, which the frontend cannot render |
| — | `scannedQty` | **no partial-progress field exists**, so a 2-unit line cannot be resumed |

Also: no ownership check (any picker can read any order's items), no 404 for a non-existent order, `count` beside `data` instead of `pagination`, and `_id`/`__v`/timestamps leaking.

**Required change:** add the four missing `HHDItem` fields plus `scannedQuantity`; project to the frontend field names; clamp `status` to the frontend union; add an ownership check; return 404 for an unknown order.

---

# 21. Register Item Scan

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/order/ActivePickScreen.tsx`
- **Component:** `ScannerViewport` / "◉ SCAN ITEM" → `useScanner('pick')` → `scanRunner.registerItemScan()`
- **User action:** operator pulls the trigger or taps the viewport for each unit.
- **Why needed:** **the core loop of the app.** It must persist pick progress and drive the `success` / `duplicate` / `reject` feedback overlay.

> **Live behaviour:** `scanRunner` posts to `POST /scanned-items` (§22), not to this endpoint. `POST /items/scan` exists and is never called. The recommendation is to point the scanner here and extend this handler, since it is the only one that mutates item state.

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/items/scan` |
| **Authentication** | Required |
| **Authorization** | Order must belong to the caller |
| **Headers** | `Content-Type: application/json`, `Idempotency-Key: <uuid>` (**required** — the client retries POST once on timeout, and a double-count corrupts the pick) |

### Body — target contract

```json
{
  "orderId": "ORD-2048",
  "barcodeData": "CR-1183",
  "barcodeType": "code128",
  "deviceId": "HHD-07",
  "scannedAt": "2026-09-04T07:13:11.482Z"
}
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `orderId` | `string` | yes | Must be assigned to the caller |
| `barcodeData` | `string` | yes | 1–128 chars. Resolved against `itemCode` **or** `crate` on the order's items |
| `barcodeType` | enum | optional | `qr\|ean13\|ean8\|code128\|code39\|upc\|other`, default `other` |
| `deviceId` | `string` | optional | For the audit trail |
| `scannedAt` | `string` ISO | optional | Device timestamp; server time wins if absent |

The current handler takes `{ orderId, itemCode }` instead — see the comparison.

## Response — target contract

**`200 OK`** — accepted:

```json
{
  "success": true,
  "data": {
    "verdict": "success",
    "item": { "id": "66d0f2a1e4b0a1f2c3d4e601", "name": "Amul Gold Milk", "qty": 2, "scannedQty": 1, "status": "pending" },
    "orderProgress": { "scannedUnits": 1, "totalUnits": 6, "lineIndex": 0, "linesRemaining": 5, "pickComplete": false },
    "orderStatus": "picking"
  }
}
```

**`200 OK`** — duplicate (the unit is already fully scanned):

```json
{
  "success": true,
  "data": {
    "verdict": "duplicate",
    "message": "This unit is already in the bag.",
    "item": { "id": "66d0f2a1e4b0a1f2c3d4e601", "name": "Amul Gold Milk", "qty": 2, "scannedQty": 2, "status": "scanned" },
    "orderProgress": { "scannedUnits": 2, "totalUnits": 6, "lineIndex": 1, "linesRemaining": 4, "pickComplete": false }
  }
}
```

**`200 OK`** — rejected (barcode not on this order):

```json
{
  "success": true,
  "data": { "verdict": "reject", "message": "This item isn't part of ORD-2048.", "item": null, "orderProgress": { "scannedUnits": 2, "totalUnits": 6, "pickComplete": false } }
}
```

| Field | Type | Required | Nullable | Maps to |
|---|---|---|---|---|
| `verdict` | enum `success\|duplicate\|reject` | yes | no | `ScanKind` → `ScanFeedbackOverlay` |
| `message` | `string` | on non-success | no | overlay detail line |
| `item` | `object` | yes | **yes** (`reject`) | `ProductCard` refresh |
| `item.scannedQty` / `item.qty` | `number` | yes | no | `selectQtyLabel` → `"(1/2)"` |
| `orderProgress.scannedUnits` / `totalUnits` | `number` | yes | no | progress bar, `"1/6 units"` |
| `orderProgress.lineIndex` | `number` | yes | no | `"ITEM 1 of 5"` |
| `orderProgress.pickComplete` | `boolean` | yes | no | triggers navigation to `Completion` |
| `orderStatus` | enum | yes | no | `pickSlice.order.status` |

> **Design note:** `duplicate` and `reject` are returned as **HTTP 200 with a verdict**, not as 4xx. The scanner treats them as normal outcomes with distinct overlays, and using 4xx would route them into the generic error path where `.catch(() => {})` discards them. Only genuine failures (auth, unknown order, server fault) should be non-2xx.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `orderId` or `barcodeData` missing / malformed |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Order belongs to another operator |
| 404 | `ORDER_NOT_FOUND` | Unknown order |
| 409 | `ORDER_NOT_PICKABLE` | Order is not in `bag_scanned` / `picking` |

## Existing Backend Comparison

**Existing endpoint:** `POST /api/v1/hhd/items/scan` → `hhd.item.controller.scanItem`.

**Current contract:**

Request `{ orderId, itemCode }`; both required. Finds `HHDItem.findOne({ orderId, itemCode })`, 404 if absent, sets `status = 'scanned'` and `scannedAt = now`, returns the raw item.

**Frontend expected contract:** as documented above.

**Exact mismatch**

1. **Field name:** the scanner produces a barcode (`item.crate`, e.g. `CR-1183`), not an `itemCode`. The handler matches only on `itemCode`.
2. **Quantity ignored:** one scan marks a `quantity: 2` line fully `scanned`. There is no `scannedQuantity` to increment.
3. **No verdict:** a repeat scan silently re-marks the item and returns 200 `success`; a foreign barcode returns a bare 404. Neither maps to the `duplicate` / `reject` overlays.
4. **No progress payload:** the frontend has to recompute `scannedUnits`, `lineIndex` and `pickComplete` locally, which is exactly why state is lost on restart.
5. **No order transition:** the parent order is not moved to `picking`.
6. **No ownership check:** `findOne({ orderId, itemCode })` ignores `userId`.
7. **No idempotency:** the client's automatic retry double-counts once quantity tracking exists.

**Required change:** accept `barcodeData` and resolve it against `itemCode` **or** `crate`; add and increment `HHDItem.scannedQuantity`; only set `status = 'scanned'` at `scannedQuantity === quantity`; return `{ verdict, item, orderProgress, orderStatus }`; transition the order to `picking` on the first accepted scan; enforce ownership; honour `Idempotency-Key`.

---

# 22. Log Scanned Barcode

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/order/ActivePickScreen.tsx`
- **Component:** `scanRunner.registerItemScan()` → `itemApi.scan({ barcodeData, orderId, deviceId })`
- **User action:** every item scan — **this is the endpoint the frontend actually calls today.**
- **Why needed:** as built, it is the barcode audit trail. As used, the frontend is relying on it to be the pick-registration endpoint, which it is not.

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/scanned-items` |
| **Authentication** | Required |
| **Authorization** | Any authenticated HHD user |
| **Headers** | `Content-Type: application/json`, `Idempotency-Key: <uuid>` (**to add**) |

### Body

```json
{ "barcodeData": "CR-1183", "orderId": "ORD-2048", "deviceId": "HHD-07" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `barcodeData` | `string` | yes | 1–128 chars |
| `barcodeType` | enum | optional | `qr\|ean13\|ean8\|code128\|code39\|upc\|other`, default `other`. **Not sent by the frontend.** |
| `orderId` | `string` | optional | — |
| `deviceId` | `string` | optional | The frontend sends the `SEED.deviceId` constant `"HHD-07"`, **not** the real device id |
| `metadata` | `object` | optional | **Should be size-capped** — currently unbounded `Schema.Types.Mixed` |

`userId` is taken from the token and must never be accepted from the body.

## Response

**`201 Created`**

```json
{
  "success": true,
  "data": {
    "id": "66d0f3b2e4b0a1f2c3d4e7a2",
    "barcodeData": "CR-1183",
    "barcodeType": "other",
    "orderId": "ORD-2048",
    "deviceId": "HHD-07",
    "scannedAt": "2026-09-04T07:13:11.482Z"
  }
}
```

The frontend's declared return type is a synthetic `{accepted: true}` and the body is discarded.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `BAD_REQUEST` | `barcodeData` missing |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |

## Existing Backend Comparison

**Existing endpoint:** `POST /api/v1/hhd/scanned-items` → `hhd.scanneditem.controller.createScannedItem`.

**Current contract:** inserts an `HHDScannedItem` row (`barcodeData`, `barcodeType`, `orderId`, `userId` from the token, `deviceId`, `metadata`, `scannedAt`) and returns 201 with the raw document. It does **not** touch `HHDItem` or `HHDOrder`.

**Frontend expected contract:** the frontend calls this on every scan and treats it as the pick-registration endpoint — but it never reads the response, so the mismatch is invisible.

**Exact mismatch**

1. **Wrong endpoint for the job.** The scanner's success path depends on server-side pick state that this endpoint does not maintain. All progress is client-only and is lost on restart or device swap.
2. No verdict, so the `duplicate` / `reject` overlays can never be server-driven.
3. `deviceId` is the hard-coded `SEED.deviceId` constant rather than the real device.
4. Raw document returned (`_id`, `userId`, `__v`).
5. No idempotency, so the client's retry duplicates audit rows.

**Required change (pick one)**

- **Recommended:** move the frontend's scan call to `POST /items/scan` (§21) and keep this endpoint as a pure audit log, written server-side as a side effect of §21.
- **Alternative:** extend this handler to do everything §21 describes and return the same `{ verdict, item, orderProgress }` payload. That leaves two endpoints doing the same job — acceptable only as a short-term shim.

Either way: cap `metadata` size, ignore any body-supplied `userId`, and honour `Idempotency-Key`.

---

# 23. Mark Item Not Found

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/order/ActivePickScreen.tsx`
- **Component:** `DangerButton` "✕ NOT FOUND" → `useScanner().notFound()` → `scanRunner.notFound()` → `itemApi.markNotFound(item.id)`
- **User action:** the item is not on the shelf; the operator flags it and moves to the next line.
- **Why needed:** records a short-pick so the order can be reconciled, a refund raised and inventory corrected.

## Request

| | |
|---|---|
| **Method** | `PUT` |
| **Endpoint** | `/api/v1/hhd/items/:itemId/not-found` |
| **Authentication** | Required |
| **Authorization** | Item's order must belong to the caller (**not enforced today**) |
| **Headers** | `Content-Type: application/json`, `Idempotency-Key: <uuid>` (**to add**) |

### Path params

| Param | Type | Required | Validation |
|---|---|---|---|
| `itemId` | `string` | yes | Must be the same id returned as `items[].id` by §15 / §20 |

### Body

The frontend sends `{}` (`params ?? {}`).

```json
{ "notes": "Bin empty", "substituteSku": "SKU-99001" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `notes` | `string` | optional | **should be** max 500 chars — not currently capped |
| `substituteSku` | `string` | optional | Must exist in the catalogue; switches the outcome to `substituted` |

## Response

**`200 OK`** — target contract:

```json
{
  "success": true,
  "data": {
    "item": { "id": "66d0f2a1e4b0a1f2c3d4e601", "name": "Amul Gold Milk", "status": "not_found", "qty": 2, "scannedQty": 0 },
    "orderProgress": { "scannedUnits": 2, "totalUnits": 6, "lineIndex": 1, "linesRemaining": 4, "pickComplete": false },
    "effects": { "refundFlagged": true, "inventoryAdjusted": true, "catalogSyncEmitted": true }
  }
}
```

Substitution path: `item.status = "substituted"`, `effects.substituted = true`, `effects.substituteSku = "SKU-99001"`.

| Field | Type | Required | Nullable |
|---|---|---|---|
| `item.status` | enum `not_found\|substituted` | yes | no |
| `orderProgress.*` | as §21 | yes | no |
| `effects.refundFlagged` | `boolean` | yes | no |
| `effects.inventoryAdjusted` | `boolean` | yes | no |
| `effects.catalogSyncEmitted` | `boolean` | yes | no |

The frontend's declared type is a synthetic `{status:'not_found'}` and the body is discarded — but `orderProgress` is what would let it stop recomputing `pickComplete` locally.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `itemId` is not a valid id (currently a `CastError` → generic `400 "Invalid value provided"`) |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Item's order belongs to another operator (**to add**) |
| 404 | `NOT_FOUND` | No such item |
| 409 | `ITEM_ALREADY_RESOLVED` | Item is already `scanned` / `not_found` / `substituted` (**to add**) |

## Existing Backend Comparison

**Existing endpoint:** `PUT /api/v1/hhd/items/:itemId/not-found` → `hhd.item.controller.markItemNotFound`.

**Current contract:**

- `HHDItem.findById(itemId)` — requires a Mongo ObjectId.
- With `substituteSku`: sets `status = 'substituted'`, stores `substituteItemCode`, returns `meta: { substituted: true, substituteSku, refundFlagged: false }`.
- Without: sets `status = 'not_found'`, returns `meta: { refundFlagged: false, inventoryAdjusted: false, catalogSyncEmitted: false }`.

**Frontend expected contract:** as above.

**Exact mismatch**

1. **Id type.** `scanRunner` passes `item.id` from `pickSlice`, which is currently `"itm-1"` (mock) → `CastError` → 400. This resolves only once §20 returns the serialised `_id` as `id`.
2. **`meta` advertises behaviour that does not exist** — all three flags are literal `false`. No refund is raised, no inventory is adjusted, and nothing is published to `eventBus`.
3. No ownership check.
4. No guard against re-flagging an already-resolved item.
5. No `orderProgress`, so the frontend keeps computing `pickComplete` client-side.
6. Raw item document returned.

**Required change:** accept the same id form §20 emits; rename `meta` → `effects` and make the flags truthful by wiring refund, inventory and catalog events; add `orderProgress`; enforce ownership; reject re-resolution with 409; cap `notes`.

---

# 24. Substitute Suggestions

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Component:** `itemApi.substitutes({ sku, orderId, limit })` — **defined but not currently invoked.**
- **Page (intended):** a substitution sheet on `ActivePickScreen`, reachable from "NOT FOUND".
- **Why needed:** `selectCompletionItems` already labels the final completion row `"Substitute suggested"`, and `markItemNotFound` accepts a `substituteSku`. The substitution path is designed into both ends but has no data.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/items/substitutes?sku=SKU-88213&orderId=ORD-2048&limit=5` |
| **Authentication** | Required |
| **Authorization** | Order must belong to the caller |

### Query params

| Param | Type | Required | Default | Validation |
|---|---|---|---|---|
| `sku` | `string` | yes | — | Non-empty; the item being replaced |
| `orderId` | `string` | yes | — | Always sent by the frontend; **currently ignored by the backend** |
| `limit` | `number` | optional | `5` | 1–20 |

## Response

**`200 OK`** — target contract:

```json
{
  "success": true,
  "data": [
    {
      "id": "66d0f2a1e4b0a1f2c3d4e777",
      "itemCode": "SKU-99001",
      "name": "Amul Taaza Milk",
      "packSize": "500 ml",
      "mrp": 32,
      "bin": "A3-06",
      "availableQty": 14,
      "expiryDate": "2026-09-15T00:00:00.000Z",
      "matchScore": 0.92
    }
  ]
}
```

| Field | Type | Required | Nullable |
|---|---|---|---|
| `id` | `string` | yes | no |
| `itemCode` | `string` | yes | no |
| `name` | `string` | yes | no |
| `packSize` | `string` | yes | yes |
| `mrp` | `number` | yes | yes |
| `bin` | `string` | yes | yes |
| `availableQty` | `number` | yes | no |
| `expiryDate` | `string` ISO | yes | yes |
| `matchScore` | `number` 0–1 | optional | yes |

The frontend types the result as `PickItem[]`, so it will need a small mapper (or the backend should emit `PickItem`-shaped rows directly).

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `BAD_REQUEST` | `sku` missing |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Order belongs to another operator |

Empty result is `data: []`, not a 404.

## Existing Backend Comparison

**Existing endpoint:** `GET /api/v1/hhd/items/substitutes` → `hhd.item.controller.getSubstitutes`.

**Current contract:**

```javascript
// Stub: return empty list until substitution service is wired in
const suggestions: unknown[] = [];
res.status(200).json({ success: true, data: suggestions, count: 0 });
```

Validates that `sku` is present, then **always returns an empty array**. `orderId` and `limit` are accepted and discarded.

**Frontend expected contract:** a ranked list of in-stock alternatives.

**Exact mismatch:** the endpoint is a placeholder. It cannot fail, and it can never succeed.

**Required change:** implement a substitution service — query `HHDInventory` (or the main catalogue) for same-category, in-stock, unexpired alternatives, exclude items already on the order, rank by category/pack-size/price similarity, honour `limit`, and enforce order ownership.

---

# 25. Scan Bag

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/order/BagScanScreen.tsx`
- **Component:** `ScannerViewport` / "◉ PULL TRIGGER — SCAN BAG" → `useScanner('bag')` → `scanRunner.resolve()` → `bagApi.scan({ qrCode, orderId })`
- **User action:** step 1 of the flow — the operator scans the QR on a physical bag to link it to the order.
- **Why needed:** binds a physical bag to the order for the rest of the pick and the proof photo.

> Note: the **manual-entry** path (`⌨ MANUAL` → `scanRunner.submitManual`) shows the success overlay and advances the screen **without calling this API**. The server never learns about a manually entered bag. That is a frontend gap, listed here because it affects data completeness.

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/bags/scan` |
| **Authentication** | Required |
| **Authorization** | Order must belong to the caller |
| **Headers** | `Content-Type: application/json`, `Idempotency-Key: <uuid>` (**required** — the client retries POST on timeout and a repeat currently 409s) |

### Body

```json
{ "qrCode": "BAG-25-M-4471", "orderId": "ORD-2048" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `qrCode` | `string` | yes | Format `BAG-{litres}-{sizeCode}-{serial}`, e.g. `BAG-25-M-4471`. Current check is only `split('-').length >= 2`. |
| `orderId` | `string` | yes | Must be assigned to the caller and in `received` status |

## Response

**`201 Created`** — target contract:

```json
{
  "success": true,
  "message": "Bag scanned successfully",
  "data": {
    "code": "BAG-25-M-4471",
    "size": "M",
    "sizeLabel": "25L Medium",
    "status": "scanned",
    "orderId": "ORD-2048",
    "scannedAt": "2026-09-04T07:12:05.000Z"
  }
}
```

| Field | Type | Required | Nullable | Maps to |
|---|---|---|---|---|
| `code` | `string` | yes | no | `Bag.code` — the full QR, shown in the overlay and on `BagLinkedChip` |
| `size` | `string` | yes | yes | raw size code |
| `sizeLabel` | `string` | yes | no | `Bag.size` — the human label (`"25L Medium"`) the UI renders |
| `status` | enum `scanned\|in_use\|photo_taken\|completed` | yes | no | — |
| `orderId` | `string` | yes | no | — |
| `scannedAt` | `string` ISO | yes | no | — |

The order should also transition to `bag_scanned` as a side effect, mirroring `pickActions.setOrderStatus('bag_scanned')` on the client.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `INVALID_BAG_QR` | QR does not match `BAG-{litres}-{size}-{serial}` |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Order belongs to another operator |
| 404 | `ORDER_NOT_FOUND` | Unknown order |
| 409 | `BAG_ALREADY_USED` | This exact bag is linked to a **different, still-open** order |

## Existing Backend Comparison

**Existing endpoint:** `POST /api/v1/hhd/bags/scan` → `hhd.bag.controller.scanBag`.

**Current contract:**

```javascript
parseBagQR('BAG-25-M-4471')
  → parts = ['BAG','25','M','4471']
  → bagId = 'BAG-25'             // parts[0] + '-' + parts[1] only
  → size  = 'M'
  → code  = '4471'               // computed, then discarded
```

Then `HHDBag.findOne({ bagId })` → 409 if found, otherwise `HHDBag.create({ bagId, orderId, userId, size, status:'scanned', scannedAt })` → 201 with the raw document.

**Frontend expected contract:** as above.

**Exact mismatch**

1. **P0 defect — bag id collision.** `bagId` is `unique: true` and is derived from only the first two QR segments. The first 25 L bag inserts `BAG-25`; **every subsequent 25 L bag returns 409** *"Bag BAG-25 has already been scanned for order …"*. The same applies to every bag family. The parsed `code` (`4471`) — the part that actually makes the bag unique — is discarded.
2. `bagId` vs `code`, and `size: "M"` vs the `"25L Medium"` label the UI renders.
3. Weak format validation (`"A-B"` is accepted).
4. No ownership check on `orderId`.
5. The order is not transitioned to `bag_scanned` server-side.
6. Raw document returned (`_id`, `userId`, `__v`).
7. No idempotency — the client's automatic retry of a successful scan produces a spurious 409.

**Required change**

- Use the **full QR string** as `bagId`; keep the parsed litres/size as separate fields; add `sizeLabel`.
- Migrate or purge existing truncated `hhd_bags` rows before deploying.
- Tighten the format check to a regex.
- Add an ownership check and a server-side order transition.
- Return the projected shape above.
- Honour `Idempotency-Key`; treat a repeat scan of the **same bag for the same order** as a success, not a conflict.

---

# 26. Update Bag

## Status

`EXISTING`

## Frontend Usage

- **Component:** `bagApi.update(bagId, { status, photoUrl })` — **defined but not currently invoked.**
- **Why needed:** intended to move the bag to `photo_taken` / `completed` and attach the proof photo URL as the flow progresses.

## Request

| | |
|---|---|
| **Method** | `PUT` |
| **Endpoint** | `/api/v1/hhd/bags/:bagId` |
| **Authentication** | Required |
| **Authorization** | Bag should belong to the caller's order (**not enforced today**) |
| **Headers** | `Content-Type: application/json` |

### Path params

| Param | Type | Required |
|---|---|---|
| `bagId` | `string` | yes |

### Body

```json
{ "status": "photo_taken", "photoUrl": "https://cdn.selorg.in/hhd/hhd-1725433925-441.jpg" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `status` | enum | optional | `scanned\|in_use\|photo_taken\|completed` |
| `photoUrl` | `string` | optional | URL |

## Response

**`200 OK`** — the updated bag (same projection as §25).

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Bag belongs to another operator (**to add**) |
| 404 | `NOT_FOUND` | No such bag |

## Existing Backend Comparison

**Existing endpoint:** `PUT /api/v1/hhd/bags/:bagId` → `hhd.bag.controller.updateBag`.

**Why compatible:** accepts exactly the two optional fields the frontend's patch type declares, applies only what is supplied, validates `status` through the Mongoose enum, and returns the saved document. The frontend discards the body.

*Caveats (not blocking):* no ownership check (any picker can update any bag), and `:bagId` must match whatever identity scheme §25 settles on.

---

# 27. Scan Rack

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/order/RackScanScreen.tsx`
- **Component:** `ScannerViewport` / "◉ SCAN RACK QR" → `useScanner('rack')` → `scanRunner.resolve()` → `rackApi.scan({ qrCode, orderId })`
- **User action:** final step — the operator scans the delivery rack slot to hand the bag off to a rider.
- **Why needed:** records the handoff location and rider, and closes out the order.

The frontend builds the QR string as `` `${order.rack.code} (${order.rack.rider})` `` → `"Rack-D1-Slot3 (Ravi Kumar)"`.

> As with the bag scan, the **manual-entry** path does not call this API.

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/racks/scan` |
| **Authentication** | Required |
| **Authorization** | Order must belong to the caller |
| **Headers** | `Content-Type: application/json`, `Idempotency-Key: <uuid>` (**required** — this call is destructive) |

### Body

```json
{ "qrCode": "Rack-D1-Slot3 (Ravi Kumar)", "orderId": "ORD-2048" }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `qrCode` | `string` | yes | `^Rack-([A-Z0-9]+)-Slot(\d+)\s*\(([^)]+)\)$`, case-insensitive; slot ≥ 1; rider name non-empty |
| `orderId` | `string` | yes | Must be assigned to the caller |
| `riderId` | `string` | optional | Not sent by the frontend |
| `pickTime` | `number` | optional | Not sent by the frontend. **Should be validated** as a positive number in **seconds** |

## Response

**`200 OK`** — target contract:

```json
{
  "success": true,
  "message": "Rack assigned. Order completed.",
  "data": {
    "rack": { "code": "Rack-D1-Slot3", "slot": "D1·S3", "rider": "Ravi Kumar", "riderId": null, "zone": "Zone D", "assignedAt": "2026-09-04T07:14:58.000Z" },
    "order": { "id": "ORD-2048", "status": "completed", "completedAt": "2026-09-04T07:14:58.000Z", "pickTimeSeconds": 138 }
  }
}
```

| Field | Type | Required | Nullable | Maps to |
|---|---|---|---|---|
| `rack.code` | `string` | yes | no | `Rack.code` |
| `rack.slot` | `string` | yes | no | `Rack.slot` (`"D1·S3"`) — **not returned in any form today** |
| `rack.rider` | `string` | yes | no | `Rack.rider` |
| `rack.riderId` | `string` | yes | yes | — |
| `rack.zone` | `string` | yes | no | — |
| `order.status` | enum | yes | no | `pickSlice.order.status` |
| `order.pickTimeSeconds` | `number` | yes | yes | feeds §19 |

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `INVALID_RACK_QR` | QR does not match the expected format |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Order belongs to another operator |
| 404 | `ORDER_NOT_FOUND` | Unknown order |
| 409 | `RACK_OCCUPIED` | Rack is already assigned to a different order |
| 409 | `PHOTO_NOT_VERIFIED` | Proof photo not verified for this order (**to add**) |

## Existing Backend Comparison

**Existing endpoint:** `POST /api/v1/hhd/racks/scan` → `hhd.rack.controller.scanRack`.

**Current contract:**

1. Parses the QR with a strict regex — **the format the frontend generates matches exactly**.
2. Finds or **auto-creates** the `HHDRack` (zone derived as `"Zone " + rackIdentifier[0]`).
3. 400 if the rack is not `isAvailable`.
4. Marks it occupied, sets `currentOrderId`, `riderName`, `assignedAt`.
5. If the order exists: computes `pickTime` in **minutes**, sets `status = completed`, `completedAt`, `rackLocation`, `riderName`; copies the order into `hhd_completed_orders`; then **`HHDOrder.deleteOne({ orderId, userId })`**.
6. Returns the raw `HHDRack`.

**Frontend expected contract:** as above.

**Exact mismatch**

1. **Response shape:** returns `rackCode`, `rackIdentifier`, `slotNumber`, `riderName` — the frontend needs `code`, `slot` (`"D1·S3"`), `rider`. The composite `slot` label is not produced anywhere.
2. **No order data in the response**, so the client cannot confirm completion or feed the summary tiles.
3. **Destructive completion.** The order is hard-deleted from `hhd_orders` after a non-transactional copy. If the copy fails, the order is lost. This also makes `GET /orders/:orderId` 404 immediately afterwards, which is why §19 must read `hhd_completed_orders` first.
4. **Duplicate completion path** — `PUT /orders/assignorders/:id/status` (§18) already "completed" the order two screens earlier, in a different collection.
5. **Unsafe zone derivation:** `Rack-12-Slot3` yields `"Zone 1"`, outside the `ZONE` enum → save failure.
6. **`pickTime` in minutes** here vs seconds elsewhere.
7. Rack occupancy conflict returns **400**, not 409.
8. No photo-verification gate — a rack can be assigned with no proof photo.
9. `pickTime` from the body is written straight through with no validation.
10. No idempotency on a destructive operation.

**Required change**

- Return `{ rack: { code, slot, rider, riderId, zone, assignedAt }, order: { id, status, completedAt, pickTimeSeconds } }`.
- Replace copy-then-delete with a status flag on `HHDOrder` (or wrap it in a transaction).
- Reconcile with §18 so there is exactly one completion path.
- Guard the zone derivation; reject or map identifiers outside `A–D`.
- Standardise `pickTime` on seconds and validate any client-supplied value.
- Use 409 `RACK_OCCUPIED`.
- Require a verified photo (409 `PHOTO_NOT_VERIFIED`) if proof-of-pack is mandatory.
- Honour `Idempotency-Key`.

---

# 28. Upload Bag Photo

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/order/PhotoScreen.tsx`
- **Component:** the capture `Pressable` → `usePickSession().capturePhoto()`; "VERIFY & CONTINUE →" → `verifyPhoto()`, which calls `photoApi.upload()` again before `photoApi.verify()`
- **User action:** operator photographs the packed bag before handoff.
- **Why needed:** proof-of-pack evidence tied to the order and bag.

> **Live behaviour:** `capturePhoto()` only flips `pick.photoTaken` to `true` — there is **no camera integration**. `photoApi.upload()` sends JSON with no file and the backend returns 400 every time, silently swallowed. The frontend also calls upload **twice** (once on capture, once inside `verifyPhoto`), creating a duplicate row once uploads succeed.

## Request

| | |
|---|---|
| **Method** | `POST` |
| **Endpoint** | `/api/v1/hhd/photos` |
| **Authentication** | Required |
| **Authorization** | Order must belong to the caller |
| **Headers** | `Content-Type: multipart/form-data` (**or** `application/json` for the base64 fallback), `Idempotency-Key: <uuid>` |

### Body — multipart (primary)

| Part | Type | Required | Validation |
|---|---|---|---|
| `photo` | file | yes | `image/*`, ≤ 10 MB. **Should also be magic-byte checked.** |
| `orderId` | text | yes | Must be assigned to the caller |
| `bagId` | text | yes | Must be linked to that order |

### Body — JSON fallback (proposed)

```json
{ "orderId": "ORD-2048", "bagId": "BAG-25-M-4471", "dataUrl": "data:image/jpeg;base64,/9j/4AAQ..." }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `orderId` | `string` | yes | — |
| `bagId` | `string` | yes | — |
| `dataUrl` | `string` | yes | `data:image/(jpeg\|png);base64,...`, decoded size ≤ 10 MB |

## Response

**`201 Created`** — target contract:

```json
{
  "success": true,
  "data": {
    "id": "66d0f4c3e4b0a1f2c3d4e8b1",
    "url": "https://cdn.selorg.in/hhd/photos/hhd-1725433925-441.jpg",
    "orderId": "ORD-2048",
    "bagId": "BAG-25-M-4471",
    "verified": false,
    "createdAt": "2026-09-04T07:14:15.000Z"
  }
}
```

| Field | Type | Required | Nullable | Consumed by |
|---|---|---|---|---|
| `id` | `string` | **yes** | no | `photoApi.upload` destructures `{id}` and passes it to §29 — **this is the field that is `undefined` today** |
| `url` | `string` | yes | no | preview; also `bagApi.update({photoUrl})` |
| `orderId` / `bagId` | `string` | yes | no | — |
| `verified` | `boolean` | yes | no | — |
| `createdAt` | `string` ISO | yes | no | — |

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `PHOTO_REQUIRED` | No file / `dataUrl` supplied — **the current behaviour on every frontend call** |
| 400 | `VALIDATION_ERROR` | `orderId` or `bagId` missing |
| 400 | `UNSUPPORTED_MEDIA_TYPE` | Not an image |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Order belongs to another operator |
| 404 | `ORDER_NOT_FOUND` / `BAG_NOT_FOUND` | Unknown order or bag |
| 413 | `PAYLOAD_TOO_LARGE` | Over 10 MB |

## Existing Backend Comparison

**Existing endpoint:** `POST /api/v1/hhd/photos` → `photoRouter.post('/', upload.single('photo'), uploadPhoto)`.

**Current contract:**

- Multer disk storage into `process.env.UPLOAD_DIR || 'uploads/'`, filename `hhd-{timestamp}-{rand}{ext}`, `image/*` filter, 10 MB cap.
- Requires `orderId`, `bagId` **and** `req.file`; returns `400 "Please upload a photo"` otherwise.
- Builds `photoUrl` as `` `${FILE_BASE_URL || 'http://localhost:'+PORT}/uploads/${filename}` ``.
- Creates an `HHDPhoto` and returns it raw (201).

**Frontend expected contract:** `photoApi.upload()` is typed `Promise<{id: string}>` and posts **`application/json`** `{ uri?, bagId, orderId }`.

**Exact mismatch**

1. **Content type.** The client sends JSON with no file → **`400` on every single call**, swallowed by `.catch(() => {})`. No proof photo is ever stored.
2. **Return field.** Even on success the response has `_id`, not `id`, so `const {id} = await photoApi.upload(...)` is `undefined` and §29 is called as `PUT /photos/undefined/verify` → `CastError` → 400.
3. **No camera.** `PhotoScreen` has no capture integration; `uri` is never populated.
4. **Duplicate upload** — called on capture *and* again inside `verifyPhoto()`.
5. **Local disk storage** while the platform has `services/s3.service.ts`; files are lost on container restart and `FILE_BASE_URL` must be set for the URL to resolve.
6. No ownership check on `orderId`/`bagId`; no magic-byte validation.

**Required change**

- Return `{ id, url, orderId, bagId, verified, createdAt }` with `id` as the serialised `_id`.
- Accept a base64 `dataUrl` JSON body in addition to multipart.
- Store via `s3.service.ts`.
- Validate ownership of `orderId` and `bagId`; verify image magic bytes.
- Honour `Idempotency-Key` so the double call collapses to one row.
- **Frontend prerequisite:** add real camera capture and multipart upload, and call upload exactly once.

---

# 29. Verify Bag Photo

## Status

`MODIFY_REQUIRED`

## Frontend Usage

- **Page:** `src/screens/order/PhotoScreen.tsx`
- **Component:** "VERIFY & CONTINUE →" → `usePickSession().verifyPhoto()` → `photoApi.verify(id)`
- **User action:** operator confirms the photo is acceptable and advances to the rack scan.
- **Why needed:** marks proof-of-pack complete before handoff.

## Request

| | |
|---|---|
| **Method** | `PUT` |
| **Endpoint** | `/api/v1/hhd/photos/:photoId/verify` |
| **Authentication** | Required |
| **Authorization** | Photo must belong to the caller's order (**not enforced today**) |
| **Headers** | `Content-Type: application/json` |

### Path params

| Param | Type | Required | Validation |
|---|---|---|---|
| `photoId` | `string` | yes | The `id` returned by §28 |

### Body

None — `apiClient.put(path)` is called with no body.

## Response

**`200 OK`** — target contract:

```json
{
  "success": true,
  "data": {
    "id": "66d0f4c3e4b0a1f2c3d4e8b1",
    "orderId": "ORD-2048",
    "bagId": "BAG-25-M-4471",
    "verified": true,
    "verifiedAt": "2026-09-04T07:14:40.000Z",
    "url": "https://cdn.selorg.in/hhd/photos/hhd-1725433925-441.jpg"
  }
}
```

The frontend's declared type is a synthetic `{verified: true}` and the body is discarded. The order should also transition to `photo_verified` as a side effect.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `photoId` is not a valid id (**this is what happens today**, because the id is `undefined`) |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Photo belongs to another operator (**to add**) |
| 404 | `NOT_FOUND` | No such photo |
| 409 | `ALREADY_VERIFIED` | Already verified (**optional**) |

## Existing Backend Comparison

**Existing endpoint:** `PUT /api/v1/hhd/photos/:photoId/verify` → `hhd.photo.controller.verifyPhoto`.

**Current contract:** `HHDPhoto.findById(photoId)`; 404 on a miss; sets `verified = true`, `verifiedAt = now`; returns the raw document.

**Frontend expected contract:** as above.

**Exact mismatch**

1. **`photoId` is `undefined` in practice** — the upstream upload (§28) returns 400, and even on success it returns `_id` rather than the `id` the client destructures. Every verify call is therefore `PUT /photos/undefined/verify` → 400.
2. No ownership check — any picker can verify any photo (IDOR).
3. Self-verification: the picker who took the photo approves it, with no supervisor step.
4. No rejection path — `HHDPhoto` stores a boolean, so `PHOTO_STATUS.REJECTED` is unrepresentable.
5. The order is not transitioned to `photo_verified`.
6. Raw document returned.

**Required change:** depends on §28 returning a usable `id`. Add an ownership check, project `_id → id`, transition the order, and consider adding a `status` enum (`pending|verified|rejected`) plus a supervisor-verification flag if self-approval is not acceptable.

---

# 30. List Tasks

## Status

`NEW`

## Frontend Usage

- **Page:** `src/screens/tasks/TasksScreen.tsx` (bottom-tab "Tasks")
- **Component:** `useTasks()` mount effect → `taskApi.list()` → `FlatList` of `TaskRow`
- **User action:** implicit, on every visit to the Tasks tab.
- **Why needed:** the tab's only data source. Today the call 404s, `useTasks` sets `status: 'error'`, and because `tasks` is pre-seeded with `mockTasks` the error state never renders — four fake rows are shown as if they were real.

## Request

| | |
|---|---|
| **Method** | `GET` |
| **Endpoint** | `/api/v1/hhd/tasks` |
| **Authentication** | Required |
| **Authorization** | Own tasks only (`userId` scoped) |
| **Headers** | `Content-Type: application/json` |
| **Path params** | — |

### Query params

| Param | Type | Required | Default | Validation |
|---|---|---|---|---|
| `status` | enum | optional | all | `pending\|in_progress\|completed\|cancelled` |
| `page` | `number` | optional | `1` | ≥ 1 |
| `limit` | `number` | optional | `20` | 1–100 |

The frontend sends **no parameters** today; all must be optional.

## Response

**`200 OK`**

```json
{
  "success": true,
  "data": [
    { "id": "66d0f5d4e4b0a1f2c3d4e9c1", "title": "Sanitise scan station", "sub": "Start of shift", "done": true,  "status": "completed", "priority": "medium", "orderId": null, "dueDate": null,                          "completedAt": "2026-09-04T04:02:00.000Z" },
    { "id": "66d0f5d4e4b0a1f2c3d4e9c2", "title": "Bin Audit Required: A3-04", "sub": "Zone A · high", "done": false, "status": "pending",   "priority": "high",   "orderId": "ORD-2048", "dueDate": "2026-09-04T12:00:00.000Z", "completedAt": null }
  ],
  "pagination": { "total": 2, "page": 1, "limit": 20, "pages": 1, "hasNextPage": false, "hasPrevPage": false }
}
```

| Field | Type | Required | Nullable | Rendered by |
|---|---|---|---|---|
| `id` | `string` | yes | no | `Task.id`, `FlatList` key, §31 path param |
| `title` | `string` | yes | no | `TaskRow` primary line |
| `sub` | `string` | yes | no | `TaskRow` secondary line — **the frontend requires this exact key** |
| `done` | `boolean` | yes | no | `TaskRow` checkbox — **the frontend requires this exact key** |
| `status` | enum | optional | no | source of truth behind `done` |
| `priority` | enum `low\|medium\|high\|urgent` | optional | no | not rendered today |
| `orderId` | `string` | optional | yes | not rendered today |
| `dueDate` | `string` ISO | optional | yes | not rendered today |
| `completedAt` | `string` ISO | optional | yes | not rendered today |

**Mapping rules**

- `done = (status === 'completed')`.
- `sub` is derived — the frontend's mock values are short context strings (`"Start of shift"`, `"Zone A"`, `"Pending"`, `"When prompted"`). Recommended: `HHDTask.description` when present, otherwise a composed label such as `` `${zone} · ${priority}` ``. It must never be `null` — `TaskRow` renders it directly.
- Sort: incomplete first, then `priority` desc, then `createdAt` desc.
- Empty result: `data: []` — note the Tasks screen has **no empty state**, so it will render a blank list.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Bad `status`, `page` or `limit` |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 401 | `SESSION_EXPIRED` | Token expired |

## Existing Backend Comparison

**Why existing APIs cannot satisfy the frontend**

- There is **no `/tasks` router** in `hhd.routes.ts`. The mounted sub-routers are `auth`, `orders`, `items`, `bags`, `racks`, `photos`, `users`, `dashboard`, `admin`, `devices`, `scanned-items`, `pick`. A request to `/api/v1/hhd/tasks` hits `notFoundMiddleware` → 404.
- The `HHDTask` model **already exists** (`hhd.models.ts`, collection `hhd_tasks`, indexes on `{userId, status}` and `{status, priority}`) and is **already written to in production** by `POST /pick/report-issue`, which creates *"Bin Audit Required: {binId}"* and *"Bin Correction Required: {binId}"* rows. Those tasks are currently **write-only — nothing can read them back.**
- No other module exposes HHD tasks.

**Proposed endpoint contract:** as documented above.

**Expected request:** `GET /tasks?status=&page=&limit=` with a bearer token.

**Expected response:** `{ data: Task[], pagination }`.

**Expected errors:** 400 / 401 only — an empty list is a 200.

**Implementation note:** only a router + controller is needed; the model, indexes and writers already exist. This is the lowest-effort, highest-visibility fix in the whole analysis.

---

# 31. Update Task

## Status

`NEW`

## Frontend Usage

- **Page:** `src/screens/tasks/TasksScreen.tsx`
- **Component:** `TaskRow` checkbox → `useTasks().toggle(id)` → optimistic local flip, then `taskApi.update(id, {done})`
- **User action:** operator ticks or unticks a shift task.
- **Why needed:** persists task completion. Today the call 404s and the change is lost on the next mount.

## Request

| | |
|---|---|
| **Method** | `PUT` |
| **Endpoint** | `/api/v1/hhd/tasks/:taskId` |
| **Authentication** | Required |
| **Authorization** | Task must belong to the caller |
| **Headers** | `Content-Type: application/json`, `Idempotency-Key: <uuid>` (recommended) |

### Path params

| Param | Type | Required | Validation |
|---|---|---|---|
| `taskId` | `string` | yes | The `id` returned by §30 |

### Body

```json
{ "done": true }
```

| Field | Type | Required | Validation |
|---|---|---|---|
| `done` | `boolean` | yes | `true` → `status = 'completed'`, `completedAt = now`; `false` → `status = 'pending'`, `completedAt = null` |
| `status` | enum | optional | `pending\|in_progress\|completed\|cancelled` — for a future richer UI; takes precedence over `done` if both are sent |
| `notes` | `string` | optional | max 500 chars |

The frontend sends **only** `{ done }`.

## Response

**`200 OK`** — the updated task in the §30 row shape:

```json
{
  "success": true,
  "data": { "id": "66d0f5d4e4b0a1f2c3d4e9c2", "title": "Bin Audit Required: A3-04", "sub": "Zone A · high", "done": true, "status": "completed", "priority": "high", "completedAt": "2026-09-04T07:20:11.000Z" }
}
```

The frontend's declared type is a synthetic `{ok: true}` and the body is discarded — but returning the full row keeps the contract symmetrical with §30 and lets the UI reconcile its optimistic update.

## Error Responses

| HTTP | `appCode` | Case |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `done` missing / not a boolean, or `taskId` malformed |
| 401 | `AUTH_REQUIRED` | Missing / invalid token |
| 403 | `ACCESS_DENIED` | Task belongs to another operator |
| 404 | `NOT_FOUND` | No such task |
| 409 | `TASK_CANCELLED` | Task is `cancelled` and cannot be reopened (optional) |

`useTasks().toggle()` calls `.catch(() => {})`, so a failure leaves the UI showing the optimistic value until the next `load()`. That is a frontend robustness gap; the contract above is what it needs to reconcile against.

## Existing Backend Comparison

**Why existing APIs cannot satisfy the frontend**

- No `/tasks` route exists (see §30).
- `HHDTask.status` is a four-value enum while the frontend models a boolean `done`; no existing endpoint performs that mapping.
- `POST /pick/report-issue` creates tasks but exposes no update path.

**Proposed contract:** as above.

**Expected request:** `PUT /tasks/{id}` with `{ done: boolean }`.

**Expected response:** the updated task row.

**Expected errors:** 400 / 401 / 403 / 404.

**Implementation note:** `done → status` mapping is lossy — `in_progress` and `cancelled` collapse to `done: false`. If those states matter operationally, add a status control to the Tasks UI; otherwise the boolean mapping is sufficient and the optional `status` field above covers the future case.

---

## Appendix A — Frontend call sites (verified)

Derived by tracing every call site in `src/`. "Live" means a screen or hook invokes it during normal use.

| Frontend method | Endpoint | Live? | Call site |
|---|---|---|---|
| `authApi.sendOtp` | `POST /auth/send-otp` | ✔ | `useAuth.sendOtp` ← `LoginScreen` |
| `authApi.verifyOtp` | `POST /auth/verify-otp` | ✔ | `useAuth.verify` ← `OtpScreen` |
| `authApi.me` | `GET /auth/me` | ✖ | defined only |
| `authApi.logout` | `POST /auth/logout` | ✔ | `useAuth.signOut` ← `ProfileScreen` |
| `dashboardApi.get` | `GET /dashboard` | ✔ | `HomeScreen` mount effect |
| `userApi.getProfile` | `GET /users/profile?sync=1` | ✔ | `useProfile` mount effect |
| `userApi.updateProfile` | `PUT /users/profile` | ✖ | defined only |
| `userApi.getEmployment` | `GET /users/employment` | ✖ | defined only |
| `userApi.getContract` | `GET /users/contract` | ✖ | defined only |
| `userApi.getLinkedPickerProfile` | `GET /users/linked-picker-profile` | ✖ | defined only |
| `userApi.heartbeat` | `POST /users/heartbeat` | ✖ | defined only |
| `deviceApi.heartbeat` | `POST /users/heartbeat` | ✔ | `AppInit` — 30 s interval |
| `deviceApi.current` | `GET /devices/current` | ✖ | defined only |
| `orderApi.pending` | `GET /orders/status/pending` | ✖ | defined only |
| `orderApi.accept` | `PUT /orders/:id/status` | ✔ | `usePickSession.accept` ← `HomeScreen` |
| `orderApi.setStatus` | `PUT /orders/:id/status` | ✔ | `usePickSession.startPicking` ← `OrderOverviewScreen` |
| `orderApi.completePick` | `PUT /orders/assignorders/:id/status` | ✔ | `usePickSession.confirmToPhoto` ← `CompletionScreen` |
| `itemApi.listForOrder` | `GET /items/order/:orderId` | ✔ (result discarded) | `usePickSession.startPicking` |
| `itemApi.scan` | `POST /scanned-items` | ✔ | `scanRunner.registerItemScan` ← `ActivePickScreen` |
| `itemApi.markNotFound` | `PUT /items/:itemId/not-found` | ✔ | `scanRunner.notFound` ← `ActivePickScreen` |
| `itemApi.substitutes` | `GET /items/substitutes` | ✖ | defined only |
| `bagApi.scan` | `POST /bags/scan` | ✔ | `scanRunner.resolve('bag')` ← `BagScanScreen` |
| `bagApi.update` | `PUT /bags/:bagId` | ✖ | defined only |
| `rackApi.scan` | `POST /racks/scan` | ✔ | `scanRunner.resolve('rack')` ← `RackScanScreen` |
| `photoApi.upload` | `POST /photos` | ✔ (×2 per flow) | `usePickSession.capturePhoto` + `.verifyPhoto` ← `PhotoScreen` |
| `photoApi.verify` | `PUT /photos/:photoId/verify` | ✔ | `usePickSession.verifyPhoto` ← `PhotoScreen` |
| `taskApi.list` | `GET /tasks` | ✔ (404) | `useTasks.load` ← `TasksScreen` |
| `taskApi.update` | `PUT /tasks/:taskId` | ✔ (404) | `useTasks.toggle` ← `TasksScreen` |

## Appendix B — Type reference

Frontend types this contract must satisfy (`src/types/`, `src/services/api/`):

```typescript
// types/order.ts
type HsdOrderStatus = 'pending' | 'received' | 'bag_scanned' | 'picking' | 'completed';
type HsdItemStatus  = 'pending' | 'scanned' | 'not_found' | 'substituted' | 'completed';

interface HsdOrder  { id: string; assignedAt: string; priority: string; units: number; lines: number;
                      zone: string; slaLabel: string; recommendedBag: string; status: HsdOrderStatus;
                      bag: Bag; rack: Rack }
interface Bag       { code: string; size: string }
interface Rack      { code: string; slot: string; rider: string }
interface PickItem  { id: string; name: string; crate: string; gram: string; mrp: string;
                      expiry: string; bin: string; qty: number; status: HsdItemStatus }
interface Task      { id: string; title: string; sub: string; done: boolean }

// types/auth.ts
interface Operator  { name: string; initials: string; phone: string; role: string; zone: string;
                      deviceId: string; darkstore: string; shift: string;
                      todayComplete: number; accuracy: string; avgTime: string }

// types/device.ts
interface DeviceInfo { deviceId: string; darkstore: string; shift: string }

// services/api/dashboardApi.ts
interface DashboardData { user: {name; deviceId; role}; goals: {dailyTarget; shiftTarget; type};
                          statistics: {todayCompleted; accuracyPercent; averagePickTimeSeconds; slaCompliance};
                          status: {current; assignmentMode; connectionStatus; nextOrderETA: null; queuePosition: null};
                          shift: {startTime; endTime; hoursWorked; remainingTime; breakScheduled};
                          notifications: unknown[] }

// services/api/userApi.ts
interface UserProfile { id: string; mobile: string; name?: string|null; email?: string|null;
                        warehouse?: string|null; role: string; deviceId?: string|null;
                        isActive: boolean; lastLogin?: string|null }
```

Backend enums this contract references (`src/modules/hhd/hhd.constants.ts`):

```typescript
ORDER_STATUS   = pending | received | bag_scanned | picking | completed | photo_verified | rack_assigned | handed_off
ITEM_STATUS    = pending | found | not_found | scanned | completed | substituted
ITEM_STATUS_EXTENDED = ITEM_STATUS + picked | short | on_hold | reassigned
BAG_STATUS     = scanned | in_use | photo_taken | completed
TASK_STATUS    = pending | in_progress | completed | cancelled
TASK_PRIORITY  = low | medium | high | urgent
ORDER_PRIORITY = low | medium | high | urgent
USER_ROLE      = picker | supervisor | admin
ZONE           = Zone A | Zone B | Zone C | Zone D
PHOTO_STATUS   = pending | verified | rejected   // defined but unused — HHDPhoto stores a boolean
```
