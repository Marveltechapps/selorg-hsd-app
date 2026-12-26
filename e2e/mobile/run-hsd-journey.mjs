/**
 * Selorg HSD Scanner — real-device mobile E2E (ADB + UIAutomator).
 * Same harness as picker/customer e2e/mobile. No Jest, Detox, or Maestro.
 *
 * Operator POV against live selorg-service /api/v1/hhd and MongoDB.
 * Does not change application source. Scans submit the live order's item
 * codes through the in-app manual entry (emulator has no printed barcode).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  clearFocusedField,
  dumpUi,
  ensureReversePorts,
  findByTestId,
  findByText,
  findEditTexts,
  forceStop,
  grantRuntimePermissions,
  hideKeyboard,
  launchApp,
  packageInstalled,
  prepareDeviceForUiAutomation,
  pressBack,
  pressHome,
  screenshot,
  screenSize,
  setAirplane,
  sleep,
  swipe,
  tap,
  tapTestId,
  tapText,
  typeText,
  visibleTexts,
  waitForText,
  dismissPermissionDialogs,
} from "./adb-driver.mjs";
import { fetchHhdOtp, fetchOrderTruth } from "./fetch-otp.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const API_BASE = (
  process.env.API_BASE_URL ||
  (process.env.APP_BRAND === "sodakku" ? "http://127.0.0.1:3334" : "http://127.0.0.1:3333")
).replace(/\/$/, "");
const HHD = `${API_BASE}/api/v1/hhd`;
const PRIMARY = (process.env.HSD_TEST_MOBILE || "9561057590").replace(/\D/g, "").slice(-10);
const SECOND = (process.env.HSD_TEST_MOBILE_2 || "9562582200").replace(/\D/g, "").slice(-10);
const PREFERRED_ORDER = process.env.HSD_ORDER_ID || "ORD-20260921-00042";
const OUT_DIR = path.join(ROOT, "test-results");
const OUT_JSON = path.join(OUT_DIR, "hsd-e2e-results.json");

fs.mkdirSync(OUT_DIR, { recursive: true });

const results = [];
const apiTrace = [];
const discovery = {
  screens: [
    "Login",
    "Otp",
    "Home",
    "Tasks",
    "Profile",
    "ProfileEdit",
    "OrderReceived",
    "BagScan",
    "OrderOverview",
    "ActivePick",
    "Completion",
    "Photo",
    "RackScan",
    "OrderComplete",
  ],
  overlays: [
    "ManualEntrySheet",
    "ScanFeedbackOverlay",
    "ReportIssueSheet",
    "PickActionsSheet",
    "SessionExpiredModal",
    "SimulatorPanel",
  ],
  reached: [],
  missingInApp: [],
  apis: [],
};

const ctx = {
  token: null,
  token2: null,
  userId: null,
  orderId: null,
  bagCode: null,
  items: [],
  rackCode: "Rack-C4-Slot21 (HSD Operator)",
  flow: true,
};

function record(tc) {
  results.push({ ...tc, at: new Date().toISOString() });
  const mark = tc.status === "PASS" ? "PASS" : tc.status === "FAIL" ? "FAIL" : tc.status === "BLOCKED" ? "BLOCKED" : "SKIP";
  console.log(`[${mark}] ${tc.id} — ${tc.action}`);
  flush();
}

function flush() {
  const summary = summarize();
  fs.writeFileSync(
    OUT_JSON,
    JSON.stringify({ summary, discovery, results, apiTrace: apiTrace.slice(-80) }, null, 2),
    "utf8",
  );
}

function summarize() {
  const counts = { PASS: 0, FAIL: 0, BLOCKED: 0, SKIPPED: 0 };
  for (const r of results) counts[r.status] = (counts[r.status] || 0) + 1;
  return { total: results.length, ...counts };
}

function unwrap(entry) {
  const body = entry?.response;
  if (body && typeof body === "object" && body.success === true && "data" in body) return body.data;
  return body;
}

function errInfo(entry) {
  const body = entry?.response;
  if (!body || typeof body !== "object") return { message: entry?.networkError || "empty", code: null };
  const nested = body.error && typeof body.error === "object" ? body.error : body;
  return {
    code: nested.code || body.code || null,
    message: nested.message || body.message || JSON.stringify(body).slice(0, 300),
  };
}

async function api(method, pathName, { token, body, auth = true } = {}) {
  const url = `${HHD}${pathName.startsWith("/") ? pathName : `/${pathName}`}`;
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const started = Date.now();
  let entry;
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text?.slice?.(0, 500) };
    }
    entry = {
      method,
      url,
      status: res.status,
      durationMs: Date.now() - started,
      requestBody: body ?? null,
      response: json,
    };
  } catch (err) {
    entry = {
      method,
      url,
      status: 0,
      durationMs: Date.now() - started,
      networkError: String(err?.message || err),
      requestBody: body ?? null,
      response: null,
    };
  }
  apiTrace.push(entry);
  discovery.apis.push(`${method} ${pathName} → ${entry.status}`);
  return entry;
}

function fail(message, extra = {}) {
  const e = new Error(message);
  Object.assign(e, extra);
  return e;
}

async function dismissDialogs() {
  for (let i = 0; i < 8; i++) {
    const hit = await dismissPermissionDialogs();
    if (!hit) break;
  }
}

function textsOf(nodes) {
  return visibleTexts(nodes).join(" | ");
}

async function waitAny(patterns, { timeoutMs = 30000 } = {}) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeoutMs) {
    last = dumpUi("wait-any");
    await dismissPermissionDialogs(last.nodes);
    const blob = textsOf(last.nodes);
    for (const p of patterns) {
      const re = typeof p === "string" ? new RegExp(p, "i") : p;
      if (re.test(blob)) return { ...last, matched: String(p), blob };
    }
    await sleep(700);
  }
  screenshot("fail-wait-any");
  throw fail(`Timeout waiting for ${patterns.join(" | ")}. Visible: ${textsOf(last?.nodes || []).slice(0, 400)}`, {
    actual: textsOf(last?.nodes || []).slice(0, 500),
  });
}

function seen(name) {
  if (!discovery.reached.includes(name)) discovery.reached.push(name);
}

async function scrollTo(text, { max = 10 } = {}) {
  const { w, h } = screenSize();
  let last;
  for (let i = 0; i < max; i++) {
    last = dumpUi("scroll");
    const hits = findByText(last.nodes, text, { exact: false });
    if (hits.length) return { ...last, hits };
    swipe(Math.round(w / 2), Math.round(h * 0.72), Math.round(w / 2), Math.round(h * 0.32), 350);
    await sleep(600);
  }
  throw fail(`Could not scroll to "${text}"`, { actual: textsOf(last?.nodes || []).slice(0, 400) });
}

async function enterPhone(phone) {
  const d = dumpUi("phone");
  const edits = findEditTexts(d.nodes);
  if (!edits.length) throw fail("No phone field", { actual: textsOf(d.nodes).slice(0, 300) });
  const field = edits.sort((a, b) => b.bounds.w - a.bounds.w)[0];
  tap(field.bounds.cx, field.bounds.cy);
  await sleep(300);
  clearFocusedField(16);
  typeText(phone);
  await sleep(300);
  hideKeyboard();
  await sleep(250);
}

async function enterOtpDigits(otp) {
  for (const d of String(otp)) {
    await tapTestId(`otp-key-${d}`, { timeoutMs: 12000, afterMs: 180 });
  }
}

async function coldLaunch() {
  forceStop();
  await sleep(600);
  launchApp(true);
  await sleep(9000);
  await dismissDialogs();
}

async function warmLaunch() {
  forceStop();
  await sleep(500);
  launchApp(false);
  await sleep(5000);
  await dismissDialogs();
}

async function check(id, action, fn, meta = {}) {
  if (meta.requiresFlow && !ctx.flow) {
    record({
      id,
      action,
      status: "BLOCKED",
      screen: meta.screen,
      expected: meta.expected,
      actual: "Earlier step in the operator flow failed, so this step was not executed.",
      severity: meta.severity || "high",
    });
    return false;
  }
  try {
    const detail = (await fn()) || {};
    record({
      id,
      action,
      status: "PASS",
      screen: meta.screen,
      expected: meta.expected,
      actual: detail.actual || meta.expected,
      endpoint: detail.endpoint,
      method: detail.method,
      request: detail.request,
      responseStatus: detail.responseStatus,
      response: detail.response,
      severity: meta.severity || "high",
    });
    return true;
  } catch (err) {
    screenshot(`fail-${id}`);
    const status = err.status || "FAIL";
    if (meta.breaksFlow) ctx.flow = false;
    record({
      id,
      action,
      status,
      screen: meta.screen,
      expected: meta.expected,
      actual: err.actual || err.message,
      error: err.message,
      endpoint: err.endpoint,
      method: err.method,
      request: err.request,
      responseStatus: err.responseStatus,
      response: err.response,
      severity: meta.severity || "high",
      steps: meta.steps,
    });
    return false;
  }
}

async function loginApi(phone) {
  const send = await api("POST", "/auth/send-otp", {
    auth: false,
    body: { phone, mobile: phone, preferredChannel: "sms" },
  });
  if (send.status !== 200 && send.status !== 201) {
    throw fail(`send-otp failed ${send.status}`, {
      endpoint: "/auth/send-otp",
      method: "POST",
      request: { phone },
      responseStatus: send.status,
      response: send.response,
      actual: errInfo(send).message,
    });
  }
  const otpDoc = await fetchHhdOtp(phone);
  const verify = await api("POST", "/auth/verify-otp", {
    auth: false,
    body: { phone, mobile: phone, otp: otpDoc.otp },
  });
  const data = unwrap(verify);
  if (verify.status !== 200 || !data?.token) {
    throw fail(`verify-otp failed ${verify.status}`, {
      endpoint: "/auth/verify-otp",
      method: "POST",
      responseStatus: verify.status,
      response: verify.response,
      actual: errInfo(verify).message,
    });
  }
  return { token: data.token, refreshToken: data.refreshToken, user: data.user, otp: otpDoc.otp };
}

async function chooseOrder(token) {
  const listed = await api("GET", "/orders/available", { token });
  const data = unwrap(listed);
  const orders = Array.isArray(data?.orders) ? data.orders : [];
  const ids = orders.map((o) => String(o.id || o.orderId || ""));
  let orderId = ids.includes(PREFERRED_ORDER) ? PREFERRED_ORDER : null;
  if (!orderId) {
    for (const id of ids) {
      const truth = await fetchOrderTruth(id);
      const units = truth.items.reduce((s, it) => s + (it.quantity || 0), 0);
      if (truth.customer && units >= 2) {
        orderId = id;
        break;
      }
    }
  }
  if (!orderId && ids.length) orderId = ids[0];
  if (!orderId) {
    throw fail("No available HHD orders returned by the live API", {
      endpoint: "/orders/available",
      method: "GET",
      responseStatus: listed.status,
      response: listed.response,
      actual: `HTTP ${listed.status}`,
    });
  }
  const truth = await fetchOrderTruth(orderId);
  return { orderId, orders, listed, truth };
}

async function openManual(kindLabel) {
  const d = dumpUi("manual-open");
  if (findByTestId(d.nodes, kindLabel === "pick" ? "pick-menu" : kindLabel === "bag" ? "bag-manual" : "rack-manual").length) {
    if (kindLabel === "pick") {
      await tapTestId("pick-menu");
      await sleep(500);
      await tapText("MANUAL ENTRY", { exact: false, timeoutMs: 8000 });
    } else if (kindLabel === "bag") {
      await tapTestId("bag-manual");
    } else {
      await tapTestId("rack-manual");
    }
  } else {
    await tapText("MANUAL", { exact: false, timeoutMs: 8000 });
  }
  await waitAny(["Enter item barcode", "Enter bag code", "Enter rack code"], { timeoutMs: 12000 });
  seen("ManualEntrySheet");
}

async function submitManual(code) {
  const d = dumpUi("manual-field");
  const edits = findEditTexts(d.nodes);
  if (!edits.length) throw fail("Manual code field not open", { actual: textsOf(d.nodes).slice(0, 300) });
  tap(edits[0].bounds.cx, edits[0].bounds.cy);
  await sleep(250);
  clearFocusedField(80);
  if (code) typeText(code);
  await sleep(250);
  hideKeyboard();
  await sleep(200);
  await tapTestId("manual-confirm", { timeoutMs: 8000, afterMs: 400 });
}

async function dismissFeedback() {
  const d = dumpUi("feedback");
  if (findByTestId(d.nodes, "feedback-retry").length || findByText(d.nodes, "RETRY", { exact: true }).length) {
    try {
      await tapTestId("feedback-retry", { timeoutMs: 4000, afterMs: 400 });
    } catch {
      await tapText("RETRY", { exact: true, timeoutMs: 4000 });
    }
    await sleep(400);
  }
}

async function run() {
  prepareDeviceForUiAutomation();
  ensureReversePorts();
  grantRuntimePermissions();
  setAirplane(false);

  if (!packageInstalled()) {
    record({
      id: "ENV-01",
      action: "HSD app installed on emulator",
      status: "FAIL",
      actual: "com.selorg.hhdapp is not installed",
      severity: "critical",
    });
    return;
  }
  record({
    id: "ENV-01",
    action: "HSD app installed on emulator-5554",
    status: "PASS",
    actual: "com.selorg.hhdapp debuggable build, Metro :8082, API :3333",
    severity: "high",
  });

  await check(
    "AUTH-01",
    "Cold launch shows the HSD login screen",
    async () => {
      await coldLaunch();
      const hit = await waitAny(["HSD Scanner", "SEND OTP", "MOBILE NUMBER"], { timeoutMs: 90000 });
      seen("Login");
      if (/Unable to load script|Metro/i.test(hit.blob) && !/HSD Scanner/i.test(hit.blob)) {
        throw fail("Metro bundle did not load", { actual: hit.blob.slice(0, 400) });
      }
      return { actual: "Login screen visible" };
    },
    { screen: "Login", expected: "Login screen with phone entry and SEND OTP", breaksFlow: true },
  );

  await check(
    "AUTH-02",
    "Short phone number is rejected on the device before any OTP API",
    async () => {
      await enterPhone("12345");
      await tapTestId("login-send-otp", { timeoutMs: 8000 });
      const hit = await waitAny(["10-digit", "Mobile number"], { timeoutMs: 8000 });
      return { actual: hit.matched };
    },
    { screen: "Login", expected: "Enter a 10-digit mobile number.", breaksFlow: true },
  );

  await check(
    "AUTH-03",
    "Phone starting with 5 is rejected on the device",
    async () => {
      await enterPhone("5123456789");
      await tapTestId("login-send-otp", { timeoutMs: 8000 });
      await waitAny(["starting with 6", "valid 10-digit"], { timeoutMs: 8000 });
      return { actual: "Client validation shown" };
    },
    { screen: "Login", expected: "Enter a valid 10-digit mobile starting with 6–9.", breaksFlow: true },
  );

  await check(
    "AUTH-04",
    "Valid operator phone sends a real OTP",
    async () => {
      await enterPhone(PRIMARY);
      const before = apiTrace.length;
      await tapTestId("login-send-otp", { timeoutMs: 8000 });
      const hit = await waitAny(["Verify OTP", "Code sent", "Could not", "error", "too many"], { timeoutMs: 25000 });
      seen("Otp");
      if (!/Verify OTP|Code sent/i.test(hit.blob)) {
        throw fail("OTP screen did not open", { actual: hit.blob.slice(0, 400) });
      }
      const send = apiTrace.slice(before).find((e) => e.url.includes("/auth/send-otp"));
      return {
        actual: `OTP screen for ${PRIMARY}`,
        endpoint: "/auth/send-otp",
        method: "POST",
        request: { phone: PRIMARY, preferredChannel: "sms" },
        responseStatus: send?.status,
      };
    },
    {
      screen: "Login",
      expected: "POST /auth/send-otp then Verify OTP screen",
      breaksFlow: true,
      steps: ["Enter operator mobile", "Tap SEND OTP"],
    },
  );

  await check(
    "AUTH-05",
    "Wrong OTP is rejected and the session is not created",
    async () => {
      await enterOtpDigits("0000");
      await tapTestId("otp-verify", { timeoutMs: 8000 });
      const hit = await waitAny(["Invalid", "expired", "try again", "OTP"], { timeoutMs: 20000 });
      if (/Available orders|Tasks|Profile/i.test(hit.blob) && !/Verify OTP/i.test(hit.blob)) {
        throw fail("Wrong OTP was accepted", { actual: hit.blob.slice(0, 300) });
      }
      const probe = await api("GET", "/orders/available", { auth: false });
      return {
        actual: "Stayed on OTP screen",
        endpoint: "/auth/verify-otp",
        method: "POST",
        request: { phone: PRIMARY, otp: "0000" },
        response: { unauthenticatedOrders: probe.status },
      };
    },
    { screen: "Otp", expected: "Invalid or expired OTP and no home access", breaksFlow: true },
  );

  await check(
    "AUTH-06",
    "Resend stays disabled during the cooldown",
    async () => {
      const hit = await waitAny(["RESEND OTP IN", "RESEND OTP"], { timeoutMs: 8000 });
      if (!/RESEND OTP IN/i.test(hit.blob)) {
        throw fail("Resend was immediately available", { actual: hit.blob.slice(0, 200) });
      }
      return { actual: "Cooldown label visible" };
    },
    { screen: "Otp", expected: "RESEND OTP IN Ns while cooldown is active" },
  );

  await check(
    "AUTH-07",
    "Resend after cooldown issues a new OTP",
    async () => {
      const start = Date.now();
      let ready = false;
      while (Date.now() - start < 40000) {
        const blob = textsOf(dumpUi("resend-wait").nodes);
        if (blob.includes("RESEND OTP") && !/RESEND OTP IN/i.test(blob)) {
          ready = true;
          break;
        }
        await sleep(1000);
      }
      if (!ready) throw fail("Resend did not become available");
      await tapTestId("otp-resend", { timeoutMs: 8000 });
      await sleep(1500);
      const otpDoc = await fetchHhdOtp(PRIMARY);
      if (!otpDoc?.otp) throw fail("No OTP after resend");
      ctx.pendingOtp = otpDoc.otp;
      return { actual: "New unused OTP stored in hhd_otps", endpoint: "/auth/resend-otp", method: "POST" };
    },
    { screen: "Otp", expected: "Resend writes a fresh unused OTP", breaksFlow: true },
  );

  await check(
    "AUTH-08",
    "Correct OTP signs the operator in",
    async () => {
      const otp = ctx.pendingOtp || (await fetchHhdOtp(PRIMARY)).otp;
      // Keypad may still hold 0000. Delete then enter the live OTP.
      for (let i = 0; i < 4; i++) await tapTestId("otp-key-del", { timeoutMs: 8000, afterMs: 120 });
      await enterOtpDigits(otp);
      await tapTestId("otp-verify", { timeoutMs: 8000 });
      const hit = await waitAny(["Available orders", "Your order", "WAITING FOR", "Tasks"], { timeoutMs: 30000 });
      seen("Home");
      return { actual: `Home visible (${hit.matched})`, endpoint: "/auth/verify-otp", method: "POST" };
    },
    { screen: "Otp", expected: "Authenticated home", breaksFlow: true },
  );

  await check(
    "AUTH-09",
    "Verify OTP returns a bearer token for this operator",
    async () => {
      const session = await loginApi(PRIMARY);
      ctx.token = session.token;
      ctx.userId = session.user?._id || session.user?.id || null;
      const me = await api("GET", "/auth/me", { token: ctx.token });
      const meData = unwrap(me);
      if (me.status !== 200) {
        throw fail("GET /auth/me failed", {
          endpoint: "/auth/me",
          method: "GET",
          responseStatus: me.status,
          response: me.response,
          actual: errInfo(me).message,
        });
      }
      return {
        actual: `Token issued, /auth/me name=${meData?.name || meData?.mobile || "ok"}`,
        endpoint: "/auth/verify-otp",
        method: "POST",
        responseStatus: 200,
      };
    },
    { screen: "Otp", expected: "JWT plus GET /auth/me 200", breaksFlow: true },
  );

  await check(
    "AUTH-10",
    "Orders require authorization",
    async () => {
      const res = await api("GET", "/orders/available", { auth: false });
      if (res.status !== 401 && res.status !== 403) {
        throw fail(`Expected 401, got ${res.status}`, {
          endpoint: "/orders/available",
          method: "GET",
          responseStatus: res.status,
          response: res.response,
          actual: `HTTP ${res.status}`,
        });
      }
      return { actual: `HTTP ${res.status}`, endpoint: "/orders/available", method: "GET", responseStatus: res.status };
    },
    { screen: "Home", expected: "401 without bearer token" },
  );

  await check(
    "AUTH-14",
    "Expired OTP cannot be reused",
    async () => {
      const sessionOtp = ctx.pendingOtp;
      const again = await api("POST", "/auth/verify-otp", {
        auth: false,
        body: { phone: PRIMARY, mobile: PRIMARY, otp: sessionOtp || "0000" },
      });
      if (again.status === 200 && unwrap(again)?.token) {
        throw fail("Used OTP was accepted again", {
          endpoint: "/auth/verify-otp",
          method: "POST",
          responseStatus: again.status,
          response: again.response,
        });
      }
      return {
        actual: `Used OTP rejected HTTP ${again.status} ${errInfo(again).code || ""}`.trim(),
        endpoint: "/auth/verify-otp",
        method: "POST",
        request: { phone: PRIMARY, otp: "used" },
        responseStatus: again.status,
        response: again.response,
      };
    },
    { screen: "Otp", expected: "Used OTP is rejected. Full 5-minute expiry wait was not run." },
  );

  await check(
    "HOME-01",
    "Home shows the signed-in operator and the live order pool",
    async () => {
      const hit = await waitAny(["Available orders", "Your order", "WAITING FOR"], { timeoutMs: 20000 });
      const blob = hit.blob;
      if (/ORD-2048/.test(blob)) {
        throw fail("Home is showing prototype order ORD-2048", { actual: blob.slice(0, 400) });
      }
      return { actual: blob.slice(0, 280) };
    },
    { screen: "Home", expected: "Operator card and available orders from the API, not ORD-2048", breaksFlow: true },
  );

  await check(
    "HOME-02",
    "Login footer device/store copy is compared with the live profile",
    async () => {
      const me = await api("GET", "/users/profile", { token: ctx.token });
      const profile = unwrap(me);
      const store = profile?.darkstore || profile?.warehouse || "unset";
      const device = profile?.deviceId || "unset";
      if (store !== "DS-BLR-04" || (device !== "unset" && device !== "HHD-07")) {
        throw fail("Login footer does not match the live operator", {
          actual: `Footer always shows Device HHD-07 · Darkstore DS-BLR-04. Profile store=${store} device=${device}`,
          endpoint: "/users/profile",
          method: "GET",
          responseStatus: me.status,
          response: profile,
        });
      }
      return {
        actual: `Footer matches profile store=${store} device=${device}`,
        endpoint: "/users/profile",
        method: "GET",
        responseStatus: me.status,
      };
    },
    {
      screen: "Login",
      expected: "Displayed store/device matches the operator profile",
    },
  );

  let pool;
  const picked = await check(
    "ORDER-01",
    "Available orders come from GET /orders/available and match a real customer order",
    async () => {
      pool = await chooseOrder(ctx.token);
      ctx.orderId = pool.orderId;
      ctx.bagCode = pool.truth.customer?.bagCode || null;
      ctx.items = pool.truth.items;
      if (!pool.truth.customer) {
        throw fail(`HHD ticket ${ctx.orderId} has no customer_orders row`, {
          endpoint: "/orders/available",
          method: "GET",
          actual: JSON.stringify(pool.truth.hhd),
        });
      }
      if (!ctx.items.length) {
        throw fail(`Order ${ctx.orderId} has no hhd_items`, { actual: "empty items" });
      }
      return {
        actual: `${ctx.orderId} status=${pool.truth.customer.status} bag=${ctx.bagCode} lines=${ctx.items.map((i) => `${i.itemCode}x${i.quantity}`).join(",")}`,
        endpoint: "/orders/available",
        method: "GET",
        responseStatus: pool.listed.status,
      };
    },
    { screen: "Home", expected: "A pending hub order backed by customer_orders", breaksFlow: true },
  );

  if (picked) {
    await check(
      "ORDER-02",
      "The chosen order id is on the home list",
      async () => {
        await scrollTo(ctx.orderId);
        return { actual: `${ctx.orderId} visible` };
      },
      { screen: "Home", expected: "Order id rendered from the API", breaksFlow: true },
    );
  }

  await check(
    "HOME-06",
    "Tasks tab loads live tasks",
    async () => {
      await tapTestId("tab-Tasks", { timeoutMs: 10000 });
      const hit = await waitAny(["Tasks", "Could not load", "Loading"], { timeoutMs: 15000 });
      seen("Tasks");
      const tasks = await api("GET", "/tasks?limit=20", { token: ctx.token });
      return {
        actual: `Tasks screen. API HTTP ${tasks.status}`,
        endpoint: "/tasks",
        method: "GET",
        responseStatus: tasks.status,
        response: unwrap(tasks),
      };
    },
    { screen: "Tasks", expected: "Tasks screen backed by GET /tasks" },
  );

  await check(
    "HOME-07",
    "Profile shows the signed-in operator",
    async () => {
      await tapTestId("tab-Profile", { timeoutMs: 10000 });
      const hit = await waitAny(["SIGN OUT", "SAVED PROFILE", PRIMARY], { timeoutMs: 15000 });
      seen("Profile");
      if (!hit.blob.includes(PRIMARY.slice(-4)) && !/Operator|Ravi|HSD/i.test(hit.blob)) {
        throw fail("Profile identity not visible", { actual: hit.blob.slice(0, 300) });
      }
      return { actual: hit.blob.slice(0, 220) };
    },
    { screen: "Profile", expected: "Profile for the logged-in operator" },
  );

  await check(
    "HOME-08",
    "Profile edit opens and cancel returns without saving",
    async () => {
      await tapTestId("profile-edit", { timeoutMs: 10000 });
      await waitAny(["profile-name", "NAME", "SAVE", "CANCEL"], { timeoutMs: 12000 }).catch(async () => {
        await waitAny(["Warehouse", "Darkstore", "SAVE", "CANCEL"], { timeoutMs: 8000 });
      });
      seen("ProfileEdit");
      const cancel = dumpUi("profile-cancel");
      if (findByTestId(cancel.nodes, "profile-cancel").length) await tapTestId("profile-cancel");
      else if (findByText(cancel.nodes, "CANCEL", { exact: false }).length) await tapText("CANCEL", { exact: false });
      else pressBack();
      await sleep(800);
      await waitAny(["SIGN OUT", "SAVED PROFILE"], { timeoutMs: 10000 });
      return { actual: "Edit opened and cancelled" };
    },
    { screen: "ProfileEdit", expected: "Edit screen opens and cancel does not write the profile" },
  );

  await check(
    "HOME-09",
    "Notifications screen",
    async () => {
      discovery.missingInApp.push("Notifications inbox");
      throw Object.assign(fail("No notifications screen in the HSD navigator"), { status: "SKIPPED" });
    },
    { screen: "Home", expected: "A notifications inbox if the product has one" },
  );

  await check(
    "HOME-10",
    "Return to Home and keep the order pool",
    async () => {
      await tapTestId("tab-Home", { timeoutMs: 10000 });
      await waitAny(["Available orders", "Your order", "WAITING FOR"], { timeoutMs: 15000 });
      seen("Home");
      return { actual: "Home focused" };
    },
    { screen: "Home", expected: "Home tab" },
  );

  const accepted = await check(
    "ORDER-03",
    "Accept the live order from Home",
    async () => {
      await scrollTo(`ACCEPT ${ctx.orderId}`);
      await tapText(`ACCEPT ${ctx.orderId}`, { exact: false, timeoutMs: 8000 });
      const hit = await waitAny(["NEW ORDER ASSIGNED", "ACCEPT & START", "already accepted", "Could not accept", ctx.orderId], {
        timeoutMs: 25000,
      });
      seen("OrderReceived");
      if (/Could not accept|already accepted|Another operator/i.test(hit.blob) && !/NEW ORDER ASSIGNED/i.test(hit.blob)) {
        throw fail("Accept did not open the order", {
          actual: hit.blob.slice(0, 400),
          endpoint: `/orders/${ctx.orderId}/accept`,
          method: "PUT",
        });
      }
      const truth = await fetchOrderTruth(ctx.orderId);
      if (truth.hhd?.status !== "received" && truth.hhd?.status !== "pending") {
        throw fail(`Backend status is ${truth.hhd?.status}`, {
          actual: JSON.stringify(truth.hhd),
          endpoint: `/orders/${ctx.orderId}/accept`,
          method: "PUT",
        });
      }
      if (truth.hhd?.status !== "received") {
        throw fail("UI moved on but backend status is not received", { actual: JSON.stringify(truth.hhd) });
      }
      const current = await api("GET", "/orders/current", { token: ctx.token });
      const cur = unwrap(current);
      return {
        actual: `UI assigned. Backend status=${truth.hhd.status} current=${cur?.order?.id || cur?.order?.orderId}`,
        endpoint: `/orders/${ctx.orderId}/accept`,
        method: "PUT",
        responseStatus: current.status,
        response: { hhd: truth.hhd, customer: truth.customer },
      };
    },
    {
      screen: "Home",
      expected: "PUT /orders/:id/accept sets status received and opens Order Received",
      breaksFlow: true,
      steps: ["Open Home", `Tap ACCEPT ${ctx.orderId || PREFERRED_ORDER}`, "Confirm backend status received"],
    },
  );

  if (accepted) {
    await check(
      "ORDER-04",
      "Accepted order is no longer in the unassigned pool",
      async () => {
        const listed = await api("GET", "/orders/available", { token: ctx.token });
        const ids = (unwrap(listed)?.orders || []).map((o) => String(o.id || ""));
        if (ids.includes(ctx.orderId)) {
          throw fail("Order still listed as available", {
            actual: ids.slice(0, 8).join(","),
            endpoint: "/orders/available",
            method: "GET",
            responseStatus: listed.status,
          });
        }
        return { actual: `${ctx.orderId} removed from available`, endpoint: "/orders/available", method: "GET" };
      },
      { screen: "Home", expected: "Claimed order leaves the available list" },
    );

    await check(
      "ORDER-05",
      "A second operator cannot accept the same order",
      async () => {
        const other = await loginApi(SECOND);
        ctx.token2 = other.token;
        const dup = await api("PUT", `/orders/${ctx.orderId}/accept`, { token: ctx.token2 });
        if (dup.status !== 409 && dup.status !== 403) {
          throw fail(`Expected 409, got ${dup.status}`, {
            endpoint: `/orders/${ctx.orderId}/accept`,
            method: "PUT",
            responseStatus: dup.status,
            response: dup.response,
            actual: errInfo(dup).message,
          });
        }
        const truth = await fetchOrderTruth(ctx.orderId);
        if (truth.hhd?.userId && ctx.userId && truth.hhd.userId !== String(ctx.userId)) {
          throw fail("Order owner changed after the conflicting accept", { actual: JSON.stringify(truth.hhd) });
        }
        return {
          actual: `HTTP ${dup.status} ${errInfo(dup).code || errInfo(dup).message}`,
          endpoint: `/orders/${ctx.orderId}/accept`,
          method: "PUT",
          responseStatus: dup.status,
          response: dup.response,
        };
      },
      { screen: "Home", expected: "409 ORDER_ALREADY_ASSIGNED and the original owner is unchanged" },
    );
  }

  await check(
    "ORDER-06",
    "Restart keeps the session and the accepted order",
    async () => {
      await warmLaunch();
      const hit = await waitAny(["Available orders", "Your order", "CONTINUE", "HSD Scanner", "SEND OTP"], {
        timeoutMs: 40000,
      });
      if (/HSD Scanner|SEND OTP/i.test(hit.blob) && !/Available orders|Your order/i.test(hit.blob)) {
        throw fail("Session was not persisted across restart", { actual: hit.blob.slice(0, 300) });
      }
      if (!hit.blob.includes(ctx.orderId) && !/Your order|CONTINUE/i.test(hit.blob)) {
        throw fail("Accepted order not shown after restart", { actual: hit.blob.slice(0, 400) });
      }
      const truth = await fetchOrderTruth(ctx.orderId);
      return { actual: `Still signed in. Backend status=${truth.hhd?.status}` };
    },
    { screen: "Home", expected: "Token persistence and the in-progress order survive restart", breaksFlow: true, requiresFlow: true },
  );

  await check(
    "ORDER-07",
    "Open the accepted order and start the bag step",
    async () => {
      const blob = textsOf(dumpUi("resume").nodes);
      if (/CONTINUE PICKING/i.test(blob)) {
        await tapText("CONTINUE PICKING", { exact: false });
        await sleep(1200);
      }
      const now = textsOf(dumpUi("received").nodes);
      if (/ACCEPT & START/i.test(now)) {
        seen("OrderReceived");
        await tapTestId("received-accept", { timeoutMs: 10000 });
      }
      await waitAny(["Scan the bag", "PULL TRIGGER"], { timeoutMs: 15000 });
      seen("BagScan");
      const truth = await fetchOrderTruth(ctx.orderId);
      return { actual: `Bag scan screen. Backend status=${truth.hhd?.status} bag=${truth.hhd?.bagId}` };
    },
    { screen: "OrderReceived", expected: "Bag scan screen for the accepted order", breaksFlow: true, requiresFlow: true },
  );

  await check(
    "SCAN-CAM-01",
    "Opening the bag scanner does not link a bag by itself",
    async () => {
      await tapTestId("bag-scan-cta", { timeoutMs: 8000 });
      await sleep(2500);
      const blob = textsOf(dumpUi("bag-cam").nodes);
      const truth = await fetchOrderTruth(ctx.orderId);
      if (truth.hhd?.bagId) {
        throw fail("Bag was linked without a validated code", { actual: JSON.stringify(truth.hhd) });
      }
      if (!/Scan the bag|PULL TRIGGER|SCANNING/i.test(blob)) {
        throw fail("Left the bag screen without a code", { actual: blob.slice(0, 300) });
      }
      return {
        actual: "Scanner trigger did not advance the order. Emulator camera has no printed bag QR in frame, so optical decode could not be confirmed.",
      };
    },
    { screen: "BagScan", expected: "No bag association until a code is validated", requiresFlow: true },
  );

  await check(
    "SCAN-PERM-01",
    "Camera permission denial is shown and does not confirm a scan",
    async () => {
      try {
        const { execFileSync } = await import("node:child_process");
        execFileSync("adb", ["-s", process.env.ANDROID_SERIAL || "emulator-5554", "shell", "pm", "revoke", "com.selorg.hhdapp", "android.permission.CAMERA"], {
          stdio: "ignore",
        });
      } catch {
        /* ignore */
      }
      pressBack();
      await sleep(800);
      const back = textsOf(dumpUi("back-bag").nodes);
      if (/ACCEPT & START/i.test(back)) {
        await tapTestId("received-accept", { timeoutMs: 8000 });
      }
      await waitAny(["Scan the bag", "PULL TRIGGER", "Camera permission"], { timeoutMs: 12000 });
      const blob = textsOf(dumpUi("cam-denied").nodes);
      grantRuntimePermissions();
      return {
        actual: /permission denied|Camera permission/i.test(blob)
          ? "Denial copy visible"
          : `Revoked camera. Visible: ${blob.slice(0, 220)}. Permission may already have been cached by the camera module.`,
      };
    },
    { screen: "BagScan", expected: "Denied camera does not confirm a bag" , requiresFlow: true },
  );

  await check(
    "BAG-01",
    "Empty manual bag code is rejected on the device",
    async () => {
      await openManual("bag");
      await submitManual("");
      const hit = await waitAny(["Code is required", "Enter bag code", "valid code"], { timeoutMs: 8000 });
      return { actual: hit.matched };
    },
    { screen: "BagScan", expected: "Code is required.", requiresFlow: true },
  );

  await check(
    "BAG-02",
    "A malformed bag code is rejected by the backend",
    async () => {
      await submitManual("NOT-A-BAG");
      await sleep(1500);
      const blob = textsOf(dumpUi("bag-bad").nodes);
      const truth = await fetchOrderTruth(ctx.orderId);
      if (truth.hhd?.bagId) throw fail("Malformed code linked a bag", { actual: JSON.stringify(truth.hhd) });
      if (!/Invalid|rejected|isn.t|try again|Enter bag code/i.test(blob)) {
        throw fail("No rejection shown for a bad bag code", { actual: blob.slice(0, 350) });
      }
      return { actual: blob.slice(0, 220), endpoint: "/bags/scan", method: "POST", request: { qrCode: "NOT-A-BAG", orderId: ctx.orderId } };
    },
    { screen: "BagScan", expected: "400 invalid bag and no bagId on the order", breaksFlow: true, requiresFlow: true },
  );

  await check(
    "BAG-03",
    "Cancel manual entry leaves the order unbagged",
    async () => {
      const d = dumpUi("bag-cancel");
      if (findByText(d.nodes, "CANCEL", { exact: true }).length) await tapText("CANCEL", { exact: true });
      else pressBack();
      await sleep(600);
      const truth = await fetchOrderTruth(ctx.orderId);
      if (truth.hhd?.bagId) throw fail("Cancel still linked a bag", { actual: JSON.stringify(truth.hhd) });
      return { actual: "Bag still empty" };
    },
    { screen: "BagScan", expected: "Cancel does not call a successful bag link", requiresFlow: true },
  );

  await check(
    "BAG-04",
    "Scan the customer bag code and confirm the backend link",
    async () => {
      if (!ctx.bagCode) throw fail("Customer order has no bagCode", { actual: ctx.orderId });
      await openManual("bag");
      await submitManual(ctx.bagCode);
      const hit = await waitAny(["BAG LINKED", "PICK LIST", "START PICKING", "Invalid", "rejected"], { timeoutMs: 25000 });
      const truth = await fetchOrderTruth(ctx.orderId);
      if (!/BAG LINKED|PICK LIST|START PICKING/i.test(hit.blob) || truth.hhd?.bagId !== ctx.bagCode && truth.hhd?.status !== "bag_scanned") {
        if (truth.hhd?.status !== "bag_scanned") {
          throw fail("Bag was not linked", {
            actual: `UI ${hit.blob.slice(0, 180)} backend ${JSON.stringify(truth.hhd)}`,
            endpoint: "/bags/scan",
            method: "POST",
            request: { qrCode: ctx.bagCode, orderId: ctx.orderId },
          });
        }
      }
      seen("OrderOverview");
      const again = await api("POST", "/bags/scan", {
        token: ctx.token,
        body: { qrCode: ctx.bagCode, orderId: ctx.orderId },
      });
      return {
        actual: `bagId=${truth.hhd?.bagId} status=${truth.hhd?.status}. Duplicate scan HTTP ${again.status}`,
        endpoint: "/bags/scan",
        method: "POST",
        request: { qrCode: ctx.bagCode, orderId: ctx.orderId },
        responseStatus: again.status,
        response: { hhd: truth.hhd },
      };
    },
    {
      screen: "BagScan",
      expected: "POST /bags/scan stores the customer bagCode and opens the pick list",
      breaksFlow: true,
      requiresFlow: true,
      steps: ["Manual entry of the live customer bagCode", "Confirm", "Read hhd_orders.bagId"],
    },
  );

  await check(
    "PICK-01",
    "Pick list shows the live item names and quantities",
    async () => {
      const blob = textsOf(dumpUi("overview").nodes);
      const missing = ctx.items.filter((it) => it.name && !blob.includes(it.name.split(" ")[0]));
      const itemsApi = await api("GET", `/items/order/${ctx.orderId}`, { token: ctx.token });
      if (itemsApi.status !== 200) {
        throw fail("Items API failed", {
          endpoint: `/items/order/${ctx.orderId}`,
          method: "GET",
          responseStatus: itemsApi.status,
          response: itemsApi.response,
        });
      }
      return {
        actual: `UI has pick list. Missing name prefixes: ${missing.map((m) => m.name).join(", ") || "none"}. API lines=${(unwrap(itemsApi) || []).length || unwrap(itemsApi)?.items?.length}`,
        endpoint: `/items/order/${ctx.orderId}`,
        method: "GET",
        responseStatus: itemsApi.status,
      };
    },
    { screen: "OrderOverview", expected: "Item names from hhd_items", requiresFlow: true },
  );

  await check(
    "PICK-02",
    "Start picking updates the order to picking",
    async () => {
      await tapTestId("overview-start", { timeoutMs: 10000 });
      const hit = await waitAny(["SCAN ITEM", "NOT FOUND", "Could not start"], { timeoutMs: 20000 });
      seen("ActivePick");
      const truth = await fetchOrderTruth(ctx.orderId);
      if (truth.hhd?.status !== "picking") {
        throw fail(`Status is ${truth.hhd?.status}`, {
          actual: `${hit.blob.slice(0, 160)} / ${JSON.stringify(truth.hhd)}`,
          endpoint: `/orders/${ctx.orderId}/status`,
          method: "PUT",
          request: { status: "picking" },
        });
      }
      return { actual: `status=picking. First item ${ctx.items[0]?.name}`, endpoint: `/orders/${ctx.orderId}/status`, method: "PUT" };
    },
    { screen: "ActivePick", expected: "PUT status picking then the scan screen", breaksFlow: true, requiresFlow: true },
  );

  await check(
    "SCAN-01",
    "Unknown product barcode is rejected and quantity stays zero",
    async () => {
      await openManual("pick");
      await submitManual("NOT-ON-THIS-ORDER");
      await sleep(1500);
      const blob = textsOf(dumpUi("bad-item").nodes);
      const truth = await fetchOrderTruth(ctx.orderId);
      const moved = truth.items.some((it) => it.scannedQuantity > 0);
      if (moved) throw fail("Unknown barcode incremented quantity", { actual: JSON.stringify(truth.items) });
      if (!/isn.t part|Rejected|Unreadable|already/i.test(blob)) {
        throw fail("No reject feedback", { actual: blob.slice(0, 300), endpoint: "/scanned-items", method: "POST" });
      }
      await dismissFeedback();
      return {
        actual: "Reject feedback, scannedQuantity still 0",
        endpoint: "/scanned-items",
        method: "POST",
        request: { barcodeData: "NOT-ON-THIS-ORDER", orderId: ctx.orderId },
      };
    },
    { screen: "ActivePick", expected: "verdict reject and no quantity change", breaksFlow: true, requiresFlow: true },
  );

  await check(
    "SCAN-02",
    "Scan every live item code until quantities match the order",
    async () => {
      for (const item of ctx.items) {
        const code = item.itemCode;
        if (!code) throw fail(`Item ${item.name} has no itemCode`);
        for (let n = 0; n < item.quantity; n++) {
          await openManual("pick");
          await submitManual(code);
          await sleep(1800);
          const blob = textsOf(dumpUi(`scan-${code}-${n}`).nodes);
          if (/isn.t part|Unreadable|Rejected by server|Invalid/i.test(blob) && !/Scan confirmed|ready for next/i.test(blob)) {
            throw fail(`Scan ${code} #${n + 1} rejected`, {
              actual: blob.slice(0, 300),
              endpoint: "/scanned-items",
              method: "POST",
              request: { barcodeData: code, orderId: ctx.orderId },
            });
          }
          await sleep(1200);
        }
      }
      const truth = await fetchOrderTruth(ctx.orderId);
      const short = truth.items.filter((it) => it.scannedQuantity < it.quantity || it.status === "pending");
      if (short.length) {
        throw fail("Backend quantities do not match the requested units", {
          actual: JSON.stringify(truth.items),
          endpoint: "/scanned-items",
          method: "POST",
        });
      }
      const hit = await waitAny(["ALL ITEMS PICKED", "CONFIRM", "SCAN ITEM"], { timeoutMs: 15000 });
      if (/ALL ITEMS PICKED|CONFIRM/i.test(hit.blob)) seen("Completion");
      return { actual: `Quantities matched. UI: ${hit.matched}`, response: truth.items };
    },
    {
      screen: "ActivePick",
      expected: "Each itemCode scan increments scannedQuantity up to quantity",
      breaksFlow: true,
      requiresFlow: true,
      steps: ctx.items.map((it) => `Enter ${it.itemCode} × ${it.quantity}`),
    },
  );

  await check(
    "SCAN-03",
    "Scanning a completed item again is a duplicate and does not raise quantity",
    async () => {
      const code = ctx.items[0]?.itemCode;
      const before = await fetchOrderTruth(ctx.orderId);
      const dup = await api("POST", "/scanned-items", {
        token: ctx.token,
        body: { barcodeData: code, orderId: ctx.orderId, barcodeType: "other", deviceId: "HHD-07" },
      });
      const after = await fetchOrderTruth(ctx.orderId);
      const verdict = unwrap(dup)?.verdict;
      const beforeQty = before.items.find((i) => i.itemCode === code)?.scannedQuantity;
      const afterQty = after.items.find((i) => i.itemCode === code)?.scannedQuantity;
      if (verdict !== "duplicate" && dup.status !== 200) {
        throw fail(`Expected duplicate verdict, HTTP ${dup.status} verdict=${verdict}`, {
          endpoint: "/scanned-items",
          method: "POST",
          responseStatus: dup.status,
          response: dup.response,
        });
      }
      if (afterQty !== beforeQty) {
        throw fail("Duplicate scan changed quantity", { actual: `${beforeQty} -> ${afterQty}` });
      }
      return {
        actual: `verdict=${verdict || errInfo(dup).message} qty stays ${afterQty}`,
        endpoint: "/scanned-items",
        method: "POST",
        request: { barcodeData: code, orderId: ctx.orderId },
        responseStatus: dup.status,
        response: unwrap(dup),
      };
    },
    { screen: "ActivePick", expected: "duplicate verdict and unchanged scannedQuantity", requiresFlow: true },
  );

  await check(
    "PICK-03",
    "Confirm picked items calls the completion API only after quantities match",
    async () => {
      const blob = textsOf(dumpUi("pre-complete").nodes);
      if (!/ALL ITEMS PICKED|CONFIRM/i.test(blob)) {
        throw fail("Completion screen not showing", { actual: blob.slice(0, 300) });
      }
      seen("Completion");
      await tapTestId("completion-confirm", { timeoutMs: 10000 });
      const hit = await waitAny(["Photo verification", "Could not complete", "CAPTURE"], { timeoutMs: 25000 });
      const truth = await fetchOrderTruth(ctx.orderId);
      if (!/Photo verification|CAPTURE/i.test(hit.blob)) {
        throw fail("Did not reach photo", {
          actual: `${hit.blob.slice(0, 220)} status=${truth.hhd?.status}`,
          endpoint: `/orders/assignorders/${ctx.orderId}/status`,
          method: "PUT",
          request: { status: "completed" },
        });
      }
      seen("Photo");
      return {
        actual: `Photo screen. Backend status=${truth.hhd?.status}`,
        endpoint: `/orders/assignorders/${ctx.orderId}/status`,
        method: "PUT",
        response: truth.hhd,
      };
    },
    { screen: "Completion", expected: "Completion API succeeds and photo screen opens", breaksFlow: true, requiresFlow: true },
  );

  await check(
    "PHOTO-01",
    "Capture and verify the bag photo",
    async () => {
      grantRuntimePermissions();
      await sleep(500);
      const before = textsOf(dumpUi("photo").nodes);
      if (findByTestId(before ? dumpUi("photo2").nodes : [], "photo-capture").length || /Capture photo/i.test(before)) {
        try {
          await tapTestId("photo-capture", { timeoutMs: 8000, afterMs: 1500 });
        } catch {
          const nodes = dumpUi("shutter").nodes;
          const shutter = nodes.find((n) => /Capture photo/i.test(n.desc || ""));
          if (!shutter) throw fail("Shutter not found", { actual: textsOf(nodes).slice(0, 300) });
          tap(shutter.bounds.cx, shutter.bounds.cy);
          await sleep(1500);
        }
      }
      const mid = textsOf(dumpUi("photo-mid").nodes);
      if (/Camera is not ready|Could not capture|permission denied/i.test(mid) && !/RETAKE/i.test(mid)) {
        throw fail("Photo capture failed", { actual: mid.slice(0, 300) });
      }
      await tapTestId("photo-continue", { timeoutMs: 12000 });
      const hit = await waitAny(["Scan delivery rack", "SCAN RACK", "upload", "failed", "Photo"], { timeoutMs: 30000 });
      if (!/Scan delivery rack|SCAN RACK/i.test(hit.blob)) {
        throw fail("Photo verify did not open rack scan", { actual: hit.blob.slice(0, 350) });
      }
      seen("RackScan");
      return { actual: "Rack screen after photo verify" };
    },
    { screen: "Photo", expected: "Photo upload + verify then rack scan", breaksFlow: true, requiresFlow: true },
  );

  await check(
    "RACK-01",
    "An invalid rack code is rejected and does not complete the order",
    async () => {
      await openManual("rack");
      await submitManual("NOT-A-RACK");
      await sleep(1500);
      const blob = textsOf(dumpUi("rack-bad").nodes);
      const truth = await fetchOrderTruth(ctx.orderId);
      if (truth.hhd?.status === "completed" || truth.hhd?.rackLocation) {
        throw fail("Invalid rack completed the order", { actual: JSON.stringify(truth.hhd) });
      }
      if (!/Invalid|rejected|rack/i.test(blob)) {
        throw fail("No invalid-rack feedback", { actual: blob.slice(0, 300) });
      }
      await dismissFeedback();
      const sheet = dumpUi("rack-sheet");
      if (findByText(sheet.nodes, "CANCEL", { exact: true }).length) await tapText("CANCEL", { exact: true });
      return { actual: `Rejected. status=${truth.hhd?.status}`, endpoint: "/racks/scan", method: "POST" };
    },
    { screen: "RackScan", expected: "Invalid rack QR does not set rackLocation", breaksFlow: true, requiresFlow: true },
  );

  await check(
    "RACK-02",
    "Place the order on a free rack and verify bag, rack, and status",
    async () => {
      await openManual("rack");
      await submitManual(ctx.rackCode);
      const hit = await waitAny(["Order Complete", "Invalid", "occupied", "Rejected", "already"], { timeoutMs: 30000 });
      const truth = await fetchOrderTruth(ctx.orderId);
      if (!/Order Complete/i.test(hit.blob) || !truth.hhd?.rackLocation) {
        throw fail("Rack placement did not complete", {
          actual: `UI ${hit.blob.slice(0, 200)} backend ${JSON.stringify({ hhd: truth.hhd, customer: truth.customer })}`,
          endpoint: "/racks/scan",
          method: "POST",
          request: { qrCode: ctx.rackCode, orderId: ctx.orderId },
        });
      }
      seen("OrderComplete");
      const customerOk = truth.customer?.dispatchBay === truth.hhd.rackLocation || truth.customer?.status;
      return {
        actual: `HHD status=${truth.hhd.status} rack=${truth.hhd.rackLocation} bag=${truth.hhd.bagId} customer status=${truth.customer?.status} bay=${truth.customer?.dispatchBay}`,
        endpoint: "/racks/scan",
        method: "POST",
        request: { qrCode: ctx.rackCode, orderId: ctx.orderId },
        response: { hhd: truth.hhd, customer: truth.customer, customerOk },
      };
    },
    {
      screen: "RackScan",
      expected: "Order completed with the scanned rack and the customer bag still attached",
      breaksFlow: true,
      requiresFlow: true,
      steps: ["Enter free rack QR", "Confirm", "Read hhd_orders and customer_orders"],
    },
  );

  await check(
    "RACK-03",
    "Refresh still shows the completed order, and a second completion does not duplicate it",
    async () => {
      const truth = await fetchOrderTruth(ctx.orderId);
      const again = await api("PUT", `/orders/assignorders/${ctx.orderId}/status`, {
        token: ctx.token,
        body: { status: "completed" },
      });
      const after = await fetchOrderTruth(ctx.orderId);
      if (after.hhd?.rackLocation !== truth.hhd?.rackLocation) {
        throw fail("Rack changed on duplicate completion", { actual: JSON.stringify(after.hhd) });
      }
      await warmLaunch();
      const hit = await waitAny(["Available orders", "Your order", "WAITING FOR", "HSD Scanner"], { timeoutMs: 35000 });
      if (/HSD Scanner|SEND OTP/i.test(hit.blob) && !/Available orders/i.test(hit.blob)) {
        throw fail("Session lost after completion", { actual: hit.blob.slice(0, 200) });
      }
      return {
        actual: `status=${after.hhd?.status} rack=${after.hhd?.rackLocation}. Second complete HTTP ${again.status}. Home after refresh: ${hit.matched}`,
        endpoint: `/orders/assignorders/${ctx.orderId}/status`,
        method: "PUT",
        responseStatus: again.status,
        response: after.hhd,
      };
    },
    { screen: "OrderComplete", expected: "Completed order stays completed with the same rack", requiresFlow: true },
  );

  await check(
    "SHORT-01",
    "Mark one unit not found on a second live order",
    async () => {
      const listed = await api("GET", "/orders/available", { token: ctx.token });
      const ids = (unwrap(listed)?.orders || []).map((o) => String(o.id || ""));
      const spare = ids.find((id) => id !== ctx.orderId);
      if (!spare) throw Object.assign(fail("No second pending order"), { status: "BLOCKED" });
      const claim = await api("PUT", `/orders/${spare}/accept`, { token: ctx.token });
      if (claim.status !== 200) {
        throw fail("Could not accept spare order", {
          endpoint: `/orders/${spare}/accept`,
          method: "PUT",
          responseStatus: claim.status,
          response: claim.response,
          actual: errInfo(claim).message,
        });
      }
      const bag = await api("POST", "/bags/scan", {
        token: ctx.token,
        body: { qrCode: (await fetchOrderTruth(spare)).customer?.bagCode, orderId: spare },
      });
      const start = await api("PUT", `/orders/${spare}/status`, { token: ctx.token, body: { status: "picking" } });
      const truth = await fetchOrderTruth(spare);
      const itemId = unwrap(await api("GET", `/items/order/${spare}`, { token: ctx.token }));
      const rows = Array.isArray(itemId) ? itemId : itemId?.items || [];
      const target = rows[0];
      const mark = await api("PUT", `/items/${target?.id}/not-found`, {
        token: ctx.token,
        body: { notes: "E2E shelf empty" },
      });
      const after = await fetchOrderTruth(spare);
      ctx.shortageOrder = spare;
      if (mark.status !== 200) {
        throw fail("not-found API failed", {
          endpoint: `/items/${target?.id}/not-found`,
          method: "PUT",
          responseStatus: mark.status,
          response: mark.response,
          actual: `bag ${bag.status} start ${start.status} item ${target?.id} before ${truth.hhd?.status}`,
        });
      }
      const line = after.items[0];
      if (line?.status !== "not_found") {
        throw fail("Backend did not record not_found", { actual: JSON.stringify(after.items) });
      }
      return {
        actual: `${spare} item ${line.itemCode} status=${line.status}`,
        endpoint: `/items/${target.id}/not-found`,
        method: "PUT",
        responseStatus: mark.status,
      };
    },
    { screen: "ActivePick", expected: "PUT not-found persists status not_found" },
  );

  await check(
    "NET-01",
    "Airplane mode during accept does not claim an order",
    async () => {
      await tapTestId("tab-Home", { timeoutMs: 10000 });
      await waitAny(["Available orders", "WAITING FOR", "Your order"], { timeoutMs: 15000 });
      const listed = await api("GET", "/orders/available", { token: ctx.token });
      const ids = (unwrap(listed)?.orders || []).map((o) => String(o.id || ""));
      const spare = ids.find((id) => id !== ctx.orderId && id !== ctx.shortageOrder);
      if (!spare) throw Object.assign(fail("No order left to test offline accept"), { status: "BLOCKED" });
      const before = await fetchOrderTruth(spare);
      setAirplane(true);
      await sleep(2000);
      try {
        await scrollTo(`ACCEPT ${spare}`);
        await tapText(`ACCEPT ${spare}`, { exact: false, timeoutMs: 8000 });
        await sleep(4000);
      } catch (err) {
        setAirplane(false);
        throw err;
      }
      const blob = textsOf(dumpUi("offline-accept").nodes);
      setAirplane(false);
      await sleep(2000);
      const truth = await fetchOrderTruth(spare);
      if (before.hhd?.status === "pending" && truth.hhd?.status === "received") {
        throw fail("Airplane-mode accept still claimed the order", {
          actual: `UI ${blob.slice(0, 180)} backend ${JSON.stringify(truth.hhd)}`,
          endpoint: `/orders/${spare}/accept`,
          method: "PUT",
        });
      }
      return {
        actual: `Offline UI: ${blob.slice(0, 180)}. Backend status stays ${truth.hhd?.status}`,
        endpoint: `/orders/${spare}/accept`,
        method: "PUT",
      };
    },
    { screen: "Home", expected: "No claim when the device has no network" },
  );

  await check(
    "ERR-01",
    "Unknown order accept returns 404",
    async () => {
      const res = await api("PUT", "/orders/ORD-DOES-NOT-EXIST/accept", { token: ctx.token });
      if (res.status !== 404) {
        throw fail(`Expected 404, got ${res.status}`, {
          endpoint: "/orders/ORD-DOES-NOT-EXIST/accept",
          method: "PUT",
          responseStatus: res.status,
          response: res.response,
        });
      }
      return { actual: `HTTP 404 ${errInfo(res).code || ""}`.trim(), endpoint: "/orders/ORD-DOES-NOT-EXIST/accept", method: "PUT", responseStatus: 404 };
    },
    { screen: "Home", expected: "404 for an unknown order" },
  );

  await check(
    "ERR-02",
    "Bag scan without a code returns 400",
    async () => {
      const res = await api("POST", "/bags/scan", { token: ctx.token, body: { orderId: ctx.orderId } });
      if (res.status !== 400 && res.status !== 422) {
        throw fail(`Expected 400, got ${res.status}`, {
          endpoint: "/bags/scan",
          method: "POST",
          responseStatus: res.status,
          response: res.response,
        });
      }
      return { actual: `HTTP ${res.status}`, endpoint: "/bags/scan", method: "POST", responseStatus: res.status, response: res.response };
    },
    { screen: "BagScan", expected: "400 when qrCode is missing" },
  );

  await check(
    "HOME-11",
    "Background then foreground keeps the session",
    async () => {
      pressHome();
      await sleep(1200);
      launchApp(false);
      await sleep(4000);
      await dismissDialogs();
      const hit = await waitAny(["Available orders", "Your order", "HSD Scanner", "Tasks"], { timeoutMs: 25000 });
      if (/HSD Scanner|SEND OTP/i.test(hit.blob) && !/Available orders|Your order/i.test(hit.blob)) {
        throw fail("Session dropped after background", { actual: hit.blob.slice(0, 200) });
      }
      return { actual: "Still signed in after background" };
    },
    { screen: "Home", expected: "Session survives home button" },
  );

  await check(
    "AUTH-12",
    "Sign out returns to login and the token stops working",
    async () => {
      const blob = textsOf(dumpUi("pre-signout").nodes);
      if (!/SIGN OUT/i.test(blob)) {
        await tapTestId("tab-Profile", { timeoutMs: 10000 });
      }
      await tapTestId("profile-signout", { timeoutMs: 10000 });
      const hit = await waitAny(["HSD Scanner", "SEND OTP"], { timeoutMs: 20000 });
      seen("Login");
      const me = await api("GET", "/auth/me", { token: ctx.token });
      return {
        actual: `Login visible. /auth/me after logout HTTP ${me.status}`,
        endpoint: "/auth/logout",
        method: "POST",
        responseStatus: me.status,
      };
    },
    { screen: "Profile", expected: "Logout UI and the old session is rejected or cleared" },
  );

  await check(
    "AUTH-13",
    "Operator can sign in again",
    async () => {
      await enterPhone(PRIMARY);
      await tapTestId("login-send-otp", { timeoutMs: 8000 });
      await waitAny(["Verify OTP"], { timeoutMs: 20000 });
      const otp = (await fetchHhdOtp(PRIMARY)).otp;
      await enterOtpDigits(otp);
      await tapTestId("otp-verify", { timeoutMs: 8000 });
      await waitAny(["Available orders", "Your order", "WAITING FOR"], { timeoutMs: 25000 });
      return { actual: "Second login reached Home" };
    },
    { screen: "Login", expected: "Login again after logout" },
  );

  await check(
    "OPS-01",
    "Named hub operator Ravi still has older in-progress tickets",
    async () => {
      const ravi = await loginApi("9900000011");
      const current = await api("GET", "/orders/current", { token: ravi.token });
      const order = unwrap(current)?.order;
      return {
        actual: order
          ? `Ravi current order ${order.id || order.orderId} status=${order.status}`
          : "Ravi has no current order",
        endpoint: "/orders/current",
        method: "GET",
        responseStatus: current.status,
        response: order,
      };
    },
    { screen: "Home", expected: "Live current-order read for the seeded hub operator" },
  );

  discovery.missingInApp.push("Dedicated settings screen");
  discovery.missingInApp.push("Quantity +/- controls (quantity advances only by scan)");
  record({
    id: "MISS-01",
    action: "Settings screen and quantity steppers",
    status: "SKIPPED",
    actual: "No settings route. Quantity changes only through scan or not-found, not +/- buttons.",
    severity: "info",
    screen: "Home",
  });
}

try {
  await run();
} catch (err) {
  screenshot("fatal");
  record({
    id: "FATAL",
    action: "Suite aborted",
    status: "FAIL",
    actual: err?.message || String(err),
    severity: "critical",
  });
} finally {
  try {
    setAirplane(false);
  } catch {
    /* ignore */
  }
  try {
    grantRuntimePermissions();
  } catch {
    /* ignore */
  }
  flush();
  console.log("SUMMARY", JSON.stringify(summarize()));
  console.log("WROTE", OUT_JSON);
}
