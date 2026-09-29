/**
 * Resume the live pick after Android back left the order in status picking.
 * Records the second START PICKING result, then scans real item codes.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  dumpUi,
  visibleTexts,
  sleep,
  tap,
  typeText,
  clearFocusedField,
  findEditTexts,
  screenshot,
  pressBack,
} from "./adb-driver.mjs";
import { fetchOrderTruth } from "./fetch-otp.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "../../test-results/hsd-e2e-scan.json");
const ORDER = "ORD-20260921-00042";
const RACK = "Rack-C4-Slot21 (HSD Operator)";
const steps = [];

function blob(nodes) {
  return visibleTexts(nodes).join(" | ").replace(/\s+/g, " ");
}
function adb(args) {
  execFileSync("adb", ["-s", "emulator-5554", ...args], { stdio: "ignore" });
}
function save() {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ orderId: ORDER, steps }, null, 2));
}
function record(id, status, detail) {
  steps.push({ id, status, detail: String(detail).slice(0, 600) });
  console.log(status, id, String(detail).slice(0, 200));
  save();
}
function byId(nodes, id) {
  return nodes.find((n) => n.resourceId === id || (n.resourceId || "").endsWith(`/${id}`));
}
function byText(nodes, re) {
  return nodes.find((n) => re.test(n.text || "") || re.test(n.desc || ""));
}
function tapNode(n) {
  const y = n.bounds.y2 > 2100 ? n.bounds.y1 + 18 : n.bounds.cy;
  tap(n.bounds.cx, y);
}
function onPick(text) {
  return /SCAN ITEM|NOT FOUND|QTY THIS ITEM|MODE TAP/i.test(text);
}

async function shown(label) {
  for (let i = 0; i < 8; i++) {
    let d;
    try {
      d = dumpUi(label || "ui");
    } catch (e) {
      console.log("DUMP_FAIL", String(e.message || e).slice(0, 140));
      await sleep(700);
      continue;
    }
    const text = blob(d.nodes);
    if (/Console Warning|Log \d+ of \d+/i.test(text)) {
      const dismiss = byText(d.nodes, /^Dismiss$/);
      if (dismiss) {
        tap(dismiss.bounds.cx, dismiss.bounds.cy);
        await sleep(350);
        continue;
      }
    }
    return { d, text };
  }
  throw new Error(`could not read UI (${label})`);
}

async function clearBlockers() {
  let view = await shown("clear");
  if (/RETRY/i.test(view.text) && /Rejected|Already scanned|Unreadable|Invalid code/i.test(view.text)) {
    const retry = byId(view.d.nodes, "feedback-retry") || byText(view.d.nodes, /^RETRY$/);
    if (retry) {
      tapNode(retry);
      await sleep(600);
      view = await shown("after-retry");
    }
  }
  if (/Enter item barcode|Enter rack code|Report pick issue/i.test(view.text)) {
    const cancel = byText(view.d.nodes, /^CANCEL$/);
    if (cancel) {
      tapNode(cancel);
      await sleep(450);
      view = await shown("after-cancel");
    }
  }
  return view;
}

async function ensurePick() {
  let resumeRecorded = false;
  for (let i = 0; i < 8; i++) {
    const view = await shown("seek-" + i);
    if (onPick(view.text)) {
      if (!resumeRecorded) record("PICK-RESUME", "PASS", "Active pick screen is open.");
      return view;
    }
    if (/Could not start picking|Cannot transition|INVALID_TRANSITION/i.test(view.text)) {
      record("PICK-RESUME", "FAIL", view.text.slice(0, 400));
      resumeRecorded = true;
      screenshot("pick-resume-fail");
    }
    const start = byId(view.d.nodes, "overview-start");
    if (start && /START PICKING/i.test(view.text)) {
      tap(start.bounds.cx, start.bounds.y1 + 16);
      await sleep(2800);
      const after = await shown("after-start");
      if (onPick(after.text)) {
        record("PICK-RESUME", "PASS", after.text.slice(0, 240));
        return after;
      }
      if (/Could not start picking|Cannot transition|transition/i.test(after.text)) {
        record("PICK-RESUME", "FAIL", after.text.slice(0, 400));
        resumeRecorded = true;
        screenshot("pick-resume-409");
      } else if (!resumeRecorded) {
        record("PICK-RESUME-TAP", "INFO", after.text.slice(0, 240));
        resumeRecorded = true;
      }
      pressBack();
      await sleep(800);
      continue;
    }
    const cont = byId(view.d.nodes, "home-continue-active") || byText(view.d.nodes, /CONTINUE PICKING/i);
    if (cont) {
      tapNode(cont);
      await sleep(1800);
      continue;
    }
    pressBack();
    await sleep(800);
  }
  const last = await shown("seek-end");
  record("PICK-RESUME", "FAIL", "Could not open active pick. " + last.text.slice(0, 240));
  return null;
}

async function openItemManual() {
  let view = await clearBlockers();
  if (/Enter item barcode/i.test(view.text)) return view;
  const menu = byId(view.d.nodes, "pick-menu");
  if (!menu) return view;
  tapNode(menu);
  await sleep(700);
  view = await shown("pick-menu");
  const manual = byText(view.d.nodes, /MANUAL ENTRY/i);
  if (!manual) return view;
  tapNode(manual);
  await sleep(800);
  return shown("item-sheet");
}

async function submitCode(code) {
  const view = await shown("sheet");
  if (!/Enter (item barcode|rack code)/i.test(view.text)) return view.text;
  const edits = findEditTexts(view.d.nodes);
  if (!edits.length) return view.text;
  tap(edits[0].bounds.cx, edits[0].bounds.cy);
  await sleep(250);
  clearFocusedField(48);
  if (code) typeText(code);
  await sleep(250);
  adb(["shell", "input", "keyevent", "66"]);
  await sleep(code ? 2000 : 800);
  const done = await shown("after-code");
  return done.text;
}

async function openRackManual() {
  let view = await clearBlockers();
  if (/Enter rack code/i.test(view.text)) return view;
  const manual = byId(view.d.nodes, "rack-manual") || byText(view.d.nodes, /MANUAL/i);
  if (!manual) return view;
  tapNode(manual);
  await sleep(800);
  return shown("rack-sheet");
}

async function main() {
  const pick = await ensurePick();
  if (!pick) return;

  let view = await shown("issue-start");
  const menu = byId(view.d.nodes, "pick-menu");
  if (menu) {
    tapNode(menu);
    await sleep(700);
    view = await shown("issue-menu");
    const report = byText(view.d.nodes, /REPORT PICK ISSUE/i);
    if (report) {
      tapNode(report);
      await sleep(800);
      view = await shown("issue-sheet");
      const submit = byId(view.d.nodes, "issue-submit") || byText(view.d.nodes, /SUBMIT ISSUE/i);
      if (submit) {
        tapNode(submit);
        await sleep(700);
        view = await shown("issue-result");
        record(
          "SHORT-UI",
          /Bin is required/i.test(view.text) ? "PASS" : "FAIL",
          view.text.slice(0, 300),
        );
      } else {
        record("SHORT-UI", "FAIL", view.text.slice(0, 240));
      }
      await clearBlockers();
    } else {
      record("SHORT-UI", "FAIL", "Menu opened without report action. " + view.text.slice(0, 200));
      await clearBlockers();
    }
  } else {
    record("SHORT-UI", "FAIL", "Pick menu missing. " + view.text.slice(0, 200));
  }

  view = await openItemManual();
  if (!/Enter item barcode/i.test(view.text)) {
    record("SCAN-EMPTY", "FAIL", view.text.slice(0, 240));
    return;
  }
  let after = await submitCode("");
  record(
    "SCAN-EMPTY",
    /Code is required|Enter a valid code/i.test(after) ? "PASS" : "FAIL",
    after.slice(0, 240),
  );
  await clearBlockers();

  view = await openItemManual();
  after = await submitCode("NOT-A-SKU");
  record(
    "SCAN-UNKNOWN",
    /isn.t part of|Rejected by server/i.test(after) ? "PASS" : "FAIL",
    after.slice(0, 280),
  );
  await clearBlockers();
  let truth = await fetchOrderTruth(ORDER);
  record(
    "SCAN-UNKNOWN-DB",
    truth.items.every((i) => (i.scannedQuantity || 0) === 0) ? "PASS" : "FAIL",
    JSON.stringify(truth.items),
  );

  const scans = [
    ["S10", "SCAN-S10"],
    ["S10", "SCAN-S10-DUP"],
    ["S258", "SCAN-S258-1"],
    ["S258", "SCAN-S258-2"],
  ];
  for (const [code, id] of scans) {
    view = await shown("pre-" + id);
    if (/ALL ITEMS PICKED/i.test(view.text)) {
      record(id, "SKIPPED", "Already on completion");
      continue;
    }
    view = await openItemManual();
    if (!/Enter item barcode/i.test(view.text)) {
      record(id, "FAIL", "No manual sheet. " + view.text.slice(0, 200));
      break;
    }
    after = await submitCode(code);
    const ok = /Scan confirmed|Already scanned|already in the bag|ALL ITEMS PICKED/i.test(after);
    record(id, ok ? "PASS" : "FAIL", after.slice(0, 260));
    await clearBlockers();
    await sleep(800);
  }

  truth = await fetchOrderTruth(ORDER);
  const papaya = truth.items.find((i) => i.itemCode === "S10");
  const banana = truth.items.find((i) => i.itemCode === "S258");
  const qtyOk = papaya?.scannedQuantity === 1 && banana?.scannedQuantity === 2;
  record(
    "QTY-DB",
    qtyOk ? "PASS" : "FAIL",
    `S10 ${papaya?.scannedQuantity}/${papaya?.quantity} ${papaya?.status}; S258 ${banana?.scannedQuantity}/${banana?.quantity} ${banana?.status}; hhd=${truth.hhd?.status}`,
  );

  view = await shown("completion");
  const onDone = /ALL ITEMS PICKED/i.test(view.text);
  record("PICK-COMPLETE-UI", onDone ? "PASS" : "FAIL", view.text.slice(0, 240));
  if (!qtyOk || !onDone) return;

  const confirm = byId(view.d.nodes, "completion-confirm") || byText(view.d.nodes, /CONFIRM/i);
  if (confirm) tapNode(confirm);
  await sleep(2200);
  view = await shown("photo");
  truth = await fetchOrderTruth(ORDER);
  const onPhoto = /Photo verification|Capture photo|CAPTURE/i.test(view.text);
  record("PICK-CONFIRM", onPhoto ? "PASS" : "FAIL", `ui=${view.text.slice(0, 180)} hhd=${truth.hhd?.status}`);
  if (!onPhoto) return;

  const shutter = byId(view.d.nodes, "photo-capture") || byText(view.d.nodes, /Capture photo/i);
  if (shutter) tapNode(shutter);
  await sleep(2500);
  view = await shown("photo-after");
  const captured = /VERIFY & CONTINUE|RETAKE|UPLOADING/i.test(view.text);
  record("PHOTO-CAPTURE", captured ? "PASS" : "FAIL", view.text.slice(0, 240));
  if (!captured) {
    screenshot("photo-fail");
    record("RACK-SCAN", "BLOCKED", "Photo was not captured, so rack placement was not attempted.");
    return;
  }
  const cont = byId(view.d.nodes, "photo-continue") || byText(view.d.nodes, /VERIFY|CONTINUE/i);
  if (cont) tapNode(cont);
  await sleep(3000);
  view = await shown("rack");
  const onRack = /SCAN RACK|Enter rack|rack/i.test(view.text);
  record("PHOTO-VERIFY", onRack ? "PASS" : "FAIL", view.text.slice(0, 240));
  if (!onRack) {
    record("RACK-SCAN", "BLOCKED", "Did not reach rack scan.");
    return;
  }

  view = await openRackManual();
  after = await submitCode("NOT-A-RACK");
  await clearBlockers();
  truth = await fetchOrderTruth(ORDER);
  const invalidKept = !truth.hhd?.rackLocation && !/completed|handed_off|rack_assigned/.test(truth.hhd?.status || "");
  record(
    "RACK-INVALID",
    invalidKept ? "PASS" : "FAIL",
    `ui=${after.slice(0, 160)} rack=${truth.hhd?.rackLocation} status=${truth.hhd?.status}`,
  );

  view = await openRackManual();
  after = await submitCode(RACK);
  await sleep(1600);
  view = await shown("done");
  truth = await fetchOrderTruth(ORDER);
  const placed =
    truth.hhd?.bagId === "SG-100042-A" &&
    /C4/i.test(String(truth.hhd?.rackLocation || "")) &&
    /completed|handed_off|rack_assigned/.test(truth.hhd?.status || "");
  record(
    "RACK-PLACE",
    placed ? "PASS" : "FAIL",
    `ui=${view.text.slice(0, 180)} hhd=${JSON.stringify(truth.hhd)} customer=${JSON.stringify(truth.customer)}`,
  );
  screenshot("rack-result");
}

main()
  .catch((err) => record("HARNESS", "FAIL", err?.stack || err?.message || String(err)))
  .finally(() => console.log("WROTE", OUT));
