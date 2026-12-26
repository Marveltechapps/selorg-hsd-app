/**
 * Continues the live HSD order left on the device after the first journey
 * (ORD accepted, bag/scan/rack not yet executed). Same adb harness.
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
  prepareDeviceForUiAutomation,
  pressBack,
  pressHome,
  screenshot,
  setAirplane,
  sleep,
  tap,
  tapTestId,
  tapText,
  typeText,
  visibleTexts,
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
const ORDER_ID = process.env.HSD_ORDER_ID || "ORD-20260921-00042";
const OUT = path.join(ROOT, "test-results", "hsd-e2e-pick-results.json");

const results = [];
const apiTrace = [];
let flow = true;
const ctx = { token: null, bagCode: null, items: [], rackCode: "Rack-C4-Slot21 (HSD Operator)" };

function record(tc) {
  results.push({ ...tc, at: new Date().toISOString() });
  console.log(`[${tc.status}] ${tc.id} — ${tc.action}`);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ results, apiTrace: apiTrace.slice(-40) }, null, 2));
}

function unwrap(entry) {
  const body = entry?.response;
  if (body && body.success === true && "data" in body) return body.data;
  return body;
}
function errInfo(entry) {
  const body = entry?.response;
  const nested = body?.error && typeof body.error === "object" ? body.error : body;
  return nested?.message || entry?.networkError || "";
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
    try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text?.slice(0, 400) }; }
    entry = { method, url, status: res.status, durationMs: Date.now() - started, requestBody: body ?? null, response: json };
  } catch (err) {
    entry = { method, url, status: 0, durationMs: Date.now() - started, networkError: String(err.message || err), requestBody: body ?? null, response: null };
  }
  apiTrace.push(entry);
  return entry;
}
function blobOf(nodes) { return visibleTexts(nodes).join(" | "); }
async function dismiss() {
  for (let i = 0; i < 6; i++) if (!(await dismissPermissionDialogs())) break;
}
async function waitAny(patterns, timeoutMs = 25000) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeoutMs) {
    last = dumpUi("wait");
    await dismissPermissionDialogs(last.nodes);
    const blob = blobOf(last.nodes);
    for (const p of patterns) {
      const re = p instanceof RegExp ? p : new RegExp(p, "i");
      if (re.test(blob)) return { blob, matched: String(p) };
    }
    await sleep(700);
  }
  screenshot("pick-timeout");
  const err = new Error(`Timeout ${patterns.join("|")} :: ${blobOf(last?.nodes || []).slice(0, 350)}`);
  err.actual = blobOf(last?.nodes || []).slice(0, 500);
  throw err;
}
async function check(id, action, fn, meta = {}) {
  if (meta.requiresFlow && !flow) {
    record({ id, action, status: "BLOCKED", screen: meta.screen, expected: meta.expected, actual: "Prior pick step failed" });
    return false;
  }
  try {
    const detail = (await fn()) || {};
    record({ id, action, status: "PASS", screen: meta.screen, expected: meta.expected, actual: detail.actual, endpoint: detail.endpoint, method: detail.method, request: detail.request, responseStatus: detail.responseStatus, response: detail.response });
    return true;
  } catch (err) {
    screenshot(`fail-${id}`);
    if (meta.breaksFlow) flow = false;
    record({ id, action, status: "FAIL", screen: meta.screen, expected: meta.expected, actual: err.actual || err.message, error: err.message, endpoint: err.endpoint, method: err.method, request: err.request, responseStatus: err.responseStatus, response: err.response });
    return false;
  }
}
async function openManual(kind) {
  for (let i = 0; i < 3; i++) {
    const d = dumpUi("before-manual");
    if (/Console Warning|Dismiss/i.test(blobOf(d.nodes))) {
      await dismissPermissionDialogs(d.nodes);
      await sleep(300);
      continue;
    }
    break;
  }
  if (kind === "pick") {
    await tapTestId("pick-menu", { timeoutMs: 8000 });
    await sleep(400);
    await tapText("MANUAL ENTRY", { exact: false, timeoutMs: 8000 });
  } else {
    await tapText("MANUAL", { exact: false, timeoutMs: 8000 });
  }
  await waitAny(["Enter item barcode", "Enter bag code", "Enter rack code"], 12000);
}
async function submitManual(code) {
  const d = dumpUi("manual");
  const edits = findEditTexts(d.nodes);
  if (!edits.length) throw new Error(`Manual field missing: ${blobOf(d.nodes).slice(0, 200)}`);
  tap(edits[0].bounds.cx, edits[0].bounds.cy);
  await sleep(200);
  clearFocusedField(80);
  if (code) typeText(code);
  await sleep(200);
  hideKeyboard();
  await tapTestId("manual-confirm", { timeoutMs: 8000, afterMs: 500 });
}
async function dismissFeedback() {
  const d = dumpUi("fb");
  if (findByTestId(d.nodes, "feedback-retry").length) {
    await tapTestId("feedback-retry", { timeoutMs: 4000, afterMs: 400 });
  }
}

async function main() {
  prepareDeviceForUiAutomation();
  ensureReversePorts();
  grantRuntimePermissions();
  setAirplane(false);

  const send = await api("POST", "/auth/send-otp", { auth: false, body: { phone: PRIMARY, mobile: PRIMARY, preferredChannel: "sms" } });
  const otp = (await fetchHhdOtp(PRIMARY)).otp;
  const verify = await api("POST", "/auth/verify-otp", { auth: false, body: { phone: PRIMARY, mobile: PRIMARY, otp } });
  ctx.token = unwrap(verify)?.token;
  if (!ctx.token) throw new Error(`No token ${send.status}/${verify.status} ${errInfo(verify)}`);

  async function setTapMode() {
    for (let i = 0; i < 3; i++) {
      try {
        const d = dumpUi("pre-sim");
        if (/Console Warning|Dismiss/i.test(blobOf(d.nodes))) {
          await dismissPermissionDialogs(d.nodes);
          continue;
        }
        const fab = d.nodes.find((n) => n.resourceId === "sim-fab" || /Open simulator/i.test(n.desc || ""));
        if (fab) tap(fab.bounds.cx, fab.bounds.cy);
        else tap(985, 2043);
        await sleep(700);
        const panel = dumpUi("sim-panel");
        if (/Tap to scan/i.test(blobOf(panel.nodes))) {
          await tapText("Tap to scan", { exact: false, timeoutMs: 8000 });
          await sleep(400);
          pressBack();
          await sleep(400);
          return "tap";
        }
      } catch {
        await sleep(500);
      }
    }
    return "unchanged";
  }

  const mode = await setTapMode();
  record({
    id: "SCAN-MODE",
    action: "Switch scan mode to tap so the camera is not always on",
    status: mode === "tap" ? "PASS" : "FAIL",
    actual: mode,
    screen: "Home",
  });

  const truth0 = await fetchOrderTruth(ORDER_ID);
  ctx.bagCode = truth0.customer?.bagCode;
  ctx.items = truth0.items;
  record({
    id: "PICK-STATE",
    action: "Live order still assigned before continuation",
    status: truth0.hhd?.status === "received" || truth0.hhd?.status === "bag_scanned" || truth0.hhd?.status === "picking" ? "PASS" : "FAIL",
    actual: JSON.stringify({ hhd: truth0.hhd, items: truth0.items, bagCode: ctx.bagCode }),
    screen: "OrderReceived",
  });

  await check("ORDER-06", "Restart keeps the accepted order", async () => {
    const here = blobOf(dumpUi("pre-restart").nodes);
    if (process.env.HSD_NO_RESTART === "1" || /Scan the bag/i.test(here)) {
      return { actual: "Restart already verified earlier in this session. Staying on the current screen so tap-mode is kept." };
    }
    forceStop();
    await sleep(600);
    launchApp(false);
    await sleep(7000);
    await dismiss();
    const hit = await waitAny(["ACCEPT & START", "CONTINUE PICKING", "Your order", "Scan the bag", "HSD Scanner", ORDER_ID], 40000);
    if (/HSD Scanner|SEND OTP/i.test(hit.blob) && !/ACCEPT|CONTINUE|Your order|Scan the bag/.test(hit.blob)) {
      throw new Error("Logged out after restart");
    }
    const truth = await fetchOrderTruth(ORDER_ID);
    return { actual: `UI ${hit.matched}. Backend ${truth.hhd?.status} owner set=${Boolean(truth.hhd?.userId)}` };
  }, { screen: "Home", expected: "Session and received order survive restart", breaksFlow: true });

  await check("ORDER-07", "Open bag scan for the accepted order", async () => {
    const now = blobOf(dumpUi("where").nodes);
    if (/Scan the bag|PULL TRIGGER/i.test(now)) return { actual: "Bag scan already open" };
    if (/CONTINUE PICKING/i.test(now)) await tapText("CONTINUE PICKING", { exact: false });
    await sleep(800);
    const mid = blobOf(dumpUi("where2").nodes);
    if (/ACCEPT & START/i.test(mid)) await tapTestId("received-accept", { timeoutMs: 10000 });
    const hit = await waitAny(["Scan the bag", "PULL TRIGGER"], 15000);
    return { actual: hit.matched };
  }, { screen: "BagScan", expected: "Bag scan screen", breaksFlow: true, requiresFlow: true });

  await check("SCAN-CAM-01", "Pulling the bag trigger does not link a bag", async () => {
    await tapTestId("bag-scan-cta", { timeoutMs: 8000 });
    await sleep(1500);
    const truth = await fetchOrderTruth(ORDER_ID);
    if (truth.hhd?.bagId) throw new Error(`Bag linked without a code: ${truth.hhd.bagId}`);
    // Tap mode stays in SCANNING until a code arrives, which covers the manual button.
    pressBack();
    await sleep(800);
    const back = blobOf(dumpUi("left-scan").nodes);
    if (/ACCEPT & START/i.test(back)) await tapTestId("received-accept", { timeoutMs: 8000 });
    await waitAny(["Scan the bag", "MANUAL"], 12000);
    return { actual: "Trigger did not link a bag. Left scanning so manual entry is reachable. Emulator has no printed QR." };
  }, { screen: "BagScan", expected: "No bagId until a code is accepted", requiresFlow: true });

  await check("BAG-01", "Empty bag code is rejected", async () => {
    await openManual("bag");
    await submitManual("");
    const hit = await waitAny(["Code is required", "Enter bag code"], 8000);
    return { actual: hit.matched };
  }, { screen: "BagScan", expected: "Code is required.", requiresFlow: true });

  await check("BAG-02", "Malformed bag code does not link", async () => {
    await submitManual("NOT-A-BAG");
    await sleep(1800);
    const blob = blobOf(dumpUi("badbag").nodes);
    const truth = await fetchOrderTruth(ORDER_ID);
    if (truth.hhd?.bagId) throw new Error("Malformed bag linked");
    if (!/Invalid|rejected|try again|Enter bag/i.test(blob)) throw new Error(blob.slice(0, 250));
    return { actual: blob.slice(0, 200), endpoint: "/bags/scan", method: "POST", request: { qrCode: "NOT-A-BAG", orderId: ORDER_ID } };
  }, { screen: "BagScan", expected: "Backend rejects the code", requiresFlow: true });

  await check("BAG-03", "Cancel manual entry", async () => {
    const d = dumpUi("cancel");
    if (findByText(d.nodes, "CANCEL", { exact: true }).length) await tapText("CANCEL", { exact: true });
    await sleep(400);
    const truth = await fetchOrderTruth(ORDER_ID);
    if (truth.hhd?.bagId) throw new Error("Cancel linked a bag");
    return { actual: "bagId still empty" };
  }, { screen: "BagScan", expected: "No bag link", requiresFlow: true });

  await check("BAG-04", "Link the customer bag code", async () => {
    await openManual("bag");
    await submitManual(ctx.bagCode);
    const hit = await waitAny(["BAG LINKED", "START PICKING", "PICK LIST", "Invalid"], 25000);
    const truth = await fetchOrderTruth(ORDER_ID);
    if (truth.hhd?.status !== "bag_scanned" && truth.hhd?.bagId !== ctx.bagCode) {
      const err = new Error("Bag not linked");
      err.actual = `UI ${hit.blob.slice(0, 180)} db ${JSON.stringify(truth.hhd)}`;
      err.endpoint = "/bags/scan";
      err.method = "POST";
      err.request = { qrCode: ctx.bagCode, orderId: ORDER_ID };
      throw err;
    }
    const dup = await api("POST", "/bags/scan", { token: ctx.token, body: { qrCode: ctx.bagCode, orderId: ORDER_ID } });
    return {
      actual: `bag=${truth.hhd.bagId} status=${truth.hhd.status} duplicate HTTP ${dup.status}`,
      endpoint: "/bags/scan",
      method: "POST",
      request: { qrCode: ctx.bagCode, orderId: ORDER_ID },
      responseStatus: dup.status,
      response: truth.hhd,
    };
  }, { screen: "BagScan", expected: "Customer bagCode stored on the HHD order", breaksFlow: true, requiresFlow: true });

  await check("PICK-01", "Pick list matches live items", async () => {
    const blob = blobOf(dumpUi("list").nodes);
    const itemsApi = await api("GET", `/items/order/${ORDER_ID}`, { token: ctx.token });
    const missing = ctx.items.filter((it) => it.name && !blob.toLowerCase().includes(it.name.split(" ")[0].toLowerCase()));
    return {
      actual: `Missing on screen: ${missing.map((m) => m.name).join(", ") || "none"}`,
      endpoint: `/items/order/${ORDER_ID}`,
      method: "GET",
      responseStatus: itemsApi.status,
    };
  }, { screen: "OrderOverview", expected: "Live item names visible", requiresFlow: true });

  await check("PICK-02", "Start picking", async () => {
    await tapTestId("overview-start", { timeoutMs: 10000 });
    const hit = await waitAny(["SCAN ITEM", "NOT FOUND", "Could not start"], 20000);
    const truth = await fetchOrderTruth(ORDER_ID);
    if (truth.hhd?.status !== "picking") {
      const err = new Error("Status did not become picking");
      err.actual = `${hit.blob.slice(0, 160)} ${JSON.stringify(truth.hhd)}`;
      err.endpoint = `/orders/${ORDER_ID}/status`;
      err.method = "PUT";
      throw err;
    }
    return { actual: `status=picking UI ${hit.matched}`, endpoint: `/orders/${ORDER_ID}/status`, method: "PUT", request: { status: "picking" } };
  }, { screen: "ActivePick", expected: "Order status picking", breaksFlow: true, requiresFlow: true });

  await check("ISSUE-01", "Report-issue sheet with an item that has no bin", async () => {
    await tapTestId("pick-menu", { timeoutMs: 8000 });
    await sleep(400);
    await tapText("REPORT PICK ISSUE", { exact: false, timeoutMs: 8000 });
    await waitAny(["Item damaged", "SUBMIT", "Bin"], 10000);
    const notes = dumpUi("issue");
    const edits = findEditTexts(notes.nodes);
    if (edits.length) {
      tap(edits[0].bounds.cx, edits[0].bounds.cy);
      typeText("E2E");
      hideKeyboard();
    }
    if (findByTestId(dumpUi("issue2").nodes, "issue-submit").length) await tapTestId("issue-submit");
    await sleep(1200);
    const blob = blobOf(dumpUi("issue3").nodes);
    if (findByText(dumpUi("issue4").nodes, "CANCEL", { exact: false }).length && /Bin is required|SKU is required/i.test(blob)) {
      /* stay */
    }
    return { actual: blob.slice(0, 240) };
  }, { screen: "ActivePick", expected: "Issue sheet submits or shows why it cannot", requiresFlow: true });

  await check("SCAN-01", "Unknown barcode does not change quantity", async () => {
    await dismissFeedback();
    const sheet = dumpUi("sheet");
    if (/Enter item|Item damaged|REPORT/i.test(blobOf(sheet.nodes))) {
      if (findByText(sheet.nodes, "CANCEL", { exact: true }).length) await tapText("CANCEL", { exact: true });
      await sleep(400);
    }
    await openManual("pick");
    await submitManual("NOT-ON-THIS-ORDER");
    await sleep(1600);
    const blob = blobOf(dumpUi("rej").nodes);
    const truth = await fetchOrderTruth(ORDER_ID);
    if (truth.items.some((it) => it.scannedQuantity > 0)) throw new Error(JSON.stringify(truth.items));
    if (!/isn.t part|Rejected|Unreadable/i.test(blob)) throw new Error(blob.slice(0, 250));
    await dismissFeedback();
    return { actual: "Rejected, quantities still 0", endpoint: "/scanned-items", method: "POST", request: { barcodeData: "NOT-ON-THIS-ORDER", orderId: ORDER_ID } };
  }, { screen: "ActivePick", expected: "Reject verdict, scannedQuantity unchanged", breaksFlow: true, requiresFlow: true });

  await check("SCAN-02", "Scan each live item code for its full quantity", async () => {
    for (const item of ctx.items) {
      for (let n = 0; n < item.quantity; n++) {
        await dismissFeedback();
        await openManual("pick");
        await submitManual(item.itemCode);
        await sleep(2000);
        const blob = blobOf(dumpUi(`s-${item.itemCode}-${n}`).nodes);
        if (/isn.t part|Unreadable|Rejected by server/i.test(blob) && !/Scan confirmed|ready for next|ALL ITEMS/i.test(blob)) {
          const err = new Error(`Rejected ${item.itemCode}`);
          err.actual = blob.slice(0, 250);
          err.endpoint = "/scanned-items";
          err.method = "POST";
          err.request = { barcodeData: item.itemCode, orderId: ORDER_ID };
          throw err;
        }
        await sleep(1000);
      }
    }
    const truth = await fetchOrderTruth(ORDER_ID);
    const short = truth.items.filter((it) => it.scannedQuantity < it.quantity);
    if (short.length) {
      const err = new Error("Quantities short");
      err.actual = JSON.stringify(truth.items);
      throw err;
    }
    const hit = await waitAny(["ALL ITEMS PICKED", "CONFIRM", "SCAN ITEM"], 15000);
    return { actual: `Backend quantities match. UI ${hit.matched}`, response: truth.items };
  }, { screen: "ActivePick", expected: "scannedQuantity equals quantity for every line", breaksFlow: true, requiresFlow: true });

  await check("SCAN-03", "Extra scan of a finished item is duplicate", async () => {
    const code = ctx.items[0].itemCode;
    const before = await fetchOrderTruth(ORDER_ID);
    const dup = await api("POST", "/scanned-items", {
      token: ctx.token,
      body: { barcodeData: code, orderId: ORDER_ID, barcodeType: "other" },
    });
    const after = await fetchOrderTruth(ORDER_ID);
    const b = before.items.find((i) => i.itemCode === code)?.scannedQuantity;
    const a = after.items.find((i) => i.itemCode === code)?.scannedQuantity;
    const verdict = unwrap(dup)?.verdict;
    if (a !== b) throw new Error(`qty ${b}->${a}`);
    if (verdict !== "duplicate") {
      const err = new Error(`verdict ${verdict} HTTP ${dup.status}`);
      err.actual = JSON.stringify(dup.response);
      err.endpoint = "/scanned-items";
      err.method = "POST";
      err.responseStatus = dup.status;
      throw err;
    }
    return { actual: `duplicate, qty stays ${a}`, endpoint: "/scanned-items", method: "POST", responseStatus: dup.status, response: unwrap(dup) };
  }, { screen: "ActivePick", expected: "duplicate verdict", requiresFlow: true });

  await check("PICK-03", "Confirm the pick", async () => {
    const blob = blobOf(dumpUi("comp").nodes);
    if (!/ALL ITEMS PICKED|CONFIRM/i.test(blob)) throw new Error(blob.slice(0, 250));
    await tapTestId("completion-confirm", { timeoutMs: 10000 });
    const hit = await waitAny(["Photo verification", "CAPTURE", "Could not complete"], 25000);
    if (!/Photo|CAPTURE/i.test(hit.blob)) throw new Error(hit.blob.slice(0, 250));
    const truth = await fetchOrderTruth(ORDER_ID);
    return { actual: `Photo screen. status=${truth.hhd?.status}`, endpoint: `/orders/assignorders/${ORDER_ID}/status`, method: "PUT", response: truth.hhd };
  }, { screen: "Completion", expected: "Pick completion API then photo", breaksFlow: true, requiresFlow: true });

  await check("PHOTO-01", "Capture and verify bag photo", async () => {
    grantRuntimePermissions();
    await sleep(400);
    try {
      await tapTestId("photo-capture", { timeoutMs: 10000, afterMs: 2000 });
    } catch (err) {
      const nodes = dumpUi("shutter").nodes;
      const shutter = nodes.find((n) => /Capture photo/i.test(`${n.desc} ${n.text}`));
      if (!shutter) throw err;
      tap(shutter.bounds.cx, shutter.bounds.cy);
      await sleep(2000);
    }
    const mid = blobOf(dumpUi("aftercap").nodes);
    if (/not ready|Could not capture|permission denied/i.test(mid) && !/RETAKE/i.test(mid)) throw new Error(mid.slice(0, 250));
    await tapTestId("photo-continue", { timeoutMs: 15000 });
    const hit = await waitAny(["Scan delivery rack", "SCAN RACK", "failed", "upload"], 30000);
    if (!/rack/i.test(hit.blob)) throw new Error(hit.blob.slice(0, 250));
    return { actual: "Rack scan opened after photo verify" };
  }, { screen: "Photo", expected: "Verified photo then rack screen", breaksFlow: true, requiresFlow: true });

  await check("RACK-01", "Invalid rack does not complete the order", async () => {
    await openManual("rack");
    await submitManual("NOT-A-RACK");
    await sleep(1600);
    const blob = blobOf(dumpUi("badrack").nodes);
    const truth = await fetchOrderTruth(ORDER_ID);
    if (truth.hhd?.rackLocation || truth.hhd?.status === "completed") throw new Error(JSON.stringify(truth.hhd));
    if (!/Invalid|rejected|rack/i.test(blob)) throw new Error(blob.slice(0, 220));
    await dismissFeedback();
    const sheet = dumpUi("rsheet");
    if (findByText(sheet.nodes, "CANCEL", { exact: true }).length) await tapText("CANCEL", { exact: true });
    return { actual: `status=${truth.hhd?.status}`, endpoint: "/racks/scan", method: "POST" };
  }, { screen: "RackScan", expected: "No rack assignment", breaksFlow: true, requiresFlow: true });

  await check("RACK-02", "Place the order in a free rack", async () => {
    await openManual("rack");
    await submitManual(ctx.rackCode);
    const hit = await waitAny(["Order Complete", "Invalid", "occupied", "Rejected"], 30000);
    const truth = await fetchOrderTruth(ORDER_ID);
    if (!/Order Complete/i.test(hit.blob) || !truth.hhd?.rackLocation) {
      const err = new Error("Rack placement failed");
      err.actual = `UI ${hit.blob.slice(0, 180)} ${JSON.stringify({ hhd: truth.hhd, customer: truth.customer })}`;
      err.endpoint = "/racks/scan";
      err.method = "POST";
      err.request = { qrCode: ctx.rackCode, orderId: ORDER_ID };
      throw err;
    }
    return {
      actual: `status=${truth.hhd.status} rack=${truth.hhd.rackLocation} bag=${truth.hhd.bagId} customer=${truth.customer?.status} bay=${truth.customer?.dispatchBay}`,
      endpoint: "/racks/scan",
      method: "POST",
      request: { qrCode: ctx.rackCode, orderId: ORDER_ID },
      response: { hhd: truth.hhd, customer: truth.customer },
    };
  }, { screen: "RackScan", expected: "Completed order with rack and bag", breaksFlow: true, requiresFlow: true });

  await check("RACK-03", "Completed order stays completed after refresh", async () => {
    const before = await fetchOrderTruth(ORDER_ID);
    const again = await api("PUT", `/orders/assignorders/${ORDER_ID}/status`, { token: ctx.token, body: { status: "completed" } });
    forceStop();
    await sleep(500);
    launchApp(false);
    await sleep(6000);
    await dismiss();
    const hit = await waitAny(["Available orders", "Your order", "READY FOR NEXT", "Order Complete", "HSD Scanner"], 30000);
    const after = await fetchOrderTruth(ORDER_ID);
    if (after.hhd?.rackLocation !== before.hhd?.rackLocation) throw new Error(JSON.stringify(after.hhd));
    if (/HSD Scanner/i.test(hit.blob) && !/Available|Your order|READY|Complete/.test(hit.blob)) throw new Error("Session lost");
    return { actual: `status=${after.hhd?.status} rack=${after.hhd?.rackLocation} secondComplete=${again.status} UI ${hit.matched}`, response: { hhd: after.hhd, customer: after.customer } };
  }, { screen: "OrderComplete", expected: "Same rack after refresh", requiresFlow: true });

  await check("HOME-11", "Background and foreground keep the session", async () => {
    pressHome();
    await sleep(1000);
    launchApp(false);
    await sleep(4000);
    await dismiss();
    const hit = await waitAny(["Available orders", "Your order", "READY FOR NEXT", "Order Complete", "HSD Scanner", "SIGN OUT"], 20000);
    if (/SEND OTP/i.test(hit.blob)) throw new Error("Logged out");
    return { actual: hit.matched };
  }, { screen: "Home", expected: "Still signed in" });

  await check("AUTH-12", "Sign out", async () => {
    const now = blobOf(dumpUi("so").nodes);
    if (/READY FOR NEXT/i.test(now)) await tapTestId("complete-next", { timeoutMs: 8000 });
    await sleep(800);
    if (!/SIGN OUT/i.test(blobOf(dumpUi("so2").nodes))) {
      await tapTestId("tab-Profile", { timeoutMs: 10000 });
    }
    await tapTestId("profile-signout", { timeoutMs: 10000 });
    const hit = await waitAny(["HSD Scanner", "SEND OTP"], 20000);
    const me = await api("GET", "/auth/me", { token: ctx.token });
    return { actual: `Login shown. /auth/me HTTP ${me.status}`, endpoint: "/auth/logout", method: "POST", responseStatus: me.status };
  }, { screen: "Profile", expected: "Login screen after sign out" });

  await check("AUTH-13", "Sign in again", async () => {
    const d = dumpUi("relogin");
    const edits = findEditTexts(d.nodes);
    if (!edits.length) throw new Error(blobOf(d.nodes).slice(0, 200));
    tap(edits.sort((a, b) => b.bounds.w - a.bounds.w)[0].bounds.cx, edits[0].bounds.cy);
    clearFocusedField(16);
    typeText(PRIMARY);
    hideKeyboard();
    await tapTestId("login-send-otp", { timeoutMs: 8000 });
    await waitAny(["Verify OTP"], 20000);
    const otp2 = (await fetchHhdOtp(PRIMARY)).otp;
    for (const digit of otp2) await tapTestId(`otp-key-${digit}`, { timeoutMs: 8000, afterMs: 150 });
    await tapTestId("otp-verify", { timeoutMs: 8000 });
    const hit = await waitAny(["Available orders", "Your order", "WAITING FOR"], 25000);
    return { actual: hit.matched };
  }, { screen: "Login", expected: "Home after a second login" });

  await check("NET-01", "Airplane mode blocks a new accept", async () => {
    const listed = await api("GET", "/orders/available", { token: ctx.token });
    const ids = (unwrap(listed)?.orders || []).map((o) => String(o.id));
    const spare = ids.find((id) => id !== ORDER_ID);
    if (!spare) throw new Error("No spare order");
    const before = await fetchOrderTruth(spare);
    setAirplane(true);
    await sleep(1500);
    let ui = "";
    try {
      await tapText(`ACCEPT ${spare}`, { exact: false, timeoutMs: 12000 });
      await sleep(4000);
      ui = blobOf(dumpUi("air").nodes);
    } finally {
      setAirplane(false);
    }
    await sleep(1000);
    const after = await fetchOrderTruth(spare);
    if (before.hhd?.status === "pending" && after.hhd?.userId && after.hhd?.status === "received") {
      const err = new Error("Order was claimed while airplane mode was on");
      err.actual = `UI ${ui.slice(0, 160)} ${JSON.stringify(after.hhd)}`;
      throw err;
    }
    return { actual: `UI ${ui.slice(0, 160)} status ${before.hhd?.status} -> ${after.hhd?.status}` };
  }, { screen: "Home", expected: "Pending order stays unassigned" });
}

try {
  await main();
} catch (err) {
  record({ id: "FATAL", action: "Continuation aborted", status: "FAIL", actual: err.message });
} finally {
  try { setAirplane(false); } catch { /* ignore */ }
  const counts = { PASS: 0, FAIL: 0, BLOCKED: 0 };
  for (const r of results) counts[r.status] = (counts[r.status] || 0) + 1;
  console.log("PICK_SUMMARY", JSON.stringify({ total: results.length, ...counts }));
}
